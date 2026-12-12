import { useEffect, useRef, useState } from 'react'
import { créerVitrine } from '../../lib/kart/vitrine'
import { persoPar } from '../../lib/kart/kart'

// Aperçu 3D du pilote choisi (plateau tournant, glisser pour le faire tourner)
export default function Vitrine({ persoId, perso = null, hauteur = 'clamp(190px, 42vw, 300px)' }) {
  const zone = useRef(null), vitrine = useRef(null), dernier = useRef(persoId), dernierPerso = useRef(perso)
  const [erreur, setErreur] = useState(false)
  useEffect(() => { dernier.current = persoId; dernierPerso.current = perso })
  useEffect(() => {
    const conteneur = zone.current, canvas = document.createElement('canvas')
    canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;touch-action:pan-y;cursor:grab'
    canvas.setAttribute('role', 'img'); canvas.setAttribute('data-vitrine', ''); conteneur.appendChild(canvas)
    let v = null
    try { v = créerVitrine(canvas); v.montrer(dernier.current, dernierPerso.current); canvas.setAttribute('aria-label', `${persoPar(dernier.current).nom} dans son kart`) } catch { canvas.remove(); setTimeout(() => setErreur(true), 0); return undefined }
    vitrine.current = v
    if (import.meta.env.DEV) window.__vitrine = v
    const redim = () => v.taille(conteneur.clientWidth, conteneur.clientHeight); redim()
    const obs = new ResizeObserver(redim); obs.observe(conteneur)
    const io = typeof IntersectionObserver === 'function' ? new IntersectionObserver(([e]) => v.voir(e.isIntersecting)) : null; io?.observe(conteneur)
    return () => { obs.disconnect(); io?.disconnect(); v.détruire(); vitrine.current = null; canvas.remove(); if (import.meta.env.DEV && window.__vitrine === v) delete window.__vitrine }
  }, [])
  useEffect(() => { const v = vitrine.current; if (!v) return; v.montrer(persoId, perso); const c = zone.current?.querySelector('canvas'); if (c) c.setAttribute('aria-label', `${persoPar(persoId).nom} dans son kart`) }, [persoId, perso])
  return (
    <div ref={zone} style={{ position: 'relative', width: '100%', height: hauteur, borderRadius: 16, overflow: 'hidden', background: 'radial-gradient(120% 90% at 50% 25%, #5a2a8a 0%, #2a1040 55%, #12081e 100%)', marginBottom: 12 }}>
      {erreur && <div role="status" style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', color: '#ddd', fontSize: 14, textAlign: 'center', padding: 16 }}>Aperçu 3D indisponible sur cet appareil.</div>}
    </div>
  )
}
