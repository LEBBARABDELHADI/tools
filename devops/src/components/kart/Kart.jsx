import { useEffect, useRef, useState } from 'react'
import { SANS_SÉLECTION, créerRefAntiAppuiLong } from '../../lib/jeux/tactile'
import { créerJeuKart, NOMS_OBJETS } from '../../lib/kart/jeu'
import { créerEntrées } from '../../lib/kart/entrees'
import { créerSon } from '../../lib/course/son'
import { FENÊTRE, SAUTS_TNT } from '../../lib/kart/kart'
import { OBJETS } from '../../lib/kart/partie'
import { musiqueActivée, réglerMusique } from '../../lib/kart/musique'

// Course de kart : canvas 3D et tableau de bord inspiré des jeux de kart des années 1990 (chrono, objet encadré, fruits, tour, portraits et rang géant,
// plan du circuit, compteur en arc avec jauge de glissade et réserve de turbo), commandes tactiles (volant flottant, SAUT, TURBO, OBJET, FREIN).
const OR = '#ffd23a', TXT = '#fff'
const fonte = '"Arial Black", Impact, "Segoe UI", system-ui, sans-serif'
const contour = (c = '#2a0e00', e = 3) => ({ WebkitTextStroke: `${e}px ${c}`, paintOrder: 'stroke fill', textShadow: `0 3px 0 ${c}` })
const hex = c => `#${c.toString(16).padStart(6, '0')}`
const ICÔNES = { fusée: '🚀', bombe: '💣', tnt: '🧨', fiole: '🧪', bouclier: '🛡️', turbo: '⚡', horloge: '⏰', masque: '🗿', comète: '☄️' }
const suffixe = n => (n === 1 ? 'er' : 'e')
const chronoCTR = t => { if (t === null || t === undefined || !Number.isFinite(t)) return '–:––:––'; const m = Math.floor(t / 60), s = Math.floor(t % 60), c = Math.floor((t * 100) % 100); return `${m}:${String(s).padStart(2, '0')}:${String(c).padStart(2, '0')}` }

function dessinerCarte(cv, piste, pts) {
  if (!cv) return
  const g = cv.getContext('2d'), l = cv.width, h = cv.height; g.clearRect(0, 0, l, h)
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity
  for (let i = 0; i < piste.n; i += 4) { x0 = Math.min(x0, piste.X[i]); x1 = Math.max(x1, piste.X[i]); z0 = Math.min(z0, piste.Z[i]); z1 = Math.max(z1, piste.Z[i]) }
  const m = 16, k = Math.min((l - 2 * m) / (x1 - x0), (h - 2 * m) / (z1 - z0)), ox = (l - (x1 - x0) * k) / 2 - x0 * k, oz = (h - (z1 - z0) * k) / 2 - z0 * k
  g.lineJoin = 'round'; g.lineCap = 'round'; g.beginPath(); for (let i = 0; i <= piste.n; i += 3) { const j = i % piste.n, X = piste.X[j] * k + ox, Z = piste.Z[j] * k + oz; if (i === 0) g.moveTo(X, Z); else g.lineTo(X, Z) }
  g.closePath(); g.strokeStyle = 'rgba(0,0,0,.45)'; g.lineWidth = 14; g.stroke(); g.strokeStyle = 'rgba(255,255,255,.95)'; g.lineWidth = 9; g.stroke()
  g.textAlign = 'center'; g.textBaseline = 'middle'
  for (const p of pts.slice().sort((a, b) => (a.humain ? 1 : 0) - (b.humain ? 1 : 0))) {
    const X = p.x * k + ox, Z = p.z * k + oz
    g.beginPath(); g.arc(X, Z, p.humain ? 13 : 9, 0, 6.3); g.fillStyle = hex(p.couleur); g.fill(); g.lineWidth = 2.5; g.strokeStyle = p.humain ? OR : '#000'; g.stroke()
    g.font = `${p.humain ? 15 : 11}px sans-serif`; g.fillText(p.emoji, X, Z + 1)
  }
}
// compteur en arc (vert → jaune → rouge), aiguille, vitesse à 3 chiffres, jauge de glissade et réserve de turbo
function dessinerCompteur(cv, s) {
  if (!cv || !s) return
  const g = cv.getContext('2d'), l = cv.width, h = cv.height, cx = l * 0.5, cy = h * 0.62, R = l * 0.38; g.clearRect(0, 0, l, h)
  const a0 = Math.PI * 0.95, a1 = Math.PI * 2.05, n = 14
  for (let i = 0; i < n; i++) { const f = i / n, a = a0 + (a1 - a0) * f, b = a0 + (a1 - a0) * (f + 0.9 / n); g.beginPath(); g.arc(cx, cy, R, a, b); g.lineWidth = l * 0.09; g.strokeStyle = f < 0.5 ? '#3ad84a' : f < 0.78 ? '#ffd23a' : '#ff3a2a'; g.stroke() }
  g.beginPath(); g.arc(cx, cy, R - l * 0.075, a0, a1); g.lineWidth = 3; g.strokeStyle = 'rgba(255,255,255,.55)'; g.stroke()
  const f = Math.max(0, Math.min(1.05, s.vitesse / 200)), a = a0 + (a1 - a0) * f
  g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(a) * R * 0.98, cy + Math.sin(a) * R * 0.98); g.lineWidth = l * 0.03; g.lineCap = 'round'; g.strokeStyle = '#ff9a1a'; g.stroke()
  g.beginPath(); g.arc(cx, cy, l * 0.04, 0, 6.3); g.fillStyle = '#222'; g.fill()
  // vitesse
  const bw = l * 0.3, bh = h * 0.16; g.fillStyle = 'rgba(0,0,0,.7)'; g.fillRect(cx + R * 0.15, cy - bh * 0.2, bw, bh); g.strokeStyle = '#fff'; g.lineWidth = 2; g.strokeRect(cx + R * 0.15, cy - bh * 0.2, bw, bh)
  g.fillStyle = '#fff'; g.font = `bold ${bh * 0.8}px monospace`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(Math.round(s.vitesse)).padStart(3, '0'), cx + R * 0.15 + bw / 2, cy - bh * 0.2 + bh / 2 + 1)
  // jauge de glissade (zone rouge = taper TURBO) puis réserve de turbo
  const jx = l * 0.08, jw = l * 0.84, jy = h * 0.8, jh = h * 0.075
  g.fillStyle = 'rgba(0,0,0,.6)'; g.fillRect(jx - 2, jy - 2, jw + 4, jh + 4)
  const z0 = FENÊTRE[0] / 1.3, z1 = FENÊTRE[1] / 1.3; g.fillStyle = 'rgba(255,60,40,.45)'; g.fillRect(jx + jw * z0, jy, jw * (z1 - z0), jh)
  const fj = Math.min(1, s.jauge / 1.3), dans = s.jauge >= FENÊTRE[0] && s.jauge <= FENÊTRE[1]
  g.fillStyle = dans ? '#ff2a1a' : '#ffffff'; g.fillRect(jx, jy, jw * fj, jh)
  const ry = jy + jh + 5; g.fillStyle = 'rgba(0,0,0,.6)'; g.fillRect(jx - 2, ry - 2, jw + 4, jh + 4)
  g.fillStyle = s.puissance > 1.3 ? '#ff6a2a' : '#3ad8ff'; g.fillRect(jx, ry, jw * Math.min(1, s.réserve / 4), jh)
}
const signature = s => [s.phase, s.feux, s.position, s.total, s.tour, s.tours, s.objet, s.roulette ? 1 : 0, s.boosté ? 1 : 0, s.fruits, s.tnt > 0 ? Math.ceil(s.tnt) : 0, s.secousses, s.masque ? 1 : 0, s.bouclier ? 1 : 0, s.fini ? 1 : 0, s.dernierTour ? 1 : 0, s.messages.map(m => m.texte).join('|'), s.classement.map(q => q.id).join(','), s.glissade ? 1 : 0].join(';')

