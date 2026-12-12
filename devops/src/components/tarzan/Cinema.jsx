import { useEffect, useRef, useState } from 'react'
import { créerCinéma3D } from '../../lib/tarzan/cinema3d'
import { SÉQUENCES } from '../../lib/tarzan/sequences'
import * as son from '../../lib/tarzan/son'
import { SANS_SÉLECTION } from '../../lib/jeux/tactile'

const COUL = { fond: '#16361f', bord: '#ffd24a', texte: '#fff6d8' }

// Le texte s'écrit lettre par lettre (le texte complet reste lisible par les lecteurs d'écran) ; un nouveau plan remonte le composant (key)
function Machine({ texte }) {
  const [n, setN] = useState(0)
  useEffect(() => {
    const id = setInterval(() => setN(v => { if (v >= texte.length) { clearInterval(id); return v } return v + 1 }), 26)
    return () => clearInterval(id)
  }, [texte])
  return <><span aria-hidden="true">{texte.slice(0, n)}</span><span style={{ position: 'absolute', left: -9999 }}>{texte}</span></>
}

// Séquence animée en 3D : plans successifs, sous-titres, « Passer ». Toucher l'image passe au plan suivant.
export default function Cinema({ id, kicker = '', auto = false, onFin }) {
  const cv = useRef(null), zone = useRef(null), ctl = useRef(null), H = useRef({ t: 0, dernier: 0, pause: false, fin: false })
  const [plan, setPlan] = useState(0), [fini, setFini] = useState(false), [secours, setSecours] = useState(false), [titreVisible, setTitreVisible] = useState(true)
  const seq = SÉQUENCES[id], surFin = useRef(onFin)
  useEffect(() => { surFin.current = onFin })
  useEffect(() => { son.activer() }, [])   // la séquence suit un geste de l'utilisateur : le son peut démarrer

  useEffect(() => {
    if (!seq) return
    const r = créerCinéma3D(cv.current)
    if (!r) { setSecours(true); return }
    r.charger(id); ctl.current = r
    const h = H.current; h.t = 0; h.fin = false; h.dernier = performance.now(); h.pause = false
    const ajuster = () => {
      const l = zone.current?.clientWidth || 640, dpr = Math.min(1.5, window.devicePixelRatio || 1), w = Math.max(320, Math.min(960, Math.round(l * dpr)))
      r.taille(w, Math.round(w * 9 / 16))
    }
    const obs = new ResizeObserver(ajuster); obs.observe(zone.current); ajuster()
    let raf = 0
    const boucle = now => {
      raf = requestAnimationFrame(boucle)
      const dt = Math.min(0.1, (now - h.dernier) / 1000); h.dernier = now
      if (!h.pause) h.t += dt
      const e = r.dessiner(h.t)
      setPlan(p => (p === e.plan ? p : e.plan))
      setTitreVisible(h.t < 2.8)
      if (e.fini && !h.fin) { h.fin = true; setFini(true) }
    }
    raf = requestAnimationFrame(boucle)
    son.musique(true, { marais: 3, captifs: 4 }[id] ?? 0, { eau: false })
    if (import.meta.env.DEV) window.__cinema = { aller: t => { h.t = t; h.pause = true }, reprendre: () => { h.pause = false }, plans: () => r.plans(), durée: () => r.durée() }
    return () => { cancelAnimationFrame(raf); obs.disconnect(); r.détruire(); ctl.current = null; son.musique(false); if (import.meta.env.DEV) delete window.__cinema }
  }, [id, seq])

  // chaque nouveau plan fait entendre une petite note de dialogue
  useEffect(() => { if (seq?.plans[plan]?.t) son.sfx('parle') }, [plan, seq])
  // les séquences qui introduisent un niveau enchaînent d'elles-mêmes après le dernier plan
  useEffect(() => { if (!fini || !auto) return; const id2 = setTimeout(() => surFin.current?.(), 1400); return () => clearTimeout(id2) }, [fini, auto])

  const suivant = () => {
    const r = ctl.current, h = H.current
    if (!r) return
    const plans = r.plans()
    if (plan >= plans.length - 1) h.t = r.durée(); else h.t = plans[plan + 1].début
  }
  useEffect(() => {
    const clavier = e => { if (e.key === 'Escape') { e.preventDefault(); surFin.current?.() } else if (e.key === 'Enter' || e.key === ' ') { if (e.target.tagName === 'BUTTON') return; e.preventDefault(); if (H.current.fin) surFin.current?.(); else suivant() } }
    window.addEventListener('keydown', clavier); return () => window.removeEventListener('keydown', clavier)
  })

  if (!seq) return null
  const P = seq.plans[Math.min(plan, seq.plans.length - 1)]
  const btn = (p = false) => ({ minHeight: 44, minWidth: 130, padding: '0 16px', border: `2px solid ${COUL.bord}`, borderRadius: 12, background: p ? COUL.bord : 'rgba(22,54,31,.85)', color: p ? '#3a2410' : COUL.bord, fontWeight: 800, fontSize: 15, cursor: 'pointer' })
  if (secours) {
    return (
      <div role="dialog" aria-label={`Séquence : ${seq.titre}`} style={{ background: COUL.fond, color: COUL.texte, borderRadius: 14, padding: 18, textAlign: 'center', display: 'grid', gap: 10 }}>
        <div style={{ fontSize: 12, letterSpacing: 4, opacity: 0.85 }}>{kicker}</div>
        <div style={{ fontFamily: 'Georgia, serif', fontStyle: 'italic', fontSize: 28, fontWeight: 700, color: COUL.bord }}>{seq.titre}</div>
        {seq.plans.map((p, i) => <p key={i} style={{ margin: 0 }}>{p.q ? <strong style={{ color: COUL.bord }}>{p.q} : </strong> : null}{p.t}</p>)}
        <div><button type="button" autoFocus onClick={() => onFin?.()} style={btn(true)}>Continuer</button></div>
      </div>
    )
  }
  return (
    <div ref={zone} role="dialog" aria-label={`Séquence : ${seq.titre}`} style={{ position: 'relative', width: '100%', maxWidth: 960, margin: '0 auto', aspectRatio: '16 / 9', borderRadius: 14, overflow: 'hidden', background: '#000', boxShadow: '0 8px 30px rgba(0,0,0,.35)', lineHeight: 1.4, ...SANS_SÉLECTION }} onPointerDown={() => son.activer()}>
      <canvas ref={cv} onClick={suivant} aria-hidden="true" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', display: 'block', cursor: 'pointer' }} />
      <div style={{ position: 'absolute', left: 0, right: 0, top: 0, height: '12%', background: 'linear-gradient(#000c, #0000)', pointerEvents: 'none' }} />
      <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: '38%', background: 'linear-gradient(#0000, #000b)', pointerEvents: 'none' }} />
      {titreVisible && (
        <div style={{ position: 'absolute', left: '4%', top: '6%', color: COUL.texte, textShadow: '0 2px 8px #000', pointerEvents: 'none', transition: 'opacity .6s' }}>
          <div style={{ fontSize: 'clamp(10px, 1.8vw, 14px)', letterSpacing: 4, opacity: 0.9 }}>{kicker}</div>
          <div style={{ fontFamily: 'Georgia, serif', fontStyle: 'italic', fontWeight: 700, fontSize: 'clamp(20px, 4.6vw, 40px)', color: COUL.bord }}>{seq.titre}</div>
        </div>
      )}
      <button type="button" onClick={() => onFin?.()} style={{ ...btn(), position: 'absolute', right: '2.5%', top: '4%', minHeight: 36, minWidth: 0, padding: '0 12px', fontSize: 13 }}>{auto ? 'Passer ▶▶' : 'Fermer ✕'}</button>
      {P?.t && (
        <div style={{ position: 'absolute', left: '4%', right: '4%', bottom: '7%', color: COUL.texte, textAlign: 'center', textShadow: '0 2px 6px #000', fontSize: 'clamp(13px, 2.5vw, 21px)', minHeight: '2.8em' }}>
          {P.q && <div style={{ color: COUL.bord, fontWeight: 800, fontSize: '0.85em', letterSpacing: 2, textTransform: 'uppercase', marginBottom: 2 }}>{P.q}</div>}
          <Machine key={plan} texte={P.t} />
        </div>
      )}
      <div aria-hidden="true" style={{ position: 'absolute', left: 0, right: 0, bottom: '2.5%', display: 'flex', justifyContent: 'center', gap: 6 }}>{seq.plans.map((p, i) => <span key={i} style={{ width: 22, height: 4, borderRadius: 2, background: i <= plan ? COUL.bord : 'rgba(255,255,255,.35)' }} />)}</div>
      {fini && !auto && (
        <div style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', background: 'rgba(0,0,0,.45)' }}>
          <button type="button" autoFocus onClick={() => onFin?.()} style={btn(true)}>Terminer</button>
        </div>
      )}
    </div>
  )
}
