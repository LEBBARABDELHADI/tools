// Préparation de certification : un plan qui se recalcule tout seul. On donne la date d'examen et ses créneaux
// par jour de la semaine ; le site répartit le programme officiel (domaines pondérés, entrelacés), ajoute les
// révisions espacées, les examens blancs et leurs rattrapages, et replace automatiquement ce qui n'a pas été fait.
import { useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import Icon from '../components/Icon'
import PanneauSync from '../components/PanneauSync'
import { BoutonIcone } from '../components/UI'
import { grotesk, serif, useTheme, useThemeMode } from '../lib/theme'
import { FOYERS, foyerDeLEspace } from '../lib/foyers'
import { useDonnéesSynchronisées } from '../lib/synchro'
import {
  PROGRAMMES, ICÔNES_TYPE, JOURS, réglagesParDéfaut, compléter, planifier, préparation, trajectoire, ajouterBlanc,
  versIcs, dateConseillée, iso, ajouter, écart, jour, heures,
} from '../lib/certification'

const CLÉ_FOCUS = 'react-blocs-certif-focus'
const COULEURS_DOMAINES = ['#f0a839', '#4a9d94', '#5b8dc9', '#8b7ab8', '#e2574c', '#2e9e6b']
const COULEURS_TYPES = { étude: '#5b8dc9', pratique: '#2e9e6b', révision: '#8b7ab8', blanc: '#e2574c', analyse: '#f0a839', remédiation: '#d97706', final: '#c026d3' }
const NOMS_TYPES = { étude: 'Étude', pratique: 'Pratique', révision: 'Révision', blanc: 'Examen blanc', analyse: 'Analyse', remédiation: 'Rattrapage', final: 'Révision finale' }
const NOTES = [['😣', 'Très difficile'], ['😕', 'Difficile'], ['😐', 'Moyen'], ['🙂', 'Bien'], ['😎', 'Maîtrisé']]
const ÉTATS = { ok: ['✅', 'Dans les temps', '#2e9e6b'], juste: ['⚠️', 'Serré', '#c98a00'], retard: ['🔴', 'En retard', '#e2574c'] }

const compléterDonnées = d => ({ actif: d?.actif && PROGRAMMES[d.actif] ? d.actif : 'aws-dop', certs: d?.certs && typeof d.certs === 'object' ? d.certs : {} })
const lireFocus = () => { try { return JSON.parse(localStorage.getItem(CLÉ_FOCUS) || 'null') } catch { return null } }
const dateLongue = k => jour(k).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })
const dateCourte = k => jour(k).toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' })
const couleurDomaine = (prog, id) => COULEURS_DOMAINES[Math.max(0, prog.domaines.findIndex(d => d.id === id)) % COULEURS_DOMAINES.length]
const nomDomaine = (prog, id) => prog.domaines.find(d => d.id === id)?.nom