function Bouton({ k, lib, taille, couleur, tenir, enfant, réf, extra = {} }) {
  const lâcher = e => { tenir(k, 0); e.currentTarget.style.transform = '' }
  return (
    <button ref={réf} type="button" aria-label={lib} data-commande={k} onContextMenu={e => e.preventDefault()}
      onPointerDown={e => { e.preventDefault(); e.currentTarget.setPointerCapture?.(e.pointerId); tenir(k, 1); try { navigator.vibrate?.(8) } catch { /* ignoré */ } e.currentTarget.style.transform = 'scale(.92)' }}
      onPointerUp={lâcher} onPointerCancel={lâcher} onLostPointerCapture={lâcher}
      style={{ width: taille, height: taille, borderRadius: '50%', border: `4px solid ${couleur}`, background: `radial-gradient(circle at 35% 30%, ${couleur}aa, ${couleur}44 70%)`, color: TXT, fontFamily: fonte, fontWeight: 900, fontSize: 13, letterSpacing: '.03em', touchAction: 'none', cursor: 'pointer', transition: 'transform .06s, box-shadow .08s', display: 'grid', placeItems: 'center', padding: 0, boxShadow: '0 4px 12px rgba(0,0,0,.45)', ...contour('#000', 1), ...SANS_SÉLECTION, ...extra }}>{enfant || lib}</button>
  )
}

