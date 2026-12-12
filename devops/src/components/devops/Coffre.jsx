import { useRef, useState } from 'react'
import { BoutonIcone } from '../UI'
import { grotesk } from '../../lib/theme'
import CommandeColoree from './CommandeColoree'
import { variablesDe, remplir, EXEMPLES_COMMANDES } from '../../lib/outilsDevops'
import {
  catégorieAuto, titreAuto, risque, NIVEAUX_RISQUE, estProd, variabiliser, trouverSecrets, masquerSecrets, lireHistorique, rechercher,
  versScript, versFonctions, versMarkdown, docUrl, décomposer, doublonDe, ajouterCommandes, uid, icôneCat, CATÉGORIES_BASE, SOUS_SUGGÉRÉES, découperCat,
} from '../../lib/coffre'

// ⌨️ Coffre de commandes : catégories automatiques, niveau de risque, variables en un clic, secrets refusés,
// import d'historique, favoris et commandes fréquentes, recettes (enchaînements), exports script / fonctions / Markdown.

const VUES = [['categories', '📁 Catégories'], ['favoris', '⭐ Favoris & fréquentes'], ['recentes', '🕒 Récentes'], ['recettes', '🧩 Recettes']]
const lireUsages = clé => { try { return JSON.parse(localStorage.getItem(clé) || '{}') } catch { return {} } }
const télécharger = (nom, texte, type = 'text/plain') => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([texte], { type })); a.download = nom; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000) }
const catDe = c => c.catégorie || catégorieAuto(c.commande)

function Risque({ cmd, petit }) {
  const r = risque(cmd), [ic, nom, couleur] = NIVEAUX_RISQUE[r.niveau]
  return <span title={r.raison} style={{ fontSize: petit ? 11 : 11.5, padding: '2px 7px', borderRadius: 999, background: `${couleur}22`, color: couleur, fontFamily: grotesk, fontWeight: 800, whiteSpace: 'nowrap' }}>{ic} {nom}</span>
}