export default function PreparationCertification() {
  const { espace } = useParams()
  const foyer = FOYERS[foyerDeLEspace(espace)]
  const T = useTheme()
  const { mode, basculer } = useThemeMode()
  const config = useMemo(() => ({ id: espace, stockage: `react-blocs-certification-${espace}`, chemin: `react-blocks/src/data/certification-${espace}.json`, données: {} }), [espace])
  const { data, setData, token, statut, erreur, connecter, déconnecter } = useDonnéesSynchronisées(config, compléterDonnées)
  // « aujourd'hui » relu chaque minute (le plan bascule tout seul à minuit)
  const [maintenant, setMaintenant] = useState(() => new Date())
  useEffect(() => { const t = setInterval(() => setMaintenant(new Date()), 60000); return () => clearInterval(t) }, [])
  const auj = iso(maintenant)
  const [focus, setFocusÉtat] = useState(lireFocus)
  const setFocus = f => { setFocusÉtat(f); try { if (f) localStorage.setItem(CLÉ_FOCUS, JSON.stringify(f)); else localStorage.removeItem(CLÉ_FOCUS) } catch { /* stockage indisponible */ } }
  const [sélection, setSélection] = useState(auj)
  const [onglet, setOnglet] = useState('plan')
  const [message, setMessage] = useState('')
  const afficher = t => { setMessage(t); setTimeout(() => setMessage(m => (m === t ? '' : m)), 3500) }

  const brut = data.certs[data.actif]
  const r = useMemo(() => (brut ? compléter(brut, jour(auj)) : null), [brut, auj])
  const plan = useMemo(() => (r ? planifier(r, jour(auj)) : null), [r, auj])
  const prép = useMemo(() => (r && plan ? préparation(r, plan) : null), [r, plan])
  const traj = useMemo(() => (r && plan ? trajectoire(r, plan, jour(auj)) : null), [r, plan, auj])
  const modifier = fn => setData(d => ({ ...d, certs: { ...d.certs, [d.actif]: fn(compléter(d.certs[d.actif], jour(auj))) } }))
  const démarrer = réglages => setData(d => ({ ...d, actif: réglages.cert, certs: { ...d.certs, [réglages.cert]: réglages } }))
  const changerCert = c => setData(d => ({ ...d, actif: c }))

  const S = {
    carte: { background: T.surface, border: `1px solid ${T.border}`, borderRadius: 16, padding: 16, marginBottom: 14 },
    bouton: (plein = false, couleur) => ({ minHeight: 42, padding: '0 14px', borderRadius: 12, border: `1px solid ${plein ? couleur || T.accent : T.border}`, background: plein ? couleur || T.accent : T.surface, color: plein ? (couleur ? '#fff' : T.accentText) : T.text, fontFamily: grotesk, fontWeight: 800, fontSize: 13.5, cursor: 'pointer' }),
    petit: { minHeight: 34, minWidth: 34, padding: '0 10px', borderRadius: 10, border: `1px solid ${T.border}`, background: T.surface, color: T.text, fontFamily: grotesk, fontWeight: 700, fontSize: 13, cursor: 'pointer' },
    étiquette: { fontFamily: grotesk, fontSize: 11, fontWeight: 800, letterSpacing: '.1em', textTransform: 'uppercase', color: T.textMuted, margin: '0 0 8px' },
    champ: { minHeight: 40, padding: '6px 10px', borderRadius: 10, border: `1px solid ${T.border}`, background: T.bg, color: T.text, fontSize: 15, fontFamily: grotesk, boxSizing: 'border-box' },
    puce: actif => ({ minHeight: 36, padding: '0 12px', borderRadius: 18, border: `1px solid ${actif ? T.accent : T.border}`, background: actif ? T.accent : T.surface, color: actif ? T.accentText : T.text, fontFamily: grotesk, fontWeight: 700, fontSize: 13, cursor: 'pointer', whiteSpace: 'nowrap' }),
  }
  const autre = espace.endsWith('pro') ? espace.replace(/pro$/, 'perso') : espace.replace(/perso$/, 'pro')

  return (
    <div style={{ background: T.bg, minHeight: '100dvh', color: T.text, padding: 'max(18px, env(safe-area-inset-top)) 16px 70px', overflowWrap: 'anywhere' }}>
      <div style={{ maxWidth: 900, margin: '0 auto' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 10 }}>
          <Link to={foyer.accueil} style={{ display: 'flex', alignItems: 'center', gap: 6, color: T.textMuted, fontSize: 13, fontFamily: grotesk, minHeight: 36, textDecoration: 'none' }}><Icon nom="fleche" taille={13} style={{ transform: 'rotate(180deg)' }} /> Accueil</Link>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <div style={{ display: 'flex', background: T.surface, border: `1px solid ${T.border}`, borderRadius: 9, padding: 3 }}>
              {[espace.endsWith('pro') ? autre : espace, espace.endsWith('pro') ? espace : autre].map(e => (
                <Link key={e} to={`/certification/${e}`} style={{ fontSize: 12, fontFamily: grotesk, fontWeight: 600, padding: '7px 12px', borderRadius: 6, textDecoration: 'none', background: e === espace ? T.accent : 'transparent', color: e === espace ? T.accentText : T.textMuted }}>{e.endsWith('pro') ? 'Pro' : 'Perso'}</Link>
              ))}
            </div>
            <BoutonIcone icon={mode === 'sombre' ? 'soleil' : 'lune'} title={mode === 'sombre' ? 'Thème clair' : 'Thème sombre'} onClick={basculer} />
          </div>
        </div>
        <h1 style={{ fontFamily: serif, fontStyle: 'italic', fontWeight: 500, fontSize: 'clamp(26px, 6vw, 36px)', margin: '0 0 4px', lineHeight: 1.1 }}>🎓 Préparation certification</h1>
        <p style={{ color: T.textMuted, fontSize: 14, margin: '0 0 12px', lineHeight: 1.5 }}>Un plan qui se recalcule seul : tâche manquée, jour sans dispo ou examen blanc raté, tout est replacé avant la date d'examen.</p>
        <PanneauSync statut={statut} erreur={erreur} token={token} connecter={connecter} déconnecter={déconnecter} nomFichier={`certification-${espace}.json`} marginBottom="12px" />

        <div role="tablist" aria-label="Certification" style={{ display: 'flex', gap: 6, overflowX: 'auto', paddingBottom: 4, marginBottom: 12 }}>
          {Object.entries(PROGRAMMES).map(([id, p]) => (
            <button key={id} role="tab" aria-selected={data.actif === id} onClick={() => changerCert(id)} style={S.puce(data.actif === id)}>{p.icône} {p.court}{data.certs[id] ? '' : ' ·  nouveau'}</button>
          ))}
        </div>

        {!r ? <Démarrage key={data.actif} T={T} S={S} cert={data.actif} auj={auj} onValider={démarrer} /> : (
          <>
            <EnTête T={T} S={S} r={r} plan={plan} prép={prép} traj={traj} auj={auj} />
            <div role="tablist" aria-label="Vue" style={{ display: 'flex', gap: 6, overflowX: 'auto', paddingBottom: 4, marginBottom: 12, position: 'sticky', top: 0, zIndex: 5, background: T.bg, paddingTop: 6 }}>
              {[['plan', '📅 Plan'], ['domaines', '🎯 Domaines'], ['blancs', '📝 Examens blancs'], ['réglages', '⚙️ Réglages']].map(([id, nom]) => (
                <button key={id} role="tab" aria-selected={onglet === id} onClick={() => setOnglet(id)} style={S.puce(onglet === id)}>{nom}</button>
              ))}
            </div>
            {onglet === 'plan' && (
              <>
                <Aujourdhui T={T} S={S} r={r} plan={plan} auj={auj} modifier={modifier} focus={focus} setFocus={setFocus} afficher={afficher} />
                <Calendrier T={T} S={S} r={r} plan={plan} auj={auj} sélection={sélection} setSélection={setSélection} modifier={modifier} />
                <Ruban T={T} S={S} r={r} plan={plan} auj={auj} onChoisir={k => { setSélection(k); document.getElementById('calendrier')?.scrollIntoView({ behavior: 'smooth', block: 'start' }) }} />
                <Activité T={T} S={S} r={r} auj={auj} />
              </>
            )}
            {onglet === 'domaines' && <Domaines T={T} S={S} r={r} prép={prép} modifier={modifier} />}
            {onglet === 'blancs' && <Blancs T={T} S={S} r={r} plan={plan} prép={prép} auj={auj} modifier={modifier} afficher={afficher} />}
            {onglet === 'réglages' && <Réglages T={T} S={S} r={r} plan={plan} auj={auj} modifier={modifier} afficher={afficher}
              onRecommencer={() => { if (window.confirm(`Effacer la préparation ${plan.prog.court} (progression, examens blancs) ?`)) setData(d => { const certs = { ...d.certs }; delete certs[d.actif]; return { ...d, certs } }) }} />}
          </>
        )}
      </div>
      {message && <div role="status" style={{ position: 'fixed', left: '50%', bottom: 'max(18px, env(safe-area-inset-bottom))', transform: 'translateX(-50%)', background: T.text, color: T.bg, padding: '10px 16px', borderRadius: 12, fontFamily: grotesk, fontWeight: 700, fontSize: 14, zIndex: 50, maxWidth: 'calc(100vw - 32px)' }}>{message}</div>}
    </div>
  )
}

// ---------- premier lancement ----------
function Démarrage({ T, S, cert, auj, onValider }) {
  const prog = PROGRAMMES[cert]
  const [r, setR] = useState(() => { const d = réglagesParDéfaut(jour(auj), cert); return { ...d, examen: dateConseillée(d, jour(auj)) } })
  const plan = useMemo(() => planifier(r, jour(auj)), [r, auj])
  const total = plan.stats.resteMin
  return (
    <div style={S.carte}>
      <p style={S.étiquette}>Nouveau plan</p>
      <h2 style={{ fontFamily: grotesk, fontSize: 19, margin: '0 0 4px' }}>{prog.icône} {prog.nom}</h2>
      <p style={{ color: T.textMuted, fontSize: 13.5, margin: '0 0 14px', lineHeight: 1.5 }}>
        Examen : {prog.examen.questions} questions, {heures(prog.examen.minutes)}, réussite {prog.examen.réussite}. Programme : {prog.domaines.length} domaines, environ {heures(total)} de travail (révisions et examens blancs compris).{' '}
        <a href={prog.site} target="_blank" rel="noreferrer" style={{ color: T.accent }}>Guide officiel ↗</a>
      </p>
      <Disponibilités T={T} S={S} dispo={r.dispo} onChange={dispo => setR(x => ({ ...x, dispo }))} />
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'end', margin: '14px 0' }}>
        <label style={{ fontSize: 13, color: T.textMuted, fontFamily: grotesk, display: 'grid', gap: 4 }}>Date d'examen
          <input type="date" value={r.examen} min={iso(ajouter(jour(auj), 7))} onChange={e => e.target.value && setR(x => ({ ...x, examen: e.target.value }))} style={S.champ} />
        </label>
        <button onClick={() => setR(x => ({ ...x, examen: dateConseillée(x, jour(auj)) }))} style={S.bouton()}>📅 Date conseillée</button>
      </div>
      <Bilan T={T} plan={plan} r={r} auj={auj} />
      <button onClick={() => onValider({ ...r, début: auj })} style={{ ...S.bouton(true), width: '100%', marginTop: 12, minHeight: 48, fontSize: 15 }}>Générer mon plan</button>
    </div>
  )
}

