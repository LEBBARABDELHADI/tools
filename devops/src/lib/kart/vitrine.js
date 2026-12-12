// Vitrine du menu : le pilote choisi dans son kart, sur un plateau tournant, qui cligne des yeux, tourne le volant
// et fait la fête quand on le choisit. Module sans React (le composant fournit le canvas).
import { THREE } from '../course/geo3d.js'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { créerKart3D, animerKart3D } from './kart3d.js'
import { persoPar } from './kart.js'
import { créerPilotePerso } from './modele.js'

export function créerVitrine(canvas, { qualité = 'moyenne' } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: qualité !== 'basse', alpha: true, powerPreference: 'high-performance' })
  renderer.setClearColor(0x000000, 0); renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.95
  const scène = new THREE.Scene(), pm = new THREE.PMREMGenerator(renderer), env = pm.fromScene(new RoomEnvironment(), 0.04); scène.environment = env.texture; scène.environmentIntensity = 0.55; pm.dispose()
  const clé = new THREE.DirectionalLight(0xfff2e0, 2.2); clé.position.set(5, 7, 4); const contre = new THREE.DirectionalLight(0x8ab8ff, 1.4); contre.position.set(-5, 3, -4)
  scène.add(clé, contre, new THREE.HemisphereLight(0xffffff, 0x302040, 0.6))
  const plateau = new THREE.Mesh(new THREE.CylinderGeometry(2.7, 2.8, 0.12, 64), new THREE.MeshStandardMaterial({ color: 0x241634, roughness: 0.35, metalness: 0.6 })); plateau.position.y = -0.06
  const anneau = new THREE.Mesh(new THREE.TorusGeometry(2.72, 0.04, 8, 96), new THREE.MeshBasicMaterial({ color: 0xff9a2a })); anneau.rotation.x = Math.PI / 2
  scène.add(plateau, anneau)
  const caméra = new THREE.PerspectiveCamera(30, 1, 0.1, 100), cache = new Map()
  const FACE = -Math.PI / 2 + 0.55          // le pilote regarde la caméra, de trois quarts
  const état = { décalage: 0, lacet: FACE, glisse: null, reprise: 0, visible: true, kart: null, montré: null, id: 0, dernier: 0, t: 0, fête: 0, largeur: 0 }
  const faux = { x: 0, y: 0, z: 0, cap: 0, giration: 0, dérive: 0, spin: 0, h: 0, vh: 0, enLair: false, réserve: 0, puissance: 1, masque: 0, bouclier: 0, tnt: 0, volant: 0, dist: 0, arrivé: false, position: 1, fruits: 0 }
  function cadrer() {
    if (!état.largeur) return
    const fovV = (caméra.fov * Math.PI) / 360, fovH = Math.atan(Math.tan(fovV) * caméra.aspect), d = Math.max(3.1 / Math.sin(fovH), 2.1 / Math.sin(fovV))
    caméra.position.set(0, 1.6 + d * 0.13, d); caméra.lookAt(0, 1.3, 0)
  }
  // libère les géométries d'un kart, sauf celles du modèle personnel (partagées avec le fichier chargé)
  const libérer = o => { const garder = new Set(); if (o.pilote?.perso) o.pilote.groupe.traverse(x => { if (x.geometry) garder.add(x.geometry) }); o.groupe.traverse(x => { if (x.geometry && !garder.has(x.geometry)) x.geometry.dispose() }) }
  // perso : { modèle, réglages } pour montrer le modèle 3D personnel à la place du pilote du jeu
  function montrer(id, perso = null) {
    if (état.kart) scène.remove(état.kart.groupe)
    const clé = perso ? `${id}|perso|${perso.version}` : id
    let o = cache.get(clé)
    if (!o) {
      let pilote = null
      if (perso) {
        // un seul kart à modèle personnel en mémoire : chaque réglage (taille, hauteur, animation…) en construit un nouveau
        for (const [c, ancien] of cache) if (c.includes('|perso|')) { libérer(ancien); cache.delete(c) }
        try { pilote = créerPilotePerso(perso.modèle, perso.réglages) } catch { pilote = null }
      }
      o = créerKart3D(persoPar(id), { pilote }); cache.set(clé, o)
    }
    scène.add(o.groupe); état.kart = o
    if (id !== état.montré) { état.fête = 1.8; état.décalage = 0; état.montré = id }       // la fête seulement quand on change de pilote, pas à chaque réglage
  }
  function taille(l, h) { if (!l || !h) return; état.largeur = l; renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2)); renderer.setSize(l, h, false); caméra.aspect = l / h; caméra.updateProjectionMatrix(); cadrer() }
  const bas = e => { état.glisse = { x: e.clientX, l: état.décalage }; try { canvas.setPointerCapture(e.pointerId) } catch { /* ignoré */ } }
  const bouge = e => { if (!état.glisse) return; état.décalage = état.glisse.l + (e.clientX - état.glisse.x) * 0.012; état.reprise = 3 }
  const haut = () => { état.glisse = null; état.reprise = 2.5 }
  canvas.addEventListener('pointerdown', bas); canvas.addEventListener('pointermove', bouge); canvas.addEventListener('pointerup', haut); canvas.addEventListener('pointercancel', haut)
  function boucle(now) {
    état.id = requestAnimationFrame(boucle)
    if (now - état.dernier < 30) return
    const dt = Math.min(0.05, (now - état.dernier) / 1000); état.dernier = now
    if (!état.visible || document.hidden || !état.largeur || !état.kart) return
    état.t += dt; if (état.reprise > 0) état.reprise -= dt; else if (!état.glisse) état.décalage *= Math.exp(-1.5 * dt)
    // balancement doux autour de la vue de face (comme un écran de choix des pilotes)
    état.lacet = FACE + état.décalage + Math.sin(état.t * 0.6) * 0.45
    if (état.fête > 0) état.fête -= dt
    // le pilote « joue » au volant, puis fait la fête quand on vient de le choisir
    faux.cap = état.lacet; faux.volant = Math.sin(état.t * 0.9) * 0.5; faux.arrivé = état.fête > 0; faux.h = état.fête > 1.2 ? Math.sin((1.8 - état.fête) / 0.6 * Math.PI) * 0.5 : 0; faux.dist += dt * 2
    animerKart3D(état.kart, faux, état.t)
    renderer.render(scène, caméra)
  }
  état.id = requestAnimationFrame(t => { état.dernier = t; boucle(t) })
  return {
    scène, montrer, taille, voir(v) { état.visible = !!v },
    mémoire: () => ({ karts: cache.size, géométries: renderer.info.memory.geometries }),
    détruire() {
      cancelAnimationFrame(état.id); canvas.removeEventListener('pointerdown', bas); canvas.removeEventListener('pointermove', bouge); canvas.removeEventListener('pointerup', haut); canvas.removeEventListener('pointercancel', haut)
      scène.traverse(o => { if (o.geometry) o.geometry.dispose() }); env.dispose(); renderer.dispose(); renderer.forceContextLoss?.()
    },
  }
}