export default function Coffre({ T, S, data, setData, espace }) {
  const cléUsages = `react-blocs-coffre-usages-${espace}`
  const [usages, setUsages] = useState(() => lireUsages(cléUsages))
  const [q, setQ] = useState('')
  const [vue, setVue] = useState('categories')
  const [catChoisie, setCatChoisie] = useState('')
  const [formulaire, setFormulaire] = useState(null)
  const [panneau, setPanneau] = useState(null)            // 'importer' | 'exporter'
  const [locales, setLocales] = useState({})
  const [copiée, setCopiée] = useState(null)
  const [confirmation, setConfirmation] = useState(null)  // { id, saisie }
  const [ouvertes, setOuvertes] = useState({})            // décomposition affichée
  const [dépliées, setDépliées] = useState({})            // commandes affichées en entier (sinon : une ligne compacte)
  const zoneFormulaire = useRef(null)
  const [sélection, setSélection] = useState(null)        // null = pas en mode sélection, sinon tableau d'ids
  const [message, setMessage] = useState('')

  const profil = data.profils.find(p => p.id === data.profilActif) || data.profils[0]
  const valeurs = { ...profil.valeurs, ...locales }
  const prod = estProd(profil.nom)
  const toutesVariables = [...new Set(data.commandes.flatMap(c => variablesDe(c.commande)))].sort()
  const catégories = [...data.commandes.reduce((m, c) => { const k = catDe(c).split('/')[0]; m.set(k, (m.get(k) || 0) + 1); return m }, new Map())].sort((a, b) => b[1] - a[1])
  const sousCats = catChoisie ? [...data.commandes.filter(c => catDe(c).split('/')[0] === catChoisie).reduce((m, c) => { const k = catDe(c).split('/')[1]; if (k) m.set(k, (m.get(k) || 0) + 1); return m }, new Map())] : []
  const filtrée = rechercher(data.commandes, q, usages).filter(c => !catChoisie || catDe(c) === catChoisie || catDe(c).startsWith(`${catChoisie}/`))
  const liste = vue === 'favoris' ? [...filtrée].filter(c => c.épinglée || usages[c.id]?.n).sort((a, b) => (b.épinglée ? 1 : 0) - (a.épinglée ? 1 : 0) || (usages[b.id]?.n || 0) - (usages[a.id]?.n || 0))
    : vue === 'recentes' ? [...filtrée].sort((a, b) => Math.max(usages[b.id]?.dernier || 0, b.créée || 0) - Math.max(usages[a.id]?.dernier || 0, a.créée || 0)).slice(0, 30) : filtrée
  const groupes = vue === 'categories' && !q.trim() ? [...liste.reduce((m, c) => { const k = catDe(c).split('/')[0]; if (!m.has(k)) m.set(k, []); m.get(k).push(c); return m }, new Map())].sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0])) : [['', liste]]

  const majProfil = (id, ch) => setData(d => ({ ...d, profils: d.profils.map(p => (p.id === id ? { ...p, ...ch } : p)) }))
  const ranger = paires => { const à = Object.fromEntries(paires.filter(([v, val]) => val && !profil.valeurs[v])); if (Object.keys(à).length) majProfil(profil.id, { valeurs: { ...profil.valeurs, ...à } }) }
  const annoncer = t => { setMessage(t); setTimeout(() => setMessage(m => (m === t ? '' : m)), 4000) }
  const noterUsage = id => setUsages(u => { const n = { ...u, [id]: { n: (u[id]?.n || 0) + 1, dernier: Date.now() } }; try { localStorage.setItem(cléUsages, JSON.stringify(n)) } catch { /* ignore */ } return n })
  const copier = (c, forcé = false) => {
    if (!forcé && prod && risque(c.commande).niveau === 'destructrice') { setConfirmation({ id: c.id, saisie: '' }); setDépliées(d => ({ ...d, [c.id]: true })); return }
    navigator.clipboard?.writeText(remplir(c.commande, valeurs)); noterUsage(c.id); setConfirmation(null)
    setCopiée(c.id); setTimeout(() => setCopiée(x => (x === c.id ? null : x)), 1500)
  }
  const enregistrer = f => {
    if (!f.titre.trim() && !f.commande.trim()) return
    const commande = masquerSecrets(f.commande.trim())
    const c = { id: f.id || uid(), titre: f.titre.trim() || titreAuto(commande), commande, tags: f.tags.split(',').map(x => x.trim()).filter(Boolean), catégorie: f.catégorie.trim() || catégorieAuto(commande), ...(f.notes.trim() ? { notes: f.notes.trim() } : {}), épinglée: !!f.épinglée, créée: f.créée || Date.now() }
    setData(d => ({ ...d, commandes: f.id ? d.commandes.map(x => (x.id === f.id ? c : x)) : [c, ...d.commandes] }))
    if (commande !== f.commande.trim()) annoncer('🙈 Les secrets ont été remplacés par des variables avant l\'enregistrement.')
    setFormulaire(null)
  }
  const ouvrirFormulaire = c => {
    const [principale, sous] = découperCat(c ? catDe(c) : '')
    setFormulaire(c ? { id: c.id, titre: c.titre, commande: c.commande, tags: (c.tags || []).join(', '), catChoisie: true, principale, sous, notes: c.notes || '', épinglée: c.épinglée, créée: c.créée } : { titre: '', commande: '', tags: '', catChoisie: false, principale: catChoisie.split('/')[0] || '', sous: catChoisie.split('/')[1] || '', notes: '' })
    if (c || catChoisie) setFormulaire(f => ({ ...f, catChoisie: true }))
    setTimeout(() => zoneFormulaire.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 40)
  }
  const renommerCat = ancien => {
    const nouveau = window.prompt(`Nouveau nom pour la catégorie « ${ancien} »`, ancien)?.trim().replace(/\//g, '-')
    if (!nouveau || nouveau === ancien) return
    setData(d => ({ ...d, commandes: d.commandes.map(c => { const [p, s] = découperCat(catDe(c)); return p === ancien ? { ...c, catégorie: s ? `${nouveau}/${s}` : nouveau } : c }) }))
    setCatChoisie(nouveau)
  }
  const basculerSélection = id => setSélection(s => (s.includes(id) ? s.filter(x => x !== id) : [...s, id]))
  const commandesDe = ids => ids.map(id => data.commandes.find(c => c.id === id)).filter(Boolean)
  const petit = { ...S.puce(false), minHeight: 32, fontSize: 12.5 }

  return (
    <>
      {/* profils et variables */}
      <div style={{ ...S.carte, ...(prod ? { borderLeft: '4px solid #d33' } : {}) }}>
        <p style={S.étiquette}>Profil actif (remplit les variables)</p>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
          {data.profils.map(p => <button key={p.id} onClick={() => setData(d => ({ ...d, profilActif: p.id }))} aria-pressed={p.id === profil.id} style={{ ...S.puce(p.id === profil.id), ...(estProd(p.nom) && p.id !== profil.id ? { color: '#d33' } : {}) }}>{estProd(p.nom) ? '🔴 ' : ''}{p.nom}</button>)}
          <button onClick={() => { const nom = window.prompt('Nom du profil (ex. staging, eu-west-1)'); if (nom?.trim()) { const id = uid(); setData(d => ({ ...d, profils: [...d.profils, { id, nom: nom.trim(), valeurs: { ...profil.valeurs } }], profilActif: id })) } }} style={S.puce(false)}>＋ Profil</button>
          {data.profils.length > 1 && <button onClick={() => { if (window.confirm(`Supprimer le profil « ${profil.nom} » ?`)) setData(d => ({ ...d, profils: d.profils.filter(p => p.id !== profil.id), profilActif: d.profils.find(p => p.id !== profil.id).id })) }} style={{ ...S.puce(false), color: T.danger }}>Supprimer</button>}
        </div>
        {prod && <p style={{ margin: '8px 0 0', fontSize: 13, color: '#d33', fontWeight: 600 }}>🔴 Profil de production : une commande destructrice ne sera copiée qu'après avoir tapé « {profil.nom} ».</p>}
        {toutesVariables.length > 0 && (
          <details style={{ marginTop: 10 }}>
            <summary style={{ cursor: 'pointer', fontFamily: grotesk, fontWeight: 700, fontSize: 14, minHeight: 32 }}>Variables du profil « {profil.nom} » ({toutesVariables.filter(v => profil.valeurs[v]).length}/{toutesVariables.length} remplies)</summary>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 240px), 1fr))', gap: 8, marginTop: 8 }}>
              {toutesVariables.map(v => <label key={v} style={{ fontSize: 13, color: T.textMuted }}>&lt;{v}&gt;<input value={profil.valeurs[v] || ''} onChange={e => majProfil(profil.id, { valeurs: { ...profil.valeurs, [v]: e.target.value } })} style={{ ...S.champ, minHeight: 36, fontSize: 14, marginTop: 2 }} /></label>)}
            </div>
          </details>
        )}
        <p style={{ fontSize: 12.5, color: '#b07400', margin: '10px 0 0' }}>⚠️ Ni mot de passe ni clé secrète : le coffre est synchronisé dans ton dépôt GitHub. Les secrets détectés sont remplacés automatiquement par des variables.</p>
      </div>

      {/* barre d'actions */}
      <div style={{ display: 'flex', gap: 8, marginBottom: 8, flexWrap: 'wrap' }}>
        <input value={q} onChange={e => setQ(e.target.value)} placeholder="Rechercher… (#étiquette, cat:aws, risque:destructrice, var:region)" aria-label="Rechercher une commande" style={{ ...S.champ, flex: '1 1 240px', width: 'auto', fontFamily: 'inherit', fontSize: 14 }} />
        <button onClick={() => ouvrirFormulaire(null)} style={S.puce(true)}>＋ Commande</button>
        <button onClick={() => setPanneau(p => (p === 'importer' ? null : 'importer'))} aria-pressed={panneau === 'importer'} style={S.puce(panneau === 'importer')}>📥 Importer</button>
        <button onClick={() => setPanneau(p => (p === 'exporter' ? null : 'exporter'))} aria-pressed={panneau === 'exporter'} style={S.puce(panneau === 'exporter')}>📤 Exporter</button>
      </div>
      <div role="tablist" style={{ display: 'flex', gap: 6, overflowX: 'auto', paddingBottom: 4, marginBottom: 8 }}>{VUES.map(([id, nom]) => <button key={id} role="tab" aria-selected={vue === id} onClick={() => setVue(id)} style={{ ...S.puce(vue === id), flexShrink: 0 }}>{nom}{id === 'recettes' && data.recettes.length ? ` (${data.recettes.length})` : ''}</button>)}</div>
      {vue !== 'recettes' && data.commandes.length > 0 && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))', gap: 6, marginBottom: 8 }} aria-label="Catégories">
          {[['', data.commandes.length], ...catégories].map(([k, n]) => {
            const actif = k ? catChoisie === k || catChoisie.startsWith(`${k}/`) : !catChoisie
            const danger = data.commandes.filter(c => (!k || catDe(c).split('/')[0] === k) && risque(c.commande).niveau === 'destructrice').length
            return (
              <button key={k || 'toutes'} onClick={() => setCatChoisie(c => (k && c === k ? '' : k))} aria-pressed={actif} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '8px 10px', minHeight: 52, borderRadius: 12, border: `1px solid ${actif ? T.accent : T.border}`, background: actif ? `${T.accent}22` : T.surface, color: T.text, cursor: 'pointer', textAlign: 'left', minWidth: 0 }}>
                <span style={{ fontSize: 20 }}>{k ? icôneCat(k) : '🗂️'}</span>
                <span style={{ minWidth: 0 }}>
                  <span style={{ display: 'block', fontFamily: grotesk, fontWeight: 800, fontSize: 13, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{k || 'Toutes'}</span>
                  <span style={{ display: 'block', fontSize: 11.5, color: T.textMuted }}>{n} cmd{danger ? <span style={{ color: '#d33' }}> · {danger} 🔴</span> : ''}</span>
                </span>
              </button>
            )
          })}
        </div>
      )}
      {vue !== 'recettes' && catChoisie && (
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center', marginBottom: 8 }}>
          {sousCats.map(([k, n]) => { const id = `${catChoisie.split('/')[0]}/${k}`; return <button key={k} onClick={() => setCatChoisie(c => (c === id ? id.split('/')[0] : id))} style={{ ...petit, minHeight: 28, fontSize: 12, ...(catChoisie === id ? { borderColor: T.accent, color: T.accent } : {}) }}>› {k} · {n}</button> })}
          <button onClick={() => renommerCat(catChoisie.split('/')[0])} style={{ ...petit, minHeight: 28, fontSize: 12 }}>✏️ Renommer « {catChoisie.split('/')[0]} »</button>
        </div>
      )}
      {message && <div style={{ ...S.carte, padding: 10, fontSize: 13.5, borderLeft: `4px solid ${T.accent}` }}>{message}</div>}

      {panneau === 'importer' && <Importer T={T} S={S} data={data} setData={setData} ranger={ranger} fermer={() => setPanneau(null)} annoncer={annoncer} />}
      {panneau === 'exporter' && (
        <div style={{ ...S.carte, borderColor: T.accent }}>
          <p style={S.étiquette}>📤 Exporter {sélection?.length ? `la sélection (${sélection.length})` : `${liste.length} commande(s) affichée(s)`}</p>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {[['📝 Aide-mémoire Markdown', 'coffre.md', () => versMarkdown(sélection?.length ? commandesDe(sélection) : liste)],
              ['📜 Script bash (.sh)', 'commandes.sh', () => versScript(sélection?.length ? commandesDe(sélection) : liste, profil.valeurs, `Commandes du coffre (${profil.nom})`)],
              ['🧰 Fonctions shell', 'coffre.sh', () => versFonctions(sélection?.length ? commandesDe(sélection) : liste)],
              ['💾 Sauvegarde JSON', `coffre-${espace}.json`, () => JSON.stringify({ commandes: data.commandes, recettes: data.recettes }, null, 2)]].map(([nom, fichier, f]) => <button key={nom} onClick={() => télécharger(fichier, f())} style={petit}>{nom}</button>)}
          </div>
          <p style={{ fontSize: 12.5, color: T.textMuted, margin: '8px 0 0', lineHeight: 1.5 }}>Les fonctions shell transforment chaque commande en fonction : ajoute <code>source ~/coffre.sh</code> à ton ~/.bashrc, puis tape par ex. <code>c_session_ssm i-0123…</code>. Le script demande une confirmation avant chaque commande destructrice. La sauvegarde JSON se réimporte avec 📥 Importer.</p>
        </div>
      )}

      <div ref={zoneFormulaire} style={{ scrollMarginTop: 12 }}>{formulaire && <Formulaire T={T} S={S} f={formulaire} setF={setFormulaire} data={data} enregistrer={enregistrer} ranger={ranger} />}</div>

      {vue !== 'recettes' && <div style={{ display: 'flex', gap: 6, alignItems: 'center', marginBottom: 8, flexWrap: 'wrap' }}>
        <button onClick={() => setSélection(s => (s ? null : []))} style={petit}>{sélection ? '✕ Fin de la sélection' : '☑️ Sélectionner'}</button>
        {sélection?.length > 0 && <button onClick={() => { const titre = window.prompt('Nom de la recette (ex. Diagnostic ALB)'); if (titre?.trim()) { setData(d => ({ ...d, recettes: [...d.recettes, { id: uid(), titre: titre.trim(), description: '', étapes: sélection.map(id => ({ commandeId: id, note: '' })) }] })); setSélection(null); setVue('recettes') } }} style={{ ...petit, background: T.accent, color: T.accentText, borderColor: T.accent }}>🧩 Créer une recette ({sélection.length})</button>}
        <span style={{ fontSize: 12.5, color: T.textMuted }}>{liste.length} commande(s)</span>
      </div>}

      {data.commandes.length === 0 && !formulaire && (
        <div style={{ ...S.carte, textAlign: 'center' }}>
          <p style={{ margin: '0 0 10px', fontSize: 14.5 }}>Aucune commande pour l'instant.</p>
          <div style={{ display: 'flex', gap: 6, justifyContent: 'center', flexWrap: 'wrap' }}>
            <button onClick={() => setData(d => ajouterCommandes(d, EXEMPLES_COMMANDES.map(([titre, commande, tags]) => ({ titre, commande, tags }))).data)} style={S.puce(true)}>Ajouter {EXEMPLES_COMMANDES.length} commandes d'exemple</button>
            <button onClick={() => setPanneau('importer')} style={S.puce(false)}>📥 Importer mon historique</button>
          </div>
        </div>
      )}

      {vue === 'recettes' && <Recettes T={T} S={S} data={data} setData={setData} valeurs={valeurs} profil={profil} copierTexte={t => navigator.clipboard?.writeText(t)} />}

      {vue !== 'recettes' && groupes.map(([cat, cmds]) => {
        const détail = c => {
          const u = usages[c.id], doc = docUrl(c.commande)
          return (
            <div style={{ padding: '4px 0 12px 18px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 6, flexWrap: 'wrap' }}>
                <Risque cmd={c.commande} />
                <span style={{ flex: '1 1 100px', fontSize: 12.5, color: T.textMuted }}>{risque(c.commande).raison}</span>
                <button onClick={() => setData(d => ({ ...d, commandes: d.commandes.map(x => (x.id === c.id ? { ...x, épinglée: !x.épinglée } : x)) }))} title={c.épinglée ? 'Retirer des favoris' : 'Ajouter aux favoris'} aria-label="Favori" style={{ border: 'none', background: 'transparent', fontSize: 18, cursor: 'pointer', opacity: c.épinglée ? 1 : 0.35 }}>⭐</button>
                <BoutonIcone icon="crayon" title="Modifier" taille={14} onClick={() => ouvrirFormulaire(c)} />
                <BoutonIcone icon="corbeille" title="Supprimer" couleur={T.danger} taille={14} onClick={() => { if (window.confirm(`Supprimer « ${c.titre} » ?`)) setData(d => ({ ...d, commandes: d.commandes.filter(x => x.id !== c.id), recettes: d.recettes.map(r => ({ ...r, étapes: r.étapes.filter(e => e.commandeId !== c.id) })) })) }} />
              </div>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 8, fontSize: 11.5 }}>
                <span style={{ padding: '2px 8px', borderRadius: 10, background: T.surface2, color: T.textMuted }}>📁 {catDe(c).replace('/', ' › ')}</span>
                {(c.tags || []).map(t => <button key={t} onClick={() => setQ(`#${t}`)} style={{ padding: '2px 8px', borderRadius: 10, background: T.surface2, color: T.textMuted, border: 'none', cursor: 'pointer', fontSize: 11.5 }}>#{t}</button>)}
                {u?.n > 0 && <span style={{ padding: '2px 8px', color: T.textMuted }}>copiée {u.n}×</span>}
              </div>
              {c.notes && <p style={{ margin: '0 0 8px', fontSize: 13, color: T.textMuted, lineHeight: 1.45 }}>{c.notes}</p>}
              {ouvertes[c.id] && (
                <div style={{ marginTop: 8, padding: '8px 10px', borderRadius: 10, background: T.bg, fontSize: 13 }}>
                  {décomposer(remplir(c.commande, valeurs)).map((p, k) => <div key={k} style={{ display: 'flex', gap: 8, padding: '3px 0', flexWrap: 'wrap' }}><code style={{ color: T.accent, wordBreak: 'break-all' }}>{p.partie}</code><span style={{ color: T.textMuted }}>{p.sens}</span></div>)}
                  <div style={{ marginTop: 4, color: T.textMuted }}>{NIVEAUX_RISQUE[risque(c.commande).niveau][0]} {risque(c.commande).raison}{doc && <> · <a href={doc} target="_blank" rel="noreferrer" style={{ color: T.accent }}>documentation officielle ↗</a></>}</div>
                </div>
              )}
              {confirmation?.id === c.id && (
                <div style={{ marginTop: 8, padding: '8px 10px', borderRadius: 10, background: '#d3322a1a', border: '1px solid #d33' }}>
                  <p style={{ margin: '0 0 6px', fontSize: 13.5, color: '#d33', fontWeight: 700 }}>🔴 Commande destructrice ({risque(c.commande).raison}) avec le profil « {profil.nom} ». Tape « {profil.nom} » pour la copier :</p>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <input autoFocus value={confirmation.saisie} onChange={e => setConfirmation({ id: c.id, saisie: e.target.value })} aria-label="Confirmation" style={{ ...S.champ, minHeight: 36, fontSize: 14 }} />
                    <button disabled={confirmation.saisie.trim() !== profil.nom} onClick={() => copier(c, true)} style={{ ...S.puce(true), background: '#d33', borderColor: '#d33', opacity: confirmation.saisie.trim() === profil.nom ? 1 : 0.4 }}>Copier</button>
                    <button onClick={() => setConfirmation(null)} style={S.puce(false)}>Annuler</button>
                  </div>
                </div>
              )}
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 8, flexWrap: 'wrap' }}>
                <button onClick={() => setOuvertes(o => ({ ...o, [c.id]: !o[c.id] }))} aria-pressed={!!ouvertes[c.id]} style={petit}>🔍 Comprendre</button>
              </div>
            </div>
          )
        }
        const ligne = c => {
          const vars = variablesDe(c.commande), manquantes = vars.filter(v => !valeurs[v]), ouverte = !!dépliées[c.id], r = NIVEAUX_RISQUE[risque(c.commande).niveau]
          return (
            <div key={c.id} style={{ borderTop: `1px solid ${T.border}`, padding: '10px 0', ...(sélection?.includes(c.id) ? { background: `${T.accent}14` } : {}) }}>
              {/* titre */}
              <div style={{ display: 'flex', alignItems: 'flex-start', gap: 8 }}>
                {sélection && <input type="checkbox" checked={sélection.includes(c.id)} onChange={() => basculerSélection(c.id)} aria-label={`Sélectionner ${c.titre}`} style={{ width: 22, height: 22, accentColor: T.accent, flexShrink: 0 }} />}
                <span title={r[1]} style={{ width: 10, height: 10, borderRadius: 5, background: r[2], flexShrink: 0, marginTop: 6 }} />
                <button onClick={() => setDépliées(d => ({ ...d, [c.id]: !d[c.id] }))} aria-expanded={ouverte} style={{ flex: 1, minWidth: 0, textAlign: 'left', background: 'transparent', border: 'none', color: T.text, cursor: 'pointer', padding: 0, fontFamily: grotesk, fontWeight: 700, fontSize: 14.5, lineHeight: 1.3 }}>
                  {c.épinglée ? '⭐ ' : ''}{c.titre}{(!cat || vue !== 'categories') && <span style={{ color: T.textMuted, fontWeight: 500, fontSize: 12 }}> · {icôneCat(catDe(c))} {catDe(c).replace('/', ' › ')}</span>}
                </button>
                <button onClick={() => setDépliées(d => ({ ...d, [c.id]: !d[c.id] }))} aria-label={ouverte ? 'Moins d\'options' : 'Plus d\'options'} title="Détails, modifier, supprimer" style={{ border: 'none', background: 'transparent', color: T.textMuted, fontSize: 16, cursor: 'pointer', padding: '0 4px', flexShrink: 0 }}>{ouverte ? '▴' : '⋯'}</button>
              </div>
              {/* commande remplie */}
              <CommandeColoree code={remplir(c.commande, valeurs)} style={{ margin: '6px 0 0 18px' }} />
              {/* champs des variables */}
              {vars.length > 0 && (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 150px), 1fr))', gap: 6, margin: '6px 0 0 18px' }}>
                  {vars.map(v => (
                    <label key={v} style={{ fontSize: 11.5, color: valeurs[v] ? T.textMuted : '#b07400' }}>&lt;{v}&gt;
                      <span style={{ display: 'flex', gap: 4, marginTop: 2 }}>
                        <input value={valeurs[v] || ''} onChange={e => setLocales(l => ({ ...l, [v]: e.target.value }))} placeholder={v} aria-label={`Valeur de ${v}`} style={{ ...S.champ, minHeight: 32, fontSize: 13, padding: '3px 8px' }} />
                        {locales[v] !== undefined && locales[v] !== (profil.valeurs[v] || '') && <button onClick={() => { majProfil(profil.id, { valeurs: { ...profil.valeurs, [v]: locales[v] } }); setLocales(l => { const x = { ...l }; delete x[v]; return x }) }} title={`Enregistrer dans le profil ${profil.nom}`} aria-label={`Enregistrer ${v} dans le profil`} style={{ minWidth: 32, borderRadius: 8, border: `1px solid ${T.border}`, background: T.surface, cursor: 'pointer' }}>💾</button>}
                      </span>
                    </label>
                  ))}
                </div>
              )}
              {/* action */}
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, margin: '8px 0 0 18px' }}>
                <span style={{ flex: 1, fontSize: 12, color: manquantes.length ? '#b07400' : '#2e9e6b' }}>{manquantes.length ? `${manquantes.length} variable(s) à remplir` : '✓ Prête à lancer'}</span>
                <button onClick={() => copier(c)} aria-label={`Copier ${c.titre}`} title={manquantes.length ? `Variables encore vides : ${manquantes.join(', ')}` : 'Copier la commande'} style={{ ...S.puce(true), minHeight: 36, padding: '0 14px', fontSize: 13, ...(copiée === c.id ? { background: '#2e9e6b', borderColor: '#2e9e6b' } : {}) }}>{copiée === c.id ? '✓ Copiée' : '📋 Copier'}</button>
              </div>
              {ouverte && détail(c)}
            </div>
          )
        }
        if (!cat) return <div key="tout" style={{ ...S.carte, padding: '4px 12px' }}>{cmds.map(ligne)}</div>
        const sous = [...cmds.reduce((m, c) => { const k = découperCat(catDe(c))[1]; if (!m.has(k)) m.set(k, []); m.get(k).push(c); return m }, new Map())].sort((a, b) => (a[0] === '') - (b[0] === '') || a[0].localeCompare(b[0]))
        return (
          <details key={cat} open={groupes.length <= 2 || !!catChoisie} style={{ ...S.carte, padding: '4px 12px' }}>
            <summary style={{ cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 8, minHeight: 44, listStyle: 'none' }}>
              <span style={{ fontSize: 18 }}>{icôneCat(cat)}</span>
              <span style={{ fontFamily: grotesk, fontWeight: 800, fontSize: 15, flex: 1 }}>{cat}</span>
              <span style={{ fontSize: 12, color: T.textMuted, padding: '2px 8px', borderRadius: 999, background: T.surface2 }}>{cmds.length}</span>
            </summary>
            {sous.map(([sc, liste2]) => (
              <div key={sc || '-'}>
                {(sous.length > 1 || sc) && <div style={{ fontSize: 11.5, fontFamily: grotesk, fontWeight: 800, letterSpacing: '.06em', textTransform: 'uppercase', color: T.textMuted, padding: '8px 0 4px' }}>› {sc || 'Général'} · {liste2.length}</div>}
                {liste2.map(ligne)}
              </div>
            ))}
          </details>
        )
      })}
      {vue === 'favoris' && liste.length === 0 && <div style={{ ...S.carte, fontSize: 14, color: T.textMuted }}>Touche ⭐ sur une commande pour l'épingler ici ; celles que tu copies souvent apparaissent aussi automatiquement (compteur propre à cet appareil).</div>}
    </>
  )
}