function Bilan({ T, plan, r, auj }) {
  const t = trajectoire(r, plan, jour(auj))
  const [ic, nom, c] = ÉTATS[t.état]
  return (
    <div style={{ background: `${c}18`, border: `1px solid ${c}55`, borderRadius: 12, padding: '10px 12px', fontSize: 13.5, lineHeight: 1.5 }}>
      <b style={{ fontFamily: grotesk }}>{ic} {nom}</b> · {écart(jour(auj), r.examen)} jours, {heures(r.dispo.reduce((s, x) => s + x, 0))} par semaine
      {t.conseils.map(x => <div key={x} style={{ color: T.textMuted, marginTop: 4 }}>{x}</div>)}
    </div>
  )
}

function Disponibilités({ T, S, dispo, onChange }) {
  const ordre = [1, 2, 3, 4, 5, 6, 0]
  const valeurs = [0, 15, 30, 45, 60, 90, 120, 180, 240]
  return (
    <div>
      <p style={S.étiquette}>Temps disponible par jour</p>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, minmax(0, 1fr))', gap: 4 }}>
        {ordre.map(j => (
          <label key={j} style={{ display: 'grid', gap: 4, textAlign: 'center', fontFamily: grotesk, fontSize: 12, fontWeight: 700, color: T.textMuted }}>
            {JOURS[j]}
            <select aria-label={`Minutes le ${JOURS[j]}`} value={dispo[j]} onChange={e => onChange(dispo.map((x, i) => (i === j ? Number(e.target.value) : x)))}
              style={{ ...S.champ, padding: '4px 0', fontSize: 13, textAlign: 'center', width: '100%', background: dispo[j] ? `${T.accent}22` : T.bg }}>
              {[...new Set([...valeurs, dispo[j]])].sort((a, b) => a - b).map(v => <option key={v} value={v}>{v ? (v < 60 ? `${v}′` : v % 60 === 30 ? `${Math.floor(v / 60)}h½` : v % 60 ? `${v}′` : `${v / 60}h`) : '—'}</option>)}
            </select>
          </label>
        ))}
      </div>
    </div>
  )
}

// ---------- en-tête : compte à rebours, préparation, trajectoire ----------
function Anneau({ valeur, couleur, T, taille = 92, épaisseur = 9, children }) {
  const rayon = (taille - épaisseur) / 2, c = 2 * Math.PI * rayon
  return (
    <div style={{ position: 'relative', width: taille, height: taille, flex: 'none' }}>
      <svg width={taille} height={taille} style={{ transform: 'rotate(-90deg)' }} aria-hidden="true">
        <circle cx={taille / 2} cy={taille / 2} r={rayon} fill="none" stroke={T.surface2} strokeWidth={épaisseur} />
        <circle cx={taille / 2} cy={taille / 2} r={rayon} fill="none" stroke={couleur} strokeWidth={épaisseur} strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - Math.max(0, Math.min(1, valeur)))} />
      </svg>
      <div style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', textAlign: 'center' }}>{children}</div>
    </div>
  )
}

function EnTête({ T, S, r, plan, prép, traj, auj }) {
  const j = écart(jour(auj), r.examen)
  const total = plan.stats.faitMin + plan.stats.resteMin
  const [ic, nom, c] = ÉTATS[traj.état]
  const prochainBlanc = Object.values(plan.jours).find(x => x.date >= auj && x.tâches.some(t => t.type === 'blanc' && !t.fait))
  const couleurPrép = prép.global >= 75 ? '#2e9e6b' : prép.global >= 50 ? '#c98a00' : '#e2574c'
  return (
    <div style={{ ...S.carte, padding: 14 }}>
      <div style={{ display: 'flex', gap: 14, alignItems: 'center', flexWrap: 'wrap' }}>
        <div style={{ minWidth: 96 }}>
          <div style={{ fontFamily: grotesk, fontWeight: 800, fontSize: 40, lineHeight: 1, color: j <= 7 ? '#e2574c' : T.text }}>{j > 0 ? `J-${j}` : j === 0 ? 'Jour J' : 'Passé'}</div>
          <div style={{ fontSize: 12.5, color: T.textMuted, marginTop: 4 }}>🎯 {plan.prog.code}<br />{dateCourte(r.examen)}</div>
        </div>
        <Anneau T={T} valeur={prép.global / 100} couleur={couleurPrép}><div><div style={{ fontFamily: grotesk, fontWeight: 800, fontSize: 22 }}>{prép.global}%</div><div style={{ fontSize: 10.5, color: T.textMuted }}>prêt</div></div></Anneau>
        <div style={{ flex: '1 1 200px', minWidth: 0 }}>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '4px 10px', borderRadius: 20, background: `${c}20`, color: c, fontFamily: grotesk, fontWeight: 800, fontSize: 13 }}>{ic} {nom}</div>
          <div style={{ height: 8, borderRadius: 4, background: T.surface2, margin: '10px 0 4px', overflow: 'hidden' }} role="progressbar" aria-label="Avancement du plan" aria-valuenow={plan.stats.faitMin} aria-valuemax={total}>
            <div style={{ width: `${(plan.stats.faitMin / Math.max(1, total)) * 100}%`, height: '100%', background: '#2e9e6b' }} />
          </div>
          <div style={{ fontSize: 12.5, color: T.textMuted }}>{heures(plan.stats.faitMin)} faites sur {heures(total)} · reste {heures(plan.stats.resteMin)}</div>
          {prochainBlanc && <div style={{ fontSize: 12.5, color: T.textMuted, marginTop: 2 }}>📝 Prochain examen blanc : {dateCourte(prochainBlanc.date)}</div>}
          {prép.faible && <div style={{ fontSize: 12.5, color: T.textMuted, marginTop: 2 }}>🩹 Point faible : <b style={{ color: T.text }}>{prép.faible.nom}</b> ({prép.faible.score} %)</div>}
        </div>
      </div>
      <div style={{ marginTop: 12, display: 'grid', gap: 6 }}>
        {traj.conseils.filter(x => !x.startsWith('Aucun jour')).map(x => <div key={x} style={{ fontSize: 13.5, lineHeight: 1.45, padding: '8px 10px', borderRadius: 10, background: T.surface2 }}>💡 {x}</div>)}
        {plan.débordement.length > 0 && <div style={{ fontSize: 13, color: '#e2574c' }}>Non placées : {plan.débordement.slice(0, 3).map(x => x.titre).join(' · ')}{plan.débordement.length > 3 ? ` et ${plan.débordement.length - 3} autre(s)` : ''}</div>}
      </div>
    </div>
  )
}

// ---------- aujourd'hui : séances, minuteur, notes ----------
function LigneTâche({ T, prog, t, actions }) {
  const couleur = t.domaine ? couleurDomaine(prog, t.domaine) : COULEURS_TYPES[t.type]
  return (
    <div style={{ display: 'flex', gap: 10, alignItems: 'center', padding: '10px 0', borderTop: `1px solid ${T.border}` }}>
      <div style={{ width: 4, alignSelf: 'stretch', borderRadius: 2, background: couleur, flex: 'none' }} />
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: 14.5, fontWeight: 600, lineHeight: 1.35, textDecoration: t.fait ? 'line-through' : 'none', opacity: t.fait ? 0.6 : 1 }}>{ICÔNES_TYPE[t.type]} {t.titre}</div>
        <div style={{ fontSize: 12, color: T.textMuted, marginTop: 2 }}>{NOMS_TYPES[t.type]} · {t.fait && t.minutesRéelles ? `${t.minutesRéelles} min faites` : `${t.minutes} min`}{t.domaine ? ` · ${nomDomaine(prog, t.domaine)}` : ''}{t.épinglée ? ' · 📌 déplacée' : ''}</div>
      </div>
      {actions}
    </div>
  )
}

