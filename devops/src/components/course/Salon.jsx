import { useEffect, useRef, useState } from 'react'
import { créerSalon } from '../../lib/course/salon3d'
import { voiturePar } from '../../lib/course/voiture'

// Aperçu 3D de la voiture du garage : plateau tournant, glisser pour la faire tourner (flèches ← → au clavier).
export default function Salon({ voitureId, couleur, qualité = 'moyenne', hauteur = 'clamp(210px, 46vw, 380px)' }) {
  const zone = useRef(null), salon = useRef(null), dernier = useRef({ voitureId, couleur })
  const [erreur, setErreur] = useState(false)
  useEffect(() => { dernier.current = { voitureId, couleur } })

  useEffect(() => {
    const conteneur = zone.current, canvas = document.createElement('canvas')
    canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;touch-action:pan-y;cursor:grab;outline:none'
    canvas.tabIndex = 0; canvas.setAttribute('role', 'img'); canvas.setAttribute('data-salon', '')
    conteneur.appendChild(canvas)
    let s = null
    try {
      const calme = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches
      s = créerSalon(canvas, { qualité, rotationAuto: !calme })
      const { voitureId: id, couleur: c } = dernier.current
      canvas.setAttribute('aria-label', `${voiturePar(id).nom} : aperçu 3D, glisse pour la faire tourner`)
      s.montrer(voiturePar(id), c)
    } catch { canvas.remove(); setTimeout(() => setErreur(true), 0); return undefined }
    salon.current = s
    if (import.meta.env.DEV) window.__salon = s
    const redim = () => s.taille(conteneur.clientWidth, conteneur.clientHeight)
    redim()
    const obs = new ResizeObserver(redim); obs.observe(conteneur)
    const io = typeof IntersectionObserver === 'function' ? new IntersectionObserver(([e]) => s.voir(e.isIntersecting)) : null
    io?.observe(conteneur)
    return () => { obs.disconnect(); io?.disconnect(); s.détruire(); salon.current = null; canvas.remove(); if (import.meta.env.DEV && window.__salon === s) delete window.__salon }
  }, [qualité])

  useEffect(() => {
    const s = salon.current; if (!s) return
    s.montrer(voiturePar(voitureId), dernier.current.couleur)
    const c = zone.current?.querySelector('canvas'); if (c) c.setAttribute('aria-label', `${voiturePar(voitureId).nom} : aperçu 3D, glisse pour la faire tourner`)
  }, [voitureId])
  useEffect(() => { salon.current?.colorier(couleur) }, [couleur])

  return (
    <div ref={zone} style={{ position: 'relative', width: '100%', height: hauteur, borderRadius: 16, overflow: 'hidden', background: 'radial-gradient(120% 90% at 50% 30%, #2a3550 0%, #121826 62%, #0a0d14 100%)' }}>
      {erreur && <div role="status" style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', color: '#c7cfdd', fontSize: 14, textAlign: 'center', padding: 16 }}>Aperçu 3D indisponible sur cet appareil : la course reste jouable.</div>}
    </div>
  )
}
