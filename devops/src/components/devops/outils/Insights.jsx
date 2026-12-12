import { useState } from 'react'
import { grotesk } from '../../../lib/theme'
import CommandeColoree from '../CommandeColoree'
import { SOURCES, EXEMPLES_DESCRIPTIONS, RECETTES, générerInsights, expliquerInsights, commandeCli } from '../../../lib/insights'

// 📈 CloudWatch Logs Insights : décrire en français, recettes, explication d'une requête, commande AWS CLI.

const MODES = [['decrire', '✍️ Décrire en français'], ['recettes', '📚 Recettes'], ['expliquer', '🔍 Expliquer une requête']]
const PÉRIODES = [['15m', '15 min'], ['1h', '1 h'], ['24h', '24 h'], ['7d', '7 jours']]

function Copier({ S, texte, libellé = '📋 Copier' }) {
  const [ok, setOk] = useState(false)
  return <button onClick={() => { navigator.clipboard?.writeText(texte); setOk(true); setTimeout(() => setOk(false), 1200) }} style={{ ...S.puce(false), minHeight: 32, fontSize: 12.5 }}>{ok ? '✓ Copié' : libellé}</button>
}
function Code({ texte, langage = 'insights' }) {
  return <CommandeColoree code={texte} langage={langage} taille={13} style={{ padding: 12, borderRadius: 10 }} />
}
function Explication({ T, lignes }) {
  return (
    <ol style={{ listStyle: 'none', margin: '10px 0 0', padding: 0 }}>
      {lignes.map((l, k) => (
        <li key={k} style={{ padding: '8px 0', borderBottom: `1px dashed ${T.border}` }}>
          <CommandeColoree code={`${k > 0 ? '| ' : ''}${l.code ?? l.commande}`} langage="insights" taille={12.5} />
          <div style={{ fontSize: 13.5, lineHeight: 1.5, marginTop: 2, color: l.inconnue ? T.danger : T.text }}>{l.explication}</div>
          {l.détails?.length > 0 && <ul style={{ margin: '4px 0 0', paddingLeft: 18, fontSize: 13, color: T.textMuted, lineHeight: 1.5 }}>{l.détails.map((d, j) => <li key={j}>{d}</li>)}</ul>}
        </li>
      ))}
    </ol>
  )
}