function ChoixNote({ T, onChoisir, onAnnuler }) {
  return (
    <div style={{ padding: '8px 0 12px' }}>
      <div style={{ fontSize: 13, color: T.textMuted, marginBottom: 6 }}>Comment ça s'est passé ? (règle la date des révisions)</div>
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
        {NOTES.map(([e, n], i) => <button key={n} onClick={() => onChoisir(i + 1)} title={n} aria-label={n} style={{ minHeight: 44, minWidth: 48, borderRadius: 12, border: `1px solid ${T.border}`, background: T.surface2, fontSize: 22, cursor: 'pointer' }}>{e}</button>)}
        <button onClick={onAnnuler} style={{ minHeight: 44, padding: '0 12px', borderRadius: 12, border: `1px solid ${T.border}`, background: 'transparent', color: T.textMuted, cursor: 'pointer', fontFamily: grotesk }}>Annuler</button>
      </div>
    </div>
  )
}

function Minuteur({ T, S, focus, tâche, onArrêter, onFini }) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const t = setInterval(() => {
      const n = Date.now()
      if (focus.début + focus.minutes * 60000 <= n && focus.début + focus.minutes * 60000 > n - 1000) try { navigator.vibrate?.([200, 100, 200]) } catch { /* pas de vibreur */ }
      setNow(n)
    }, 1000)
    return () => clearInterval(t)
  }, [focus])
  const écoulé = Math.max(0, now - focus.début), total = focus.minutes * 60000, reste = Math.max(0, total - écoulé)
  const mm = String(Math.floor(reste / 60000)).padStart(2, '0'), ss = String(Math.floor((reste % 60000) / 1000)).padStart(2, '0')
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 14, padding: 12, borderRadius: 14, background: T.surface2, marginBottom: 10 }}>
      <Anneau T={T} valeur={écoulé / total} couleur={reste ? T.accent : '#2e9e6b'} taille={78} épaisseur={7}><div style={{ fontFamily: grotesk, fontWeight: 800, fontSize: 18 }}>{reste ? `${mm}:${ss}` : '✓'}</div></Anneau>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: 12, color: T.textMuted, fontFamily: grotesk, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '.08em' }}>{reste ? 'Concentration' : 'Terminé !'}</div>
        <div style={{ fontSize: 14, fontWeight: 600, margin: '2px 0 8px' }}>{tâche ? `${ICÔNES_TYPE[tâche.type]} ${tâche.titre}` : 'Séance'}</div>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          <button onClick={() => onFini(Math.max(5, Math.round(écoulé / 60000)))} style={S.bouton(true, '#2e9e6b')}>✓ {reste ? 'Fini plus tôt' : 'Noter la séance'}</button>
          <button onClick={onArrêter} style={S.bouton()}>Arrêter</button>
        </div>
      </div>
    </div>
  )
}

function Aujourdhui({ T, S, r, plan, auj, modifier, focus, setFocus, afficher }) {
  const [noter, setNoter] = useState(null) // { id, minutes }
  const j = plan.jours[auj]
  const tâches = j?.tâches ?? []
  const prog = plan.prog
  const àFaire = tâches.filter(t => !t.fait)
  const demain = Object.values(plan.jours).find(x => x.date > auj && x.tâches.some(t => !t.fait))
  const terminer = (t, minutes, note) => {
    modifier(x => ({ ...x, faites: { ...x.faites, [t.id]: { date: auj, minutes, note } }, épinglées: Object.fromEntries(Object.entries(x.épinglées).filter(([k]) => k !== t.id)) }))
    setNoter(null); if (focus?.id === t.id) setFocus(null)
    afficher(note <= 2 ? '✓ Noté — révisions rapprochées' : note >= 5 ? '✓ Noté — révision espacée' : '✓ Séance enregistrée')
  }
  const annuler = t => modifier(x => { const faites = { ...x.faites }; delete faites[t.id]; return { ...x, faites } })
  const pasAujourdhui = () => { modifier(x => ({ ...x, indispo: [...new Set([...x.indispo, auj])] })); afficher('Journée libérée : le plan a été recalculé') }
  const avancer = () => {
    const suivante = Object.values(plan.jours).filter(x => x.date > auj).flatMap(x => x.tâches).find(t => !t.fait && (t.type === 'étude' || t.type === 'pratique'))
    if (!suivante) return
    modifier(x => ({ ...x, indispo: x.indispo.filter(d => d !== auj), épinglées: { ...x.épinglées, [suivante.id]: auj } }))
    afficher(`⚡ Avancée à aujourd'hui : ${suivante.titre}`)
  }
  const tFocus = focus && tâches.find(t => t.id === focus.id)
  const indispo = r.indispo.includes(auj)
  const minutesDuJour = àFaire.reduce((s, t) => s + t.minutes, 0)
  return (
    <div style={S.carte}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 8, flexWrap: 'wrap' }}>
        <p style={{ ...S.étiquette, margin: 0 }}>Aujourd'hui · {dateLongue(auj)}</p>
        <span style={{ fontSize: 12.5, color: T.textMuted, fontFamily: grotesk, fontWeight: 700 }}>{àFaire.length ? `${heures(minutesDuJour)} prévues` : ''}</span>
      </div>
      {focus && <div style={{ marginTop: 10 }}><Minuteur T={T} S={S} focus={focus} tâche={tFocus} onArrêter={() => setFocus(null)} onFini={m => { if (tFocus) setNoter({ id: tFocus.id, minutes: m }); else setFocus(null) }} /></div>}
      {!tâches.length && <p style={{ fontSize: 14, color: T.textMuted, margin: '10px 0' }}>{indispo ? '😴 Journée marquée sans disponibilité.' : j?.examen ? '🎯 Jour de l\'examen. Bonne chance !' : 'Rien de prévu aujourd\'hui.'}</p>}
      <div style={{ marginTop: 6 }}>
        {tâches.map(t => (
          <div key={t.id}>
            <LigneTâche T={T} prog={prog} t={t} actions={t.fait
              ? <button onClick={() => annuler(t)} style={S.petit} title="Annuler" aria-label={`Annuler ${t.titre}`}>↺</button>
              : (
                <div style={{ display: 'flex', gap: 6, flex: 'none' }}>
                  <button onClick={() => setFocus({ id: t.id, début: Date.now(), minutes: t.minutes })} style={S.petit} title="Lancer le minuteur" aria-label={`Minuteur pour ${t.titre}`}>▶</button>
                  <button onClick={() => setNoter({ id: t.id, minutes: t.minutes })} style={{ ...S.petit, background: '#2e9e6b', borderColor: '#2e9e6b', color: '#fff' }} title="Terminé" aria-label={`Terminer ${t.titre}`}>✓</button>
                </div>
              )} />
            {noter?.id === t.id && <ChoixNote T={T} onChoisir={n => terminer(t, noter.minutes, n)} onAnnuler={() => setNoter(null)} />}
          </div>
        ))}
      </div>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 10 }}>
        {!indispo && àFaire.length > 0 && <button onClick={pasAujourdhui} style={S.bouton()}>😴 Pas aujourd'hui</button>}
        <button onClick={avancer} style={S.bouton()}>⚡ J'ai du temps : avancer une séance</button>
      </div>
      {demain && <p style={{ fontSize: 12.5, color: T.textMuted, margin: '12px 0 0' }}>Ensuite · {dateCourte(demain.date)} : {demain.tâches.filter(t => !t.fait).map(t => `${ICÔNES_TYPE[t.type]} ${t.titre}`).join(' · ')}</p>}
    </div>
  )
}

