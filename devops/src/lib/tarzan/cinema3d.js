// Séquences animées de « Tarzan » (3D, three.js) : décor, acteurs, caméra et chronologie d'une séquence décrite dans sequences.js.
// Les personnages sont ceux du jeu (aucun extrait du film). Le rendu est piloté de l'extérieur : dessiner(t) avec t en secondes.
import * as THREE from 'three'
import { AMB, modèleAnimal, animerAnimal, modèleGnou, réalistes } from './rendu3d.js'
import { décorPeint } from './textures3d.js'
import { uvÉchelle } from './decor3d.js'
import { créerHéros3D, animerHéros3D } from './heros3d.js'
import { modèleGorille, animerGorille, modèleÉléphant, animerÉléphant, modèleCage, modèleCâble, modèleTente, modèleTorche, animerTorche } from './acteurs3d.js'
import { SÉQUENCES } from './sequences.js'

const textures = réalistes   // mêmes textures peintes que le jeu (générées une seule fois par session)
const lerp = (a, b, k) => a + (b - a) * k
const lisse = k => k * k * (3 - 2 * k)
const valeur = (v, k) => Array.isArray(v) ? lerp(v[0], v[1], k) : v ?? 0
const alea = graine => { let a = graine | 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 } }
const lambert = (c, o = {}) => new THREE.MeshLambertMaterial({ color: c, ...o })
const GORILLES = { kala: { pelage: 0x3a3532, échelle: 1 }, terk: { pelage: 0x55555e, visage: 0x7a6a60, échelle: 0.78 } }
const VITESSES = { court: 3.6, marche: 1.5 }     // allure simulée (px par image) pour le cycle de marche des humains
const FACTEUR = { court: 3.2, marche: 1.6 }      // la foulée avance plus vite que le déplacement réel (échelle de la scène)

function étatFictif() {
  return { état: 'debout', statut: 'jeu', vx: 0, vy: 0, x: 0, y: -44, t: 0, face: 1, sol: true, slam: false, ω: 0, θ: 0, pente: null, mortT: 0, couteau: false, lances: 0, h: 44, jeune: false, inv: 0, niv: 0,
    anim: { saut: -999, atterri: -999, vAtterri: 0, lancer: -999, typeLancer: 'fruit', touché: -999, impact: -999 } }
}

