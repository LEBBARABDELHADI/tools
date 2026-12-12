import { useEffect, useRef, useState } from 'react'
import { SANS_SÉLECTION, créerRefAntiAppuiLong } from '../../lib/jeux/tactile'
import { créerJeu } from '../../lib/course/jeu3d'
import { créerEntrées } from '../../lib/course/entrees'
import { créerSon } from '../../lib/course/son'
import { formaterTemps } from '../../lib/course/course'

// Course en cours : canvas 3D, tableau de bord (position, tours, chronos, vitesse, rapport, régime), plan du circuit, commandes tactiles analogiques, pause et résultats.
// Les valeurs qui changent à chaque image (chrono, vitesse, régime, écarts, plan) sont écrites directement dans le DOM ; React ne redessine le tableau de bord
// que lorsqu'une information « lente » change (position, tour, feux, messages…). Sinon ses mises à jour continues retarderaient les changements de page.
const OR = '#ffcf3a', TXT = '#f4f6fa', FOND = 'rgba(12,16,24,.62)', CADRE = 'rgba(255,255,255,.28)'
const police = '"Space Grotesk", "Segoe UI", system-ui, sans-serif'
const puce = (extra = {}) => ({ background: FOND, border: `1px solid ${CADRE}`, borderRadius: 12, color: TXT, backdropFilter: 'blur(3px)', WebkitBackdropFilter: 'blur(3px)', ...extra })
const ordinal = n => (n === 1 ? '1ᵉʳ' : `${n}ᵉ`)
const hex = c => `#${c.toString(16).padStart(6, '0')}`
const VERT = '#3ddc84', JAUNE = '#ffd23a', ROUGE = '#ff4a3a', ÉTEINT = 'rgba(255,255,255,.14)'

function dessinerCarte(cv, piste, pts) {
  if (!cv) return
  const g = cv.getContext('2d'), l = cv.width, h = cv.height
  g.clearRect(0, 0, l, h)
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity
  for (let i = 0; i < piste.n; i += 4) { x0 = Math.min(x0, piste.X[i]); x1 = Math.max(x1, piste.X[i]); z0 = Math.min(z0, piste.Z[i]); z1 = Math.max(z1, piste.Z[i]) }
  const m = 12, k = Math.min((l - 2 * m) / (x1 - x0), (h - 2 * m) / (z1 - z0)), ox = (l - (x1 - x0) * k) / 2 - x0 * k, oz = (h - (z1 - z0) * k) / 2 - z0 * k
  g.lineJoin = 'round'; g.lineCap = 'round'
  g.beginPath(); for (let i = 0; i <= piste.n; i += 3) { const j = i % piste.n, X = piste.X[j] * k + ox, Z = piste.Z[j] * k + oz; if (i === 0) g.moveTo(X, Z); else g.lineTo(X, Z) }
  g.closePath(); g.strokeStyle = 'rgba(0,0,0,.55)'; g.lineWidth = 8; g.stroke(); g.strokeStyle = 'rgba(235,238,244,.92)'; g.lineWidth = 4.5; g.stroke()
  g.fillStyle = '#fff'; g.fillRect(piste.X[0] * k + ox - 3, piste.Z[0] * k + oz - 3, 6, 6)
  const ordre = pts.slice().sort((a, b) => (a.humain ? 1 : 0) - (b.humain ? 1 : 0))      // le joueur est dessiné par-dessus
  for (const p of ordre) {
    g.beginPath(); g.arc(p.x * k + ox, p.z * k + oz, p.humain ? 5.8 : 3.8, 0, 6.3); g.fillStyle = p.humain ? OR : hex(p.couleur); g.fill(); g.lineWidth = 1.6; g.strokeStyle = '#000'; g.stroke()
  }
}

// Ce qui change rarement : si la signature ne bouge pas, React ne redessine rien
const signature = s => [s.phase, s.feux, s.position, s.total, s.tour, s.tours, s.contreSens ? 1 : 0, s.fini ? 1 : 0, s.dernier, s.meilleur, s.caméra, s.messages.map(m => m.texte).join('|'), s.classement.map(q => q.id).join(','), s.devant ? s.devant.nom : '', s.derrière ? s.derrière.nom : ''].join(';')
const secondes = (écart, vitesse) => (écart / Math.max(15, vitesse / 3.6)).toFixed(1)

