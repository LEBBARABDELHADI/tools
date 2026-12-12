import { useState } from 'react'
import BlocCode from '../BlocCode'
import { grotesk } from '../../lib/theme'
import { variablesDe, remplir } from '../../lib/outilsDevops'
import { FICHES, toutesCommandes, variablesFiche } from '../../lib/fichesIncidents'
import { risque, NIVEAUX_RISQUE, ajouterCommandes, estProd } from '../../lib/coffre'

// 🚑 Fiches d'incident AWS : vérifications dans l'ordre, commandes remplies avec le profil du coffre,
// ajout d'une commande ou de toute la fiche (en recette) au coffre, liens vers les outils utiles.

const GRAVITÉ = { élevée: '#e8590c', moyenne: '#c98a00' }

export default function Incidents({ T, S, data, setData, ouvrirOutil }) {
  const [ouverte, setOuverte] = useState(null)
  const [q, setQ] = useState('')
  const [locales, setLocales] = useState({})
  const [annonce, setAnnonce] = useState('')
  const [copiée, setCopiée] = useState(null)
  const profil = data.profils.find(p => p.id === data.profilActif) || data.profils[0]
  const valeurs = { ...profil.valeurs, ...locales }
  const plat = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
  const fiches = FICHES.filter(f => !q.trim() || plat(`${f.titre} ${f.service} ${f.symptômes.join(' ')}`).includes(plat(q.trim())))
  const f = FICHES.find(x => x.id === ouverte)
  const dire = t => { setAnnonce(t); setTimeout(() => setAnnonce(a => (a === t ? '' : a)), 4000) }
  const ajouter = (liste, recette) => {
    const r = ajouterCommandes(data, liste.map(c => ({ titre: c.titre, commande: c.commande, tags: ['incident', f.id], notes: c.regarder, note: c.regarder })), recette ? { recette: { id: `fiche-${f.id}`, titre: `🚑 ${f.titre}`, description: f.symptômes.join(' · ') } } : {})
    setData(r.data)
    dire(`⌨️ ${r.ajoutées} commande(s) ajoutée(s) au coffre${r.existantes ? `, ${r.existantes} déjà présente(s)` : ''}${recette ? ' ; recette créée (onglet Commandes → 🧩 Recettes)' : ''}.`)
  }
  const copier = (c, k) => { navigator.clipboard?.writeText(remplir(c.commande, valeurs)); setCopiée(k); setTimeout(() => setCopiée(x => (x === k ? null : x)), 1500) }

  if (!f) return (
    <>
      <div style={S.carte}>
        <p style={{ fontFamily: grotesk, fontWeight: 800, fontSize: 16, margin: '0 0 6px' }}>🚑 Que se passe-t-il ?</p>
        <p style={{ fontSize: 13.5, color: T.textMuted, margin: '0 0 8px', lineHeight: 1.5 }}>Choisis le symptôme : la fiche donne les vérifications dans l'ordre, les commandes AWS CLI prêtes à copier (remplies avec ton profil du coffre) et les causes les plus fréquentes.</p>
        <input value={q} onChange={e => setQ(e.target.value)} placeholder="Chercher : 502, ssh, rds, lambda, facture…" aria-label="Chercher une fiche" style={{ ...S.champ, fontFamily: 'inherit', fontSize: 14 }} />
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 250px), 1fr))', gap: 10 }}>
        {fiches.map(x => (
          <button key={x.id} onClick={() => { setOuverte(x.id); window.scrollTo({ top: 0, behavior: 'smooth' }) }} style={{ ...S.carte, marginBottom: 0, textAlign: 'left', cursor: 'pointer', color: T.text, borderLeft: `4px solid ${GRAVITÉ[x.gravité]}` }}>
            <div style={{ fontFamily: grotesk, fontWeight: 800, fontSize: 15 }}>{x.icône} {x.titre}</div>
            <div style={{ fontSize: 12, color: T.textMuted, margin: '4px 0' }}>{x.service} · {x.étapes.length} étapes · {toutesCommandes(x).length} commandes</div>
            <div style={{ fontSize: 13, lineHeight: 1.45 }}>{x.symptômes[0]}</div>
          </button>
        ))}
      </div>
    </>
  )

  const vars = variablesFiche(f, variablesDe), manquantes = vars.filter(v => !valeurs[v])
  return (
    <>
      <button onClick={() => setOuverte(null)} style={{ ...S.puce(false), marginBottom: 10 }}>← Toutes les fiches</button>
      <section style={{ ...S.carte, borderLeft: `4px solid ${GRAVITÉ[f.gravité]}` }} aria-label="Fiche d'incident">
        <p style={{ fontFamily: grotesk, fontWeight: 800, fontSize: 19, margin: '0 0 6px' }}>{f.icône} {f.titre}</p>
        <ul style={{ margin: '0 0 10px', paddingLeft: 18, fontSize: 14, lineHeight: 1.5 }}>{f.symptômes.map(s => <li key={s}>{s}</li>)}</ul>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          <button onClick={() => ajouter(toutesCommandes(f), true)} style={S.puce(true)}>⌨️ Ajouter la fiche au coffre (recette)</button>
          {f.outils.map(([id, nom]) => <button key={id} onClick={() => ouvrirOutil(id)} style={{ ...S.puce(false), minHeight: 34, fontSize: 12.5 }}>{nom} ↗</button>)}
        </div>
        {annonce && <p style={{ margin: '8px 0 0', fontSize: 13.5, color: '#2e9e6b' }}>{annonce}</p>}
      </section>

      {vars.length > 0 && (
        <section style={S.carte} aria-label="Variables de la fiche">
          <p style={S.étiquette}>Tes valeurs (profil « {profil.nom} »{estProd(profil.nom) ? ' 🔴' : ''}) · {vars.length - manquantes.length}/{vars.length} remplies</p>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 200px), 1fr))', gap: 6 }}>
            {vars.map(v => (
              <label key={v} style={{ fontSize: 12.5, color: valeurs[v] ? T.textMuted : '#b07400' }}>&lt;{v}&gt;
                <span style={{ display: 'flex', gap: 4, marginTop: 2 }}>
                  <input value={valeurs[v] || ''} onChange={e => setLocales(l => ({ ...l, [v]: e.target.value }))} aria-label={`Valeur de ${v}`} style={{ ...S.champ, minHeight: 34, fontSize: 13.5, padding: '4px 8px' }} />
                  {locales[v] && locales[v] !== (profil.valeurs[v] || '') && <button onClick={() => setData(d => ({ ...d, profils: d.profils.map(p => (p.id === profil.id ? { ...p, valeurs: { ...p.valeurs, [v]: locales[v] } } : p)) }))} title="Enregistrer dans le profil" aria-label={`Enregistrer ${v}`} style={{ minWidth: 34, borderRadius: 8, border: `1px solid ${T.border}`, background: T.surface, cursor: 'pointer' }}>💾</button>}
                </span>
              </label>
            ))}
          </div>
          <p style={{ fontSize: 12.5, color: T.textMuted, margin: '8px 0 0' }}>Les commandes utilisent ton profil AWS CLI courant : exporte AWS_PROFILE et AWS_REGION avant (ou ajoute --profile et --region). Dates au format Linux ; sur macOS remplace date -d '-1 hour' par date -v-1H.</p>
        </section>
      )}

      {f.étapes.map((e, i) => (
        <section key={e.titre} style={S.carte} aria-label={`Étape ${i + 1}`}>
          <div style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
            <span style={{ flex: '0 0 28px', height: 28, borderRadius: 14, background: T.accent, color: T.accentText, fontFamily: grotesk, fontWeight: 800, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>{i + 1}</span>
            <div style={{ minWidth: 0, flex: 1 }}>
              <div style={{ fontFamily: grotesk, fontWeight: 800, fontSize: 16 }}>{e.titre}</div>
              <p style={{ margin: '2px 0 8px', fontSize: 13.5, color: T.textMuted, lineHeight: 1.5 }}>{e.pourquoi}</p>
            </div>
          </div>
          {e.commandes.map((c, j) => {
            const k = `${i}-${j}`, r = NIVEAUX_RISQUE[risque(c.commande).niveau]
            return (
              <div key={k} style={{ padding: '10px 0', borderTop: `1px dashed ${T.border}` }}>
                <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap', marginBottom: 6 }}>
                  <span style={{ fontSize: 11.5, padding: '2px 7px', borderRadius: 999, background: `${r[2]}22`, color: r[2], fontFamily: grotesk, fontWeight: 800 }}>{r[0]} {r[1]}</span>
                  <strong style={{ fontSize: 14.5, flex: 1 }}>{c.titre}</strong>
                </div>
                <BlocCode code={remplir(c.commande, valeurs)} langage="bash" numéros={false} taille={12} />
                <p style={{ margin: '6px 0', fontSize: 13, lineHeight: 1.5 }}>👀 {c.regarder}</p>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  <button onClick={() => copier(c, k)} style={{ ...S.puce(true), minHeight: 34, fontSize: 12.5, background: copiée === k ? '#2e9e6b' : T.accent, borderColor: copiée === k ? '#2e9e6b' : T.accent }}>{copiée === k ? '✓ Copiée' : '📋 Copier'}</button>
                  <button onClick={() => ajouter([c], false)} style={{ ...S.puce(false), minHeight: 34, fontSize: 12.5 }}>＋ Coffre</button>
                </div>
              </div>
            )
          })}
        </section>
      ))}

      <section style={S.carte} aria-label="Causes fréquentes">
        <p style={S.étiquette}>🎯 Causes fréquentes et corrections</p>
        {f.causes.map(([cause, correction]) => (
          <div key={cause} style={{ padding: '8px 0', borderBottom: `1px dashed ${T.border}` }}>
            <div style={{ fontWeight: 700, fontSize: 14 }}>{cause}</div>
            <div style={{ fontSize: 13.5, color: T.textMuted, lineHeight: 1.5, wordBreak: 'break-word' }}>→ {correction}</div>
          </div>
        ))}
      </section>
    </>
  )
}