// ---------- calendrier du mois ----------
function Calendrier({ T, S, r, plan, auj, sélection, setSélection, modifier }) {
  const [mois, setMois] = useState(() => sélection.slice(0, 7))
  // un jour choisi ailleurs (ruban des semaines) fait afficher son mois
  const [vu, setVu] = useState(sélection)
  if (vu !== sélection) { setVu(sélection); setMois(sélection.slice(0, 7)) }
  const premier = jour(`${mois}-01`)
  const décalage = (premier.getDay() + 6) % 7
  const nb = new Date(premier.getFullYear(), premier.getMonth() + 1, 0).getDate()
  const cases = [...Array(décalage).fill(null), ...Array.from({ length: nb }, (_, i) => iso(ajouter(premier, i)))]
  const changerMois = n => { const d = new Date(premier.getFullYear(), premier.getMonth() + n, 1); setMois(iso(d).slice(0, 7)) }
  const choisir = k => { setSélection(k); setMois(k.slice(0, 7)) }
  const faitsParJour = useMemo(() => { const m = {}; for (const f of Object.values(r.faites)) m[f.date] = (m[f.date] || 0) + (f.minutes || 0); return m }, [r.faites])
  return (
    <div style={S.carte} id="calendrier">
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
        <button onClick={() => changerMois(-1)} style={S.petit} aria-label="Mois précédent">‹</button>
        <div style={{ fontFamily: grotesk, fontWeight: 800, fontSize: 16, textTransform: 'capitalize' }}>{premier.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' })}</div>
        <button onClick={() => changerMois(1)} style={S.petit} aria-label="Mois suivant">›</button>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, minmax(0, 1fr))', gap: 4 }}>
        {['L', 'M', 'M', 'J', 'V', 'S', 'D'].map((x, i) => <div key={i} style={{ textAlign: 'center', fontSize: 11, color: T.textMuted, fontFamily: grotesk, fontWeight: 800 }}>{x}</div>)}
        {cases.map((k, i) => k ? <CaseJour key={k} T={T} k={k} j={plan.jours[k]} r={r} auj={auj} faites={faitsParJour[k]} choisi={k === sélection} onClick={() => choisir(k)} /> : <div key={`v${i}`} />)}
      </div>
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 10, fontSize: 11.5, color: T.textMuted }}>
        {Object.entries(COULEURS_TYPES).map(([t, c]) => <span key={t} style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}><span style={{ width: 8, height: 8, borderRadius: 4, background: c }} />{NOMS_TYPES[t]}</span>)}
      </div>
      <PanneauJour T={T} S={S} r={r} plan={plan} auj={auj} k={sélection} modifier={modifier} />
    </div>
  )
}

function CaseJour({ T, k, j, r, auj, faites, choisi, onClick }) {
  const passé = k < auj
  const charge = j ? j.tâches.reduce((s, t) => s + t.minutes, 0) : 0
  const cap = j?.capacité ?? 0
  const indispo = r.indispo.includes(k)
  const tout = j && j.tâches.length && j.tâches.every(t => t.fait)
  const raté = passé && j && j.tâches.some(t => !t.fait)
  const surcharge = charge > cap && !tout
  const hachures = `repeating-linear-gradient(45deg, transparent 0 5px, ${T.border} 5px 6px)`
  return (
    <button onClick={onClick} aria-label={`${dateLongue(k)}${j?.examen ? ', examen' : ''}${charge ? `, ${charge} minutes` : ''}`} aria-pressed={choisi}
      style={{ position: 'relative', aspectRatio: '1 / 1.08', minHeight: 44, padding: '4px 3px 3px', borderRadius: 10, cursor: 'pointer', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2, overflow: 'hidden',
        border: `${choisi ? 2 : 1}px solid ${choisi ? T.accent : k === auj ? T.text : T.border}`, background: j?.examen ? '#e2574c' : indispo ? hachures : tout ? 'rgba(46,158,107,.18)' : T.bg, color: j?.examen ? '#fff' : T.text, opacity: !j ? 0.35 : passé && !tout ? 0.55 : 1 }}>
      <span style={{ fontFamily: grotesk, fontWeight: k === auj ? 800 : 600, fontSize: 13 }}>{Number(k.slice(8))}</span>
      {j?.examen ? <span style={{ fontSize: 14 }}>🎯</span> : tout ? <span style={{ fontSize: 12, color: '#2e9e6b' }}>✓</span> : (
        <span style={{ display: 'flex', gap: 2, flexWrap: 'wrap', justifyContent: 'center', maxWidth: '100%' }}>
          {(j?.tâches ?? []).filter(t => !t.fait).slice(0, 4).map(t => <span key={t.id} style={{ width: 6, height: 6, borderRadius: 3, background: COULEURS_TYPES[t.type] }} />)}
        </span>
      )}
      {raté && <span style={{ position: 'absolute', top: 2, right: 3, fontSize: 9 }}>↻</span>}
      {!!faites && !tout && <span style={{ position: 'absolute', top: 2, left: 3, width: 6, height: 6, borderRadius: 3, background: '#2e9e6b' }} />}
      {cap > 0 && !j?.examen && (
        <span style={{ position: 'absolute', left: 3, right: 3, bottom: 3, height: 3, borderRadius: 2, background: T.surface2 }}>
          <span style={{ display: 'block', height: '100%', width: `${Math.min(100, (charge / cap) * 100)}%`, borderRadius: 2, background: surcharge ? '#e2574c' : T.accent }} />
        </span>
      )}
    </button>
  )
}

