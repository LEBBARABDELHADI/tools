// Salon du garage : la voiture choisie tourne sur un plateau, éclairée comme dans un studio (reflets de la peinture sur un environnement de studio).
// Module sans React : le composant fournit un canvas, puis appelle montrer(spec, couleur), colorier(hex), taille(l, h) et détruire().
import { THREE, texture } from './geo3d.js'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { créerVoiture3D } from './voitures3d.js'

const RP = 2.9      // rayon du plateau (m)

export function créerSalon(canvas, { qualité = 'moyenne', accent = 0xffcf3a, rotationAuto = true } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: qualité !== 'basse', alpha: true, powerPreference: 'high-performance' })
  renderer.setClearColor(0x000000, 0); renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.7
  const scène = new THREE.Scene()
  const pm = new THREE.PMREMGenerator(renderer), env = pm.fromScene(new RoomEnvironment(), 0.035); scène.environment = env.texture; scène.environmentIntensity = 0.8; pm.dispose()

  // plateau tournant, filet lumineux et sol de studio qui s'estompe
  const plateau = new THREE.Mesh(new THREE.CylinderGeometry(RP, RP + 0.08, 0.1, 72), new THREE.MeshStandardMaterial({ color: 0x0c0f15, roughness: 0.24, metalness: 0.9 })); plateau.position.y = -0.05
  const filet = new THREE.Mesh(new THREE.TorusGeometry(RP, 0.022, 8, 120), new THREE.MeshBasicMaterial({ color: accent })); filet.rotation.x = Math.PI / 2; filet.position.y = 0.002
  const solTex = texture(256, 256, (g, l, h) => { const r = g.createRadialGradient(l / 2, h / 2, 4, l / 2, h / 2, l / 2); r.addColorStop(0, 'rgba(70,84,112,.55)'); r.addColorStop(0.45, 'rgba(40,50,72,.3)'); r.addColorStop(1, 'rgba(20,26,40,0)'); g.fillStyle = r; g.fillRect(0, 0, l, h) })
  const sol = new THREE.Mesh(new THREE.PlaneGeometry(26, 26), new THREE.MeshBasicMaterial({ map: solTex, transparent: true, depthWrite: false })); sol.rotation.x = -Math.PI / 2; sol.position.y = -0.11
  scène.add(sol, plateau, filet)
  const clé = new THREE.DirectionalLight(0xffffff, 1.7); clé.position.set(5, 6, 4)
  const contre = new THREE.DirectionalLight(0x9db8ff, 1.3); contre.position.set(-6, 3, -5)
  const chaud = new THREE.DirectionalLight(0xffd9a8, 0.8); chaud.position.set(6, 2.5, -4)
  scène.add(clé, contre, chaud, new THREE.HemisphereLight(0xdde8ff, 0x1a1f2a, 0.2))

  const pivot = new THREE.Group(); scène.add(pivot)
  const caméra = new THREE.PerspectiveCamera(28, 16 / 10, 0.1, 120)
  const cache = new Map()
  const état = { lacet: -0.55, site: 0.19, hauteurVoiture: 1.4, distance: 8, glisse: null, reprise: 0, vitesse: 0.32, visible: true, voiture: null, rayon: 2.6, cible: new THREE.Vector3(0, 0.5, 0), largeur: 0, hauteur: 0, auto: rotationAuto, id: 0, dernier: 0 }

  // recule la caméra jusqu'à ce que le plateau entier et la voiture tiennent dans l'image (recherche par dichotomie, marge de 6 %)
  const pt = new THREE.Vector3()
  function ajuster() {
    if (!état.largeur) return
    const pts = []
    for (let i = 0; i < 28; i++) { const a = (i / 28) * Math.PI * 2; pts.push([Math.cos(a) * (RP + 0.1), 0, Math.sin(a) * (RP + 0.1)], [Math.cos(a) * état.rayon * 0.92, état.hauteurVoiture, Math.sin(a) * état.rayon * 0.92]) }
    let bas = 4, haut = 40
    for (let k = 0; k < 16; k++) {
      état.distance = (bas + haut) / 2; placerCaméra(); caméra.updateMatrixWorld(true)
      const ok = pts.every(([x, y, z]) => { pt.set(x, y, z).project(caméra); return Math.abs(pt.x) < 0.94 && Math.abs(pt.y) < 0.92 })
      if (ok) haut = état.distance; else bas = état.distance
    }
    état.distance = haut
  }
  function placerCaméra() {
    const r = état.distance, c = Math.cos(état.site)
    caméra.position.set(0, état.cible.y + Math.sin(état.site) * r, c * r); caméra.lookAt(état.cible)
  }

  function montrer(spec, couleur) {
    if (état.voiture) pivot.remove(état.voiture.groupe)
    let v = cache.get(spec.id)
    if (!v) {
      v = créerVoiture3D(spec, { couleur, détail: 'haut', plaqueTexte: 'COURSE-24' })
      v.groupe.position.set(0, 0, 0); v.groupe.rotation.set(0, 0, 0); v.groupe.updateMatrixWorld(true)
      v.ombre.visible = false
      const boîte = new THREE.Box3().setFromObject(v.groupe), centre = boîte.getCenter(new THREE.Vector3()), taille = boîte.getSize(new THREE.Vector3())
      v.ombre.visible = true
      v.groupe.position.set(-centre.x, 0, -centre.z)
      v.rayonSalon = Math.hypot(taille.x, taille.z) / 2; v.hauteurSalon = taille.y
      for (const r of v.roues) if (r.avant) r.pivot.rotation.y = 0.16     // roues avant légèrement braquées : la voiture a l'air vivante
      cache.set(spec.id, v)
    }
    v.colorier(couleur); pivot.add(v.groupe); état.voiture = v; état.rayon = Math.max(2.2, v.rayonSalon * 0.97); état.hauteurVoiture = v.hauteurSalon; ajuster()
    return v
  }
  function colorier(hex) { état.voiture?.colorier(hex) }
  function taille(l, h) {
    if (!l || !h) return
    état.largeur = l; état.hauteur = h
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, qualité === 'basse' ? 1 : 2)); renderer.setSize(l, h, false)
    caméra.aspect = l / h; caméra.updateProjectionMatrix(); ajuster(); dessiner()
  }
  function tourner(delta) { état.lacet += delta; état.reprise = 2.5 }
  function dessiner() { pivot.rotation.y = état.lacet; placerCaméra(); renderer.render(scène, caméra) }

  // glisser horizontalement pour faire tourner la voiture ; la rotation automatique reprend après quelques secondes
  const bas = e => { état.glisse = { x: e.clientX, lacet: état.lacet }; try { canvas.setPointerCapture(e.pointerId) } catch { /* ignoré */ } }
  const déplace = e => { if (!état.glisse) return; état.lacet = état.glisse.lacet + (e.clientX - état.glisse.x) * 0.012; état.reprise = 2.5 }
  const haut = () => { état.glisse = null; état.reprise = 2.5 }
  const clavier = e => { if (e.key === 'ArrowLeft') { tourner(-0.2); e.preventDefault() } else if (e.key === 'ArrowRight') { tourner(0.2); e.preventDefault() } }
  canvas.addEventListener('pointerdown', bas); canvas.addEventListener('pointermove', déplace); canvas.addEventListener('pointerup', haut); canvas.addEventListener('pointercancel', haut); canvas.addEventListener('keydown', clavier)

  function boucle(now) {
    état.id = requestAnimationFrame(boucle)
    // 30 images par seconde suffisent pour un plateau tournant (et ménagent la batterie du téléphone)
    if (now - état.dernier < 30) return
    const dt = Math.min(0.05, (now - état.dernier) / 1000); état.dernier = now
    if (!état.visible || document.hidden || !état.largeur) return
    if (état.reprise > 0) état.reprise -= dt
    else if (état.auto && !état.glisse) état.lacet += état.vitesse * dt
    dessiner()
  }
  état.id = requestAnimationFrame(t => { état.dernier = t; boucle(t) })

  return {
    renderer, scène, caméra, état, montrer, colorier, taille, tourner, dessiner,
    voir(v) { état.visible = !!v }, régler({ auto }) { if (auto !== undefined) état.auto = !!auto },
    détruire() {
      cancelAnimationFrame(état.id)
      canvas.removeEventListener('pointerdown', bas); canvas.removeEventListener('pointermove', déplace); canvas.removeEventListener('pointerup', haut); canvas.removeEventListener('pointercancel', haut); canvas.removeEventListener('keydown', clavier)
      for (const v of cache.values()) v.détruire()
      scène.traverse(o => { if (o.geometry) o.geometry.dispose() }); env.dispose(); solTex.dispose(); renderer.dispose(); renderer.forceContextLoss?.()
    },
  }
}
