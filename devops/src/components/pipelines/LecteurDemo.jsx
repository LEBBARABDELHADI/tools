// Lecteur « vidéo » des démos de la formation Pipelines CI/CD : un écran Jenkins / GitLab / terminal simulé,
// animé par un scénario (lib/pipelines/demos.js). Lecture, pause, avance, vitesse, chapitres, sous-titres,
// voix off (synthèse vocale du navigateur) et plein écran. Ce n'est pas une capture réelle.
import { useEffect, useMemo, useRef, useState } from 'react'
import { grotesk } from '../../lib/theme'
import { DEMOS } from '../../lib/pipelines/demos'
import { compiler, étatÀ, minSec } from '../../lib/pipelines/demoMoteur'
import CommandeColoree from '../devops/CommandeColoree'

const MONO = 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace'
const OUTILS = { jenkins: ['🤵', 'Jenkins', '#d24939'], gitlab: ['🦊', 'GitLab', '#fc6d26'], terminal: ['⌨️', 'Terminal', '#4ade80'], fichier: ['📝', 'Éditeur', '#82aaff'], tableau: ['🤵', 'Jenkins', '#d24939'] }
// Textes visibles selon la langue de la formation
const TEXTES = { fr: { lecture: '▶ Appuie sur lecture', éditeur: 'Éditeur', statuts: {} }, en: { lecture: '▶ Press play', éditeur: 'Editor', statuts: { 'EN COURS': 'RUNNING', 'EN PAUSE': 'PAUSED', BLOQUÉ: 'BLOCKED' } } }
const ÉTATS = { attente: ['○', '#3a4150', '#8a94ad'], cours: ['◌', '#2563eb', '#bfdbfe'], ok: ['✓', '#16a34a', '#bbf7d0'], ko: ['✕', '#dc2626', '#fecaca'], ignoré: ['⤼', '#2a2f3a', '#6b7280'], pause: ['⏸', '#d97706', '#fde68a'], instable: ['!', '#ca8a04', '#fde68a'] }
const STATUTS = { RUNNING: '#2563eb', PAUSED: '#d97706', BLOCKED: '#d97706', ABORTED: '#64748b',  SUCCESS: '#16a34a', FAILURE: '#dc2626', 'EN COURS': '#2563eb', 'EN PAUSE': '#d97706', BLOQUÉ: '#d97706', UNSTABLE: '#ca8a04' }
const VITESSES = [1, 1.5, 2]
const couleurLigne = l => (/ERROR|FAILURE|failed|Failed|❌|exit code 1|CRITICAL: [1-9]|HIGH: [1-9]/.test(l) ? '#fca5a5' : /SUCCESS|succeeded|Succeeded|Approved|successfully|Passed|'OK'|Total: 0/.test(l) ? '#86efac' : /^(\+|\$)/.test(l.replace(/^\d\d:\d\d:\d\d\s+/, '')) ? '#7dd3fc' : /^\[Pipeline\]|^Running with|^Using Docker|^Getting source|^Checking out|^Cleaning up/.test(l.replace(/^\d\d:\d\d:\d\d\s+/, '')) ? '#64748b' : /WARN|Warning|skipped/.test(l) ? '#fcd34d' : '#e2e8f0')

const ANIMS = `@keyframes demo-pulse { 0%,100% { box-shadow: 0 0 0 0 rgba(37,99,235,.55) } 50% { box-shadow: 0 0 0 6px rgba(37,99,235,0) } }
@keyframes demo-clignote { 50% { opacity: 0 } }
@keyframes demo-entree { from { opacity: 0; transform: translateY(8px) scale(.98) } to { opacity: 1; transform: none } }`