function Formulaire({ T, S, f, setF, data, enregistrer, ranger }) {
  const [nouvelle, setNouvelle] = useState(null)   // { niveau: 'principale' | 'sous', texte }
  const cmd = f.commande.trim()
  const v = variabiliser(f.commande), secrets = trouverSecrets(f.commande), doublon = cmd ? doublonDe(data.commandes, f.commande, f.id) : null
  const auto = cmd ? titreAuto(f.commande) : ''
  const [autoP, autoS] = découperCat(cmd ? catégorieAuto(f.commande) : '')
  const principale = f.catChoisie ? f.principale : autoP, sous = f.catChoisie ? f.sous : autoS
  // catégories proposées : base + celles déjà utilisées + suggestion automatique + choix courant
  const existantes = [...new Set(data.commandes.map(c => catDe(c).split('/')[0]))]
  const principales = [...new Set([...(principale ? [principale] : []), ...CATÉGORIES_BASE, ...existantes])]
  const sousDispo = principale ? [...new Set([...(sous ? [sous] : []), ...data.commandes.map(catDe).filter(c => c.split('/')[0] === principale).map(c => découperCat(c)[1]).filter(Boolean), ...(SOUS_SUGGÉRÉES[principale] || [])])] : []
  const choisir = (p, sc) => setF(x => ({ ...x, catChoisie: true, principale: p, sous: sc }))
  const finale = principale ? (sous ? `${principale}/${sous}` : principale) : ''
  const lab = { ...S.étiquette, display: 'block', margin: '0 0 6px' }
  const puce = actif => ({ minHeight: 32, padding: '0 10px', borderRadius: 16, border: `1px solid ${actif ? T.accent : T.border}`, background: actif ? T.accent : T.surface, color: actif ? T.accentText : T.text, fontFamily: grotesk, fontWeight: 700, fontSize: 12.5, cursor: 'pointer', whiteSpace: 'nowrap' })
  const bloc = { padding: '12px 0', borderTop: `1px solid ${T.border}` }
  const valider = () => {
    const t = nouvelle?.texte.trim().replace(/\//g, '-')
    if (t) { if (nouvelle.niveau === 'principale') choisir(t, ''); else choisir(principale || 'Divers', t) }
    setNouvelle(null)
  }
  return (
    <div style={{ ...S.carte, borderColor: T.accent, padding: '14px 14px 6px' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
        <p style={{ fontFamily: grotesk, fontWeight: 800, fontSize: 16, margin: 0 }}>{f.id ? '✏️ Modifier la commande' : '＋ Nouvelle commande'}</p>
        <button onClick={() => setF(null)} aria-label="Fermer" style={{ border: 'none', background: 'transparent', color: T.textMuted, fontSize: 18, cursor: 'pointer' }}>✕</button>
      </div>

      {/* 1. la commande */}
      <div style={{ paddingBottom: 12 }}>
        <label style={lab} htmlFor="coffre-commande">1 · Commande</label>
        <textarea id="coffre-commande" value={f.commande} onChange={e => setF(x => ({ ...x, commande: e.target.value }))} rows={3} spellCheck={false} placeholder="Colle une commande, même avec de vraies valeurs : l'outil proposera de les transformer en variables." aria-label="Commande" style={{ ...S.champ, resize: 'vertical', fontSize: 14 }} />
        {cmd && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 8 }}>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center', fontSize: 12.5 }}><Risque cmd={f.commande} /><span style={{ color: T.textMuted }}>{risque(f.commande).raison}</span></div>
            {secrets.length > 0 && <div style={{ padding: '8px 10px', borderRadius: 10, background: '#d3322a1a', fontSize: 13 }}>🙈 Secret détecté ({secrets.join(', ')}) : il sera remplacé par une variable à l'enregistrement. <button onClick={() => setF(x => ({ ...x, commande: masquerSecrets(x.commande) }))} style={{ ...puce(false), minHeight: 28 }}>Masquer maintenant</button></div>}
            {v.remplacements.length > 0 && (
              <div style={{ padding: '8px 10px', borderRadius: 10, background: `${T.accent}18`, fontSize: 13, lineHeight: 1.6 }}>
                ✨ <strong>Rendre réutilisable</strong> :<br />{v.remplacements.map(r => <span key={r.variable} style={{ display: 'inline-block', marginRight: 10 }}><code>{r.valeur.length > 32 ? `${r.valeur.slice(0, 32)}…` : r.valeur}</code> → <code>&lt;{r.variable}&gt;</code></span>)}
                <div style={{ marginTop: 6 }}><button onClick={() => { setF(x => ({ ...x, commande: v.commande })); ranger(v.remplacements.map(r => [r.variable, r.valeur])) }} style={puce(true)}>Appliquer (valeurs rangées dans le profil)</button></div>
              </div>
            )}
            {doublon && <div style={{ fontSize: 13, color: '#b07400' }}>⚠️ Cette commande existe déjà : « {doublon.titre} ».</div>}
          </div>
        )}
      </div>

      {/* 2. la catégorie */}
      <div style={bloc}>
        <span style={lab}>2 · Catégorie {finale && <span style={{ textTransform: 'none', letterSpacing: 0, color: T.accent }}>→ {icôneCat(finale)} {finale.replace('/', ' › ')}</span>}</span>
        {!f.catChoisie && cmd && <p style={{ margin: '0 0 6px', fontSize: 12.5, color: T.textMuted }}>Suggestion automatique (touche une autre catégorie pour changer).</p>}
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }} role="radiogroup" aria-label="Catégorie">
          {principales.map(p => <button key={p} role="radio" aria-checked={principale === p} onClick={() => choisir(p, p === principale ? sous : '')} style={puce(principale === p)}>{icôneCat(p)} {p}</button>)}
          <button onClick={() => setNouvelle({ niveau: 'principale', texte: '' })} style={{ ...puce(false), borderStyle: 'dashed' }}>＋ Nouvelle</button>
        </div>
        {principale && (
          <div style={{ marginTop: 10 }}>
            <span style={{ fontSize: 12, color: T.textMuted, display: 'block', marginBottom: 4 }}>Sous-catégorie de {principale} (facultatif)</span>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }} role="radiogroup" aria-label="Sous-catégorie">
              <button role="radio" aria-checked={!sous} onClick={() => choisir(principale, '')} style={{ ...puce(!sous), minHeight: 28, fontSize: 12 }}>Aucune</button>
              {sousDispo.slice(0, 16).map(sc => <button key={sc} role="radio" aria-checked={sous === sc} onClick={() => choisir(principale, sc)} style={{ ...puce(sous === sc), minHeight: 28, fontSize: 12 }}>{sc}</button>)}
              <button onClick={() => setNouvelle({ niveau: 'sous', texte: '' })} style={{ ...puce(false), minHeight: 28, fontSize: 12, borderStyle: 'dashed' }}>＋ Autre</button>
            </div>
          </div>
        )}
        {nouvelle && (
          <div style={{ display: 'flex', gap: 6, marginTop: 8 }}>
            <input autoFocus value={nouvelle.texte} onChange={e => setNouvelle(n => ({ ...n, texte: e.target.value }))} onKeyDown={e => { if (e.key === 'Enter') valider() }} placeholder={nouvelle.niveau === 'principale' ? 'Nom de la catégorie (ex. Incidents, Projet X)' : `Sous-catégorie de ${principale}`} aria-label="Nouvelle catégorie" style={{ ...S.champ, minHeight: 36, fontSize: 14, fontFamily: 'inherit' }} />
            <button onClick={valider} style={puce(true)}>OK</button>
          </div>
        )}
      </div>

      {/* 3. titre, étiquettes, note */}
      <div style={bloc}>
        <span style={lab}>3 · Description</span>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 220px), 1fr))', gap: 8 }}>
          <label style={{ fontSize: 12, color: T.textMuted }}>Titre
            <input value={f.titre} onChange={e => setF(x => ({ ...x, titre: e.target.value }))} placeholder={auto || 'ex. Session SSM sur une instance'} aria-label="Titre" style={{ ...S.champ, fontFamily: 'inherit', marginTop: 3, fontSize: 14 }} />
          </label>
          <label style={{ fontSize: 12, color: T.textMuted }}>Étiquettes (séparées par des virgules)
            <input value={f.tags} onChange={e => setF(x => ({ ...x, tags: e.target.value }))} placeholder="incident, quotidien" aria-label="Étiquettes" style={{ ...S.champ, fontFamily: 'inherit', marginTop: 3, fontSize: 14 }} />
          </label>
        </div>
        <label style={{ fontSize: 12, color: T.textMuted, display: 'block', marginTop: 8 }}>Note (facultatif)
          <textarea value={f.notes} onChange={e => setF(x => ({ ...x, notes: e.target.value }))} rows={2} placeholder="Quand l'utiliser, ce qu'il faut regarder dans le résultat…" aria-label="Notes" style={{ ...S.champ, fontFamily: 'inherit', resize: 'vertical', marginTop: 3, fontSize: 14 }} />
        </label>
        {!f.titre.trim() && auto && <p style={{ margin: '6px 0 0', fontSize: 12, color: T.textMuted }}>Sans titre, la commande s'appellera « {auto} ».</p>}
      </div>

      <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', padding: '12px 0 8px', borderTop: `1px solid ${T.border}`, position: 'sticky', bottom: 0, background: T.surface }}>
        <button onClick={() => setF(null)} style={S.puce(false)}>Annuler</button>
        <button onClick={() => enregistrer({ ...f, catégorie: finale })} disabled={!cmd} style={{ ...S.puce(true), opacity: cmd ? 1 : 0.5 }}>💾 Enregistrer{finale ? ` dans ${finale.split('/').pop()}` : ''}</button>
      </div>
    </div>
  )
}