// Pédale tactile (gaz, frein, frein à main) : maintenue tant que le doigt reste posé
function Pédale({ k, lib, couleur, taille: [w, h], extra = {}, tenir }) {
  const lâcher = e => { tenir(k, 0); e.currentTarget.style.transform = '' }
  return (
    <button type="button" aria-label={lib} data-commande={k} onContextMenu={e => e.preventDefault()}
      onPointerDown={e => { e.preventDefault(); e.currentTarget.setPointerCapture?.(e.pointerId); tenir(k, 1); try { navigator.vibrate?.(8) } catch { /* ignoré */ } e.currentTarget.style.transform = 'scale(.94)' }}
      onPointerUp={lâcher} onPointerCancel={lâcher} onLostPointerCapture={lâcher}
      style={{ width: w, height: h, borderRadius: 18, border: `2px solid ${couleur}`, background: `${couleur}40`, color: TXT, fontWeight: 900, fontSize: 15, fontFamily: police, letterSpacing: '.06em', touchAction: 'none', cursor: 'pointer', transition: 'transform .06s', ...SANS_SÉLECTION, ...extra }}>{lib}</button>
  )
}
const BoutonHud = ({ ico, action, aria, côté }) => <button type="button" aria-label={aria} title={aria} onClick={action} style={{ ...puce(), width: côté, height: côté, fontSize: 15, fontWeight: 800, cursor: 'pointer', pointerEvents: 'auto', fontFamily: police, padding: 0 }}>{ico}</button>