function PanneauJour({ T, S, r, plan, auj, k, modifier }) {
  const j = plan.jours[k]
  if (!j) return <p style={{ fontSize: 13, color: T.textMuted, margin: '12px 0 0' }}>{dateLongue(k)} : hors de la période de préparation.</p>
  const indispo = r.indispo.includes(k)
  const charge = j.tâches.reduce((s, t) => s + t.minutes, 0)
  const habituel = r.dispo[jour(k).getDay()]
  const modifiable = k >= auj && !j.examen
  const déplacer = (t, n) => {
    let cible = iso(ajouter(k, n))
    while (cible >= auj && cible < r.examen && plan.jours[cible]?.capacité === 0) cible = iso(ajouter(cible, n))   // saute les jours sans créneau
    if (cible < auj || cible >= r.examen) return
    modifier(x => ({ ...x, épinglées: { ...x.épinglées, [t.id]: cible } }))
  }
  const libérer = t => modifier(x => ({ ...x, épinglées: Object.fromEntries(Object.entries(x.épinglées).filter(([id]) => id !== t.id)) }))
  const valeursMinutes = [...new Set([0, 15, 30, 45, 60, 90, 120, 180, 240, j.capacité])].sort((a, b) => a - b)
  return (
    <div style={{ marginTop: 14, paddingTop: 12, borderTop: `1px solid ${T.border}` }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
        <div style={{ fontFamily: grotesk, fontWeight: 800, fontSize: 15, textTransform: 'capitalize' }}>{dateLongue(k)}</div>
        <div style={{ fontSize: 12.5, color: charge > j.capacité ? '#e2574c' : T.textMuted }}>{heures(charge)} / {heures(j.capacité)}</div>
      </div>
      {modifiable && (
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', margin: '10px 0 4px' }}>
          <button onClick={() => modifier(x => ({ ...x, indispo: indispo ? x.indispo.filter(d => d !== k) : [...x.indispo, k] }))} style={S.bouton(indispo)}>{indispo ? '✓ Indisponible (annuler)' : '😴 Indisponible ce jour'}</button>
          {!indispo && (
            <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, color: T.textMuted, fontFamily: grotesk }}>Temps ce jour
              <select value={j.capacité} onChange={e => { const v = Number(e.target.value); modifier(x => { const a = { ...x.ajustements }; if (v === habituel) delete a[k]; else a[k] = v; return { ...x, ajustements: a } }) }} style={{ ...S.champ, minHeight: 36 }}>
                {valeursMinutes.map(v => <option key={v} value={v}>{v ? heures(v) : 'aucun'}{v === habituel ? ' (habituel)' : ''}</option>)}
              </select>
            </label>
          )}
        </div>
      )}
      {j.examen && <p style={{ fontSize: 14, margin: '8px 0 0' }}>🎯 Examen {plan.prog.code}. Le plan ne prévoit rien ce jour-là.</p>}
      {!j.tâches.length && !j.examen && <p style={{ fontSize: 13.5, color: T.textMuted, margin: '8px 0 0' }}>{indispo ? 'Journée libre.' : j.capacité ? 'Rien de prévu : créneau libre (marge).' : 'Pas de créneau ce jour-là.'}</p>}
      {j.tâches.map(t => (
        <LigneTâche key={t.id} T={T} prog={plan.prog} t={t} actions={modifiable && !t.fait ? (
          <div style={{ display: 'flex', gap: 4, flex: 'none' }}>
            <button onClick={() => déplacer(t, -1)} style={S.petit} aria-label={`Avancer ${t.titre} d'un jour`} title="La veille">←</button>
            <button onClick={() => déplacer(t, 1)} style={S.petit} aria-label={`Reporter ${t.titre} d'un jour`} title="Le lendemain">→</button>
            {t.épinglée && <button onClick={() => libérer(t)} style={S.petit} aria-label={`Rendre ${t.titre} au plan automatique`} title="Laisser le plan choisir">📌</button>}
          </div>
        ) : null} />
      ))}
    </div>
  )
}

// ---------- ruban des semaines ----------
function Ruban({ T, S, plan, auj, onChoisir }) {
  const semaines = useMemo(() => {
    const l = []
    for (const j of Object.values(plan.jours)) {
      const d = jour(j.date), lundi = iso(ajouter(d, -((d.getDay() + 6) % 7)))
      let s = l.at(-1)
      if (!s || s.lundi !== lundi) { s = { lundi, tâches: [], examen: false }; l.push(s) }
      s.tâches.push(...j.tâches); if (j.examen) s.examen = true
    }
    return l
  }, [plan])
  const max = Math.max(1, ...semaines.map(s => s.tâches.reduce((n, t) => n + t.minutes, 0)))
  return (
    <div style={S.carte}>
      <p style={S.étiquette}>Toutes les semaines jusqu'à l'examen</p>
      <div style={{ display: 'grid', gap: 5 }}>
        {semaines.map((s, i) => {
          const total = s.tâches.reduce((n, t) => n + t.minutes, 0)
          const fait = s.tâches.filter(t => t.fait).reduce((n, t) => n + t.minutes, 0)
          const enCours = auj >= s.lundi && auj < iso(ajouter(s.lundi, 7))
          const parCouleur = {}
          for (const t of s.tâches) { const c = t.domaine ? couleurDomaine(plan.prog, t.domaine) : COULEURS_TYPES[t.type]; parCouleur[c] = (parCouleur[c] || 0) + t.minutes }
          const blanc = s.tâches.some(t => t.type === 'blanc')
          return (
            <button key={s.lundi} onClick={() => onChoisir(s.lundi < auj && enCours ? auj : s.lundi)} aria-label={`Semaine ${i + 1}, ${heures(total)}`}
              style={{ display: 'grid', gridTemplateColumns: '52px 1fr 58px', alignItems: 'center', gap: 8, padding: '3px 4px', borderRadius: 8, border: enCours ? `1px solid ${T.accent}` : '1px solid transparent', background: 'transparent', color: T.text, cursor: 'pointer', textAlign: 'left' }}>
              <span style={{ fontSize: 11.5, fontFamily: grotesk, fontWeight: 700, color: T.textMuted }}>S{i + 1} · {jour(s.lundi).getDate()}/{jour(s.lundi).getMonth() + 1}</span>
              <span style={{ display: 'flex', height: 14, borderRadius: 4, overflow: 'hidden', background: T.surface2, width: `${Math.max(4, (total / max) * 100)}%`, opacity: fait === total && total ? 0.45 : 1 }}>
                {Object.entries(parCouleur).map(([c, m]) => <span key={c} style={{ width: `${(m / Math.max(1, total)) * 100}%`, background: c }} />)}
              </span>
              <span style={{ fontSize: 11.5, color: T.textMuted, textAlign: 'right', whiteSpace: 'nowrap' }}>{s.examen ? '🎯' : blanc ? '📝 ' : ''}{s.examen ? 'examen' : heures(total)}</span>
            </button>
          )
        })}
      </div>
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 10, fontSize: 11.5, color: T.textMuted }}>
        {plan.prog.domaines.map(d => <span key={d.id} style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}><span style={{ width: 8, height: 8, borderRadius: 2, background: couleurDomaine(plan.prog, d.id) }} />{d.nom}</span>)}
      </div>
    </div>
  )
}

// ---------- activité (carte de chaleur) ----------
function Activité({ T, S, r, auj }) {
  const parJour = {}
  for (const f of Object.values(r.faites)) parJour[f.date] = (parJour[f.date] || 0) + (f.minutes || 0)
  const semaines = 16
  const fin = jour(auj), lundiFin = ajouter(fin, -((fin.getDay() + 6) % 7)), début = ajouter(lundiFin, -(semaines - 1) * 7)
  let série = 0
  for (let d = fin; parJour[iso(d)] || (iso(d) === auj && série === 0 && parJour[iso(ajouter(d, -1))]); d = ajouter(d, -1)) if (parJour[iso(d)]) série++
  const total7 = Array.from({ length: 7 }, (_, i) => parJour[iso(ajouter(fin, -i))] || 0).reduce((s, x) => s + x, 0)
  const niveau = m => (!m ? T.surface2 : m < 30 ? 'rgba(46,158,107,.35)' : m < 60 ? 'rgba(46,158,107,.6)' : m < 120 ? 'rgba(46,158,107,.85)' : '#1f7a50')
  return (
    <div style={S.carte}>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap', alignItems: 'baseline' }}>
        <p style={{ ...S.étiquette, margin: 0 }}>Activité · 16 semaines</p>
        <span style={{ fontSize: 13, fontFamily: grotesk, fontWeight: 700 }}>🔥 {série} jour{série > 1 ? 's' : ''} d'affilée · {heures(total7)} sur 7 jours</span>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: `repeat(${semaines}, minmax(0, 1fr))`, gap: 3, marginTop: 10 }}>
        {Array.from({ length: semaines }, (_, s) => (
          <div key={s} style={{ display: 'grid', gap: 3 }}>
            {Array.from({ length: 7 }, (_, j) => { const d = iso(ajouter(début, s * 7 + j)); const m = parJour[d] || 0; return <div key={j} title={`${dateCourte(d)} : ${m} min`} style={{ aspectRatio: '1', borderRadius: 3, background: d > auj ? 'transparent' : niveau(m), outline: d === auj ? `1px solid ${T.text}` : 'none' }} /> })}
          </div>
        ))}
      </div>
    </div>
  )
}