function Importer({ T, S, data, setData, ranger, fermer, annoncer }) {
  const [texte, setTexte] = useState('')
  const [choix, setChoix] = useState({})   // index → coché (par défaut : tout sauf « Divers »)
  let json = null
  try { const o = JSON.parse(texte); if (Array.isArray(o?.commandes)) json = o } catch { /* historique */ }
  const lignes = json ? [] : lireHistorique(texte)
  const coché = (x, k) => choix[k] ?? x.catégorie !== 'Divers'
  const choisies = lignes.filter((x, k) => coché(x, k))
  const importer = () => {
    if (json) { const r = ajouterCommandes({ ...data, recettes: [...data.recettes, ...(json.recettes || []).filter(x => !data.recettes.some(y => y.id === x.id))] }, json.commandes); setData(r.data); annoncer(`📥 ${r.ajoutées} commande(s) importée(s), ${r.existantes} déjà présente(s).`); fermer(); return }
    const r = ajouterCommandes(data, choisies.map(x => ({ commande: x.variabilisée.commande, titre: x.titre, catégorie: x.catégorie, tags: ['historique'] })))
    setData(r.data); ranger(choisies.flatMap(x => x.variabilisée.remplacements.map(p => [p.variable.replace(/-\d+$/, ''), p.valeur])))
    annoncer(`📥 ${r.ajoutées} commande(s) importée(s)${r.existantes ? `, ${r.existantes} déjà présente(s)` : ''} ; les valeurs trouvées sont rangées dans le profil actif.`); fermer()
  }
  const basculer = (x, k) => setChoix(c => ({ ...c, [k]: !coché(x, k) }))
  return (
    <div style={{ ...S.carte, borderColor: T.accent }}>
      <p style={S.étiquette}>📥 Importer ton historique de terminal (ou une sauvegarde JSON)</p>
      <p style={{ fontSize: 13, color: T.textMuted, margin: '0 0 6px', lineHeight: 1.5 }}>Dans ton terminal : <code>history &gt; historique.txt</code> (bash) ou <code>fc -ln 1 &gt; historique.txt</code> (zsh), puis colle le contenu ici ou ouvre le fichier. Les commandes sont dédoublonnées, classées, les valeurs deviennent des variables et les secrets sont masqués.</p>
      <div style={{ display: 'flex', gap: 6, marginBottom: 6 }}><label style={{ ...S.puce(false), display: 'inline-flex', alignItems: 'center', minHeight: 34, fontSize: 12.5 }}>📂 Ouvrir un fichier<input type="file" accept=".txt,.json,.sh,*" onChange={async e => { const f = e.target.files[0]; if (f) setTexte(await f.text()); e.target.value = '' }} style={{ display: 'none' }} /></label></div>
      <textarea value={texte} onChange={e => { setTexte(e.target.value); setChoix({}) }} rows={5} spellCheck={false} aria-label="Historique à importer" placeholder={'  501  aws ec2 describe-instances --instance-ids i-0a1b2c3d4e5f60001 --profile prod\n  502  kubectl logs deploy/api -n boutique --since=15m'} style={{ ...S.champ, resize: 'vertical', fontSize: 12.5 }} />
      {json && <p style={{ fontSize: 13.5 }}>Sauvegarde reconnue : {json.commandes.length} commande(s), {(json.recettes || []).length} recette(s).</p>}
      {lignes.length > 0 && (
        <div style={{ marginTop: 8, maxHeight: 380, overflowY: 'auto' }}>
          {lignes.map((x, k) => (
            <label key={x.forme} style={{ display: 'flex', gap: 8, padding: '6px 0', borderBottom: `1px dashed ${T.border}`, alignItems: 'flex-start', cursor: 'pointer' }}>
              <input type="checkbox" checked={coché(x, k)} onChange={() => basculer(x, k)} style={{ width: 20, height: 20, marginTop: 2, accentColor: T.accent }} />
              <div style={{ minWidth: 0, flex: 1 }}>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center', fontSize: 13 }}><strong style={{ fontFamily: grotesk }}>{x.titre}</strong><Risque cmd={x.forme} petit /><span style={{ color: T.textMuted }}>📁 {x.catégorie} · {x.nb}×</span>{x.secrets.length > 0 && <span style={{ color: '#d33' }}>🙈 secret masqué</span>}</div>
                <CommandeColoree code={x.variabilisée.commande} taille={12} style={{ marginTop: 4 }} />
              </div>
            </label>
          ))}
        </div>
      )}
      <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
        <button onClick={fermer} style={S.puce(false)}>Annuler</button>
        <button onClick={importer} disabled={!json && !choisies.length} style={S.puce(true)}>{json ? 'Importer la sauvegarde' : `Importer ${choisies.length} commande(s)`}</button>
      </div>
    </div>
  )
}