export default function Kart({ réglages, son: sonExterne = null, coupe = null, onFin, onSuivant, onMenu }) {
  const zone = useRef(null), cv = useRef(null), carte = useRef(null), compteur = useRef(null), jeuRef = useRef(null), entréesRef = useRef(null), sonRef = useRef(null)
  const volantRef = useRef(null), bagueRef = useRef(null), pouceRef = useRef(null), origineRef = useRef(null), rTemps = useRef(null), rTurbo = useRef(null), rRoulette = useRef(null), rLignes = useRef(null)
  const pauseRef = useRef(false), finRef = useRef(false), quitteRef = useRef(false), autoGazRef = useRef(!!réglages.autoGaz), surFin = useRef(onFin)
  const [chargement, setChargement] = useState(true), [erreur, setErreur] = useState(null), [hud, setHud] = useState(null), [pause, setPause] = useState(false), [bilan, setBilan] = useState(null)
  const [son] = useState(() => sonExterne || créerSon()), [tactile] = useState(() => !!window.matchMedia?.('(pointer: coarse)').matches)
  const [dim, setDim] = useState(() => ({ l: window.innerWidth, h: window.innerHeight })), [autoGaz, setAutoGaz] = useState(!!réglages.autoGaz), [antiAppuiLong] = useState(() => créerRefAntiAppuiLong(true)), [passe, setPasse] = useState(0)
  const [vol, setVol] = useState(() => ({ muet: son.estMuet(), volume: son.volume(), musique: musiqueActivée() })), [portraits, setPortraits] = useState({})
  useEffect(() => { surFin.current = onFin; autoGazRef.current = autoGaz })

  const placerPouce = (dx, origine) => { const b = bagueRef.current, p = pouceRef.current; if (!b || !p) return; if (origine) { b.style.left = `${origine.x}px`; b.style.top = `${origine.y}px`; b.style.opacity = '1' } else if (dx === 0) { b.style.opacity = '.5'; b.style.left = '30%'; b.style.top = '64%' } p.style.transform = `translate(calc(-50% + ${dx}px), -50%)` }
  const définirPause = v => { if (finRef.current || pauseRef.current === v) return; pauseRef.current = v; setPause(v); jeuRef.current?.pause(v); entréesRef.current?.vider(); placerPouce(0); if (v) sonRef.current?.suspendre(); else sonRef.current?.reprendre() }
  const quitter = f => () => { quitteRef.current = true; sonRef.current?.silence(); jeuRef.current?.musique?.arrêter(); f?.() }

  useEffect(() => {
    let vivant = true, id = 0, jeu = null, dernierHud = 0, dernièreSig = '', délai = 0
    const propre = !sonExterne; sonRef.current = son; quitteRef.current = false
    const entrées = créerEntrées({ surPause: () => définirPause(!pauseRef.current), surMuet: () => { son.régler(!son.estMuet()); setVol(v => ({ ...v, muet: son.estMuet() })) }, surGeste: () => son.activer(), actif: () => !pauseRef.current })
    entréesRef.current = entrées; entrées.attacher()
    const gestes = ['pointerup', 'touchend', 'click', 'keydown']
    const déverrouiller = () => { son.activer(); if (son.actif()) for (const t of gestes) window.removeEventListener(t, déverrouiller, true) }
    for (const t of gestes) window.addEventListener(t, déverrouiller, true); son.activer()
    const caché = () => { if (document.hidden) définirPause(true) }; document.addEventListener('visibilitychange', caché)
    const surNav = () => { if (!/[?&]jeu=kart/.test(window.location.hash)) quitteRef.current = true }; window.addEventListener('hashchange', surNav); window.addEventListener('popstate', surNav)
    const surRedim = () => { const z = zone.current; if (!z) return; setDim({ l: z.clientWidth, h: z.clientHeight }); if (jeu) jeu.taille(z.clientWidth, z.clientHeight) }
    const obs = new ResizeObserver(surRedim); if (zone.current) obs.observe(zone.current); window.addEventListener('resize', surRedim)
    let rouletteI = 0
    const rapide = s => {
      if (rTemps.current) rTemps.current.textContent = chronoCTR(s.temps)
      dessinerCompteur(compteur.current, s)
      const dans = s.glissade && s.jauge >= FENÊTRE[0] && s.jauge <= FENÊTRE[1] && s.turbosGlissade < 3
      if (rTurbo.current) { rTurbo.current.style.boxShadow = dans ? '0 0 26px 8px #ff3a1a' : '0 4px 12px rgba(0,0,0,.45)'; rTurbo.current.style.borderColor = dans ? '#ff3a1a' : '#ff9a2a' }
      if (rRoulette.current && s.roulette) { rouletteI = (rouletteI + 1) % OBJETS.length; rRoulette.current.textContent = ICÔNES[OBJETS[rouletteI]] }
      if (rLignes.current) rLignes.current.style.opacity = String(s.réserve > 0 || s.masque ? Math.min(0.85, 0.35 + s.vitesse / 300) : 0)
    }
    délai = setTimeout(() => {
      if (!vivant || !cv.current) return
      try { jeu = créerJeuKart(cv.current, { ...réglages, graine: réglages.graine ?? Math.floor(Math.random() * 1e9) + 1, son }) } catch (e) { setErreur(e && e.message ? e.message : 'Impossible de créer la scène 3D'); setChargement(false); return }
      jeuRef.current = jeu; surRedim(); setChargement(false); setPortraits(jeu.portraits || {})
      if (import.meta.env.DEV) { window.__kart = jeu; window.__entrees = entrées; window.__son = son }
      let dernier = performance.now()
      const boucle = now => {
        if (quitteRef.current || !vivant) return
        id = requestAnimationFrame(boucle); const dtMs = now - dernier; dernier = now
        jeu.image(dtMs, entrées.lire({ autoGaz: autoGazRef.current }))
        if (now - dernierHud > 50) {
          dernierHud = now; const s = jeu.instantané(); rapide(s); dessinerCarte(carte.current, jeu.circuit.piste, s.position2D)
          const sig = signature(s); if (sig !== dernièreSig) { dernièreSig = sig; setHud(s) }
          if (s.fini && !finRef.current) {
            finRef.current = true; son.silence(); const res = jeu.résultats(), moi = res.find(r => r.humain)
            const b = { résultats: res, position: moi.position, meilleurTour: moi.meilleur, temps: moi.temps, circuitId: réglages.circuitId, persoId: réglages.persoId, date: new Date().toISOString().slice(0, 10), boss: !!réglages.boss }
            b.record = Number.isFinite(b.meilleurTour) && (!réglages.recordAvant || b.meilleurTour < réglages.recordAvant)
            setTimeout(() => { if (vivant) { setBilan(b); surFin.current?.(b) } }, 3000)
          }
        }
      }
      id = requestAnimationFrame(boucle)
    }, 60)
    return () => {
      vivant = false; clearTimeout(délai); cancelAnimationFrame(id); obs.disconnect(); window.removeEventListener('resize', surRedim); document.removeEventListener('visibilitychange', caché)
      window.removeEventListener('hashchange', surNav); window.removeEventListener('popstate', surNav); for (const t of gestes) window.removeEventListener(t, déverrouiller, true)
      entrées.détacher(); son.silence(); if (propre) son.détruire(); if (jeu) jeu.détruire(); jeuRef.current = null
      if (import.meta.env.DEV && window.__kart === jeu) { delete window.__kart; delete window.__entrees; delete window.__son }
      pauseRef.current = false; finRef.current = false
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [passe])

  const rejouer = () => { setBilan(null); setPause(false); setHud(null); setChargement(true); finRef.current = false; pauseRef.current = false; quitteRef.current = false; setPasse(n => n + 1) }
  const surVolant = e => {
    const E = entréesRef.current, él = volantRef.current; if (!E || !él) return
    const r = él.getBoundingClientRect(), portée = Math.max(50, Math.min(100, r.width * 0.25))
    if (e.type === 'pointerdown') { origineRef.current = { x: e.clientX - r.left, y: e.clientY - r.top, cx: e.clientX }; placerPouce(0, origineRef.current) }
    if (e.type === 'pointerup' || e.type === 'pointercancel' || e.type === 'lostpointercapture') { origineRef.current = null; E.tactile.volant = 0; placerPouce(0); return }
    const o = origineRef.current; if (!o) return
    const dx = Math.max(-portée, Math.min(portée, e.clientX - o.cx)), a = Math.abs(dx) / portée
    E.tactile.volant = a < 0.05 ? 0 : -Math.sign(dx) * Math.min(1, ((a - 0.05) / 0.75) ** 1.05); placerPouce(dx)
  }
  const tenir = (k, v) => { const E = entréesRef.current; if (!E) return; if (k === 'objet' || k === 'turbo') { if (v) E.tactile[k] = true } else E.tactile[k] = v; if (v) sonRef.current?.activer() }

  const portrait = dim.h > dim.l, court = dim.h < 470, u = Math.max(0.78, Math.min(1.3, portrait ? dim.l / 390 : Math.min(dim.h / 390, dim.l / 820)))
  const s = hud, feux = s && s.phase === 'grille', taillePlan = Math.round((portrait ? 110 : court ? 112 : 150) * (portrait ? 1 : u))
  const panneau = { position: 'absolute', inset: 0, background: 'rgba(30,8,50,.86)', color: TXT, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 14, zIndex: 30, overflowY: 'auto', fontFamily: fonte }
  const btn = (primaire = false) => ({ minHeight: 46, minWidth: 150, padding: '0 18px', borderRadius: 14, border: `3px solid ${OR}`, background: primaire ? OR : 'transparent', color: primaire ? '#2a1a00' : OR, fontWeight: 900, fontSize: 15, cursor: 'pointer', fontFamily: fonte, fontStyle: 'italic' })
  const gros = Math.round(96 * u), moyen = Math.round(80 * u), petit = Math.round(62 * u), tailleCompteur = Math.round((tactile ? 112 : 170) * u)
  const totaux = bilan && coupe ? bilan.résultats.map(r => ({ ...r, total: (coupe.totaux?.[r.id] || 0) + r.points })).sort((a, b) => b.total - a.total) : null
  const grandRang = Math.round((portrait ? 64 : court ? 62 : 92) * (portrait ? 1 : u))

  return (
    <div ref={zone} data-kart style={{ position: 'relative', width: '100%', height: '100%', background: '#120818', overflow: 'hidden', ...SANS_SÉLECTION }} onPointerDown={() => sonRef.current?.activer()}>
      <canvas key={passe} ref={cv} aria-label="Course de kart en 3D" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', display: 'block' }} />
      {/* lignes de vitesse pendant les turbos */}
      <div ref={rLignes} aria-hidden="true" style={{ position: 'absolute', inset: 0, pointerEvents: 'none', opacity: 0, transition: 'opacity .2s', background: 'repeating-conic-gradient(from 0deg at 50% 55%, rgba(255,255,255,.0) 0deg 4deg, rgba(255,255,255,.22) 4deg 4.6deg, rgba(255,255,255,0) 4.6deg 9deg)', WebkitMaskImage: 'radial-gradient(ellipse at 50% 55%, transparent 38%, #000 75%)', maskImage: 'radial-gradient(ellipse at 50% 55%, transparent 38%, #000 75%)' }} />
      {s && !erreur && (
        <div data-hud style={{ position: 'absolute', inset: 0, pointerEvents: 'none', fontFamily: fonte, color: TXT, fontStyle: 'italic' }}>
          {/* haut gauche : chrono de course, portraits, rang géant */}
          <div style={{ position: 'absolute', top: 'max(8px, env(safe-area-inset-top))', left: 'max(10px, env(safe-area-inset-left))', display: 'grid', gap: 4, justifyItems: 'start' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}><span style={{ fontSize: 20, fontStyle: 'normal' }}>⏱️</span><span ref={rTemps} data-temps style={{ fontSize: portrait ? 19 : 24, fontWeight: 900, color: '#ff6a3a', fontVariantNumeric: 'tabular-nums', ...contour('#2a0600', 2) }} /></div>
            <div aria-label="Classement" style={{ display: 'grid', gap: 3, marginTop: 4 }}>
              {s.classement.slice(0, court ? 4 : 6).map(q => (
                <div key={q.id} style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                  <span style={{ width: 16, fontSize: 14, fontWeight: 900, textAlign: 'right', ...contour('#000', 1) }}>{q.position}</span>
                  <span style={{ width: 30 * u, height: 30 * u, borderRadius: 8, background: hex(q.couleur), border: `3px solid ${q.humain ? OR : q.boss ? '#ff3a3a' : '#fff'}`, display: 'grid', placeItems: 'center', fontSize: 17 * u, fontStyle: 'normal', boxShadow: '0 2px 4px rgba(0,0,0,.5)', transform: 'rotate(-4deg)', overflow: 'hidden' }}>{portraits[q.perso] ? <img src={portraits[q.perso]} alt={q.nom} style={{ width: '125%', height: '125%', objectFit: 'cover' }} /> : q.emoji}</span>
                </div>
              ))}
            </div>
            <div data-position style={{ fontSize: grandRang, lineHeight: 0.9, fontWeight: 900, background: 'linear-gradient(180deg, #ffd23a, #ff6a1a 55%, #d81a0a)', WebkitBackgroundClip: 'text', backgroundClip: 'text', color: 'transparent', WebkitTextStroke: '3px #2a0600', marginTop: 2, filter: 'drop-shadow(0 4px 0 #2a0600)' }}>{s.position}<span style={{ fontSize: '.36em', verticalAlign: 'top', marginLeft: 2, WebkitTextFillColor: OR, color: OR, WebkitTextStroke: '1.5px #2a0600', background: 'none' }}>{suffixe(s.position)}</span></div>
          </div>
          {/* haut centre : objet encadré et fruits */}
          <div style={{ position: 'absolute', top: 'max(6px, env(safe-area-inset-top))', left: 0, right: 0, display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 14 }}>
            <div data-objet aria-label={s.objet ? NOMS_OBJETS[s.objet] : 'Aucun objet'} style={{ width: 62 * u, height: 62 * u, display: 'grid', placeItems: 'center', fontSize: 34 * u, fontStyle: 'normal', background: s.objet || s.roulette ? 'linear-gradient(160deg, #fff, #c8c8d0)' : 'rgba(20,20,30,.45)', border: `4px solid ${s.boosté ? '#ff2a1a' : s.objet || s.roulette ? '#2a2a3a' : 'rgba(255,255,255,.55)'}`, borderRadius: 10, transform: 'rotate(-5deg)', boxShadow: s.boosté ? '0 0 18px 4px #ff3a1a' : '0 3px 8px rgba(0,0,0,.5)' }}>
              {s.roulette ? <span ref={rRoulette}>❔</span> : s.objet ? ICÔNES[s.objet] : <span style={{ opacity: 0.6, fontSize: 22 * u, color: '#fff' }}>?</span>}
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 2 }}><span style={{ fontSize: 30 * u, fontStyle: 'normal', filter: s.fruits >= 10 ? 'drop-shadow(0 0 8px #ffb02a)' : 'none' }}>🥭</span><span data-fruits style={{ fontSize: 30 * u, fontWeight: 900, color: '#ff9a2a', ...contour('#3a1200', 3) }}>×{s.fruits}</span></div>
          </div>
          {/* haut droite : tour, pause, plan */}
          <div style={{ position: 'absolute', top: 'max(6px, env(safe-area-inset-top))', right: 'max(10px, env(safe-area-inset-right))', display: 'grid', gap: 4, justifyItems: 'end' }}>
            <div style={{ display: 'flex', flexDirection: portrait ? 'column-reverse' : 'row', alignItems: portrait ? 'flex-end' : 'center', gap: portrait ? 2 : 10 }}>
              <div data-tour style={{ display: 'flex', alignItems: 'baseline', gap: 4, ...contour('#000', 2) }}><span style={{ fontSize: 15 * u, fontWeight: 900 }}>TOUR</span><span style={{ fontSize: 36 * u, fontWeight: 900 }}>{s.tour}</span><span style={{ fontSize: 22 * u, fontWeight: 900 }}>/{s.tours}</span></div>
              <button type="button" aria-label="Pause" onClick={() => définirPause(!pauseRef.current)} style={{ pointerEvents: 'auto', width: 40, height: 40, borderRadius: 12, border: '2px solid rgba(255,255,255,.6)', background: 'rgba(0,0,0,.45)', color: '#fff', fontSize: 16, fontWeight: 900, cursor: 'pointer', fontStyle: 'normal' }}>{pause ? '▶' : 'Ⅱ'}</button>
            </div>
            <canvas ref={carte} width={taillePlan * 2} height={taillePlan * 2} aria-label="Plan du circuit" style={{ width: taillePlan, height: taillePlan }} />
          </div>
          {/* centre : feux, messages, caisse sur la tête */}
          <div style={{ position: 'absolute', top: portrait ? '22%' : '20%', left: 0, right: 0, display: 'grid', justifyItems: 'center', gap: 8 }}>
            {(feux || (s.phase === 'course' && s.temps < 1)) && <div data-feux role="img" aria-label={`Feux : ${s.feux} sur 3`} style={{ display: 'flex', gap: 10, padding: '8px 14px', borderRadius: 40, background: 'rgba(0,0,0,.55)', border: '3px solid #c8a040' }}>{[0, 1, 2, 3].map(i => { const vert = s.phase === 'course', allumé = i === 3 ? vert : !vert && i < s.feux; return <span key={i} style={{ width: 36 * u, height: 36 * u, borderRadius: '50%', background: allumé ? (i === 3 ? 'radial-gradient(circle at 35% 30%, #c8ffc8, #2aff4a 45%, #0a8a1a)' : 'radial-gradient(circle at 35% 30%, #ffd0c8, #ff2a1a 45%, #8a0a0a)') : (i === 3 ? '#0a2a10' : '#3a0a08'), border: '3px solid #000', boxShadow: allumé ? `0 0 20px ${i === 3 ? '#2aff4a' : '#ff2a1a'}` : 'none' }} /> })}</div>}
            {feux && <div style={{ fontSize: 15 * u, fontWeight: 900, textAlign: 'center', maxWidth: '86%', ...contour('#000', 1) }}>{tactile ? 'Gaz automatique : départ turbo au feu vert !' : 'Accélère (↑) pile au feu vert : départ turbo !'}</div>}
            {s.tnt > 0 && <div data-tnt style={{ display: 'grid', justifyItems: 'center' }}><div style={{ fontSize: 70 * u, fontWeight: 900, color: '#ff3a1a', ...contour('#2a0000', 3) }}>{Math.ceil(s.tnt)}</div><div style={{ fontSize: 18 * u, fontWeight: 900, ...contour('#000', 2) }}>SAUTE ! {'●'.repeat(s.secousses)}{'○'.repeat(Math.max(0, SAUTS_TNT - s.secousses))}</div></div>}
            {s.messages.map(m => <div key={m.texte} data-message style={m.ton === 'dernier' ? { fontSize: `clamp(34px, ${portrait ? 11 : 7}vw, 72px)`, fontWeight: 900, background: 'linear-gradient(180deg, #ffe23a, #ff7a1a 60%, #e01a0a)', WebkitBackgroundClip: 'text', backgroundClip: 'text', color: 'transparent', WebkitTextStroke: '3px #2a0600', filter: 'drop-shadow(0 5px 0 #2a0600)', transform: 'rotate(-4deg)' } : { fontSize: `clamp(20px, ${portrait ? 6 : 4}vw, 34px)`, fontWeight: 900, color: m.ton === 'mal' ? '#ff5a4a' : m.ton === 'bien' ? '#7aff5a' : '#fff', ...contour('#000', 3) }}>{m.texte}</div>)}
          </div>
          {/* compteur en arc (bas droite sur ordinateur, bas centre sur téléphone) */}
          <canvas ref={compteur} width={tailleCompteur * 2} height={Math.round(tailleCompteur * 1.3)} aria-hidden="true" style={{ position: 'absolute', width: tailleCompteur, height: Math.round(tailleCompteur * 0.65), bottom: `max(${tactile && portrait ? Math.round(gros * 2.3) : 2}px, env(safe-area-inset-bottom))`, ...(tactile ? { left: '50%', transform: 'translateX(-50%)' } : { right: 'max(12px, env(safe-area-inset-right))' }) }} />
        </div>
      )}
      {/* commandes tactiles */}
      {tactile && s && !pause && !bilan && !erreur && (
        <div ref={antiAppuiLong} data-tactile style={{ position: 'absolute', inset: 0, pointerEvents: 'none', ...SANS_SÉLECTION }}>
          <div ref={volantRef} role="group" aria-label="Volant : pose le doigt dans la moitié gauche et glisse" data-commande="volant"
            onPointerDown={e => { e.preventDefault(); e.currentTarget.setPointerCapture?.(e.pointerId); sonRef.current?.activer(); surVolant(e) }} onPointerMove={e => { if (e.buttons || e.pointerType === 'touch') surVolant(e) }} onPointerUp={surVolant} onPointerCancel={surVolant} onLostPointerCapture={surVolant} onContextMenu={e => e.preventDefault()}
            style={{ pointerEvents: 'auto', position: 'absolute', left: 0, top: portrait ? '45%' : '30%', bottom: 0, width: portrait ? '48%' : '42%', touchAction: 'none', ...SANS_SÉLECTION }}>
            <div ref={bagueRef} aria-hidden="true" style={{ position: 'absolute', left: '30%', top: '64%', width: 140 * u, height: 140 * u, marginLeft: -70 * u, marginTop: -70 * u, borderRadius: '50%', border: '4px solid rgba(255,255,255,.5)', background: 'rgba(0,0,0,.25)', opacity: 0.5, pointerEvents: 'none' }}>
              <span style={{ position: 'absolute', left: 8, top: '50%', transform: 'translateY(-50%)', fontSize: 22, color: '#fff' }}>◀</span><span style={{ position: 'absolute', right: 8, top: '50%', transform: 'translateY(-50%)', fontSize: 22, color: '#fff' }}>▶</span>
              <span ref={pouceRef} style={{ position: 'absolute', left: '50%', top: '50%', width: 60 * u, height: 60 * u, borderRadius: '50%', transform: 'translate(-50%, -50%)', background: 'radial-gradient(circle at 35% 30%, #fff3b0, #ffd23a 50%, #c88a00)', border: '3px solid #3a2400', boxShadow: '0 3px 10px rgba(0,0,0,.5)' }} />
            </div>
          </div>
          <div style={{ position: 'absolute', right: 'max(10px, env(safe-area-inset-right))', bottom: 'max(10px, env(safe-area-inset-bottom))', display: 'grid', gridTemplateColumns: 'auto auto', gap: 10 * u, alignItems: 'end', justifyItems: 'center', pointerEvents: 'auto' }}>
            <Bouton k="frein" lib="FREIN" taille={petit} couleur="#ff4a3a" tenir={tenir} />
            <Bouton k="objet" lib="OBJET" taille={moyen} couleur="#ffd23a" tenir={tenir} enfant={<span style={{ fontSize: s.objet ? 34 * u : 13, fontStyle: 'normal' }}>{s.objet ? ICÔNES[s.objet] : 'OBJET'}</span>} />
            <Bouton k="turbo" lib="TURBO" taille={moyen} couleur="#ff9a2a" tenir={tenir} réf={rTurbo} enfant={<span>⚡<br />TURBO</span>} />
            <Bouton k="saut" lib="SAUT / GLISSADE" taille={gros} couleur="#3aa8ff" tenir={tenir} enfant={<span style={{ fontSize: 13 }}>SAUT<br /><span style={{ fontSize: 10 }}>GLISSADE</span></span>} />
            {!autoGaz && <><span /><Bouton k="gaz" lib="GAZ" taille={gros} couleur="#3ddc84" tenir={tenir} /></>}
          </div>
        </div>
      )}
      {chargement && !erreur && <div style={{ ...panneau, flexDirection: 'column', gap: 10, background: 'linear-gradient(160deg,#2a0a4a,#d0482a 70%,#ffb02a)', zIndex: 40 }} role="status" aria-label="Chargement du circuit"><div style={{ fontSize: 54 }}>🏁</div><div style={{ fontWeight: 900, fontSize: 22, fontStyle: 'italic', ...contour('#2a0600', 2) }}>CHARGEMENT…</div></div>}
      {erreur && <div style={{ ...panneau, flexDirection: 'column', gap: 12, textAlign: 'center', zIndex: 40 }} role="alert"><div style={{ fontSize: 40 }}>⚠️</div><div style={{ fontWeight: 800, fontSize: 18 }}>La 3D n'a pas pu démarrer</div><div style={{ maxWidth: 380, opacity: 0.85, fontSize: 14, fontFamily: 'system-ui' }}>{erreur}. Essaie un autre navigateur ou active l'accélération matérielle.</div><button type="button" onClick={quitter(onMenu)} style={btn(true)}>Retour</button></div>}
      {pause && !bilan && (
        <div style={panneau} role="dialog" aria-label="Pause"><div style={{ display: 'grid', gap: 10, justifyItems: 'center', margin: 'auto 0', textAlign: 'center' }}>
          <div style={{ fontSize: 30, fontWeight: 900, fontStyle: 'italic', color: OR, ...contour('#2a0600', 2) }}>PAUSE</div>
          <div style={{ display: 'grid', gap: 8, fontSize: 14, textAlign: 'left', minWidth: 250, fontFamily: 'system-ui', fontWeight: 600 }}>
            <label style={{ display: 'flex', gap: 10, alignItems: 'center', justifyContent: 'space-between' }}>Volume <input type="range" min="0" max="1" step="0.05" value={vol.volume} onChange={e => { sonRef.current?.réglerVolume(+e.target.value); setVol(v => ({ ...v, volume: +e.target.value })) }} style={{ accentColor: OR, width: 140 }} aria-label="Volume" /></label>
            <label style={{ display: 'flex', gap: 10, alignItems: 'center' }}><input type="checkbox" checked={vol.muet} onChange={e => { sonRef.current?.régler(e.target.checked); setVol(v => ({ ...v, muet: e.target.checked })) }} style={{ accentColor: OR, width: 18, height: 18 }} /> Couper le son (M)</label>
            <label style={{ display: 'flex', gap: 10, alignItems: 'center' }}><input type="checkbox" checked={vol.musique} onChange={e => { const v = e.target.checked; réglerMusique(v); jeuRef.current?.musique?.activer(v); setVol(x => ({ ...x, musique: v })) }} style={{ accentColor: OR, width: 18, height: 18 }} /> Musique</label>
            {tactile && <label style={{ display: 'flex', gap: 10, alignItems: 'center' }}><input type="checkbox" checked={autoGaz} onChange={e => setAutoGaz(e.target.checked)} style={{ accentColor: OR, width: 18, height: 18 }} /> Accélération automatique</label>}
          </div>
          <button type="button" autoFocus data-action="reprendre" onClick={() => définirPause(false)} style={btn(true)}>REPRENDRE</button>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'center' }}><button type="button" data-action="recommencer" onClick={rejouer} style={btn()}>RECOMMENCER</button><button type="button" data-action="quitter" onClick={quitter(onMenu)} style={btn()}>MENU</button></div>
          <div style={{ fontSize: 12, opacity: 0.8, maxWidth: 380, lineHeight: 1.5, fontFamily: 'system-ui', fontStyle: 'normal' }}>Clavier : ← → volant · ↑ gaz · ↓ frein · Espace (maintenu) saut et glissade · Maj turbo quand la jauge est dans le rouge · E objet (↓ tenu : lâché derrière) · P pause · M son. Manette : R1 glissade, L1 turbo, B objet.</div>
        </div></div>
      )}
      {bilan && (
        <div style={panneau} role="dialog" aria-label="Résultats" data-resultats><div style={{ display: 'grid', gap: 10, justifyItems: 'center', margin: 'auto 0', textAlign: 'center', width: 'min(100%, 480px)' }}>
          <div style={{ fontSize: 'clamp(30px, 7vw, 48px)', fontWeight: 900, fontStyle: 'italic', background: 'linear-gradient(180deg, #ffe23a, #ff7a1a 60%, #e01a0a)', WebkitBackgroundClip: 'text', backgroundClip: 'text', color: 'transparent', WebkitTextStroke: '2px #2a0600' }}>{bilan.position === 1 ? (bilan.boss ? 'BOSS BATTU !' : 'VICTOIRE !') : `${bilan.position}${suffixe(bilan.position)} PLACE`}</div>
          {coupe && <div style={{ fontSize: 13, opacity: 0.85, fontFamily: 'system-ui' }}>{coupe.titre || 'Coupe'} · course {coupe.numéro}/{coupe.total}</div>}
          {(() => {
            const liste = coupe ? totaux : bilan.résultats, trois = liste.slice(0, 3), ordre = [trois[1], trois[0], trois[2]].filter(Boolean)
            return (
              <div data-podium style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'center', gap: 6, width: '100%', marginTop: 2, paddingBottom: 4, borderBottom: '4px solid #2a0600', marginBottom: 4 }}>
                {ordre.map(r => {
                  const rang = trois.indexOf(r) + 1, h = [78, 56, 40][rang - 1], c = ['#ffd23a', '#d4dae2', '#d98e4e'][rang - 1]
                  return (
                    <div key={r.id} style={{ flex: '1 1 0', maxWidth: 124, display: 'grid', justifyItems: 'center', gap: 1, fontFamily: 'system-ui' }}>
                      {rang === 1 && <span style={{ fontSize: 20, lineHeight: 1 }}>👑</span>}
                      <span style={{ width: rang === 1 ? 54 : 44, height: rang === 1 ? 54 : 44, borderRadius: 10, border: `3px solid ${r.humain ? '#ffd23a' : '#fff'}`, overflow: 'hidden', display: 'grid', placeItems: 'center', background: '#2a1a40', transform: `rotate(${rang === 1 ? 0 : rang === 2 ? -4 : 4}deg)` }}>{portraits[r.perso] ? <img src={portraits[r.perso]} alt="" style={{ width: '125%', height: '125%', objectFit: 'cover' }} /> : <span>🏁</span>}</span>
                      <span style={{ fontWeight: 800, fontSize: 12, maxWidth: '100%', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{r.nom}</span>
                      <div style={{ height: h, width: '100%', background: `linear-gradient(180deg, ${c}, ${c}99)`, borderRadius: '8px 8px 0 0', border: '2px solid #2a0600', borderBottom: 'none', display: 'grid', placeItems: 'center', fontSize: 26, fontWeight: 900, color: '#2a0600', fontStyle: 'italic' }}>{rang}</div>
                    </div>
                  )
                })}
              </div>
            )
          })()}
          <div style={{ width: '100%', display: 'grid', gap: 3, fontSize: 14, textAlign: 'left', fontFamily: 'system-ui', fontWeight: 600 }}>
            {(coupe ? totaux : bilan.résultats).map((r, i) => i < 3 ? null : (
              <div key={r.id} style={{ display: 'grid', gridTemplateColumns: '26px 1fr auto', gap: 8, padding: '5px 10px', borderRadius: 8, background: r.humain ? 'rgba(255,210,58,.25)' : 'rgba(255,255,255,.08)', fontWeight: r.humain ? 800 : 500, fontVariantNumeric: 'tabular-nums' }}>
                <span>{i + 1}</span><span>{r.nom}</span><span>{coupe ? `${r.total} pts (+${r.points})` : r.arrivé ? chronoCTR(r.temps) : 'En course'}</span>
              </div>
            ))}
          </div>
          {réglages.mode === 'aventure' && bilan.position === 1 && <div style={{ fontSize: 20, fontWeight: 900 }}>🏆 TROPHÉE GAGNÉ !</div>}
          {réglages.mode === 'aventure' && bilan.position > 1 && <div style={{ fontSize: 14, fontFamily: 'system-ui' }}>Il faut finir premier pour gagner le trophée de ce circuit.</div>}
          {!coupe && <div style={{ fontSize: 14, fontFamily: 'system-ui' }}>Meilleur tour : <b style={{ color: OR }}>{chronoCTR(bilan.meilleurTour)}</b>{bilan.record ? ' — nouveau record !' : ''}</div>}
          {coupe && coupe.numéro === coupe.total && <div style={{ fontSize: 20, fontWeight: 900 }}>{totaux[0].humain ? '🏆 TROPHÉE D\'OR !' : totaux[1]?.humain ? '🥈 TROPHÉE D\'ARGENT' : totaux[2]?.humain ? '🥉 TROPHÉE DE BRONZE' : 'PAS DE TROPHÉE…'}</div>}
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'center', marginTop: 4 }}>
            {coupe && coupe.numéro < coupe.total ? <button type="button" autoFocus data-action="suivant" onClick={quitter(onSuivant)} style={btn(true)}>COURSE SUIVANTE ▶</button> : <button type="button" autoFocus data-action="rejouer" onClick={rejouer} style={btn(true)}>REJOUER</button>}
            <button type="button" data-action="menu" onClick={quitter(onMenu)} style={btn()}>MENU</button>
          </div>
        </div></div>
      )}
    </div>
  )
}