// ---------- domaines ----------
function Domaines({ T, S, r, prép, modifier }) {
  const [ouvert, setOuvert] = useState(null)
  const prog = PROGRAMMES[r.cert]
  return (
    <div style={S.carte}>
      <p style={S.étiquette}>Préparation par domaine</p>
      <p style={{ fontSize: 13, color: T.textMuted, margin: '0 0 10px', lineHeight: 1.5 }}>Score = avancement + dernier examen blanc + confiance. La confiance suit tes notes de fin de séance ; touche une étoile pour la fixer toi-même. Un domaine peu sûr revient plus souvent dans le plan.</p>
      {prép.parDomaine.map(d => {
        const c = couleurDomaine(prog, d.id)
        const sc = d.score >= 75 ? '#2e9e6b' : d.score >= 50 ? '#c98a00' : '#e2574c'
        return (
          <div key={d.id} style={{ padding: '10px 0', borderTop: `1px solid ${T.border}` }}>
            <button onClick={() => setOuvert(o => (o === d.id ? null : d.id))} aria-expanded={ouvert === d.id} style={{ display: 'block', width: '100%', background: 'none', border: 'none', color: T.text, textAlign: 'left', padding: 0, cursor: 'pointer' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, alignItems: 'baseline' }}>
                <span style={{ fontSize: 14.5, fontWeight: 700 }}><span style={{ display: 'inline-block', width: 9, height: 9, borderRadius: 2, background: c, marginRight: 6 }} />{d.nom}</span>
                <span style={{ fontFamily: grotesk, fontWeight: 800, color: sc, whiteSpace: 'nowrap' }}>{d.score} %</span>
              </div>
              <div style={{ height: 7, borderRadius: 4, background: T.surface2, margin: '6px 0 4px', overflow: 'hidden' }}><div style={{ width: `${d.score}%`, height: '100%', background: sc }} /></div>
              <div style={{ fontSize: 12, color: T.textMuted }}>Poids {d.poids} % · {Math.round(d.progrès * 100)} % étudié{d.blanc != null ? ` · examen blanc ${Math.round(d.blanc * 100)} %` : ''}</div>
            </button>
            <div style={{ display: 'flex', alignItems: 'center', gap: 4, marginTop: 6, flexWrap: 'wrap' }}>
              <span style={{ fontSize: 12, color: T.textMuted, marginRight: 4 }}>Confiance{d.manuelle ? '' : ' (auto)'}</span>
              {[1, 2, 3, 4, 5].map(n => (
                <button key={n} onClick={() => modifier(x => { const conf = { ...x.confiance }; if (conf[d.id] === n) delete conf[d.id]; else conf[d.id] = n; return { ...x, confiance: conf } })}
                  aria-label={`Confiance ${n} sur 5 pour ${d.nom}`} aria-pressed={Math.round(d.confiance) === n}
                  style={{ minWidth: 34, minHeight: 34, border: 'none', background: 'none', fontSize: 20, cursor: 'pointer', color: n <= Math.round(d.confiance) ? '#f0a839' : T.border, padding: 0 }}>★</button>
              ))}
            </div>
            {ouvert === d.id && (
              <ul style={{ margin: '8px 0 0', padding: '0 0 0 4px', listStyle: 'none', display: 'grid', gap: 4 }}>
                {prog.domaines.find(x => x.id === d.id).sujets.map(s => {
                  const ids = Object.keys(r.faites).filter(k => k.startsWith(`${d.id}-${s.id}-`))
                  const n = Math.max(1, Math.ceil(s.minutes / r.séanceMax))
                  return <li key={s.id} style={{ fontSize: 13.5, lineHeight: 1.4 }}>{ids.length >= n ? '✅' : ids.length ? '🟡' : '⬜'} {s.pratique ? '🛠️ ' : ''}{s.titre} <span style={{ color: T.textMuted }}>· {heures(s.minutes)}</span></li>
                })}
              </ul>
            )}
          </div>
        )
      })}
      <p style={{ fontSize: 12, color: T.textMuted, margin: '10px 0 0' }}>Domaines et poids d'après le guide d'examen public : <a href={prog.site} target="_blank" rel="noreferrer" style={{ color: T.accent }}>à vérifier sur le site officiel ↗</a></p>
    </div>
  )
}