export default function OutilInsights({ T, S, exemple }) {
  const [mode, setMode] = useState('decrire')
  const [source, setSource] = useState(exemple?.source ?? 'appli')
  const [description, setDescription] = useState(exemple?.description ?? '')
  const [àExpliquer, setÀExpliquer] = useState(RECETTES.appli[3].requête)
  const [groupe, setGroupe] = useState('')
  const [période, setPériode] = useState('1h')
  const [recette, setRecette] = useState(null)

  const r = mode === 'decrire' && description.trim() ? générerInsights(description, source) : null
  const requêteAffichée = mode === 'decrire' ? r?.requête : mode === 'recettes' ? recette?.requête : àExpliquer
  const src = r?.source || source
  const groupeEffectif = groupe.trim() || SOURCES[src].groupe

  return (
    <>
      <div style={S.carte}>
        <div role="tablist" style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 10 }}>{MODES.map(([id, nom]) => <button key={id} role="tab" aria-selected={mode === id} onClick={() => setMode(id)} style={S.puce(mode === id)}>{nom}</button>)}</div>
        {mode !== 'expliquer' && <>
          <p style={S.étiquette}>Type de logs</p>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 10 }}>{Object.entries(SOURCES).map(([id, x]) => <button key={id} onClick={() => { setSource(id); setRecette(null) }} aria-pressed={source === id} style={{ ...S.puce(source === id), minHeight: 34, fontSize: 12.5 }}>{x.nom}</button>)}</div>
        </>}
        {mode === 'decrire' && <>
          <p style={S.étiquette}>Ce que tu cherches, en français</p>
          <textarea value={description} onChange={e => setDescription(e.target.value)} rows={2} aria-label="Description de la requête" placeholder="ex. nombre d'erreurs par 5 minutes ; les 20 dernières erreurs contenant &quot;timeout&quot; ; p95 de la durée par chemin" style={{ ...S.champ, resize: 'vertical', fontFamily: 'inherit' }} />
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 8 }}>{EXEMPLES_DESCRIPTIONS[source].map(x => <button key={x} onClick={() => setDescription(x)} style={{ ...S.puce(false), minHeight: 30, fontSize: 12, fontWeight: 500 }}>{x}</button>)}</div>
          <p style={{ fontSize: 12.5, color: T.textMuted, margin: '8px 0 0', lineHeight: 1.5 }}>Mots compris : erreurs, avertissements, refusés, timeout, 5xx / 503, « plus de 2 s », par minute / 5 min / heure / jour, par chemin / ip / utilisateur / statut…, nombre, moyenne, max, p95 / p99, médiane, distincts, top 10, les plus lents / fréquents, « texte entre guillemets », sauf « … », messages semblables.</p>
        </>}
        {mode === 'recettes' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>{RECETTES[source].map(x => <button key={x.titre} onClick={() => setRecette(x)} style={{ ...S.puce(recette?.titre === x.titre), justifyContent: 'flex-start', textAlign: 'left', whiteSpace: 'normal', minHeight: 40 }}>{x.titre}</button>)}</div>
        )}
        {mode === 'expliquer' && <>
          <p style={S.étiquette}>Colle une requête Logs Insights</p>
          <textarea value={àExpliquer} onChange={e => setÀExpliquer(e.target.value)} rows={6} spellCheck={false} aria-label="Requête à expliquer" style={{ ...S.champ, resize: 'vertical', fontSize: 13 }} />
        </>}
      </div>

      {mode === 'decrire' && r && (
        <section style={S.carte} aria-label="Requête générée">
          <p style={S.étiquette}>📈 Requête Logs Insights {r.source !== source && <span style={{ textTransform: 'none', letterSpacing: 0, color: '#3b6fd8' }}>· type de logs détecté : {SOURCES[r.source].nom}</span>}</p>
          {r.vide ? <p style={{ fontSize: 14, color: '#b07400', margin: 0 }}>Je n'ai reconnu aucun critère : essaie un exemple ci-dessus, ou décris avec les mots listés (erreurs, par 5 minutes, p95, top 10…).</p> : <>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 8 }}>{r.compris.map(c => <span key={c} style={{ fontSize: 12, padding: '3px 8px', borderRadius: 999, background: `${T.accent}22`, color: T.text }}>✓ {c}</span>)}</div>
            <Code texte={r.requête} />
            <div style={{ marginTop: 6 }}><Copier S={S} texte={r.requête} libellé="📋 Copier la requête" /></div>
            <Explication T={T} lignes={r.lignes} />
          </>}
        </section>
      )}
      {mode === 'recettes' && recette && (
        <section style={S.carte} aria-label="Recette">
          <p style={S.étiquette}>📚 {recette.titre}</p>
          <Code texte={recette.requête} />
          <div style={{ marginTop: 6 }}><Copier S={S} texte={recette.requête} libellé="📋 Copier la requête" /></div>
          <Explication T={T} lignes={expliquerInsights(recette.requête)} />
        </section>
      )}
      {mode === 'expliquer' && àExpliquer.trim() && (
        <section style={S.carte} aria-label="Explication">
          <p style={S.étiquette}>🔍 Ligne par ligne</p>
          <Explication T={T} lignes={expliquerInsights(àExpliquer)} />
        </section>
      )}

      {requêteAffichée && (mode !== 'decrire' || !r?.vide) && (
        <section style={S.carte} aria-label="Lancer la requête">
          <p style={S.étiquette}>▶ La lancer</p>
          <ol style={{ margin: '0 0 10px', paddingLeft: 20, fontSize: 14, lineHeight: 1.6 }}>
            <li>Console AWS → CloudWatch → <strong>Logs Insights</strong> : choisis le groupe de logs et la période, colle la requête, « Run query ». Les résultats par <code>bin()</code> s'affichent en courbe dans l'onglet « Visualisation ».</li>
            <li>Ou en ligne de commande :</li>
          </ol>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center', marginBottom: 8 }}>
            <input value={groupe} onChange={e => setGroupe(e.target.value)} placeholder={SOURCES[src].groupe} aria-label="Groupe de logs" style={{ ...S.champ, flex: '1 1 220px', fontSize: 13.5 }} />
            {PÉRIODES.map(([id, nom]) => <button key={id} onClick={() => setPériode(id)} aria-pressed={période === id} style={{ ...S.puce(période === id), minHeight: 34, fontSize: 12.5 }}>{nom}</button>)}
          </div>
          <Code texte={commandeCli(requêteAffichée, groupeEffectif, période)} langage="bash" />
          <div style={{ display: 'flex', gap: 6, alignItems: 'center', marginTop: 6, flexWrap: 'wrap' }}><Copier S={S} texte={commandeCli(requêteAffichée, groupeEffectif, période)} /><span style={{ fontSize: 12, color: T.textMuted }}>date -d est la syntaxe Linux ; sur macOS remplace par date -v-1H +%s.</span></div>
          <p style={{ fontSize: 12.5, color: T.textMuted, margin: '8px 0 0', lineHeight: 1.5, fontFamily: grotesk }}>💡 Logs Insights est facturé au volume de données analysé : réduis la période et le nombre de groupes de logs quand c'est possible.</p>
        </section>
      )}
    </>
  )
}