function Recettes({ T, S, data, setData, valeurs, profil, copierTexte }) {
  const [copiée, setCopiée] = useState(null)
  if (!data.recettes.length) return <div style={{ ...S.carte, fontSize: 14, lineHeight: 1.6 }}>🧩 Une recette enchaîne plusieurs commandes dans l'ordre (diagnostic, déploiement…). Crée-en une avec « ☑️ Sélectionner » dans la liste, ou ajoute une fiche depuis l'onglet 🚑 Incidents AWS. Elle se copie ou se télécharge en script bash prêt à lancer.</div>
  const maj = (id, f) => setData(d => ({ ...d, recettes: d.recettes.map(r => (r.id === id ? f(r) : r)) }))
  return data.recettes.map(r => {
    const étapes = r.étapes.map(e => ({ ...e, c: data.commandes.find(c => c.id === e.commandeId) })).filter(e => e.c)
    const script = versScript(étapes.map(e => ({ ...e.c, note: e.note })), profil.valeurs, r.titre)
    return (
      <div key={r.id} style={S.carte}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 6 }}>
          <strong style={{ flex: 1, fontFamily: grotesk, fontSize: 16 }}>🧩 {r.titre}</strong>
          <BoutonIcone icon="corbeille" title="Supprimer la recette" couleur={T.danger} taille={14} onClick={() => { if (window.confirm(`Supprimer la recette « ${r.titre} » ? (les commandes restent dans le coffre)`)) setData(d => ({ ...d, recettes: d.recettes.filter(x => x.id !== r.id) })) }} />
        </div>
        {r.description && <p style={{ margin: '0 0 8px', fontSize: 13, color: T.textMuted }}>{r.description}</p>}
        <ol style={{ margin: 0, paddingLeft: 0, listStyle: 'none' }}>
          {étapes.map((e, k) => (
            <li key={`${e.commandeId}-${k}`} style={{ padding: '8px 0', borderBottom: `1px dashed ${T.border}` }}>
              <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
                <span style={{ fontFamily: grotesk, fontWeight: 800, color: T.accent }}>{k + 1}.</span><Risque cmd={e.c.commande} petit /><span style={{ fontSize: 14, fontWeight: 600, flex: 1 }}>{e.c.titre}</span>
                <button disabled={k === 0} onClick={() => maj(r.id, x => { const é = [...x.étapes]; [é[k - 1], é[k]] = [é[k], é[k - 1]]; return { ...x, étapes: é } })} aria-label="Monter" style={{ ...S.puce(false), minHeight: 28, padding: '0 8px', opacity: k === 0 ? 0.3 : 1 }}>↑</button>
                <button onClick={() => maj(r.id, x => ({ ...x, étapes: x.étapes.filter((_, j) => j !== k) }))} aria-label="Retirer" style={{ ...S.puce(false), minHeight: 28, padding: '0 8px' }}>✕</button>
              </div>
              {e.note && <div style={{ fontSize: 12.5, color: T.textMuted, margin: '2px 0 0 20px' }}>{e.note}</div>}
              <CommandeColoree code={remplir(e.c.commande, valeurs)} taille={12} style={{ margin: '4px 0 0 20px' }} />
            </li>
          ))}
        </ol>
        <div style={{ display: 'flex', gap: 6, marginTop: 10, flexWrap: 'wrap' }}>
          <button onClick={() => { copierTexte(script); setCopiée(r.id); setTimeout(() => setCopiée(null), 1500) }} style={S.puce(true)}>{copiée === r.id ? '✓ Copié' : '📋 Copier le script'}</button>
          <button onClick={() => télécharger(`${r.titre.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^\w]+/g, '-').toLowerCase()}.sh`, script)} style={S.puce(false)}>⬇️ Télécharger .sh</button>
        </div>
      </div>
    )
  })
}