export function créerCinéma3D(canvas) {
  let renderer
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance' })
    if (!renderer.getContext()) return null
  } catch { return null }
  renderer.setPixelRatio(1); renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping
  const caméra = new THREE.PerspectiveCamera(40, 16 / 9, 5, 4500)
  const rond = (() => { const c = document.createElement('canvas'); c.width = c.height = 32; const g = c.getContext('2d'); const d = g.createRadialGradient(16, 16, 1, 16, 16, 16); d.addColorStop(0, 'rgba(255,255,255,1)'); d.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = d; g.fillRect(0, 0, 32, 32); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t })()
  let scène = null, séq = null, acteurs = [], plans = [], total = 0, torches = [], propsAnim = []

  function vider() {
    if (!scène) return
    const gardées = new Set([rond, ...Object.values(textures())])
    scène.traverse(o => {
      if (o.isSkinnedMesh) o.skeleton.dispose()
      if (o.geometry) o.geometry.dispose()
      const ms = Array.isArray(o.material) ? o.material : o.material ? [o.material] : []
      for (const m of ms) { if (m.map && !gardées.has(m.map)) m.map.dispose(); m.dispose() }
    })
    scène = null
  }

  function construireDécor(S, décor) {
    const TX = textures(), A = AMB[décor.thème] || AMB[0], R = alea(décor.thème * 31 + 5)
    S.background = new THREE.Color(A.fond); S.fog = new THREE.FogExp2(A.brouillard, décor.thème === 5 ? 0.0011 : 0.0008)
    const hémi = new THREE.HemisphereLight(A.hémiCouleur ?? 0xd8f0d0, A.solCouleur ?? 0x2a3420, A.hémi ?? 1.35); S.add(hémi)
    const soleil = new THREE.DirectionalLight(A.soleil, A.sol ?? 2.1); soleil.position.set(-300, 600, 500); S.add(soleil)
    const contre = new THREE.DirectionalLight(0x9fd8c8, A.contre ?? 0.55); contre.position.set(400, 200, -300); S.add(contre)
    renderer.toneMappingExposure = A.expo ?? 1.25
    // fonds peints
    for (const [p, z, hauteur] of [[0, -1500, 2400], [1, -900, 1700]]) {
      const t = décorPeint(A, p, décor.thème * 13 + p * 7), larg = 6000
      t.repeat.set(larg / (hauteur * 2), 1)
      const m = new THREE.Mesh(new THREE.PlaneGeometry(larg, hauteur), new THREE.MeshBasicMaterial({ map: t, alphaTest: p ? 0.4 : 0, fog: p > 0, toneMapped: false, depthWrite: p > 0 }))
      m.position.set(0, 560 + (p ? 100 : 0), z); S.add(m)
    }
    // grands arbres
    const écorce = lambert(0xffffff, { map: TX.écorce })
    for (let x = -1100; x < 1100; x += 120 + R() * 100) {
      const z = -150 - R() * 420, ray = 18 + R() * 28, h = 1700
      const t = new THREE.Mesh(uvÉchelle(new THREE.CylinderGeometry(ray * 0.85, ray * 1.15, h, 12, 1, true), (ray * 6.3) / 110, h / 110), écorce); t.position.set(x, h / 2 - 150, z); S.add(t)
    }
    // sol : mousse et sentier ; eau si demandé
    const [x0, x1] = décor.sol || [-1500, 1500], largeur = x1 - x0
    const mousse = new THREE.Mesh(uvÉchelle(new THREE.PlaneGeometry(largeur, 1100), largeur / 110, 10), lambert(0xffffff, { map: TX.mousse }))
    mousse.rotation.x = -Math.PI / 2; mousse.position.set((x0 + x1) / 2, 0, -150); S.add(mousse)
    const sentier = new THREE.Mesh(uvÉchelle(new THREE.PlaneGeometry(largeur, 120), largeur / 110, 1), lambert(0xffffff, { map: TX.sentier }))
    sentier.rotation.x = -Math.PI / 2; sentier.position.set((x0 + x1) / 2, 0.4, 10); S.add(sentier)
    if (décor.eau) {
      const marais = décor.thème === 5
      const eau = new THREE.Mesh(new THREE.PlaneGeometry(4000, 1100), new THREE.MeshLambertMaterial({ color: marais ? 0x3b5a2c : 0x2a8a96, transparent: true, opacity: marais ? 0.94 : 0.85, depthWrite: true }))
      eau.rotation.x = -Math.PI / 2; eau.position.set(0, -8, -150); S.add(eau)
      for (let k = 0; k < 40 && marais; k++) { const d = new THREE.Mesh(new THREE.CircleGeometry(8 + R() * 9, 9), lambert(0x3f7a35, { side: THREE.DoubleSide })); d.rotation.x = -Math.PI / 2; d.position.set(x1 + R() * 600, -6.5, -60 + R() * 200); S.add(d) }
    }
    // accessoires
    for (const p of décor.props || []) {
      if (p.type === 'tente') { const t = modèleTente(); t.position.set(p.x, 0, -30); t.scale.setScalar(1.7); S.add(t) }
      else if (p.type === 'torche') { const t = modèleTorche(rond); t.g.position.set(p.x, 0, -40); S.add(t.g); torches.push(t) }
      else if (p.type === 'cage') { const c = modèleCage(p.qui === 'kala' ? { pelage: 0x3a3532, échelle: 0.62 } : { pelage: 0x55555e, visage: 0x7a6a60, échelle: 0.5 }); c.g.position.set(p.x, 0, -20); c.g.scale.setScalar(1.3); S.add(c.g); propsAnim.push({ c, k: p.x }) }
      else if (p.type === 'tronc') { const l = new THREE.Mesh(uvÉchelle(new THREE.CylinderGeometry(11.5, 11.5, p.w, 14), p.w / 110, 1), lambert(0xffffff, { map: TX.écorce })); l.rotation.z = Math.PI / 2; l.position.set(p.x, -7, 20); S.add(l); propsAnim.push({ l, x: p.x }) }
      else if (p.type === 'câble') { const z = { x0: p.de[0], y0: -p.de[1], x1: p.vers[0], y1: -p.vers[1] }; z.L = Math.hypot(z.x1 - z.x0, z.y1 - z.y0); const c = modèleCâble(z, rond); c.g.position.z = -10; S.add(c.g) }
    }
  }

  function créerActeur(id, spec, S) {
    const A = { id, spec, virt: 0, dernierX: null, st: étatFictif(), objet: null }
    const ajoute = o => { S.add(o); A.objet = o }
    switch (spec.type) {
      case 'tarzan': case 'jane': case 'porter': case 'clayton': {
        const H = créerHéros3D(!!spec.enfant, spec.type === 'tarzan' ? spec.variante || null : spec.type); A.H = H; ajoute(H.racine)
        A.échelle = H.D.échelle * (spec.échelle ?? 1); break
      }
      case 'kala': case 'terk': case 'gorille': { A.md = modèleGorille({ ...(GORILLES[spec.type] || GORILLES.kala), ...spec }); ajoute(A.md.g); break }
      case 'tantor': { A.él = modèleÉléphant({ échelle: 1.1 }); ajoute(A.él.g); A.hauteur = 62; break }
      case 'animal': { A.an = modèleAnimal(spec.nom); A.an.g.scale.setScalar(spec.échelle ?? 1); ajoute(A.an.g); break }
      case 'troupeau': { const g = new THREE.Group(); A.gnous = []; for (let k = 0; k < 6; k++) { const md = modèleGnou(); md.g.scale.setScalar(0.95 - k * 0.03); md.g.position.set(-k * 95 - (k % 2) * 25, 0, ((k % 3) - 1) * 46); g.add(md.g); A.gnous.push(md) } ajoute(g); break }
      default: break
    }
    if (A.objet) A.objet.visible = false
    return A
  }

  function charger(id) {
    vider(); torches = []; propsAnim = []
    séq = SÉQUENCES[id]; if (!séq) return false
    scène = new THREE.Scene(); construireDécor(scène, séq.décor)
    acteurs = Object.entries(séq.acteurs).map(([k, spec]) => créerActeur(k, spec, scène))
    let t = 0; plans = séq.plans.map(p => { const o = { ...p, début: t }; t += p.d; return o }); total = t
    dessiner(0); return true
  }

  function planÀ(t) { let i = 0; while (i < plans.length - 1 && t >= plans[i].début + plans[i].d) i++; return i }

  // dessine la séquence à l'instant t (secondes) ; renvoie { plan, u, fini }
  function dessiner(t) {
    if (!scène) return { plan: 0, u: 0, fini: true }
    const T = Math.max(0, Math.min(total, t)), i = planÀ(T), P = plans[i], u = Math.min(1, (T - P.début) / P.d), frames = T * 60
    // caméra
    const [x0, y0, d0, x1, y1, d1, ang = 0.2] = P.cam, k = lisse(u), cx = lerp(x0, x1, k), cy = lerp(y0, y1, k), cd = lerp(d0, d1, k)
    caméra.position.set(cx + Math.sin(ang) * cd, cy + cd * 0.1 + 8, Math.cos(ang) * cd); caméra.lookAt(cx, cy, 0)
    // acteurs
    for (const A of acteurs) {
      const K = P.a[A.id]
      if (!K) { A.objet.visible = false; A.dernierX = null; continue }
      A.objet.visible = true
      const x = valeur(K.x, u), y = valeur(K.y, u), face = K.face ?? 1, anim = K.anim || 'debout'
      if (A.H) {
        const st = A.st, H = A.H
        const vit = VITESSES[anim] ?? 0
        A.virt += A.dernierX === null ? 0 : Math.abs(x - A.dernierX) * (FACTEUR[anim] ?? 1)
        st.t = Math.floor(frames); st.x = A.virt; st.face = face; st.vx = vit * face; st.vy = anim === 'saute' ? (Array.isArray(K.y) ? (K.y[1] - K.y[0]) / (P.d * 60) * -1 : -0.2) : 0
        st.état = anim === 'saute' ? 'air' : (anim === 'marche' || anim === 'court') ? 'court' : anim === 'victoire' ? 'debout' : anim
        st.statut = anim === 'victoire' ? 'gagné' : 'jeu'; st.sol = anim !== 'saute'; st.jeune = !!A.spec.enfant; st.h = A.spec.enfant ? 36 : 44
        H.parle = anim === 'parle' ? 1 : 0
        H.racine.scale.setScalar(A.échelle * (st.h / (A.spec.enfant ? 36 : 44))); H.racine.position.set(x, y, 0)
        animerHéros3D(H, st, frames)
      } else if (A.md) {
        A.objet.position.set(x, y, 0); A.objet.rotation.y = face > 0 ? -0.35 : Math.PI + 0.35
        animerGorille(A.md, anim, frames + A.id.length * 11)
      } else if (A.él) {
        A.objet.position.set(x, (K.y ?? 0) + (K.y === undefined ? A.hauteur : 0), 0); A.objet.rotation.y = face > 0 ? -0.3 : Math.PI + 0.3
        const trompe = anim === 'trompe' ? 0.5 + 0.5 * Math.sin(frames * 0.09) : 0
        animerÉléphant(A.él, frames, { marche: anim === 'marche', trompe })
      } else if (A.an) {
        A.objet.position.set(x, y, 0); A.objet.rotation.y = face > 0 ? -0.35 : Math.PI + 0.35
        animerAnimal(A.an, { état: anim === 'charge' ? 'charge' : 'rôde', type: A.spec.nom, dir: face }, frames)
      } else if (A.gnous) {
        A.objet.position.set(x, y, 0); A.objet.rotation.y = 0.2
        A.gnous.forEach((md, j) => md.pattes.forEach((p, q) => { p.haut.rotation.z = Math.sin(frames * 0.45 + j * 1.3 + q * Math.PI) * 0.7; p.bas.rotation.z = 0.3 }))
      }
      A.dernierX = x
    }
    torches.forEach((m, j) => animerTorche(m, frames, j * 3.1))
    propsAnim.forEach(p => { if (p.c) animerGorille(p.c.captif, 'assis', frames + p.k); if (p.l) p.l.position.y = -7 + Math.sin(frames / 24 + p.x) * 1 })
    renderer.render(scène, caméra)
    return { plan: i, u, fini: T >= total }
  }

  function taille(l, h) { renderer.setSize(l, h, false); caméra.aspect = l / h; caméra.updateProjectionMatrix() }
  function détruire() { vider(); rond.dispose(); renderer.dispose() }
  return { charger, dessiner, taille, détruire, durée: () => total, plans: () => plans }
}
