import { useEffect, useRef, useState } from 'react'
import { SANS_SÉLECTION, créerRefAntiAppuiLong } from '../../lib/jeux/tactile'
import { créerCroix, TAILLES } from '../../lib/jeux/croix'

// Commandes tactiles du Super Plombier : croix flottante à un pouce (glisser = marcher, à fond = courir) et boutons A (saut) / B (course)
// en arc de cercle sous l'autre pouce. Tailles proportionnelles à l'écran, réglables ; option gaucher. Se place sur tout l'écran,
// donc dans les bandes noires autour du jeu quand il y en a.
const GB = { fond: '#0f380f', moyen: '#306230', clair: '#8bac0f', pâle: '#9bbc0f' }
const MONO = 'ui-monospace, monospace'
const borner = (v, a, b) => Math.max(a, Math.min(b, v))

export default function Commandes({ toucher, réglages }) {
  const { taille, gaucher, courseAuto } = réglages
  const racine = useRef(null), zone = useRef(null), croix = useRef(null), doigt = useRef(null), dernier = useRef({ dir: 0, course: false }), envoi = useRef(toucher)
  const [antiAppuiLong] = useState(créerRefAntiAppuiLong)
  const [dim, setDim] = useState({ l: 0, h: 0 })
  const [stick, setStick] = useState(null), [appuyé, setAppuyé] = useState({ saut: false, course: false })
  useEffect(() => { envoi.current = toucher })
  useEffect(() => {      // ne laisse jamais une touche enfoncée quand les commandes disparaissent (pause, fin de niveau)
    const e = envoi
    return () => { for (const k of ['gauche', 'droite', 'courseCroix', 'saut', 'course']) e.current(k, false) }
  }, [])
  useEffect(() => {
    const el = racine.current; if (!el) return undefined
    const obs = new ResizeObserver(() => setDim({ l: el.clientWidth, h: el.clientHeight })); obs.observe(el)
    return () => obs.disconnect()
  }, [])

  const base = Math.round(borner(dim.h * 0.25 * TAILLES[taille], 52, 120)), R = Math.round(base * 0.72)
  const côté = gaucher ? 'left' : 'right'     // côté des boutons A/B ; la croix est de l'autre

  // ---------- croix flottante ----------
  const appliquer = s => {
    const d = dernier.current
    if (s.dir !== d.dir) { envoi.current('gauche', s.dir < 0); envoi.current('droite', s.dir > 0) }
    if (s.course !== d.course) envoi.current('courseCroix', s.course)
    dernier.current = { dir: s.dir, course: s.course }
    setStick(s.actif ? s : null)
  }
  const pos = e => { const r = zone.current.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top, r] }
  const bas = e => {
    if (doigt.current !== null) return
    e.preventDefault(); e.currentTarget.setPointerCapture?.(e.pointerId); doigt.current = e.pointerId
    const [x, y, r] = pos(e)
    croix.current = croix.current || créerCroix({})
    croix.current.régler({ rayon: R, courseAuto })
    croix.current.début(borner(x, R + 6, Math.max(R + 6, r.width - R - 6)), borner(y, R + 6, Math.max(R + 6, r.height - R - 6)))
    appliquer(croix.current.bouger(x, y)); navigator.vibrate?.(6)
  }
  const bouge = e => { if (e.pointerId !== doigt.current || !croix.current) return; const [x, y] = pos(e); appliquer(croix.current.bouger(x, y)) }
  const haut = e => { if (e.pointerId !== doigt.current) return; doigt.current = null; appliquer(croix.current.fin()) }

  // ---------- boutons A et B ----------
  const bouton = (k, lettre, légende, diamètre, style) => {
    const relâcher = () => { envoi.current(k, false); setAppuyé(a => (a[k] ? { ...a, [k]: false } : a)) }
    const on = appuyé[k]
    return (
      <button type="button" aria-label={k === 'saut' ? 'Sauter' : 'Courir'} onContextMenu={e => e.preventDefault()}
        onPointerDown={e => { e.preventDefault(); e.currentTarget.setPointerCapture?.(e.pointerId); envoi.current(k, true); setAppuyé(a => ({ ...a, [k]: true })); navigator.vibrate?.(8) }}
        onPointerUp={relâcher} onPointerCancel={relâcher} onLostPointerCapture={relâcher}
        style={{ position: 'absolute', width: diamètre, height: diamètre, borderRadius: '50%', border: `${Math.max(3, Math.round(diamètre / 22))}px solid ${GB.pâle}`, padding: 0, display: 'grid', placeItems: 'center', alignContent: 'center', gap: 0, lineHeight: 1, pointerEvents: 'auto',
          background: on ? 'rgba(155,188,15,.82)' : 'rgba(15,56,15,.5)', color: on ? GB.fond : GB.pâle, transform: on ? 'scale(.94)' : 'none', transition: 'transform 60ms, background 60ms',
          fontFamily: MONO, fontWeight: 900, touchAction: 'none', ...SANS_SÉLECTION, ...style }}>
        <span style={{ fontSize: diamètre * 0.4 }}>{lettre}</span><span style={{ fontSize: Math.max(8, diamètre * 0.14), letterSpacing: '.06em', opacity: .85 }}>{légende}</span>
      </button>
    )
  }
  const dB = Math.round(base * 0.8), s = stick
  const anneau = (cx, cy, vif, dir) => (
    <div aria-hidden="true" style={{ position: 'absolute', left: cx - R, top: cy - R, width: R * 2, height: R * 2, borderRadius: '50%', boxSizing: 'border-box', border: `3px solid ${GB.pâle}`, opacity: vif ? 0.95 : 0.4, pointerEvents: 'none',
      background: s?.course ? 'rgba(155,188,15,.4)' : 'rgba(15,56,15,.4)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: `0 ${Math.round(R * 0.16)}px`, fontSize: Math.round(R * 0.4), fontWeight: 900, fontFamily: MONO, color: GB.pâle }}>
      <span style={{ opacity: dir < 0 ? 1 : 0.55, transform: dir < 0 ? 'scale(1.25)' : 'none' }}>◀</span><span style={{ opacity: dir > 0 ? 1 : 0.55, transform: dir > 0 ? 'scale(1.25)' : 'none' }}>▶</span>
    </div>
  )

  return (
    <div ref={el => { racine.current = el; antiAppuiLong(el) }} style={{ position: 'absolute', inset: 0, pointerEvents: 'none', lineHeight: 1, ...SANS_SÉLECTION, zIndex: 10 }}>
      {dim.h > 0 && <>
        <div ref={zone} data-croix onPointerDown={bas} onPointerMove={bouge} onPointerUp={haut} onPointerCancel={haut} onLostPointerCapture={haut} onContextMenu={e => e.preventDefault()} role="group" aria-label="Croix directionnelle : glisse à gauche ou à droite"
          style={{ position: 'absolute', [côté === 'right' ? 'left' : 'right']: 0, bottom: 0, width: '46%', height: '66%', pointerEvents: 'auto', touchAction: 'none', ...SANS_SÉLECTION }}>
          {s ? (<>
            {anneau(s.ax, s.ay, true, s.dir)}
            <div aria-hidden="true" style={{ position: 'absolute', left: s.ax + borner(s.dx, -1, 1) * R * 0.9 - R * 0.45, top: s.ay + borner(s.dy, -0.35, 0.35) * R - R * 0.45, width: R * 0.9, height: R * 0.9, borderRadius: '50%', background: s.course ? GB.pâle : 'rgba(155,188,15,.7)', border: `3px solid ${GB.fond}`, pointerEvents: 'none' }} />
            {s.course && <div aria-hidden="true" style={{ position: 'absolute', left: s.ax - R, width: R * 2, top: s.ay + R * 0.5, textAlign: 'center', fontSize: Math.max(9, R * 0.2), fontWeight: 900, fontFamily: MONO, letterSpacing: '.08em', color: GB.pâle, pointerEvents: 'none' }}>COURSE</div>}
          </>) : (<div style={{ position: 'absolute', [côté === 'right' ? 'left' : 'right']: `calc(${R + 24}px - ${R}px + env(safe-area-inset-${côté === 'right' ? 'left' : 'right'}, 0px))`, bottom: `calc(max(12px, env(safe-area-inset-bottom, 0px)) + 4px)`, width: R * 2, height: R * 2, pointerEvents: 'none' }}>
            {anneau(R, R, false, 0)}
            <div aria-hidden="true" style={{ position: 'absolute', left: 0, width: R * 2, top: R * 0.55, textAlign: 'center', fontSize: Math.max(8, R * 0.17), fontWeight: 900, fontFamily: MONO, letterSpacing: '.06em', color: GB.pâle, opacity: 0.6 }}>GLISSE</div>
          </div>)}
        </div>
        <div style={{ position: 'absolute', [côté]: `max(16px, env(safe-area-inset-${côté}, 0px))`, bottom: 'max(14px, env(safe-area-inset-bottom, 0px))', width: Math.round(base * 1.8), height: Math.round(base * 1.45), pointerEvents: 'none' }}>
          {bouton('saut', 'A', 'SAUT', base, { [côté]: 0, bottom: 0, background: appuyé.saut ? 'rgba(155,188,15,.9)' : 'rgba(139,172,15,.42)' })}
          {bouton('course', 'B', 'COURIR', dB, { [côté]: Math.round(base * 0.98), bottom: Math.round(base * 0.62) })}
        </div>
      </>}
    </div>
  )
}
