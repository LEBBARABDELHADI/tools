// Géométries organiques du décor 3D de Tarzan : massifs moussus traversés par un sentier, troncs, feuillages.
// La surface où l'on marche reste exactement à la hauteur du moteur (plan z = 0) ; tout le reste est libre.
import * as THREE from 'three'
import { alea } from './textures3d.js'

const TEX = 110   // pixels du monde par répétition de texture

// Matériau qui mélange deux textures selon l'orientation : mousse sur ce qui regarde vers le haut, écorce/roche ailleurs
export function matériauMoussu(dessus, côtés, o = {}) {
  const m = new THREE.MeshLambertMaterial({ map: côtés, ...o })
  m.onBeforeCompile = sh => {
    sh.uniforms.carteDessus = { value: dessus }
    sh.vertexShader = 'varying vec3 vNormaleMonde;\n' + sh.vertexShader.replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n vNormaleMonde = normalize( mat3( modelMatrix ) * objectNormal );')
    sh.fragmentShader = 'uniform sampler2D carteDessus;\nvarying vec3 vNormaleMonde;\n' + sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
      float kDessus = smoothstep( 0.25, 0.75, vNormaleMonde.y );
      if ( kDessus > 0.002 ) diffuseColor.rgb = mix( diffuseColor.rgb, texture2D( carteDessus, vMapUv * 1.3 ).rgb, kDessus );`)
  }
  m.customProgramCacheKey = () => 'moussu'
  return m
}

// Rééchelonne les UV d'une BoxGeometry pour une densité de texture constante (pas d'étirement)
export function uvBoîte(géo, l, h, p) {
  const uv = géo.attributes.uv, dims = [[p, h], [p, h], [l, p], [l, p], [l, h], [l, h]]
  for (let f = 0; f < 6; f++) for (let k = 0; k < 4; k++) { const i = f * 4 + k; uv.setXY(i, uv.getX(i) * dims[f][0] / TEX, uv.getY(i) * dims[f][1] / TEX) }
  return géo
}
export function uvÉchelle(géo, su, sv) { const uv = géo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * su, uv.getY(i) * sv); return géo }

// Massif moussu : talus en arrière, sentier plat (là où l'on marche), bord avant arrondi puis paroi.
// Groupes de matériaux : 0 = mousse/terre, 1 = sentier.
export function géoMassif(r, bas, graine, { sentier = true } = {}) {
  const R = alea(graine), y0 = -r.y, hv = Math.min(r.h, bas - r.y)
  const ondes = [0, 1, 2].map(() => ({ a: 2 + R() * 5, w: 0.006 + R() * 0.02, p: R() * 6 }))
  const bosse = (x, k) => ondes.reduce((s, o, i) => s + o.a * Math.sin(x * o.w * (1 + i * 0.7) + o.p + k), 0)
  // profil de l'arrière vers l'avant : [z, hauteur relative, est-ce du sentier]
  const profil = [[-150, -hv, 0], [-150, 30, 0], [-122, 44, 0], [-96, 34, 0], [-76, 16, 0], [-60, 5, 0], [-48, 0, 1], [-24, 0, 1], [0, 0, 1], [26, 0, 1],
    [40, -3, 0], [54, -11, 0], [65, -23, 0], [73, -39, 0], [78, -58, 0]]
  for (let d = 90; d < hv; d += 46) profil.push([80 + (R() - 0.5) * 8, -d, 0])
  profil.push([80, -hv, 0])
  const xs = []; for (let x = r.x; x < r.x + r.w; x += 18) xs.push(x); xs.push(r.x + r.w)
  const pos = [], uv = [], idx0 = [], idx1 = []
  // longueur cumulée du profil pour les UV
  const long = [0]; for (let j = 1; j < profil.length; j++) long.push(long[j - 1] + Math.hypot(profil[j][0] - profil[j - 1][0], profil[j][1] - profil[j - 1][1]))
  xs.forEach((x, i) => profil.forEach(([z, dy, chemin], j) => {
    const libre = !chemin && j > 0 && j < profil.length - 1
    const bord = (i === 0 || i === xs.length - 1) && dy > -60 && !chemin ? -6 : 0     // bords d'extrémité légèrement arrondis
    pos.push(x, y0 + dy + (libre ? bosse(x, j) * 0.6 : 0) + bord, z + (libre ? bosse(x + 400, j) : 0))
    uv.push(x / TEX, long[j] / TEX)
  }))
  const P = profil.length
  for (let i = 0; i < xs.length - 1; i++) for (let j = 0; j < P - 1; j++) {
    const a = i * P + j, b = (i + 1) * P + j, c = a + 1, d = b + 1
    const cible = sentier && profil[j][2] && profil[j + 1][2] ? idx1 : idx0
    cible.push(a, c, b, b, c, d)   // sens trigonométrique : normales vers l'extérieur (dessus vers le haut, paroi vers la caméra)
  }
  // bouchons aux deux extrémités (falaise)
  const base = pos.length / 3
  for (const [k, x] of [[0, xs[0]], [1, xs[xs.length - 1]]]) {
    const début = pos.length / 3
    const cz = 0, cy = y0 - hv / 2
    pos.push(x, cy, cz); uv.push(0, 0)
    profil.forEach(([z, dy], j) => { const p = ((k ? xs.length - 1 : 0) * P + j) * 3; pos.push(pos[p], pos[p + 1], pos[p + 2]); uv.push(z / TEX, dy / TEX) })
    for (let j = 0; j < P - 1; j++) { const a = début + 1 + j, b = a + 1; if (k) idx0.push(début, a, b); else idx0.push(début, b, a) }
  }
  void base
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  g.setIndex([...idx0, ...idx1])
  g.addGroup(0, idx0.length, 0); g.addGroup(idx0.length, idx1.length, 1)
  g.computeVertexNormals()
  return g
}

// Carte de feuille plantée par sa base (pour les touffes)
export function géoCarte(l, h, ancrage = 'bas') {
  const g = new THREE.PlaneGeometry(l, h)
  if (ancrage === 'bas') g.translate(0, h / 2, 0); else if (ancrage === 'gauche') g.translate(l / 2, 0, 0); else if (ancrage === 'haut') g.translate(0, -h / 2, 0)
  return g
}

// Touffe : plusieurs cartes de feuilles disposées en éventail autour d'un point
export function touffe(matériau, { n = 5, l = 30, h = 60, ouverture = 0.9, graine = 1, ancrage = 'bas' } = {}) {
  const R = alea(graine), groupe = new THREE.Group(), géo = géoCarte(l, h, ancrage)
  for (let k = 0; k < n; k++) {
    const m = new THREE.Mesh(géo, matériau)
    const a = (k / n) * Math.PI * 2 + R() * 0.6
    m.rotation.set(0, a, 0); m.rotateX(-(0.25 + R() * ouverture)); m.scale.setScalar(0.75 + R() * 0.5)
    groupe.add(m)
  }
  return groupe
}

// Palmier : stipe courbe + couronne de palmes
export function palmier(matTronc, matPalme, hauteur, graine) {
  const R = alea(graine), g = new THREE.Group(), pench = (R() - 0.5) * 60
  const courbe = new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0, 0), new THREE.Vector3(pench * 0.3, hauteur * 0.5, 0), new THREE.Vector3(pench, hauteur, 0)])
  const t = new THREE.Mesh(uvÉchelle(new THREE.TubeGeometry(courbe, 10, 7, 7), hauteur / TEX, 0.4), matTronc); g.add(t)
  const géoPalme = géoCarte(150, 60, 'gauche')
  for (let k = 0; k < 9; k++) {
    const m = new THREE.Mesh(géoPalme, matPalme); m.position.set(pench, hauteur, 0)
    m.rotation.set(0, (k / 9) * Math.PI * 2 + R() * 0.3, -0.35 - R() * 0.45); g.add(m)
  }
  return g
}