export default function Course({ réglages, son: sonExterne = null, onFin, onMenu }) {
  const zone = useRef(null), cv = useRef(null), carte = useRef(null), jeuRef = useRef(null), entréesRef = useRef(null), sonRef = useRef(null), volantRef = useRef(null), bagueRef = useRef(null), origineRef = useRef(null), pouceRef = useRef(null)
  const rChrono = useRef(null), rVignette = useRef(null), rVitesse = useRef(null), rRapport = useRef(null), rDiodes = useRef(null), rÉcartAvant = useRef(null), rÉcartArrière = useRef(null)
  const pauseRef = useRef(false), finRef = useRef(false), quitteRef = useRef(false), autoGazRef = useRef(!!réglages.autoGaz), surFin = useRef(onFin)
  const [chargement, setChargement] = useState(true), [erreur, setErreur] = useState(null)
  const [hud, setHud] = useState(null), [pause, setPause] = useState(false), [bilan, setBilan] = useState(null)
  const [son] = useState(() => sonExterne || créerSon()), [tactile] = useState(() => !!window.matchMedia?.('(pointer: coarse)').matches)
  const [vol, setVol] = useState(() => ({ muet: son.estMuet(), volume: son.volume() }))
  const [dim, setDim] = useState(() => ({ l: window.innerWidth, h: window.innerHeight }))
  const [autoGaz, setAutoGaz] = useState(!!réglages.autoGaz), [infoCaméra, setInfoCaméra] = useState(''), [plein, setPlein] = useState(!!document.fullscreenElement)
  const [antiAppuiLong] = useState(() => créerRefAntiAppuiLong(true)), [passe, setPasse] = useState(0)
  useEffect(() => { surFin.current = onFin; autoGazRef.current = autoGaz })

  const placerPouce = (dx, origine) => {
    const bague = bagueRef.current, pouce = pouceRef.current; if (!bague || !pouce) return
    if (origine) { bague.style.left = `${origine.x}px`; bague.style.top = `${origine.y}px`; bague.style.opacity = '1' } else if (dx === 0) { bague.style.opacity = '.55'; bague.style.left = '26%'; bague.style.top = '70%' }
    pouce.style.transform = `translate(calc(-50% + ${dx}px), -50%)`
  }
  const définirPause = v => {
    if (finRef.current || pauseRef.current === v) return
    pauseRef.current = v; setPause(v); jeuRef.current?.pause(v); entréesRef.current?.vider(); placerPouce(0)
    if (v) sonRef.current?.suspendre(); else sonRef.current?.reprendre()
  }
  const montrerCaméra = () => { const j = jeuRef.current; if (j && !pauseRef.current) { j.basculerCaméra(); setInfoCaméra(j.caméras[j.état.caméra]); setTimeout(() => setInfoCaméra(''), 1400) } }
  // on arrête la boucle de dessin avant de changer de page : sinon la page suivante peut mettre longtemps à s'afficher
  const quitter = () => { quitteRef.current = true; sonRef.current?.silence(); onMenu() }

  useEffect(() => {
    let vivant = true, id = 0, jeu = null, dernierHud = 0, dernièreSignature = '', délai = 0
    const propre = !sonExterne; sonRef.current = son; quitteRef.current = false
    const entrées = créerEntrées({ surPause: () => définirPause(!pauseRef.current), surCaméra: montrerCaméra, surMuet: () => { son.régler(!son.estMuet()); setVol(v => ({ ...v, muet: son.estMuet() })) }, surGeste: () => son.activer(), actif: () => !pauseRef.current })
    entréesRef.current = entrées; entrées.attacher()
    const gestes = ['pointerup', 'touchend', 'click', 'keydown']
    const déverrouiller = () => { son.activer(); if (son.actif()) for (const t of gestes) window.removeEventListener(t, déverrouiller, true) }
    for (const t of gestes) window.addEventListener(t, déverrouiller, true)
    son.activer()
    const caché = () => { if (document.hidden) définirPause(true) }
    document.addEventListener('visibilitychange', caché)
    const surPlein = () => setPlein(!!document.fullscreenElement)
    document.addEventListener('fullscreenchange', surPlein)
    // retour arrière du navigateur : la boucle s'arrête tout de suite pour laisser la page précédente s'afficher
    const surNavigation = () => { if (!/[?&]jeu=course/.test(window.location.hash)) quitteRef.current = true }
    window.addEventListener('hashchange', surNavigation); window.addEventListener('popstate', surNavigation)
    const surRedim = () => { const z = zone.current; if (!z) return; setDim({ l: z.clientWidth, h: z.clientHeight }); if (jeu) jeu.taille(z.clientWidth, z.clientHeight) }
    const obs = new ResizeObserver(surRedim); if (zone.current) obs.observe(zone.current)
    window.addEventListener('resize', surRedim)

    // valeurs rapides écrites directement dans le DOM
    const majRapide = s => {
      if (rChrono.current) rChrono.current.textContent = formaterTemps(s.chrono)
      if (rVignette.current) rVignette.current.style.opacity = String(Math.max(0, Math.min(0.75, (s.vitesse - 90) / 220)))
      if (rVitesse.current) rVitesse.current.textContent = String(Math.round(s.vitesse))
      if (rRapport.current) rRapport.current.textContent = String(s.rapport)
      if (rDiodes.current) { const part = Math.max(0, Math.min(1, s.rpm / s.rpmMax)), d = rDiodes.current.children; for (let i = 0; i < d.length; i++) d[i].style.background = (i + 1) / 12 <= part ? (i < 6 ? VERT : i < 9 ? JAUNE : ROUGE) : ÉTEINT }
      if (rÉcartAvant.current && s.devant) rÉcartAvant.current.textContent = secondes(s.devant.écart, s.vitesse)
      if (rÉcartArrière.current && s.derrière) rÉcartArrière.current.textContent = secondes(s.derrière.écart, s.vitesse)
    }
    // la création prend un moment (circuit, voitures) : on laisse d'abord s'afficher l'écran de chargement
    délai = setTimeout(() => {
      if (!vivant || !cv.current) return
      try {
        jeu = créerJeu(cv.current, { ...réglages, graine: réglages.graine ?? Math.floor(Math.random() * 1e9) + 1, son })
      } catch (e) { setErreur(e && e.message ? e.message : 'Impossible de créer la scène 3D'); setChargement(false); return }
      jeuRef.current = jeu; surRedim(); setChargement(false)
      if (import.meta.env.DEV) { window.__course = jeu; window.__entrees = entrées; window.__son = son }
      let dernier = performance.now()
      const boucle = now => {
        if (quitteRef.current || !vivant) return
        id = requestAnimationFrame(boucle)
        const dtMs = now - dernier; dernier = now
        jeu.image(dtMs, entrées.lire({ autoGaz: autoGazRef.current }))
        if (now - dernierHud > 60) {
          dernierHud = now
          const s = jeu.instantané(); majRapide(s); dessinerCarte(carte.current, jeu.piste, s.position2D)
          const sig = signature(s); if (sig !== dernièreSignature) { dernièreSignature = sig; setHud(s) }
          if (s.fini && !finRef.current) {
            finRef.current = true; son.silence()
            const res = jeu.résultats(), moi = res.find(r => r.humain)
            const b = { position: moi.position, total: res.length, temps: moi.temps, meilleurTour: moi.meilleur, tours: moi.tours.length, voiture: jeu.joueur.spec.id, voitureNom: jeu.joueur.spec.nom, difficulté: réglages.difficulté, date: new Date().toISOString().slice(0, 10), résultats: res, tourMax: réglages.tours }
            b.record = Number.isFinite(b.meilleurTour) && (!réglages.recordAvant || b.meilleurTour < réglages.recordAvant)
            setTimeout(() => { if (vivant) { setBilan(b); surFin.current?.(b) } }, 3200)
          }
        }
      }
      id = requestAnimationFrame(boucle)
    }, 60)
    return () => {
      vivant = false; clearTimeout(délai); cancelAnimationFrame(id); obs.disconnect(); window.removeEventListener('resize', surRedim)
      document.removeEventListener('visibilitychange', caché); document.removeEventListener('fullscreenchange', surPlein)
      window.removeEventListener('hashchange', surNavigation); window.removeEventListener('popstate', surNavigation)
      for (const t of gestes) window.removeEventListener(t, déverrouiller, true)
      entrées.détacher(); son.silence(); if (propre) son.détruire()
      if (jeu) jeu.détruire()
      jeuRef.current = null
      if (import.meta.env.DEV && window.__course === jeu) { delete window.__course; delete window.__entrees; delete window.__son }
      pauseRef.current = false; finRef.current = false
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [passe])

  const rejouer = () => { setBilan(null); setPause(false); setHud(null); setChargement(true); finRef.current = false; pauseRef.current = false; quitteRef.current = false; setPasse(n => n + 1) }
  const basculerPlein = async () => {
    try { if (document.fullscreenElement) await document.exitFullscreen(); else { await document.documentElement.requestFullscreen(); try { await screen.orientation?.lock?.('landscape') } catch { /* non supporté */ } } } catch { /* refusé */ }
  }

  // ----- commandes tactiles -----
  const surVolant = e => {
    const E = entréesRef.current, él = volantRef.current; if (!E || !él) return
    const r = él.getBoundingClientRect(), portée = Math.max(60, Math.min(120, r.width * 0.3))
    if (e.type === 'pointerdown') { origineRef.current = { x: e.clientX - r.left, y: e.clientY - r.top, cx: e.clientX }; placerPouce(0, origineRef.current); try { navigator.vibrate?.(8) } catch { /* ignoré */ } }
    if (e.type === 'pointerup' || e.type === 'pointercancel' || e.type === 'lostpointercapture') { origineRef.current = null; E.tactile.volant = 0; placerPouce(0); return }
    const o = origineRef.current; if (!o) return
    const dx = Math.max(-portée, Math.min(portée, e.clientX - o.cx)), a = Math.abs(dx) / portée
    const v = a < 0.04 ? 0 : Math.sign(dx) * Math.min(1, ((a - 0.04) / 0.8) ** 1.05)
    E.tactile.volant = -v; placerPouce(dx)
  }
  const tenir = (k, v) => { if (entréesRef.current) entréesRef.current.tactile[k] = v; if (v) sonRef.current?.activer() }
  const replacer = () => { if (entréesRef.current) entréesRef.current.tactile.replacer = true }
  const basculerPause = () => définirPause(!pauseRef.current)
  const portrait = dim.h > dim.l, court = dim.h < 520, u = Math.max(0.8, Math.min(1.35, portrait ? dim.l / 390 : Math.min(dim.h / 390, dim.l / 800)))
  const tailles = portrait ? { frein: [96 * u, 96 * u], gaz: [118 * u, 150 * u] } : { frein: [118 * u, 110 * u], gaz: [140 * u, 190 * u] }

  const s = hud
  const feux = s && s.phase === 'grille', taillePlan = court ? 104 : portrait ? 112 : 150
  const panneau = { position: 'absolute', inset: 0, background: 'rgba(8,12,20,.82)', color: TXT, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 14, zIndex: 30, overflowY: 'auto', fontFamily: police }
  const btn = (primaire = false) => ({ minHeight: 46, minWidth: 150, padding: '0 18px', borderRadius: 14, border: `2px solid ${OR}`, background: primaire ? OR : 'transparent', color: primaire ? '#241a00' : OR, fontWeight: 800, fontSize: 15, cursor: 'pointer', fontFamily: police })
  const bas = tactile ? Math.round(tailles.gaz[1] + 26) : 14
  const côté = court || portrait ? 38 : 42

  return (
    <div ref={zone} data-course style={{ position: 'relative', width: '100%', height: '100%', background: '#0b0f16', overflow: 'hidden', ...SANS_SÉLECTION }} onPointerDown={() => sonRef.current?.activer()}>
      <canvas key={passe} ref={cv} aria-label="Course en 3D" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', display: 'block' }} />
      {s && !erreur && <div ref={rVignette} aria-hidden="true" style={{ position: 'absolute', inset: 0, pointerEvents: 'none', opacity: 0, background: 'radial-gradient(ellipse at 50% 55%, rgba(0,0,0,0) 45%, rgba(0,0,0,.55) 100%)', transition: 'opacity .3s' }} />}
      {s && !erreur && (
        <div style={{ position: 'absolute', inset: 0, pointerEvents: 'none', fontFamily: police, color: TXT }} data-hud>
          {/* haut gauche : position et tour */}
          <div style={{ position: 'absolute', top: 'max(8px, env(safe-area-inset-top))', left: 'max(8px, env(safe-area-inset-left))', display: 'grid', gap: 5 }}>
            <div style={{ ...puce(), padding: '5px 11px', display: 'flex', alignItems: 'baseline', gap: 6 }}><span data-position style={{ fontSize: court || portrait ? 26 : 34, fontWeight: 900, lineHeight: 1, color: OR }}>{s.position}</span><span style={{ fontSize: 14, opacity: 0.8 }}>/ {s.total}</span></div>
            <div data-tour style={{ ...puce(), padding: '3px 10px', fontSize: 12, fontWeight: 700, letterSpacing: '.05em' }}>TOUR {s.tour}/{s.tours}</div>
            {!court && !portrait && (
              <div data-classement style={{ ...puce(), padding: '6px 10px', fontSize: 12.5, display: 'grid', gap: 2, minWidth: 118 }}>
                {s.classement.slice(0, 6).map(q => <div key={q.id} style={{ display: 'flex', gap: 6, fontWeight: q.humain ? 800 : 500, color: q.humain ? OR : TXT }}><span style={{ width: 14, textAlign: 'right', opacity: 0.8 }}>{q.position}</span><span style={{ width: 8, height: 8, borderRadius: 4, marginTop: 4, background: hex(q.couleur), flexShrink: 0 }} /><span>{q.nom}</span></div>)}
              </div>
            )}
          </div>
          {/* haut centre : chronos */}
          <div style={{ position: 'absolute', top: 'max(8px, env(safe-area-inset-top))', left: 0, right: 0, display: 'grid', justifyItems: 'center', gap: 4, pointerEvents: 'none' }}>
            <div ref={rChrono} data-chrono style={{ ...puce(), padding: '4px 12px', fontSize: court || portrait ? 17 : 22, fontWeight: 800, fontVariantNumeric: 'tabular-nums', letterSpacing: '.02em', minWidth: court || portrait ? 96 : 120, textAlign: 'center' }} />
            {!portrait && !feux && <div style={{ ...puce(), padding: '3px 10px', fontSize: 12, fontVariantNumeric: 'tabular-nums', display: 'flex', gap: 10, opacity: 0.94 }}><span>Dernier {formaterTemps(s.dernier)}</span><span style={{ color: OR }}>Meilleur {formaterTemps(s.meilleur)}</span></div>}
          </div>
          {/* haut droite : boutons et plan */}
          <div style={{ position: 'absolute', top: 'max(8px, env(safe-area-inset-top))', right: 'max(8px, env(safe-area-inset-right))', display: 'grid', gap: 6, justifyItems: 'end' }}>
            <div style={{ display: 'flex', gap: court || portrait ? 4 : 6 }}>
              <BoutonHud ico="📷" action={montrerCaméra} aria="Changer de caméra" côté={côté} />
              <BoutonHud ico="↺" action={replacer} aria="Remettre la voiture sur la piste" côté={côté} />
              <BoutonHud ico={pause ? '▶' : 'Ⅱ'} action={basculerPause} aria="Pause" côté={côté} />
            </div>
            <canvas ref={carte} width={taillePlan * 2} height={taillePlan * 2} aria-label="Plan du circuit" style={{ ...puce({ borderRadius: 14 }), width: taillePlan, height: taillePlan }} />
          </div>
          {/* centre : feux de départ, messages, alertes */}
          <div style={{ position: 'absolute', top: portrait ? '20%' : '17%', left: 0, right: 0, display: 'grid', justifyItems: 'center', gap: 8 }}>
            {feux && (
              <div data-feux style={{ display: 'flex', gap: 10 }} role="img" aria-label={`Feux de départ : ${s.feux} sur 5`}>
                {[0, 1, 2, 3, 4].map(i => <span key={i} style={{ width: 28, height: 28, borderRadius: 14, background: i < s.feux ? '#ff2a1a' : '#3a0d0b', border: '2px solid #000', boxShadow: i < s.feux ? '0 0 18px #ff2a1a' : 'none' }} />)}
              </div>
            )}
            {feux && <div style={{ ...puce(), padding: '5px 14px', fontSize: 14, fontWeight: 700, textAlign: 'center', maxWidth: '86%' }}>{s.feux < 5 ? 'Prépare-toi…' : 'Attention…'} {tactile ? 'Appuie sur GAZ quand les feux s\'éteignent' : 'Gaz (↑) dès que les feux s\'éteignent'}</div>}
            {s.contreSens && <div role="alert" style={{ padding: '6px 16px', borderRadius: 12, background: '#c4161c', color: '#fff', fontWeight: 900, fontSize: 18, letterSpacing: '.08em' }}>CONTRE-SENS</div>}
            {s.messages.map(m => <div key={m.texte} data-message style={{ padding: '7px 18px', borderRadius: 14, background: m.ton === 'bien' ? 'rgba(30,150,80,.9)' : FOND, color: '#fff', fontWeight: 900, fontSize: 'clamp(18px, 4.5vw, 30px)', letterSpacing: '.04em', border: `1px solid ${CADRE}` }}>{m.texte}</div>)}
            {infoCaméra && <div style={{ ...puce(), padding: '4px 12px', fontSize: 13 }}>Caméra : {infoCaméra}</div>}
          </div>
          {/* bas centre : vitesse, rapport, régime, écarts */}
          <div style={{ position: 'absolute', bottom: `calc(max(10px, env(safe-area-inset-bottom)) + ${tactile && portrait ? bas : tactile ? 6 : 4}px)`, left: 0, right: 0, display: 'grid', justifyItems: 'center', gap: 5 }}>
            <div ref={rDiodes} style={{ display: 'flex', gap: 3 }}>{Array.from({ length: 12 }, (_, i) => <span key={i} style={{ width: 12, height: 7, borderRadius: 2 }} />)}</div>
            <div style={{ ...puce(), padding: '3px 14px', display: 'flex', alignItems: 'baseline', gap: 8 }}>
              <span ref={rVitesse} data-vitesse style={{ fontSize: court || portrait ? 28 : 38, fontWeight: 900, fontVariantNumeric: 'tabular-nums', lineHeight: 1.1, minWidth: court || portrait ? 58 : 82, textAlign: 'right' }} />
              <span style={{ fontSize: 12, opacity: 0.8 }}>km/h</span>
              <span ref={rRapport} data-rapport style={{ fontSize: 22, fontWeight: 900, color: OR, minWidth: 18, textAlign: 'center' }} />
            </div>
            {!court && (s.devant || s.derrière) && <div data-ecarts style={{ display: 'flex', gap: 8, fontSize: 12, whiteSpace: 'nowrap' }}>
              {s.devant && <span style={{ ...puce(), padding: '2px 8px' }}>▲ {s.devant.nom} +<span ref={rÉcartAvant} /> s</span>}
              {s.derrière && <span style={{ ...puce(), padding: '2px 8px' }}>▼ {s.derrière.nom} −<span ref={rÉcartArrière} /> s</span>}
            </div>}
          </div>
        </div>
      )}
      {/* commandes tactiles */}
      {tactile && s && !pause && !bilan && !erreur && (
        <div ref={antiAppuiLong} data-tactile style={{ position: 'absolute', inset: 0, pointerEvents: 'none', ...SANS_SÉLECTION }}>
          {/* volant flottant : pose le doigt n'importe où dans la moitié gauche, puis glisse à gauche ou à droite */}
          <div ref={volantRef} role="group" aria-label="Volant : pose le doigt dans la moitié gauche de l'écran et glisse à gauche ou à droite" data-commande="volant"
            onPointerDown={e => { e.preventDefault(); e.currentTarget.setPointerCapture?.(e.pointerId); sonRef.current?.activer(); surVolant(e) }} onPointerMove={e => { if (e.buttons || e.pointerType === 'touch') surVolant(e) }} onPointerUp={surVolant} onPointerCancel={surVolant} onLostPointerCapture={surVolant} onContextMenu={e => e.preventDefault()}
            style={{ pointerEvents: 'auto', position: 'absolute', left: 0, top: '28%', bottom: 0, width: '54%', touchAction: 'none', ...SANS_SÉLECTION }}>
            <div ref={bagueRef} aria-hidden="true" style={{ position: 'absolute', left: '26%', top: '70%', width: 150 * u, height: 150 * u, marginLeft: -75 * u, marginTop: -75 * u, borderRadius: '50%', border: `3px solid ${CADRE}`, background: 'rgba(12,16,24,.35)', opacity: 0.55, pointerEvents: 'none' }}>
              <span style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', fontSize: 22, opacity: 0.85 }}>◀</span>
              <span style={{ position: 'absolute', right: 10, top: '50%', transform: 'translateY(-50%)', fontSize: 22, opacity: 0.85 }}>▶</span>
              <span ref={pouceRef} style={{ position: 'absolute', left: '50%', top: '50%', width: 64 * u, height: 64 * u, borderRadius: '50%', transform: 'translate(-50%, -50%)', background: OR, border: '3px solid #241a00', boxShadow: '0 3px 10px rgba(0,0,0,.5)' }} />
            </div>
          </div>
          <div style={{ position: 'absolute', right: 'max(10px, env(safe-area-inset-right))', bottom: 'max(10px, env(safe-area-inset-bottom))', display: 'flex', gap: 12, alignItems: 'flex-end', pointerEvents: 'auto' }}>
            <div style={{ display: 'grid', gap: 10 }}><Pédale k="freinMain" lib="FREIN À MAIN" couleur="#ffb020" taille={[tailles.frein[0], 52 * u]} extra={{ fontSize: 12 }} tenir={tenir} /><Pédale k="frein" lib="FREIN" couleur="#ff4a3a" taille={tailles.frein} tenir={tenir} /></div>
            <Pédale k="gaz" lib="GAZ" couleur="#3ddc84" taille={tailles.gaz} extra={{ fontSize: 22 }} tenir={tenir} />
          </div>
        </div>
      )}
      {chargement && !erreur && (
        <div style={{ ...panneau, flexDirection: 'column', gap: 10, background: 'linear-gradient(160deg,#0e1422,#1c2a44)', zIndex: 40 }} role="status" aria-label="Chargement du circuit">
          <div style={{ fontSize: 46 }}>🏎️</div><div style={{ fontWeight: 800, fontSize: 20 }}>Chargement du circuit…</div>
          <div style={{ width: 200, height: 6, borderRadius: 3, background: 'rgba(255,255,255,.15)', overflow: 'hidden' }}><div style={{ width: '40%', height: '100%', background: OR, animation: 'courseCharge 1.2s ease-in-out infinite' }} /></div>
          <style>{'@keyframes courseCharge { 0% { margin-left: -40% } 100% { margin-left: 100% } } @media (prefers-reduced-motion: reduce) { [aria-label="Chargement du circuit"] div div { animation: none !important; width: 100% !important } }'}</style>
        </div>
      )}
      {erreur && (
        <div style={{ ...panneau, flexDirection: 'column', gap: 12, textAlign: 'center', zIndex: 40 }} role="alert"><div style={{ fontSize: 40 }}>⚠️</div><div style={{ fontWeight: 800, fontSize: 18 }}>La 3D n'a pas pu démarrer</div><div style={{ maxWidth: 380, opacity: 0.85, fontSize: 14, lineHeight: 1.5 }}>{erreur}. Ton navigateur ne gère peut-être pas WebGL : essaie avec un autre navigateur ou active l'accélération matérielle.</div><button type="button" onClick={quitter} style={btn(true)}>Retour au garage</button></div>
      )}
      {pause && !bilan && (
        <div style={panneau} role="dialog" aria-label="Pause">
          <div style={{ display: 'grid', gap: 10, justifyItems: 'center', margin: 'auto 0', textAlign: 'center' }}>
            <div style={{ fontSize: 26, fontWeight: 900 }}>Pause</div>
            <div style={{ display: 'grid', gap: 8, fontSize: 14, textAlign: 'left', minWidth: 250 }}>
              <label style={{ display: 'flex', gap: 10, alignItems: 'center', justifyContent: 'space-between' }}>Volume <input type="range" min="0" max="1" step="0.05" value={vol.volume} onChange={e => { sonRef.current?.réglerVolume(+e.target.value); setVol(v => ({ ...v, volume: +e.target.value })) }} style={{ accentColor: OR, width: 140 }} aria-label="Volume" /></label>
              <label style={{ display: 'flex', gap: 10, alignItems: 'center' }}><input type="checkbox" checked={vol.muet} onChange={e => { sonRef.current?.régler(e.target.checked); setVol(v => ({ ...v, muet: e.target.checked })) }} style={{ accentColor: OR, width: 18, height: 18 }} /> Couper le son (M)</label>
              {tactile && <label style={{ display: 'flex', gap: 10, alignItems: 'center' }}><input type="checkbox" checked={autoGaz} onChange={e => setAutoGaz(e.target.checked)} style={{ accentColor: OR, width: 18, height: 18 }} /> Accélération automatique</label>}
            </div>
            <button type="button" autoFocus data-action="reprendre" onClick={() => définirPause(false)} style={btn(true)}>Reprendre</button>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'center' }}>
              <button type="button" data-action="recommencer" onClick={rejouer} style={btn()}>Recommencer</button>
              <button type="button" data-action="quitter" onClick={quitter} style={btn()}>Garage</button>
              {document.documentElement.requestFullscreen && <button type="button" data-action="plein" onClick={basculerPlein} style={btn()}>{plein ? 'Quitter le plein écran' : 'Plein écran'}</button>}
            </div>
            <div style={{ fontSize: 12, opacity: 0.75, maxWidth: 360, lineHeight: 1.5 }}>Clavier : ← → (ou Q/D) volant · ↑ (ou W/Z) gaz · ↓ (ou S) frein · Espace frein à main · C caméra · R replacer · P ou Échap pause · M son. Manette : stick, gâchettes, A frein à main, Y caméra, X replacer.</div>
          </div>
        </div>
      )}
      {bilan && (
        <div style={panneau} role="dialog" aria-label="Résultats de la course" data-resultats>
          <div style={{ display: 'grid', gap: 10, justifyItems: 'center', margin: 'auto 0', textAlign: 'center', width: 'min(100%, 460px)' }}>
            <div style={{ fontSize: 'clamp(22px, 5vw, 32px)', fontWeight: 900, color: OR }}>{bilan.position === 1 ? '🏆 Victoire !' : bilan.position <= 3 ? `🥉 Podium : ${ordinal(bilan.position)} place` : `${ordinal(bilan.position)} place`}</div>
            <div style={{ fontSize: 14, opacity: 0.85 }}>{bilan.voitureNom} · {bilan.tourMax} tour{bilan.tourMax > 1 ? 's' : ''}</div>
            <div style={{ width: '100%', display: 'grid', gap: 3, fontSize: 14, textAlign: 'left' }}>
              {bilan.résultats.map(r => (
                <div key={r.id} style={{ display: 'grid', gridTemplateColumns: '26px 1fr auto', gap: 8, padding: '5px 10px', borderRadius: 8, background: r.humain ? 'rgba(255,207,58,.2)' : 'rgba(255,255,255,.07)', fontWeight: r.humain ? 800 : 500, fontVariantNumeric: 'tabular-nums' }}>
                  <span>{r.position}</span><span>{r.nom} <span style={{ opacity: 0.6, fontSize: 12 }}>{r.voiture}</span></span><span>{r.arrivé ? (r.écart ? `+${r.écart.toFixed(2)} s` : formaterTemps(r.temps)) : 'En course'}</span>
                </div>
              ))}
            </div>
            <div style={{ fontSize: 14 }}>Ton meilleur tour : <b style={{ color: OR }}>{formaterTemps(bilan.meilleurTour)}</b>{bilan.record ? ' — nouveau record !' : ''}</div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'center', marginTop: 4 }}><button type="button" autoFocus data-action="rejouer" onClick={rejouer} style={btn(true)}>Rejouer</button><button type="button" data-action="garage" onClick={quitter} style={btn()}>Garage</button></div>
          </div>
        </div>
      )}
    </div>
  )
}