function Popup({ p }) {
  const sombre = p.type === 'alerte'
  const erreur = p.erreur || p.lignes?.some(l => l.includes('❌'))
  const accent = { validation: '#d24939', paramètres: '#d24939', manuel: '#fc6d26', slack: '#4a154b', sonar: erreur ? '#dc2626' : '#16a34a', rapport: erreur ? '#dc2626' : '#16a34a', alerte: '#d97706' }[p.type] || '#2563eb'
  return (
    <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'rgba(5,7,12,.55)', padding: 12, zIndex: 3 }}>
      <div style={{ width: 'min(92%, 420px)', background: sombre ? '#1f1a10' : '#fff', color: sombre ? '#fde68a' : '#111827', borderRadius: 12, borderTop: `5px solid ${accent}`, padding: '12px 14px', boxShadow: '0 12px 40px rgba(0,0,0,.5)', animation: 'demo-entree .25s ease-out' }}>
        <p style={{ margin: '0 0 8px', fontFamily: grotesk, fontWeight: 900, fontSize: 15, color: p.type === 'slack' ? '#4a154b' : undefined }}>{p.type === 'slack' ? `💬 Slack · ${p.titre}` : p.titre}</p>
        {p.lignes?.map((l, k) => (
          <p key={k} style={{ margin: '4px 0', fontSize: p.type === 'alerte' || p.type === 'rapport' ? 12.5 : 13.5, fontFamily: p.type === 'alerte' || p.type === 'rapport' || p.type === 'paramètres' ? MONO : 'inherit', lineHeight: 1.45, fontWeight: p.type === 'slack' && k === 0 ? 800 : p.type === 'sonar' && k === 0 ? 900 : 400, color: p.type === 'sonar' && k === 0 ? accent : undefined, wordBreak: 'break-word' }}>{l}</p>
        ))}
        {p.boutons && (
          <div style={{ display: 'flex', gap: 8, marginTop: 10, flexWrap: 'wrap' }}>
            {p.boutons.map((b, k) => {
              const survolé = p.survol === k, cliqué = p.cliqué === k
              return (
                <span key={b} style={{ position: 'relative', padding: '7px 14px', borderRadius: 8, fontFamily: grotesk, fontWeight: 800, fontSize: 13, background: k === 0 ? (cliqué ? '#1e3a8a' : '#2563eb') : '#e5e7eb', color: k === 0 ? '#fff' : '#111827', outline: survolé ? '3px solid #93c5fd' : 'none', transform: cliqué ? 'scale(.95)' : 'none', transition: 'all .15s' }}>
                  {b}
                  {survolé && <span aria-hidden="true" style={{ position: 'absolute', right: -10, bottom: -16, fontSize: 22, transform: cliqué ? 'scale(.85)' : 'none', transition: 'transform .15s' }}>👆</span>}
                </span>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}

function Écran({ é, langue }) {
  const tx = TEXTES[langue] || TEXTES.fr
  const sc = é.scène
  if (!sc) return <div style={{ height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#64748b', fontFamily: grotesk }}>{tx.lecture}</div>
  const outil = sc.type === 'pipeline' ? sc.outil : sc.type
  const [icône, nom0, couleur] = OUTILS[outil]
  const nom = outil === 'fichier' ? tx.éditeur : nom0
  const statut = tx.statuts[é.statut] || é.statut
  return (
    <div style={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '7px 10px', background: '#151924', borderBottom: `2px solid ${couleur}` }}>
        <span style={{ fontSize: 16 }}>{icône}</span>
        <span style={{ fontFamily: grotesk, fontWeight: 900, fontSize: 13, color: couleur }}>{nom}</span>
        <span style={{ flex: 1, minWidth: 0, fontSize: 12.5, color: '#cbd5e1', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', fontFamily: sc.type === 'fichier' ? MONO : 'inherit' }}>{sc.type === 'fichier' ? sc.nom : sc.titre}</span>
        {sc.type === 'pipeline' && é.statut && <span style={{ fontSize: 10.5, fontFamily: grotesk, fontWeight: 900, padding: '2px 8px', borderRadius: 999, background: STATUTS[statut] || STATUTS[é.statut] || '#475569', color: '#fff' }}>{statut}</span>}
      </div>
      {sc.type === 'pipeline' && (
        <>
          <div style={{ display: 'flex', alignItems: 'center', gap: 4, rowGap: 6, padding: '10px 10px 6px', flexWrap: 'wrap' }} aria-label="Stages">
            {é.ordre.map((s, k) => {
              const [ic, fond, texte] = ÉTATS[é.stages[s]] || ÉTATS.attente
              const gitlab = sc.outil === 'gitlab'
              return (
                <div key={s} style={{ display: 'flex', alignItems: 'center', gap: 4, flexShrink: 0 }}>
                  {k > 0 && <span style={{ width: 12, height: 2, background: '#3a4150' }} />}
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, padding: gitlab ? '4px 10px 4px 4px' : '6px 10px', borderRadius: gitlab ? 999 : 8, background: é.stages[s] === 'attente' || é.stages[s] === 'ignoré' ? '#1c212c' : `${fond}33`, border: `1.5px ${é.stages[s] === 'ignoré' ? 'dashed' : 'solid'} ${fond === '#2a2f3a' ? '#3a4150' : fond}`, animation: é.stages[s] === 'cours' ? 'demo-pulse 1.2s infinite' : 'none' }}>
                    <span style={{ width: 18, height: 18, borderRadius: 9, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 11, fontWeight: 900, background: fond, color: '#fff' }}>{ic}</span>
                    <span style={{ fontSize: 12, fontFamily: grotesk, fontWeight: 700, color: texte, textDecoration: é.stages[s] === 'ignoré' ? 'line-through' : 'none' }}>{s}</span>
                  </div>
                </div>
              )
            })}
          </div>
          {é.artefacts.length > 0 && <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', padding: '0 10px 6px' }}>{é.artefacts.map(a => <span key={a} style={{ fontSize: 11.5, padding: '2px 8px', borderRadius: 999, background: '#1e293b', color: '#fcd34d', fontFamily: MONO }}>📦 {a}</span>)}</div>}
          <div style={{ flex: 1, minHeight: 0, margin: '0 10px 10px', padding: '6px 8px', borderRadius: 8, background: '#05070b', border: '1px solid #1f2433', overflow: 'hidden', display: 'flex', flexDirection: 'column', justifyContent: 'flex-end' }}>
            {é.job && <div style={{ fontSize: 10.5, color: '#64748b', fontFamily: grotesk, fontWeight: 800, marginBottom: 2 }}>JOB « {é.job} »</div>}
            {é.log.slice(-16).map((l, k) => <div key={`${é.log.length}-${k}`} style={{ fontFamily: MONO, fontSize: 11.5, lineHeight: 1.45, color: couleurLigne(l), whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>{l}</div>)}
          </div>
        </>
      )}
      {sc.type === 'terminal' && (
        <div style={{ flex: 1, minHeight: 0, padding: '8px 10px', overflow: 'hidden', display: 'flex', flexDirection: 'column', justifyContent: 'flex-end' }}>
          {é.term.slice(-18).map((l, k) => l.type === 'cmd'
            ? <div key={k} style={{ fontFamily: MONO, fontSize: 12, lineHeight: 1.5, color: '#e2e8f0', wordBreak: 'break-word' }}><span style={{ color: '#4ade80' }}>labo@ci:~$ </span>{l.texte}{l.enCours && <span style={{ animation: 'demo-clignote 1s steps(1) infinite' }}>▋</span>}</div>
            : <div key={k} style={{ fontFamily: MONO, fontSize: 11.5, lineHeight: 1.45, color: couleurLigne(l.texte), whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>{l.texte}</div>)}
        </div>
      )}
      {sc.type === 'tableau' && (
        <div style={{ flex: 1, minHeight: 0, padding: 10, overflow: 'hidden' }}>
          {sc.menu && <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 8 }}>{sc.menu.map((m, k) => <span key={m} style={{ fontSize: 11.5, padding: '3px 8px', borderRadius: 6, background: é.surligne === `m${k}` ? '#2563eb' : '#1c212c', color: é.surligne === `m${k}` ? '#fff' : '#cbd5e1', outline: é.surligne === `m${k}` ? '2px solid #93c5fd' : 'none' }}>{m}</span>)}</div>}
          <div style={{ border: '1px solid #1f2433', borderRadius: 8, overflow: 'hidden' }}>
            <div style={{ display: 'grid', gridTemplateColumns: '28px 28px 1fr 1fr', gap: 6, padding: '6px 8px', background: '#151924', fontSize: 10.5, color: '#8a94ad', fontFamily: grotesk, fontWeight: 800 }}><span>S</span><span>W</span><span>Name</span><span>Last result</span></div>
            {sc.lignes.map((l, k) => <div key={l.nom} style={{ display: 'grid', gridTemplateColumns: '28px 28px 1fr 1fr', gap: 6, padding: '7px 8px', borderTop: '1px solid #1f2433', fontSize: 12, color: '#e2e8f0', background: é.surligne === k ? '#1e3a8a66' : 'transparent', outline: é.surligne === k ? '2px solid #3b82f6' : 'none', outlineOffset: -2 }}><span>{l.statut === 'ok' ? '✅' : l.statut === 'ko' ? '❌' : l.statut === 'unstable' ? '🟡' : '⚪'}</span><span>{l.météo}</span><span style={{ fontFamily: MONO, color: '#7dd3fc' }}>{l.nom}</span><span style={{ color: '#94a3b8' }}>{l.dernier}</span></div>)}
          </div>
          {sc.file && <div style={{ display: 'flex', gap: 8, marginTop: 8, fontSize: 11.5, color: '#94a3b8' }}><span style={{ padding: '4px 8px', borderRadius: 6, background: '#1c212c' }}>Build Queue: {sc.file}</span><span style={{ padding: '4px 8px', borderRadius: 6, background: '#1c212c' }}>Build Executor Status: {sc.exécuteurs}</span></div>}
        </div>
      )}
      {sc.type === 'fichier' && <div style={{ flex: 1, minHeight: 0, padding: 10, overflow: 'hidden' }}><CommandeColoree code={sc.code} langage="groovy" taille={11.5} style={{ height: '100%', boxSizing: 'border-box' }} /></div>}
    </div>
  )
}

export default function LecteurDemo({ id, scénario, langue = 'fr', auto = false, onFin }) {
  const compilé = useMemo(() => compiler(scénario || DEMOS[id] || []), [id, scénario])
  const [t, setT] = useState(0)
  const [lecture, setLecture] = useState(auto)
  const [vitesse, setVitesse] = useState(1)
  const [voix, setVoix] = useState(false)
  const [plein, setPlein] = useState(false)
  const dernierDit = useRef(-1)
  const tRef = useRef(0)                       // position courante, lue par l'horloge
  const é = étatÀ(compilé, t)
  const fini = t >= compilé.durée

  // horloge de lecture
  useEffect(() => {
    if (!lecture) return undefined
    let avant = performance.now(), cadre
    const tic = maintenant => {
      const dt = (maintenant - avant) * vitesse; avant = maintenant
      const n = Math.min(compilé.durée, tRef.current + dt)
      tRef.current = n
      setT(n)
      if (n >= compilé.durée) { setLecture(false); if (onFin) setTimeout(onFin, 900); return }
      cadre = requestAnimationFrame(tic)
    }
    cadre = requestAnimationFrame(tic)
    return () => cancelAnimationFrame(cadre)
  }, [lecture, vitesse, compilé, onFin])

  // voix off : chaque nouveau sous-titre est lu (si activée)
  useEffect(() => {
    const synth = typeof window !== 'undefined' ? window.speechSynthesis : null
    if (!synth) return
    if (!lecture || !voix) { synth.cancel(); dernierDit.current = -1; return }
    if (é.idDit === dernierDit.current || !é.sousTitre) return
    dernierDit.current = é.idDit
    synth.cancel()
    const u = new SpeechSynthesisUtterance(é.sousTitre)
    u.lang = langue === 'en' ? 'en-US' : 'fr-FR'; u.rate = Math.min(2, 1.05 * vitesse)
    const v = synth.getVoices().find(x => x.lang?.startsWith(langue))
    if (v) u.voice = v
    synth.speak(u)
  }, [é.idDit, é.sousTitre, lecture, voix, vitesse, langue])
  useEffect(() => () => window.speechSynthesis?.cancel(), [])

  const aller = ms => { const n = Math.max(0, Math.min(compilé.durée, ms)); tRef.current = n; setT(n); dernierDit.current = -1 }
  const basculer = () => { if (fini) { aller(0); setLecture(true) } else setLecture(l => !l) }
  const bouton = { minWidth: 38, minHeight: 36, padding: '0 10px', borderRadius: 8, border: '1px solid #2d3448', background: '#151924', color: '#e2e8f0', fontFamily: grotesk, fontWeight: 800, fontSize: 13, cursor: 'pointer' }

  return (
    <div style={plein ? { position: 'fixed', inset: 0, zIndex: 1000, background: '#000', display: 'flex', flexDirection: 'column', justifyContent: 'center', padding: 'env(safe-area-inset-top) 8px 8px' } : {}}>
      <style>{ANIMS}</style>
      <div style={{ borderRadius: plein ? 0 : 14, overflow: 'hidden', background: '#0b0d12', border: '1px solid #1f2433', maxWidth: plein ? 1100 : 'none', width: '100%', margin: '0 auto' }}>
        <div onClick={basculer} style={{ position: 'relative', height: plein ? 'min(72vh, 620px)' : 'clamp(330px, 52vw, 460px)', cursor: 'pointer', userSelect: 'none' }} aria-label="Écran de la démo" role="img">
          <Écran é={é} langue={langue} />
          {é.popup && <Popup p={é.popup} />}
          <span style={{ position: 'absolute', top: 40, right: 8, fontSize: 9.5, fontFamily: grotesk, fontWeight: 900, letterSpacing: '.12em', color: '#475569', zIndex: 2 }}>SIMULATION</span>
          {!lecture && (t === 0 || fini) && <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 5, pointerEvents: 'none' }}><span style={{ width: 64, height: 64, borderRadius: 32, background: 'rgba(0,0,0,.6)', color: '#fff', fontSize: 28, display: 'flex', alignItems: 'center', justifyContent: 'center', border: '2px solid rgba(255,255,255,.6)' }}>{fini ? '↻' : '▶'}</span></div>}
        </div>
        <div aria-live="polite" style={{ minHeight: 46, padding: '8px 12px', background: '#000', color: '#fff', fontSize: 14, lineHeight: 1.4, textAlign: 'center', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>{é.sousTitre || '\u00a0'}</div>
        <div style={{ padding: '8px 10px 10px', background: '#0e1117', borderTop: '1px solid #1f2433' }}>
          <div style={{ position: 'relative', height: 18, display: 'flex', alignItems: 'center' }}>
            <input type="range" min={0} max={compilé.durée} step={50} value={t} onChange={e => aller(+e.target.value)} aria-label="Position dans la démo" style={{ width: '100%', accentColor: '#f0a839' }} />
            {compilé.chapitres.map(c => <span key={c.t} title={c.titre} style={{ position: 'absolute', left: `${(c.t / compilé.durée) * 100}%`, top: 2, width: 2, height: 6, background: '#f0a839', pointerEvents: 'none' }} />)}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', marginTop: 4 }}>
            <button type="button" onClick={basculer} aria-label={lecture ? 'Pause' : 'Lecture'} style={{ ...bouton, background: '#f0a839', color: '#221806', borderColor: '#f0a839' }}>{lecture ? '⏸' : fini ? '↻' : '▶'}</button>
            <button type="button" onClick={() => aller(0)} aria-label="Revenir au début" style={bouton}>⏮</button>
            <span style={{ fontFamily: MONO, fontSize: 12, color: '#cbd5e1', minWidth: 76 }}>{minSec(t)} / {minSec(compilé.durée)}</span>
            <span style={{ flex: 1 }} />
            <button type="button" onClick={() => setVitesse(v => VITESSES[(VITESSES.indexOf(v) + 1) % VITESSES.length])} aria-label="Vitesse" style={bouton}>×{vitesse}</button>
            <button type="button" onClick={() => setVoix(v => !v)} aria-pressed={voix} aria-label={voix ? 'Couper la voix off' : 'Activer la voix off'} title="Voix off (synthèse vocale)" style={{ ...bouton, ...(voix ? { borderColor: '#f0a839', color: '#f0a839' } : {}) }}>{voix ? '🔊' : '🔇'}</button>
            <button type="button" onClick={() => setPlein(p => !p)} aria-label={plein ? 'Quitter le plein écran' : 'Plein écran'} style={bouton}>{plein ? '✕' : '⛶'}</button>
          </div>
          {compilé.chapitres.length > 1 && (
            <div style={{ display: 'flex', gap: 6, overflowX: 'auto', marginTop: 8, paddingBottom: 2 }} aria-label="Chapitres">
              {compilé.chapitres.map((c, k) => {
                const actif = t >= c.t && (k === compilé.chapitres.length - 1 || t < compilé.chapitres[k + 1].t)
                return <button key={c.t} type="button" onClick={() => aller(c.t)} style={{ ...bouton, minHeight: 30, fontSize: 11.5, fontWeight: 700, flexShrink: 0, ...(actif ? { borderColor: '#f0a839', color: '#f0a839' } : {}) }}>{k + 1}. {c.titre}</button>
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