// ---------- examens blancs ----------
function Blancs({ T, S, r, plan, prép, auj, modifier, afficher }) {
  const prog = plan.prog
  const [score, setScore] = useState('')
  const [date, setDate] = useState(auj)
  const [parDomaine, setParDomaine] = useState({})
  const enregistrer = () => {
    const domaines = Object.fromEntries(Object.entries(parDomaine).filter(([, v]) => v !== '').map(([k, v]) => [k, Math.max(0, Math.min(100, Number(v)))]))
    if (!score && !Object.keys(domaines).length) return
    const blanc = { date, score: score === '' ? null : Number(score), domaines }
    const faibles = Object.entries(domaines).filter(([, v]) => v < 70).length
    modifier(x => ajouterBlanc(x, blanc))
    setScore(''); setParDomaine({})
    afficher(faibles ? `📝 Enregistré : ${Math.min(3, faibles)} rattrapage(s) ajouté(s) au plan` : '📝 Examen blanc enregistré')
  }
  const blancs = [...r.blancs].sort((a, b) => (a.date < b.date ? 1 : -1))
  const prévus = Object.values(plan.jours).filter(j => j.tâches.some(t => t.type === 'blanc')).map(j => ({ date: j.date, t: j.tâches.filter(t => t.type === 'blanc') }))
  return (
    <>
      <div style={S.carte}>
        <p style={S.étiquette}>Calendrier des examens blancs</p>
        {prévus.map(p => <div key={p.date} style={{ fontSize: 13.5, padding: '4px 0' }}>{p.t.every(t => t.fait) ? '✅' : '📝'} <b>{dateCourte(p.date)}</b> · {p.t.map(t => t.titre).join(' · ')}</div>)}
        <p style={{ fontSize: 12.5, color: T.textMuted, margin: '8px 0 0', lineHeight: 1.5 }}>Fais-les en conditions réelles (chronomètre, sans notes). Le lendemain, l'analyse : pour chaque erreur, note pourquoi la bonne réponse est la bonne. Vise 80 % avant l'examen.</p>
      </div>
      <div style={S.carte}>
        <p style={S.étiquette}>Saisir un résultat</p>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 10 }}>
          <label style={{ display: 'grid', gap: 4, fontSize: 13, color: T.textMuted, fontFamily: grotesk }}>Date<input type="date" value={date} onChange={e => setDate(e.target.value)} style={S.champ} /></label>
          <label style={{ display: 'grid', gap: 4, fontSize: 13, color: T.textMuted, fontFamily: grotesk }}>Score global {r.cert === 'aws-dop' ? '(sur 1000)' : '(%)'}<input inputMode="numeric" value={score} onChange={e => setScore(e.target.value.replace(/\D/g, ''))} placeholder={r.cert === 'aws-dop' ? '780' : '72'} style={{ ...S.champ, width: 110 }} /></label>
        </div>
        <p style={{ fontSize: 13, color: T.textMuted, margin: '0 0 6px' }}>% de bonnes réponses par domaine (sous 70 % : rattrapage ajouté au plan)</p>
        <div style={{ display: 'grid', gap: 6 }}>
          {prog.domaines.map(d => (
            <label key={d.id} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13.5 }}>
              <span style={{ width: 9, height: 9, borderRadius: 2, background: couleurDomaine(prog, d.id), flex: 'none' }} />
              <span style={{ flex: 1, minWidth: 0 }}>{d.nom}</span>
              <input inputMode="numeric" aria-label={`Score ${d.nom}`} value={parDomaine[d.id] ?? ''} onChange={e => setParDomaine(p => ({ ...p, [d.id]: e.target.value.replace(/\D/g, '').slice(0, 3) }))} placeholder="%" style={{ ...S.champ, width: 64, textAlign: 'center' }} />
            </label>
          ))}
        </div>
        <button onClick={enregistrer} style={{ ...S.bouton(true), width: '100%', marginTop: 12 }}>Enregistrer et adapter le plan</button>
      </div>
      {blancs.length > 0 && (
        <div style={S.carte}>
          <p style={S.étiquette}>Historique</p>
          {blancs.map((b, i) => (
            <div key={`${b.date}-${i}`} style={{ padding: '8px 0', borderTop: i ? `1px solid ${T.border}` : 'none' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                <b style={{ fontSize: 14 }}>{dateCourte(b.date)}</b>
                <span style={{ fontFamily: grotesk, fontWeight: 800 }}>{b.score != null ? b.score : '—'}</span>
              </div>
              <div style={{ display: 'flex', gap: 3, marginTop: 6, alignItems: 'end', height: 34 }}>
                {prog.domaines.map(d => { const v = b.domaines?.[d.id]; return <div key={d.id} title={`${d.nom} : ${v ?? '—'} %`} style={{ flex: 1, height: `${Math.max(6, v ?? 0)}%`, borderRadius: 3, background: v == null ? T.surface2 : v < 70 ? '#e2574c' : couleurDomaine(prog, d.id) }} /> })}
              </div>
            </div>
          ))}
          <button onClick={() => { if (window.confirm('Supprimer le dernier examen blanc saisi ?')) modifier(x => ({ ...x, blancs: x.blancs.slice(0, -1), remédiations: x.remédiations.filter(m => m.n !== x.blancs.length) })) }} style={{ ...S.petit, marginTop: 8 }}>Supprimer le dernier</button>
        </div>
      )}
      {prép.dernierBlanc && <p style={{ fontSize: 12.5, color: T.textMuted }}>Le dernier examen blanc compte pour 40 % du score de chaque domaine.</p>}
    </>
  )
}

// ---------- réglages ----------
function Réglages({ T, S, r, plan, auj, modifier, afficher, onRecommencer }) {
  const exporter = () => {
    const blob = new Blob([versIcs(r, plan)], { type: 'text/calendar;charset=utf-8' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob); a.download = `preparation-${r.cert}.ics`
    document.body.appendChild(a); a.click(); a.remove()
    setTimeout(() => URL.revokeObjectURL(a.href), 2000)
    afficher('📆 Fichier .ics téléchargé : ouvre-le pour l\'ajouter à ton agenda')
  }
  return (
    <>
      <div style={S.carte}>
        <p style={S.étiquette}>Dates</p>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'end' }}>
          <label style={{ display: 'grid', gap: 4, fontSize: 13, color: T.textMuted, fontFamily: grotesk }}>Examen
            <input type="date" value={r.examen} min={iso(ajouter(jour(auj), 1))} onChange={e => e.target.value && modifier(x => ({ ...x, examen: e.target.value }))} style={S.champ} />
          </label>
          <button onClick={() => { const d = dateConseillée(r, jour(auj)); modifier(x => ({ ...x, examen: d })); afficher(`📅 Date conseillée : ${dateCourte(d)}`) }} style={S.bouton()}>📅 Date conseillée</button>
        </div>
        <p style={{ fontSize: 12.5, color: T.textMuted, margin: '8px 0 0' }}>Préparation commencée le {dateCourte(r.début)}. Change la date : tout le plan se recalcule.</p>
      </div>
      <div style={S.carte}>
        <Disponibilités T={T} S={S} dispo={r.dispo} onChange={dispo => modifier(x => ({ ...x, dispo }))} />
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 14 }}>
          <label style={{ display: 'grid', gap: 4, fontSize: 13, color: T.textMuted, fontFamily: grotesk }}>Séance max.
            <select value={r.séanceMax} onChange={e => { if (Object.keys(r.faites).length && !window.confirm('Changer la durée des séances redécoupe les sujets : les séances déjà cochées d\'un sujet découpé peuvent devoir être recochées. Continuer ?')) return; modifier(x => ({ ...x, séanceMax: Number(e.target.value) })) }} style={S.champ}>
              {[25, 30, 40, 45, 50, 60, 90].map(v => <option key={v} value={v}>{v} min</option>)}
            </select>
          </label>
          <label style={{ display: 'grid', gap: 4, fontSize: 13, color: T.textMuted, fontFamily: grotesk }}>Marge de sécurité
            <select value={r.marge} onChange={e => modifier(x => ({ ...x, marge: Number(e.target.value) }))} style={S.champ}>
              {[0, 10, 20, 30].map(v => <option key={v} value={v}>{v} %</option>)}
            </select>
          </label>
          <label style={{ display: 'grid', gap: 4, fontSize: 13, color: T.textMuted, fontFamily: grotesk }}>Heure des séances
            <input type="time" value={r.heure} onChange={e => modifier(x => ({ ...x, heure: e.target.value }))} style={S.champ} />
          </label>
        </div>
        <p style={{ fontSize: 12.5, color: T.textMuted, margin: '8px 0 0', lineHeight: 1.5 }}>La marge laisse {r.marge} % de chaque créneau libre pour absorber les imprévus. Pour un jour précis (vacances, soirée prise), touche-le dans le calendrier.</p>
      </div>
      <div style={S.carte}>
        <p style={S.étiquette}>Agenda</p>
        <p style={{ fontSize: 13.5, margin: '0 0 10px', lineHeight: 1.5 }}>Exporte les séances à venir ({Object.values(plan.jours).reduce((n, j) => n + j.tâches.filter(t => !t.fait).length, 0)}) dans Google Agenda, Outlook ou Calendrier, à {r.heure} chaque jour. Le fichier est une photo du plan : ré-exporte après de gros changements.</p>
        <button onClick={exporter} style={S.bouton(true)}>📆 Exporter (.ics)</button>
      </div>
      <button onClick={onRecommencer} style={{ ...S.bouton(), color: '#e2574c' }}>Recommencer cette préparation</button>
    </>
  )
}
