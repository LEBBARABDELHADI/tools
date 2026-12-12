// Scène 3D de la course : rendu, ciel physique, éclairage solaire avec ombres, brouillard de distance, environnement pour les reflets des carrosseries.
import { THREE } from './geo3d.js'
import { Sky } from 'three/examples/jsm/objects/Sky.js'

export const QUALITÉS = {
  basse: { nom: 'Basse', ratio: 1, ombres: 0, antialias: false },
  moyenne: { nom: 'Moyenne', ratio: 1.5, ombres: 1024, antialias: true },
  haute: { nom: 'Haute', ratio: 2, ombres: 2048, antialias: true },
}

export function créerScène(canvas, { qualité = 'moyenne', soleil: { élévation = 38, azimut = 215 } = {}, ciel: avecCiel = true, exposition = 0.62 } = {}) {
  const Q = QUALITÉS[qualité] || QUALITÉS.moyenne
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: Q.antialias, powerPreference: 'high-performance', alpha: false })
  renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = exposition
  renderer.shadowMap.enabled = Q.ombres > 0; renderer.shadowMap.type = THREE.PCFSoftShadowMap
  const scène = new THREE.Scene()
  const couleurHorizon = new THREE.Color(0xc4d6e8)
  scène.fog = new THREE.Fog(couleurHorizon, 380, 2300)
  const dirSoleil = new THREE.Vector3().setFromSphericalCoords(1, (Math.PI / 180) * (90 - élévation), (Math.PI / 180) * azimut)
  const réglerCiel = ciel => {
    ciel.scale.setScalar(2600)
    const u = ciel.material.uniforms; u.turbidity.value = 3.6; u.rayleigh.value = 1.5; u.mieCoefficient.value = 0.0035; u.mieDirectionalG.value = 0.86; u.sunPosition.value.copy(dirSoleil)
  }
  const ciel = new Sky(); réglerCiel(ciel); scène.add(ciel)
  if (!avecCiel) { ciel.visible = false; scène.background = couleurHorizon }        // grottes : fond de la couleur du brouillard
  // reflets : le ciel est photographié une fois dans une carte d'environnement
  const pm = new THREE.PMREMGenerator(renderer), tmp = new THREE.Scene(), cielEnv = new Sky(); réglerCiel(cielEnv); tmp.add(cielEnv)
  const cibleEnv = pm.fromScene(tmp, 0, 1, 6000, { size: 256 }); scène.environment = cibleEnv.texture; scène.environmentIntensity = 1
  pm.dispose()
  // soleil (ombres limitées à une zone autour du joueur)
  const lumière = new THREE.DirectionalLight(0xfff0d6, 3.1)
  if (Q.ombres) {
    lumière.castShadow = true; lumière.shadow.mapSize.set(Q.ombres, Q.ombres)
    const c = lumière.shadow.camera; c.left = -60; c.right = 60; c.top = 60; c.bottom = -60; c.near = 10; c.far = 500
    lumière.shadow.bias = -0.0004; lumière.shadow.normalBias = 0.04
  }
  scène.add(lumière, lumière.target)
  const hémi = new THREE.HemisphereLight(0xb8d0ff, 0x52633a, 0.55); scène.add(hémi)
  const caméra = new THREE.PerspectiveCamera(62, 16 / 9, 0.3, 3200)
  const surface = { ratio: Q.ratio, largeur: 0, hauteur: 0 }
  return {
    renderer, scène, caméra, soleil: lumière, hémi, ciel, couleurHorizon, qualité: Q, dirSoleil,
    taille(l, h, ratioDemandé) {
      const r = Math.min(window.devicePixelRatio || 1, ratioDemandé ?? Q.ratio)
      surface.ratio = r; surface.largeur = l; surface.hauteur = h
      renderer.setPixelRatio(r); renderer.setSize(l, h, false); caméra.aspect = l / h; caméra.updateProjectionMatrix()
    },
    surface,
    // place le soleil et sa zone d'ombre autour de (x, y, z), en alignant la zone sur les pixels de la carte d'ombres
    suivreOmbres(x, y, z) {
      const pas = 120 / (Q.ombres || 1024), qx = Math.round(x / pas) * pas, qz = Math.round(z / pas) * pas
      lumière.target.position.set(qx, y, qz); lumière.position.set(qx + dirSoleil.x * 220, y + dirSoleil.y * 220, qz + dirSoleil.z * 220)
    },
    dessiner() { ciel.position.copy(caméra.position); renderer.render(scène, caméra) },
    // le contexte WebGL est libéré tout de suite (les navigateurs en limitent le nombre) : le canvas ne doit donc plus servir ensuite
    détruire() { cibleEnv.dispose(); scène.traverse(o => { if (o.geometry) o.geometry.dispose() }); renderer.dispose(); renderer.forceContextLoss?.() },
  }
}
