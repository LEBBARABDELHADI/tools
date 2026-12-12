// Héros 3D du jeu de la jungle — personnage original : homme sauvage élevé par les grands singes
// (longs cheveux ondulés retenus par une liane, collier à dent, pagne de cuir, bracelet).
// Un seul maillage lisse « skinné » sur un squelette : pas de jointures visibles aux coudes ni aux genoux.
// Poses par action avec appuis au sol calculés (pieds, poings), transitions adoucies,
// mouvements secondaires (cheveux, pagne) simulés par ressorts soumis à la gravité.
// Repère du modèle : il regarde vers +x, le haut est +y, la largeur des épaules est z (côté caméra : z > 0).
// Convention des angles : un membre au repos pointe vers le bas ; rotation z positive = vers l'avant.
import * as THREE from 'three'
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

const V3 = THREE.Vector3, DEUX_PI = Math.PI * 2
const borne = (v, a, b) => Math.max(a, Math.min(b, v))
const lerp = (a, b, k) => a + (b - a) * k
const lisse = (a, b, x) => { const k = borne((x - a) / (b - a), 0, 1); return k * k * (3 - 2 * k) }
const mêmeTour = (cur, cible) => cible + ((((cur - cible + Math.PI) % DEUX_PI) + DEUX_PI) % DEUX_PI) - Math.PI   // plus court chemin
const bosse = (x, c, l) => { const d = mêmeTour(x, c) - c; return Math.exp(-(d * d) / (l * l)) }                     // bosse périodique

// ---------- proportions (unités du modèle ; l'adulte mesure ~55, l'enfant ~40) ----------
// torse : [y absolu, demi-profondeur, demi-largeur, décalage avant] ; membres : [dy, demi-profondeur, demi-largeur, décalage avant, décalage extérieur]
const ADULTE = {
  sol: 2.2, tibia: 13, cuisse: 13.2, hancheZ: 2.75, bassinDY: 1.2, ventreDY: 2.2, poitrineDY: 5.4, épauleDY: 5.5, épauleZ: 5.45, couDY: 7.8, têteDY: 2.3,
  R: 3.5, bras: 10, avantBras: 7.9, main: 5.4, pied: 8.2, rCoude: 1.3, rGenou: 1.55,
  torse: [[25.6, 2.0, 2.6, 0.3], [26.6, 2.95, 4.05, 0.15], [27.8, 3.4, 4.8, -0.15], [29.2, 3.55, 5.1, -0.25], [30.6, 3.3, 4.9, -0.1], [31.9, 3.0, 4.5, 0.1], [33.3, 3.05, 4.65, 0.25],
    [34.8, 3.3, 5.05, 0.35], [36.3, 3.6, 5.55, 0.45], [37.9, 3.95, 6.1, 0.52], [39.5, 4.05, 6.5, 0.48], [41.0, 3.85, 6.65, 0.32], [42.4, 3.35, 6.3, 0.05], [43.6, 2.75, 5.2, -0.2],
    [44.6, 2.15, 3.1, -0.15], [45.6, 1.9, 2.0, 0], [46.8, 1.8, 1.9, 0.15], [47.8, 1.65, 1.75, 0.3]],
  profilBras: [[0, 2.35, 2.55, 0, 0.2], [-1.6, 2.3, 2.4, 0.1, 0.2], [-3.2, 2.0, 2.0, 0.15, 0.08], [-4.6, 2.08, 1.9, 0.28, 0], [-6.4, 1.95, 1.8, 0.18, 0], [-8.2, 1.62, 1.55, 0, 0],
    [-9.5, 1.4, 1.42, -0.05, 0], [-10.8, 1.55, 1.48, 0, 0], [-12, 1.75, 1.6, 0.1, 0], [-13.6, 1.55, 1.38, 0.05, 0], [-15.4, 1.2, 1.05, 0, 0], [-17.4, 0.98, 0.85, 0, 0]],
  profilJambe: [[0, 3.0, 3.1, 0.1, 0], [-1.8, 3.12, 3.05, 0.15, 0], [-4, 2.98, 2.8, 0.22, 0], [-6.5, 2.66, 2.5, 0.22, 0], [-9, 2.3, 2.18, 0.16, 0], [-11.4, 2.02, 1.9, 0.15, 0], [-12.6, 1.85, 1.78, 0.2, 0],
    [-14, 1.76, 1.65, 0, 0], [-15.6, 2.02, 1.74, -0.3, 0], [-17.4, 2.14, 1.8, -0.42, 0], [-19.6, 1.8, 1.53, -0.26, 0], [-22, 1.38, 1.22, -0.05, 0], [-24.4, 1.15, 1.05, 0, 0], [-25.9, 1.1, 1.0, 0.05, 0]],
  ceinture: 30.4, pagne: [5.6, 4.4, 9.5, 10.6, 8.6, 7.2],
  mèches: 13, longMèche: [3.5, 3.8, 3.8, 3.4], épMèche: 1, mècheAvant: 6,
  échelle: 0.88, peau: 0xb87650,
}
const ENFANT = {
  sol: 1.6, tibia: 8.6, cuisse: 8.8, hancheZ: 1.9, bassinDY: 0.9, ventreDY: 1.6, poitrineDY: 4.0, épauleDY: 4.2, épauleZ: 3.65, couDY: 5.4, têteDY: 1.6,
  R: 3.35, bras: 6.9, avantBras: 5.6, main: 4.0, pied: 6.0, rCoude: 0.88, rGenou: 1.12,
  torse: [[17.3, 1.5, 1.9, 0.2], [18.1, 2.1, 2.9, 0.1], [19.1, 2.45, 3.4, -0.1], [20.1, 2.5, 3.5, -0.15], [21.2, 2.35, 3.3, 0.05], [22.4, 2.35, 3.25, 0.2], [23.6, 2.45, 3.35, 0.3],
    [24.8, 2.5, 3.5, 0.3], [26.0, 2.55, 3.75, 0.3], [27.2, 2.6, 3.95, 0.25], [28.4, 2.5, 4.05, 0.15], [29.4, 2.25, 3.9, 0], [30.2, 1.85, 3.1, -0.1], [30.9, 1.45, 1.8, 0],
    [31.8, 1.3, 1.4, 0.1], [32.7, 1.2, 1.3, 0.2], [33.3, 1.1, 1.2, 0.25]],
  profilBras: [[0, 1.5, 1.6, 0, 0.1], [-1.2, 1.45, 1.5, 0.05, 0.1], [-2.4, 1.25, 1.25, 0.08, 0], [-3.6, 1.2, 1.15, 0.1, 0], [-5.0, 1.1, 1.05, 0.05, 0], [-6.4, 0.95, 0.95, 0, 0],
    [-7.4, 1.0, 0.98, 0, 0], [-8.6, 1.1, 1.02, 0.05, 0], [-10.2, 0.95, 0.85, 0, 0], [-12.1, 0.72, 0.64, 0, 0]],
  profilJambe: [[0, 2.0, 2.1, 0.08, 0], [-1.2, 2.1, 2.05, 0.1, 0], [-3.0, 1.95, 1.85, 0.12, 0], [-5.0, 1.7, 1.6, 0.1, 0], [-7.0, 1.45, 1.38, 0.08, 0], [-8.3, 1.33, 1.28, 0.12, 0],
    [-9.4, 1.3, 1.22, 0, 0], [-10.8, 1.42, 1.25, -0.2, 0], [-12.4, 1.45, 1.25, -0.25, 0], [-14.4, 1.2, 1.05, -0.1, 0], [-16.2, 0.9, 0.82, 0, 0], [-17.2, 0.85, 0.78, 0.04, 0]],
  ceinture: 20.5, pagne: [3.9, 3.1, 6.6, 7.4, 6.0, 5.0],
  mèches: 12, longMèche: [2.6, 2.8, 2.8, 2.4], épMèche: 0.8, mècheAvant: 4.5,
  échelle: 1.0, peau: 0xc8885c,
}
// Variantes : le même squelette et les mêmes animations servent aux humains du film (Jane, le professeur Porter, Clayton) et au costume doré
const VARIANTES = {
  doré: { tarzan: true, peau: 0xe3b24a, cheveux: 0xf1d070, bandeau: 0xffe590, éclat: true },
  jane: { échelle: 0.93, large: 0.86, peau: 0xe9b890, cheveux: 0x6b3a1c, mèches: 11, haut: 0xf2ead4, bas: 0x8c7a52, bottes: 0x4a3322, manches: 'courtes', chapeau: 'paille', ceinture: 0x6a4a2a },
  porter: { échelle: 0.9, large: 1.1, ventre: 1.3, peau: 0xe6bb98, cheveux: 0xece9e2, mèches: 0, chauve: true, haut: 0x9b8b66, bas: 0x6a5a40, bottes: 0x3a2a1c, manches: 'longues', lunettes: true, moustache: 0xece9e2, ceinture: 0x4a3a28 },
  clayton: { échelle: 1.08, large: 1.08, peau: 0xe0aa80, cheveux: 0x2a1a10, mèches: 0, haut: 0x7b5a2e, bas: 0x4a3a28, bottes: 0x2a1c12, manches: 'longues', chapeau: 'feutre', moustache: 0x2a1a10, ceinture: 0x2a1c12 },
}
const COUL = { cheveux: 0x4a2414, cuir: 0x6b4526, liane: 0x55652a, cordon: 0x3a2616, dent: 0xe8e0c8, iris: 0x24160e, blancOeil: 0xab9f8d, bouche: 0x3c1a12, lèvres: 0xa8664e, sourcils: 0x3a1c10 }

// ---------- géométrie ----------
// pièce prête à fusionner : sans uv, sommets soudés (pas de couture d'éclairage), normales lisses
function prête(g) {
  for (const nom of Object.keys(g.attributes)) if (nom !== 'position') g.deleteAttribute(nom)
  g = mergeVertices(g, 1e-4); g.computeVertexNormals(); return g
}
function déformée(g, f) {
  g = prête(g)
  const p = g.attributes.position, v = new V3()
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); f(v); p.setXYZ(i, v.x, v.y, v.z) }
  g.computeVertexNormals(); return g
}
const ellipsoïde = (rx, ry, rz, n = 12, m = 9) => déformée(new THREE.SphereGeometry(1, n, m), v => v.set(v.x * rx, v.y * ry, v.z * rz))
const transfo = (x, y, z, rx = 0, ry = 0, rz = 0, ordre = 'XYZ') => new THREE.Matrix4().compose(new V3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, ordre)), new V3(1, 1, 1))

// Tube lisse le long de l'axe vertical (pose de repos). Anneaux du haut vers le bas : [y, a, b, dR, dT]
// (a, b : demi-axes selon les directions R et T ; dR, dT : décalage du centre). Extrémités arrondies.
function tube(anneaux, { n = 14, R = [1, 0, 0], T = [0, 0, 1], ox = 0, oz = 0, haut = true, bas = true } = {}) {
  const capuchon = (a, sens) => { const h = Math.min(a[1], a[2]) * 0.85, r = []; for (let k = 1; k <= 3; k++) { const an = k / 4 * Math.PI / 2; r.push([a[0] + sens * Math.sin(an) * h, a[1] * Math.cos(an), a[2] * Math.cos(an), a[3], a[4]]) } return { r, pôle: a[0] + sens * h } }
  const liste = []; let pôleH = null, pôleB = null
  if (haut) { const c = capuchon(anneaux[0], 1); liste.push(...c.r.reverse()); pôleH = c.pôle }
  liste.push(...anneaux)
  if (bas) { const c = capuchon(anneaux[anneaux.length - 1], -1); liste.push(...c.r); pôleB = c.pôle }
  const centre = a => [ox + a[3] * R[0] + a[4] * T[0], oz + a[3] * R[2] + a[4] * T[2]]
  const pos = [], idx = []
  if (pôleH !== null) { const [cx, cz] = centre(anneaux[0]); pos.push(cx, pôleH, cz) }
  const déb = pos.length / 3
  for (const a of liste) {
    const [cx, cz] = centre(a)
    for (let j = 0; j < n; j++) { const θ = j / n * DEUX_PI, u = Math.cos(θ) * a[1], v = Math.sin(θ) * a[2]; pos.push(cx + u * R[0] + v * T[0], a[0], cz + u * R[2] + v * T[2]) }
  }
  const N = liste.length
  for (let i = 0; i < N - 1; i++) for (let j = 0; j < n; j++) { const a = déb + i * n + j, b = déb + i * n + (j + 1) % n; idx.push(a, b, a + n, b, b + n, a + n) }
  if (pôleH !== null) for (let j = 0; j < n; j++) idx.push(0, déb + (j + 1) % n, déb + j)
  if (pôleB !== null) { const q = pos.length / 3, [cx, cz] = centre(anneaux[anneaux.length - 1]), l = déb + (N - 1) * n; pos.push(cx, pôleB, cz); for (let j = 0; j < n; j++) idx.push(l + j, l + (j + 1) % n, q) }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g
}

// anneaux intermédiaires interpolés (Catmull-Rom) pour une silhouette sans facettes
function affiner(anneaux, pas) {
  const r = [], n = anneaux.length
  for (let i = 0; i < n - 1; i++) {
    const a = anneaux[Math.max(0, i - 1)], b = anneaux[i], c = anneaux[i + 1], d = anneaux[Math.min(n - 1, i + 2)]
    const k = Math.max(1, Math.round(Math.abs(c[0] - b[0]) / pas))
    for (let j = 0; j < k; j++) {
      const t = j / k, t2 = t * t, t3 = t2 * t
      r.push(b.map((_, m) => 0.5 * (2 * b[m] + (-a[m] + c[m]) * t + (2 * a[m] - 5 * b[m] + 4 * c[m] - d[m]) * t2 + (-a[m] + 3 * b[m] - 3 * c[m] + d[m]) * t3)))
    }
  }
  r.push(anneaux[n - 1]); return r
}

// poids le long d'une chaîne d'os : bornes = position de chaque articulation, l = demi-largeur des fondus
function chaîne(s, bornes, os, l) {
  const r = []
  for (let i = 0; i < os.length; i++) {
    const entrée = i === 0 ? 1 : lisse(bornes[i] - l[i - 1], bornes[i] + l[i - 1], s)
    const sortie = i === os.length - 1 ? 1 : 1 - lisse(bornes[i + 1] - l[i], bornes[i + 1] + l[i], s)
    const w = entrée * sortie; if (w > 1e-3) r.push([os[i], w])
  }
  return r
}

// chevelure : facteur d'épaisseur selon la direction (sous la lisière, la calotte rentre sous la peau)
function épaisseurCheveux(d) {
  const h = Math.hypot(d.x, d.z), az = h > 1e-4 ? d.x / h : 0
  let yh = az > 0 ? lerp(-0.1, 0.5, lisse(0.25, 0.9, az)) : lerp(-0.1, -0.8, lisse(0, -0.75, az))
  if (az > 0.4) yh += 0.06 * Math.sin(d.z * 19 + 1) * lisse(0.4, 0.8, az)
  const m = lisse(yh - 0.06, yh + 0.06, d.y)
  const touffes = 0.05 * Math.sin(d.x * 9 + d.z * 6) * Math.sin(d.y * 7 + d.z * 3) + 0.035 * Math.sin(Math.atan2(d.z, d.x) * 9 + d.y * 4)
  return { m, k: lerp(0.86, 1.07 + 0.05 * Math.max(0, d.y) + 0.08 * Math.max(0, -d.x) + touffes, m) }
}
// forme du crâne et du visage (direction unitaire depuis le centre de la tête → point de la surface)
function formeTête(d, R, enfant, o) {
  const bas = lisse(0.15, -0.95, d.y), avant = lisse(-0.2, 0.75, d.x), arr = lisse(0.1, -0.8, d.x)
  let x = d.x * 1.04, y = d.y * 1.1, z = d.z * (enfant ? 0.92 : 0.88)
  z *= 1 - ((enfant ? 0.2 : 0.3) * avant + 0.12) * bas          // mâchoire qui se resserre vers le menton
  x += (enfant ? 0.05 : 0.1) * bas * avant; y -= (enfant ? 0.04 : 0.08) * bas * avant   // menton
  x *= 1 - 0.14 * arr * bas                                     // nuque
  y += 0.04 * lisse(0.3, 1, d.y)
  return o.set(x * R, y * R, z * R)
}

const _c = new THREE.Color(), _v = new V3()
function habiller(g, { couleur, os = 0, poids = null, m = null }) {
  if (m) g.applyMatrix4(m)
  const p = g.attributes.position, n = p.count
  const col = new Float32Array(n * 3), si = new Uint16Array(n * 4), sw = new Float32Array(n * 4)
  for (let i = 0; i < n; i++) {
    _v.fromBufferAttribute(p, i)
    if (typeof couleur === 'function') couleur(_v, _c); else _c.set(couleur)
    col[i * 3] = _c.r; col[i * 3 + 1] = _c.g; col[i * 3 + 2] = _c.b
    const w = poids ? poids(_v) : [[os, 1]]
    let tot = 0; for (const e of w) tot += e[1]
    for (let k = 0; k < Math.min(4, w.length); k++) { si[i * 4 + k] = w[k][0]; sw[i * 4 + k] = w[k][1] / tot }
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3))
  g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4))
  g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4))
  return g
}

// matériau de peau ou de cheveux : couleurs par sommet + léger liseré lumineux pour détacher la silhouette du feuillage
function matériau(spéculaire, brillance, liseré) {
  const m = new THREE.MeshPhongMaterial({ color: 0xffffff, vertexColors: true, specular: spéculaire, shininess: brillance })
  m.onBeforeCompile = sh => {
    sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>',
      `{ float fr = 1.0 - clamp( dot( normalize( normal ), normalize( vViewPosition ) ), 0.0, 1.0 ); outgoingLight += vec3( ${liseré} ) * fr * fr * fr; }\n#include <opaque_fragment>`)
  }
  m.customProgramCacheKey = () => 'héros ' + liseré
  return m
}

// ---------- construction ----------
const mulProfil = (T, k) => T.map(r => r.map((v, j) => (j === 1 || j === 2) ? v * k : v))
// torse d'une variante : plus étroit ou plus large, avec un ventre rond au besoin
function torseVariante(T, V) {
  const lg = V.large ?? 1, ventre = V.ventre ?? 1, y0 = T[0][0]
  return T.map(([y, a, b, dx]) => [y, a * (0.5 + 0.5 * lg) * (1 + (ventre - 1) * Math.exp(-(((y - y0 - 6.5) / 3.2) ** 2))), b * lg, dx])
}
export function créerHéros3D(enfant = false, variante = null) {
  const V = variante ? VARIANTES[variante] : null, habillé = !!V && !V.tarzan
  const base = enfant ? ENFANT : ADULTE
  const D = !V ? base : {
    ...base, peau: V.peau ?? base.peau, échelle: base.échelle * (V.échelle ?? 1), mèches: V.mèches ?? base.mèches,
    torse: V.large || V.ventre ? torseVariante(base.torse, V) : base.torse,
    profilBras: V.large ? mulProfil(base.profilBras, 0.5 + 0.5 * V.large) : base.profilBras, profilJambe: V.large ? mulProfil(base.profilJambe, 0.5 + 0.5 * V.large) : base.profilJambe,
  }
  const COL = { ...COUL, cheveux: V?.cheveux ?? COUL.cheveux, liane: V?.bandeau ?? COUL.liane }
  const R = D.R
  const racine = new THREE.Group(), balance = new THREE.Group(), orient = new THREE.Group()
  racine.add(balance); balance.add(orient)
  const os = []
  const B = (parent, x, y, z) => { const b = new THREE.Bone(); b.position.set(x, y, z); parent.add(b); b.userData.i = os.length; os.push(b); return b }
  const yHanche = D.sol + D.tibia + D.cuisse
  const corps = B(orient, 0, 0, 0)
  const bassin = B(corps, 0, yHanche + D.bassinDY, 0)
  const ventre = B(bassin, 0, D.ventreDY, 0)
  const poitrine = B(ventre, 0, D.poitrineDY, 0)
  const cou = B(poitrine, 0, D.couDY, 0)
  const tête = B(cou, 0, D.têteDY, 0)
  const C = new V3(0.25, 0.95 * R, 0)                       // centre du crâne dans le repère de la tête
  const surf = (dx, dy, dz, k = 1) => formeTête(new V3(dx, dy, dz).normalize(), R, enfant, new V3()).multiplyScalar(k).add(C)
  const pBouche = surf(1, -0.42, 0), pYeux = surf(0.93, 0.13, 0.36)
  const bouche = B(tête, pBouche.x - 0.03 * R, pBouche.y, 0), lèvre = B(tête, pBouche.x - 0.025 * R, pBouche.y - 0.075 * R, 0)
  const yeux = B(tête, pYeux.x - 0.1 * R, pYeux.y, 0)
  const bras = sens => { const ép = B(poitrine, 0, D.épauleDY, sens * D.épauleZ), coude = B(ép, 0, -D.bras, 0), main = B(coude, 0, -D.avantBras, 0); return { ép, coude, main, sens } }
  const jambe = sens => { const h = B(bassin, 0, -D.bassinDY, sens * D.hancheZ), genou = B(h, 0, -D.cuisse, 0), cheville = B(genou, 0, -D.tibia, 0); return { h, genou, cheville, sens } }
  const brasP = bras(1), brasL = bras(-1), jambeP = jambe(1), jambeL = jambe(-1)
  // profil du torse interpolé (pour la ceinture et le collier)
  const profil = y => { const T = D.torse; let n = 0; while (n < T.length - 2 && T[n + 1][0] < y) n++; const k = borne((y - T[n][0]) / (T[n + 1][0] - T[n][0]), 0, 1); return [lerp(T[n][1], T[n + 1][1], k), lerp(T[n][2], T[n + 1][2], k), lerp(T[n][3], T[n + 1][3], k)] }
  const yC = D.ceinture, [prx, , pcx] = profil(yC - 0.8)
  // pans du pagne : deux segments chacun (le bas retombe librement)
  const panAvant = B(bassin, prx + pcx + 0.1, yC - 0.9 - bassin.position.y, 0), panAvant2 = B(panAvant, 0, -D.pagne[2] * 0.45, 0)
  const panArrière = B(bassin, -prx + pcx - 0.1, yC - 0.9 - bassin.position.y, 0), panArrière2 = B(panArrière, 0, -D.pagne[3] * 0.45, 0)
  // mèches : chaînes de 4 os accrochées au crâne, de la tempe gauche à la tempe droite par l'arrière, plus deux mèches devant
  const alea = (() => { let g = enfant ? 7 : 3; return () => { g = (g * 16807) % 2147483647; return g / 2147483647 } })()
  const mèches = []
  const ajouterMèche = (φ, dy, long, ép, devant) => {
    const c = Math.sqrt(1 - dy * dy), ancre = surf(Math.cos(φ) * c, dy, Math.sin(φ) * c, 1.0)
    const racineM = B(tête, ancre.x, ancre.y, ancre.z), segs = [{ os: racineM, a: -0.3, x: 0 }]
    let parent = racineM
    for (let j = 1; j < long.length; j++) { const b = B(parent, 0, -long[j - 1], 0); segs.push({ os: b, a: 0, x: 0 }); parent = b }
    mèches.push({ segs, φ, long, ép, devant, phase: alea() * 6 })
  }
  for (let k = 0; k < D.mèches; k++) {
    const u = k / (D.mèches - 1), φ = lerp(0.42, 1.58, u) * Math.PI + (alea() - 0.5) * 0.08
    const côté = Math.abs(u - 0.5) * 2, f = (0.82 + alea() * 0.3) * (1 - côté * 0.28)
    ajouterMèche(φ, lerp(0.05, 0.42, Math.sin(u * Math.PI)), D.longMèche.map(l => l * f), D.épMèche * (0.85 + alea() * 0.3), false)
  }
  for (const sens of [1, -1]) { const l = D.mècheAvant / 3; ajouterMèche(sens * 0.36 * Math.PI, 0.3, [l, l, l], D.épMèche * 0.75, true) }

  racine.updateMatrixWorld(true)
  const squelette = new THREE.Skeleton(os)
  const P = b => new V3().setFromMatrixPosition(b.matrixWorld)   // position de repos (repère du modèle)
  const i = b => b.userData.i
  const peau = [], cheveux = []
  const cPeau = new THREE.Color(D.peau)
  const teinte = (base, f) => (v, c) => { c.copy(base); f(v, c) }
  // vêtements des variantes (chemisier ou gilet, pantalon, bottes) : couleur par région du corps
  const cHaut = new THREE.Color(V?.haut ?? 0), cBas = new THREE.Color(V?.bas ?? 0), cBottes = new THREE.Color(V?.bottes ?? 0)
  const toile = (c, v, k) => { c.lerp(k, 1); c.multiplyScalar(0.94 + 0.06 * Math.sin(v.x * 7 + v.y * 5 + v.z * 3)) }

  // torse (bassin → cou → base de la tête)
  {
    const yV = P(ventre).y, yP = P(poitrine).y, yCou = P(cou).y, yT = P(tête).y
    const g = tube(affiner(D.torse.map(([y, a, b, dx]) => [y, a, b, dx, 0]).reverse(), 0.75), { n: 22 })
    // modelé des muscles par l'ombrage : sillon sous les pectoraux, sternum, ligne des abdominaux, creux de la colonne
    const f = enfant ? 0.5 : 1, yPec = yP + (enfant ? 1.6 : 0.2)
    peau.push(habiller(g, {
      couleur: teinte(cPeau, (v, c) => {
        const av = lisse(0.5, 2.6, v.x), ar = lisse(-0.8, -2.6, v.x)
        const ombre = f * av * (0.13 * Math.exp(-(((v.y - yPec) / 0.75) ** 2)) * lisse(0.6, 2.2, Math.abs(v.z)) + 0.07 * Math.exp(-((v.z / 0.75) ** 2)) * lisse(yV - 2.5, yV, v.y) * lisse(yPec + 3, yPec + 1.5, v.y))
          + f * ar * 0.08 * Math.exp(-((v.z / 0.8) ** 2)) * lisse(yV - 3, yV + 2, v.y)
        c.multiplyScalar((1 + 0.05 * lisse(yV, yP + 3, v.y) - 0.04 * lisse(yP + 4, yCou, v.y) * lisse(0, -2, v.x)) * (1 - ombre))
        if (habillé) {   // chemisier ou gilet jusqu'au cou, pantalon sous la ceinture
          const haut = lisse(yCou + 0.6, yCou - 1.2, v.y) * (1 - lisse(D.ceinture - 0.4, D.ceinture + 0.6, -v.y) * 0), bas = lisse(D.ceinture + 0.3, D.ceinture - 0.7, v.y)
          const tissu = new THREE.Color().copy(cHaut).lerp(cBas, bas); toile(tissu, v, tissu); c.lerp(tissu, Math.max(haut, bas))
        }
      }),
      poids: v => chaîne(v.y, [0, yV, yP, yCou, yT], [i(bassin), i(ventre), i(poitrine), i(cou), i(tête)], [1.3, 1.5, 0.7, 0.6]),
    }))
  }
  // bras : un seul tube lisse épaule → poignet, coude rempli, main
  for (const b of [brasP, brasL]) {
    const pE = P(b.ép), s = b.sens
    const g = tube(affiner(D.profilBras.map(([dy, a, c, dx, dz]) => [pE.y + dy, a, c, dx, dz * s]), 0.8), { n: 14, ox: pE.x, oz: pE.z })
    const manche = habillé ? (v, c) => { c.set(D.peau); const l = pE.y - v.y, fin = V.manches === 'longues' ? D.bras + D.avantBras - 0.6 : D.bras * 0.55; const k = 1 - lisse(fin - 0.5, fin + 0.5, l); if (k > 0) { const t = new THREE.Color().copy(cHaut); toile(t, v, t); c.lerp(t, k) } } : D.peau
    peau.push(habiller(g, { couleur: manche, poids: v => chaîne(pE.y - v.y, [0, D.bras, D.bras + D.avantBras], [i(b.ép), i(b.coude), i(b.main)], [1.1, 0.55]) }))
    const pC = P(b.coude), pM = P(b.main)
    peau.push(habiller(ellipsoïde(D.rCoude, D.rCoude, D.rCoude * 0.95, 10, 8), { couleur: habillé && V.manches === 'longues' ? cHaut : D.peau, os: i(b.coude), m: transfo(pC.x - 0.2, pC.y, pC.z) }))
    // main : paume, doigts repliés, pouce (paume tournée vers la cuisse)
    const L = D.main, mains = teinte(cPeau, (v, c) => c.multiplyScalar(0.94))
    peau.push(habiller(ellipsoïde(L * 0.2, L * 0.29, L * 0.1), { couleur: mains, os: i(b.main), m: transfo(pM.x + 0.1, pM.y - L * 0.27, pM.z) }))
    peau.push(habiller(ellipsoïde(L * 0.19, L * 0.24, L * 0.1), { couleur: mains, os: i(b.main), m: transfo(pM.x + 0.05, pM.y - L * 0.64, pM.z - s * L * 0.05, s * 0.35, 0, 0) }))
    peau.push(habiller(ellipsoïde(L * 0.075, L * 0.19, L * 0.075, 8, 6), { couleur: mains, os: i(b.main), m: transfo(pM.x + L * 0.2, pM.y - L * 0.36, pM.z - s * L * 0.06, 0, 0, 0.45) }))
  }
  // jambes : tube hanche → cheville, genou rempli, pied à plante plate
  for (const j of [jambeP, jambeL]) {
    const pH = P(j.h)
    const g = tube(affiner(D.profilJambe.map(([dy, a, c, dx, dz]) => [pH.y + dy, a, c, dx, dz * j.sens]), 0.9), { n: 14, ox: pH.x, oz: pH.z })
    const pantalon = habillé ? (v, c) => { const l = pH.y - v.y, bot = lisse(D.cuisse + D.tibia - 6.5, D.cuisse + D.tibia - 5.5, l); c.copy(cBas); toile(c, v, c); c.lerp(cBottes, bot) } : D.peau
    peau.push(habiller(g, { couleur: pantalon, poids: v => chaîne(pH.y - v.y, [0, D.cuisse, D.cuisse + D.tibia], [i(j.h), i(j.genou), i(j.cheville)], [1.2, 0.6]) }))
    const pG = P(j.genou), pC = P(j.cheville), L = D.pied, s = D.sol
    peau.push(habiller(ellipsoïde(D.rGenou, D.rGenou * 1.1, D.rGenou * 0.95, 10, 8), { couleur: habillé ? cBas : D.peau, os: i(j.genou), m: transfo(pG.x + 0.35, pG.y, pG.z) }))
    const pied = déformée(new THREE.SphereGeometry(1, 14, 10), v => {
      const d = v.clone(); let y = -0.55 * s + d.y * 0.62 * s
      if (d.y > 0) y -= 0.45 * s * d.y * lisse(-0.2, 0.9, d.x)          // cou-de-pied qui descend vers les orteils
      v.set(0.25 * L + d.x * 0.5 * L, Math.max(y, -s), d.z * L * 0.17 * (d.x > 0.2 ? 1.08 : 0.9))
    })
    peau.push(habiller(pied, { couleur: habillé ? teinte(cBottes, (v, c) => c.multiplyScalar(0.8 + 0.2 * lisse(-s, -s * 0.3, v.y - pC.y))) : teinte(cPeau, (v, c) => c.multiplyScalar(0.8 + 0.2 * lisse(-s, -s * 0.3, v.y - pC.y))), os: i(j.cheville), m: transfo(pC.x, pC.y, pC.z) }))
  }
  // tête : crâne et visage d'une seule pièce, arcade, nez, yeux enfoncés, sourcils, bouche
  {
    const pT = P(tête), mT = transfo(pT.x, pT.y, pT.z)
    const crâne = déformée(new THREE.SphereGeometry(1, 36, 28), v => formeTête(v.clone().normalize(), R, enfant, v).add(C))
    const orbite = (v, s) => Math.exp(-(((v.z - s * pYeux.z) ** 2) + ((v.y - pT.y - pYeux.y - 0.02 * R) ** 2) * 1.6) / (0.05 * R * R)) * lisse(pT.x + C.x + 0.5 * R, pT.x + C.x + 0.85 * R, v.x)
    peau.push(habiller(crâne, { couleur: teinte(cPeau, (v, c) => c.multiplyScalar((1 - 0.06 * lisse(pT.y + C.y - 0.2 * R, pT.y + C.y - R, v.y)) * (1 - 0.22 * (orbite(v, 1) + orbite(v, -1))))), os: i(tête), m: mT }))
    const arcade = prête(new THREE.TorusGeometry(0.92 * R, 0.09 * R, 6, 16, 1.15))
    arcade.applyMatrix4(transfo(0, 0, 0, 0, 0, -0.575)); arcade.applyMatrix4(transfo(0, 0, 0, Math.PI / 2, 0, 0)); arcade.scale(1.05, 0.8, enfant ? 0.95 : 0.9)
    peau.push(habiller(arcade, { couleur: D.peau, os: i(tête), m: new THREE.Matrix4().multiplyMatrices(mT, transfo(C.x + 0.02 * R, C.y + 0.3 * R, 0)) }))
    const pn = surf(1, -0.1, 0)
    peau.push(habiller(ellipsoïde(0.1 * R, 0.26 * R, 0.09 * R, 10, 8), { couleur: D.peau, os: i(tête), m: new THREE.Matrix4().multiplyMatrices(mT, transfo(pn.x - 0.05 * R, pn.y + 0.02 * R, 0, 0, 0, 0.24)) }))
    peau.push(habiller(ellipsoïde(0.085 * R, 0.075 * R, 0.11 * R, 10, 8), { couleur: D.peau, os: i(tête), m: new THREE.Matrix4().multiplyMatrices(mT, transfo(pn.x + 0.02 * R, pn.y - 0.18 * R, 0)) }))
    for (const s of [1, -1]) {
      const ang = s * 0.37
      const oe = new V3(pYeux.x, pYeux.y, s * pYeux.z), nrm = new V3(Math.cos(ang), 0, Math.sin(ang))
      const pO = oe.clone().addScaledVector(nrm, -0.035 * R)
      peau.push(habiller(ellipsoïde(0.04 * R, 0.04 * R, 0.11 * R, 10, 6), { couleur: COUL.blancOeil, os: i(yeux), m: new THREE.Matrix4().multiplyMatrices(mT, transfo(pO.x, pO.y, pO.z, 0, -ang, 0)) }))
      peau.push(habiller(ellipsoïde(0.06 * R, 0.068 * R, 0.078 * R, 10, 6), { couleur: COUL.iris, os: i(yeux), m: new THREE.Matrix4().multiplyMatrices(mT, transfo(pO.x, pO.y - 0.005 * R, pO.z, 0, -ang, 0)) }))
      const ps = surf(0.9, 0.3, s * 0.38).addScaledVector(nrm, 0.06 * R)
      peau.push(habiller(prête(new THREE.CapsuleGeometry(0.045 * R, 0.3 * R, 3, 6)), { couleur: COUL.sourcils, os: i(tête), m: new THREE.Matrix4().multiplyMatrices(mT, transfo(ps.x, ps.y + 0.02 * R, ps.z, Math.PI / 2 - s * 0.14, -ang, 0, 'YXZ')) }))
    }
    // bouche : l'intérieur sombre s'agrandit vers le bas et la lèvre inférieure descend quand il crie
    const fond = ellipsoïde(0.05 * R, 0.05 * R, 0.2 * R, 10, 6); fond.translate(0, -0.045 * R, 0)
    peau.push(habiller(fond, { couleur: COUL.bouche, os: i(bouche), m: transfo(pT.x + bouche.position.x, pT.y + bouche.position.y, 0) }))
    peau.push(habiller(ellipsoïde(0.06 * R, 0.045 * R, 0.23 * R, 10, 6), { couleur: COUL.lèvres, os: i(tête), m: new THREE.Matrix4().multiplyMatrices(mT, transfo(pBouche.x - 0.025 * R, pBouche.y + 0.065 * R, 0)) }))
    peau.push(habiller(ellipsoïde(0.065 * R, 0.05 * R, 0.2 * R, 10, 6), { couleur: COUL.lèvres, os: i(lèvre), m: transfo(pT.x + lèvre.position.x, pT.y + lèvre.position.y, 0) }))
    // bandeau de liane noué autour de la tête (Tarzan seulement)
    const tour = []
    for (let k = 0; !habillé && k < 40; k++) {
      const θ = k / 40 * DEUX_PI, dy = lerp(0.14, 0.47, (1 + Math.cos(θ)) / 2) ** 1, c = Math.sqrt(1 - dy * dy), d = new V3(Math.cos(θ) * c, dy, Math.sin(θ) * c)
      tour.push(formeTête(d, R, enfant, new V3()).multiplyScalar(Math.max(1.02, épaisseurCheveux(d).k + 0.01)).add(C))
    }
    if (!habillé) {
    const bandeau = prête(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(tour, true), 60, 0.085 * R, 6, true))
    peau.push(habiller(bandeau, { couleur: teinte(new THREE.Color(COL.liane), (v, c) => c.multiplyScalar(0.8 + 0.2 * Math.sin(v.x * 11 + v.z * 7) ** 2)), os: i(tête), m: mT }))
    const nœud = surf(-0.72, 0.18, -0.68, 1.12)
    for (const [dy, rz] of [[-0.25 * R, 0.5], [-0.75 * R, 0.25]]) peau.push(habiller(ellipsoïde(0.1 * R, 0.32 * R, 0.07 * R, 8, 6), { couleur: COL.liane, os: i(tête), m: new THREE.Matrix4().multiplyMatrices(mT, transfo(nœud.x - 0.1 * R, nœud.y + dy, nœud.z, 0, 0, rz)) }))
    }
    if (habillé) {
      const sur = (g, couleur) => peau.push(habiller(g, { couleur, os: i(tête), m: mT }))
      if (V.lunettes) {   // petites lunettes rondes
        for (const sz of [1, -1]) {
          const t = prête(new THREE.TorusGeometry(0.2 * R, 0.024 * R, 6, 18)); t.applyMatrix4(transfo(0, 0, 0, 0, Math.PI / 2, 0)); t.translate(pYeux.x + 0.07 * R, pYeux.y, sz * pYeux.z * 1.02)
          sur(t, 0xc8b060)
        }
        const pont = prête(new THREE.CylinderGeometry(0.02 * R, 0.02 * R, 0.34 * R, 5)); pont.applyMatrix4(transfo(0, 0, 0, Math.PI / 2, 0, 0)); pont.translate(pYeux.x + 0.08 * R, pYeux.y + 0.03 * R, 0); sur(pont, 0xc8b060)
      }
      if (V.moustache) { const m = ellipsoïde(0.085 * R, 0.05 * R, 0.24 * R, 10, 6); m.translate(pBouche.x + 0.06 * R, pBouche.y + 0.15 * R, 0); sur(m, V.moustache) }
      if (V.chapeau) {   // chapeau de paille (Jane) ou feutre (Clayton) : surface de révolution posée sur le crâne
        const large = V.chapeau === 'paille' ? 1.95 : 1.55, haut = V.chapeau === 'paille' ? 0.62 : 0.72
        const pts = [[0.001, haut], [0.45, haut - 0.02], [0.85, haut - 0.14], [1.0, haut - 0.4], [1.02, 0.1], [1.15, 0.05], [large * 0.8, 0.03], [large, 0.0], [large, -0.05], [large * 0.8, -0.06], [1.0, -0.03], [0.001, -0.03]].reverse().map(([r, y]) => new THREE.Vector2(r * R, y * R))   // de bas en haut : normales vers l'extérieur
        const hg = prête(new THREE.LatheGeometry(pts, 30)); hg.scale(1.0, 1, 0.94)
        const paille = new THREE.Color(V.chapeau === 'paille' ? 0xd9c07a : 0x3d2c1c), ruban = new THREE.Color(V.chapeau === 'paille' ? 0x7a3b2a : 0x17100a)
        peau.push(habiller(hg, { couleur: teinte(paille, (v, c) => { if (v.y > 0.02 * R && v.y < 0.2 * R && Math.hypot(v.x, v.z) < 1.1 * R) c.copy(ruban); else c.multiplyScalar(0.92 + 0.08 * Math.sin(v.x * 9 + v.z * 7)) }), os: i(tête), m: new THREE.Matrix4().multiplyMatrices(mT, transfo(C.x - 0.1 * R, C.y + 0.52 * R, 0, 0, 0, 0.1)) }))
      }
    }
  }
  // collier à dent et bracelet de cuir (Tarzan seulement)
  if (!habillé) {
    const yN = P(cou).y - 0.5, creux = 2.2 * R / 3.5, pts = []
    for (let k = 0; k < 24; k++) {
      const θ = k / 24 * DEUX_PI, y = yN - creux * Math.max(0, Math.cos(θ)) ** 1.6, [a, b, dx] = profil(y)
      pts.push(new V3(dx + (a + 0.16) * Math.cos(θ), y, (b + 0.16) * Math.sin(θ)))
    }
    peau.push(habiller(prête(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 48, 0.1 * R / 3.5, 5, true)), { couleur: COUL.cordon, os: i(poitrine) }))
    const yD = yN - creux - 0.75 * R / 3.5, [a2, , dx2] = profil(yD)
    const dent = prête(new THREE.ConeGeometry(0.3 * R / 3.5, 1.3 * R / 3.5, 7)); dent.scale(1, 1, 0.7)
    peau.push(habiller(dent, { couleur: COUL.dent, os: i(poitrine), m: transfo(a2 + dx2 + 0.3, yD, 0, 0, 0, Math.PI + 0.2) }))
    const pM = P(brasP.main), r = D.profilBras[D.profilBras.length - 1]
    const bracelet = tube([[pM.y + 2.2, r[1] + 0.32, r[2] + 0.32, 0, 0], [pM.y + 0.9, r[1] + 0.25, r[2] + 0.25, 0, 0]], { n: 12, ox: pM.x, oz: pM.z, haut: false, bas: false })
    peau.push(habiller(bracelet, { couleur: COUL.cuir, os: i(brasP.coude) }))
  }
  // ceinture (humains habillés)
  if (habillé) {
    const [a, b, dx] = profil(yC)
    peau.push(habiller(tube([[yC + 0.55, a + 0.2, b + 0.18, dx, 0], [yC - 0.55, a + 0.24, b + 0.22, dx, 0]], { n: 24, haut: false, bas: false }), { couleur: V.ceinture ?? 0x4a3a28, os: i(bassin) }))
    peau.push(habiller(prête(new THREE.BoxGeometry(0.5, 1.1, 1.5)), { couleur: 0xc8b060, os: i(bassin), m: transfo(dx + a + 0.45, yC, 0) }))
  }
  // ceinture et pagne (deux pans de cuir aux bords déchirés)
  if (!habillé) {
    const [a, b, dx] = profil(yC)
    const ceinture = tube([[yC + 0.55, a + 0.22, b + 0.2, dx, 0], [yC - 0.55, a + 0.28, b + 0.26, dx, 0]], { n: 24, haut: false, bas: false })
    const cuir = teinte(new THREE.Color(COUL.cuir), (v, c) => c.multiplyScalar(0.82 + 0.18 * Math.sin(v.x * 3.1 + v.y * 5.3 + v.z * 2.3) ** 2))
    peau.push(habiller(ceinture, { couleur: cuir, os: i(bassin) }))
    peau.push(habiller(ellipsoïde(0.8, 0.65, 0.55, 8, 6), { couleur: cuir, os: i(bassin), m: transfo(dx + a * 0.45, yC, b * 0.95) }))
    const [lAv, bAv, longAv, longAr, lAr, bAr] = D.pagne
    for (const [pan, pan2, long, sens, lH, lB] of [[panAvant, panAvant2, longAv, 1, lAv, bAv], [panArrière, panArrière2, longAr, -1, lAr, bAr]]) {
      const pp = P(pan)
      const g = déformée(new THREE.BoxGeometry(1, 1, 1, 1, 8, 10), v => {
        const u = 0.5 - v.y, larg = lerp(lH, lB, u), dents = 1 - Math.abs(((v.z * 4.6 + 0.5 + sens * 0.2) % 1 + 1) % 1 * 2 - 1)
        const z = v.z * larg, y = -u * long + (u > 0.92 ? dents * long * 0.12 * (sens > 0 ? 1 : 1.2) : 0)
        v.set(sens * (v.x * 0.35 - (z / lH) ** 2 * 2.2 + u * 0.3), y, sens * z)
      })
      peau.push(habiller(g, { couleur: cuir, poids: v => chaîne(pp.y - v.y, [0, long * 0.45], [i(pan), i(pan2)], [long * 0.12]), m: transfo(pp.x, pp.y, pp.z) }))
    }
  }
  // chevelure : calotte (la partie hors de la lisière rentre sous la peau) + mèches ondulées
  {
    const pT = P(tête), mT = transfo(pT.x, pT.y, pT.z)
    const coul = new THREE.Color(COL.cheveux)
    const calotte = déformée(new THREE.SphereGeometry(1, 30, 22), v => { const d = v.clone().normalize(); const k = épaisseurCheveux(d).k; formeTête(d, R, enfant, v).multiplyScalar(V?.chauve ? lerp(k, 0.86, lisse(0.1, 0.4, d.y) * lisse(-0.6, 0.2, d.x + 0.35)) : k).add(C) })
    cheveux.push(habiller(calotte, { couleur: teinte(coul, (v, c) => c.multiplyScalar(0.9 + 0.2 * Math.sin(v.x * 5 + v.z * 8) ** 2)), os: i(tête), m: mT }))
    for (const mè of mèches) {
      const pR = P(mè.segs[0].os), L = mè.long.reduce((a, b) => a + b, 0), bornes = [0]
      for (const l of mè.long.slice(0, -1)) bornes.push(bornes[bornes.length - 1] + l)
      const Rd = [Math.cos(mè.φ), 0, Math.sin(mè.φ)], Td = [-Math.sin(mè.φ), 0, Math.cos(mè.φ)], anneaux = [], pas = L / Math.ceil(L / 0.9)
      for (let s = 0; s <= L + 1e-6; s += pas) {
        const t = s / L
        anneaux.push([pR.y - s, mè.ép * 0.36 * (1 - 0.5 * t), mè.ép * (mè.devant ? 1.1 - 0.7 * t : 1.65 - 1.05 * t), 0.25 * Math.sin(t * 7 + mè.phase) * t, 0.3 * Math.sin(t * 5 + mè.phase * 2) * t])
      }
      const g = tube(anneaux, { n: 7, R: Rd, T: Td, ox: pR.x, oz: pR.z })
      const ids = mè.segs.map(sg => i(sg.os)), éclat = 0.12 + alea() * 0.12
      cheveux.push(habiller(g, {
        couleur: teinte(coul, (v, c) => { const t = (pR.y - v.y) / L; c.multiplyScalar(0.85 + éclat * t + 0.1 * Math.sin(mè.phase * 3)) }),
        poids: v => chaîne(pR.y - v.y, bornes, ids, bornes.slice(1).map(() => 0.5)),
      }))
    }
  }
  // fusion : deux maillages pour tout le personnage (peau/accessoires, cheveux)
  const mPeau = new THREE.SkinnedMesh(mergeGeometries(peau, false), V?.éclat ? matériau(0xfff0b0, 70, '0.55, 0.42, 0.12') : matériau(0x2a1c12, 16, '0.30, 0.26, 0.17'))
  if (V?.éclat) mPeau.material.emissive = new THREE.Color(0x3a2a06)
  const mCheveux = new THREE.SkinnedMesh(mergeGeometries(cheveux, false), matériau(0x4a3626, 30, '0.22, 0.17, 0.11'))
  for (const g of [...peau, ...cheveux]) g.dispose()
  for (const m of [mPeau, mCheveux]) { m.frustumCulled = false; orient.add(m); m.bind(squelette, new THREE.Matrix4()) }

  // armes : couteau dans la main côté caméra, lances dans le dos
  const métal = new THREE.MeshPhongMaterial({ color: 0xdfe6ea, shininess: 80, specular: 0xffffff }), bois = new THREE.MeshLambertMaterial({ color: COUL.cuir })
  const couteau = new THREE.Group()
  const lame = new THREE.Mesh(new THREE.ConeGeometry(0.75, 7, 4), métal); lame.rotation.z = -Math.PI / 2; lame.scale.set(1, 1, 0.3); lame.position.x = 4.6; couteau.add(lame)
  const manche = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 2.6, 8), bois); manche.rotation.z = Math.PI / 2; manche.position.x = 0.4; couteau.add(manche)
  couteau.position.set(0.2, -D.main * 0.5, 0); couteau.visible = false; brasP.main.add(couteau)
  const carquois = new THREE.Group(); carquois.position.set(-3.6, 1.5, 0); carquois.rotation.z = 0.5; carquois.visible = false; poitrine.add(carquois)
  for (const dz of [-0.8, 0.8]) { const h = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 26, 6), bois); h.position.z = dz; carquois.add(h); const p = new THREE.Mesh(new THREE.ConeGeometry(0.9, 2.6, 6), métal); p.position.set(0, 14, dz); carquois.add(p) }

  // points d'appui au sol (talon, orteils, jointures des poings)
  const pieds = [jambeP, jambeL].flatMap(j => [[j.cheville, -0.22 * D.pied, -D.sol], [j.cheville, 0.68 * D.pied, -D.sol]])
  const poings = [brasP, brasL].map(b => [b.main, 0.1, -D.main * 0.82])
  const yÉpaule = P(brasP.ép).y
  const H = {
    enfant, variante, habillé, D, racine, balance, orient, corps, bassin, ventre, poitrine, cou, tête, bouche, lèvre, yeux, brasP, brasL, jambeP, jambeL, pans: [{ os: panAvant, os2: panAvant2, sens: 1 }, { os: panArrière, os2: panArrière2, sens: -1 }], mèches, couteau, carquois, squelette,
    yBassin: yHanche + D.bassinDY, handHaut: yÉpaule + D.bras + D.avantBras + D.main * 0.42, pieds, poings,
    yLèvre: lèvre.position.y, pose: null, parle: 0, lacet: -0.45, dernierT: null, dernierX: 0, dernierY: 0, immobile: 0, vx: 0, vy: 0, phase: 0, victoire: 0, clin: 120, face: 1, t: 0,
  }
  return H
}

// ---------- poses ----------
const NEUTRE = {
  by: 0, vol: 0, sol: 1, mains: 0, plP: 1, plL: 1, cz: 0, lean: 0.04, dos: 0, tor: 0, cou: 0, tête: 0, têteY: 0,
  ePz: 0.08, ePx: 0.14, cP: 0.3, mP: 0, eLz: -0.06, eLx: 0.14, cL: 0.3, mL: 0,
  hPz: 0.04, hPx: 0.05, gP: 0.06, kP: 0, hLz: -0.02, hLx: 0.05, gL: 0.06, kL: 0, bouche: 0,
}
const ANGLES = new Set(['cz', 'lean', 'dos', 'tor', 'cou', 'tête', 'têteY', 'ePz', 'ePx', 'cP', 'mP', 'eLz', 'eLx', 'cL', 'mL', 'hPz', 'hPx', 'gP', 'kP', 'hLz', 'hLx', 'gL', 'kL'])
const PAIRES = [['ePz', 'eLz'], ['ePx', 'eLx'], ['cP', 'cL'], ['mP', 'mL'], ['hPz', 'hLz'], ['hPx', 'hLx'], ['gP', 'gL'], ['kP', 'kL'], ['plP', 'plL']]
const mélange = (a, b, w) => { const o = {}; for (const k in a) o[k] = a[k] + ((b[k] ?? a[k]) - a[k]) * w; return o }
// tourné vers la gauche, le modèle montre son autre flanc : on échange les rôles des membres pour que l'action reste côté caméra
function miroir(p) { for (const [a, b] of PAIRES) { const x = p[a]; p[a] = p[b]; p[b] = x } p.tor = -p.tor; p.têteY = -p.têteY; return p }

// marche et course sur deux jambes : φ avance avec la distance parcourue
function bipède(p, φ, sp) {
  const A = 0.2 + 0.42 * sp, lean = 0.06 + 0.18 * sp
  const jambe = ψ => {
    const appui = lisse(-0.25, 0.25, Math.sin(ψ))
    return {
      h: 0.04 + A * Math.cos(ψ) + lean,
      g: 0.1 + bosse(ψ, 0.45 * Math.PI, 0.7) * (0.12 + 0.25 * sp) + bosse(ψ, 1.3 * Math.PI, 0.75) * (0.55 + 1.15 * sp),
      k: (1 - appui) * (0.25 + 0.25 * sp) * bosse(ψ, 1.1 * Math.PI, 0.9), pl: appui,
    }
  }
  const jP = jambe(φ), jL = jambe(φ + Math.PI), bA = 0.2 + 0.5 * sp
  Object.assign(p, {
    lean, cou: lean * 0.8, tor: -0.14 * sp * Math.cos(φ), dos: 0.03 * sp,
    hPz: jP.h, gP: jP.g, kP: jP.k, plP: jP.pl, hLz: jL.h, gL: jL.g, kL: jL.k, plL: jL.pl, hPx: 0.04, hLx: 0.04,
    ePz: lean * 0.5 - bA * Math.cos(φ), cP: 0.35 + 1.05 * sp + 0.2 * Math.sin(φ), eLz: lean * 0.5 + bA * Math.cos(φ), cL: 0.35 + 1.05 * sp - 0.2 * Math.sin(φ), ePx: 0.12, eLx: 0.12,
    vol: sp > 0.35 ? 1.4 * (sp - 0.35) * Math.max(0, -Math.cos(2 * φ)) : 0, bouche: sp * 0.2,
  })
}
// galop à quatre pattes du grand singe : poussée des jambes, puis les poings se posent devant
function galop(p, φ, enfant) {
  const lean = enfant ? 1.1 : 1.2, dos = 0.16 * Math.cos(φ)
  const arrière = ψ => ({ h: 0.3 + 0.72 * Math.cos(ψ) + lean, g: 0.45 + 0.95 * bosse(ψ, 1.35 * Math.PI, 0.75) + 0.3 * bosse(ψ, 0.3 * Math.PI, 0.6), pl: lisse(-0.3, 0.3, Math.sin(ψ)), k: 0.45 * (1 - lisse(-0.3, 0.3, Math.sin(ψ))) })
  const avant = ψ => ({ e: 0.15 + 0.75 * Math.cos(ψ) + lean + dos, c: 0.12 + 1.05 * bosse(ψ, 1.4 * Math.PI, 0.75) })
  const aP = arrière(φ), aL = arrière(φ + 0.4), vP = avant(φ + Math.PI), vL = avant(φ + Math.PI + 0.45)
  Object.assign(p, {
    lean, dos, cou: (lean + dos) * 0.88, tête: -0.1, mains: 1,
    hPz: aP.h, gP: aP.g, plP: aP.pl, kP: aP.k, hLz: aL.h, gL: aL.g, plL: aL.pl, kL: aL.k, hPx: 0.1, hLx: 0.1,
    ePz: vP.e, cP: vP.c, eLz: vL.e, cL: vL.c, ePx: 0.1, eLx: 0.1, mP: -0.35, mL: -0.35, bouche: 0.25,
  })
}

function poseCible(H, s, t) {
  const p = { ...NEUTRE }, e = s.état, enfant = H.enfant
  const sp = Math.min(1, Math.abs(s.vx) / 4.1), âge = k => s.t - s.anim[k]
  let vitesse
  if (s.statut === 'mort') {
    Object.assign(p, { sol: 0, plP: 0, plL: 0, cz: Math.min(1.7, s.mortT * 0.055), lean: -0.25, dos: -0.2, ePz: 2.5 + Math.sin(t * 0.45) * 0.35, ePx: 0.9, cP: 0.5, eLz: 2.1 - Math.sin(t * 0.45) * 0.35, eLx: 0.9, cL: 0.6,
      hPz: 0.6, gP: 1.1, hLz: 0.15, gL: 0.5, kP: 0.5, kL: 0.5, cou: 0.5, bouche: 1 })
    return { p: s.face < 0 ? miroir(p) : p, vitesse: 0.25 }
  }
  if (s.statut === 'gagné') {
    const v = H.victoire
    if (v < 56) {    // se frappe la poitrine des deux poings
      const a = Math.sin(v * 0.55), b = -a
      Object.assign(p, { lean: -0.1, dos: -0.18, cou: 0.35, hPx: 0.2, hLx: 0.2, hPz: 0.12, hLz: 0.1, gP: 0.28, gL: 0.28,
        ePz: 0.75 + 0.4 * Math.max(0, a), ePx: -0.1 + 0.35 * Math.max(0, a), cP: 2.25 - 0.5 * Math.max(0, a),
        eLz: 0.75 + 0.4 * Math.max(0, b), eLx: -0.1 + 0.35 * Math.max(0, b), cL: 2.25 - 0.5 * Math.max(0, b), bouche: 0.3 + 0.4 * Math.abs(a) })
    } else {           // puis le grand cri, tête rejetée en arrière, poings levés
      const k = Math.sin(t * 0.3) * 0.05
      Object.assign(p, { lean: -0.16, dos: -0.25, cou: 0.85, tête: 0.15, hPx: 0.22, hLx: 0.22, hPz: 0.14, hLz: -0.04, gP: 0.22, gL: 0.16,
        ePz: 2.55 + k, ePx: 0.55, cP: 0.7, eLz: 2.45 - k, eLx: 0.55, cL: 0.75, bouche: 1 })
    }
    return { p: s.face < 0 ? miroir(p) : p, vitesse: 0.22 }
  }
  if (e === 'liane') {
    const w = borne(s.ω * 9 * s.face, -1, 1)   // > 0 : on file vers l'avant, les jambes mènent
    Object.assign(p, { sol: 0, plP: 0, plL: 0, lean: -0.04 - w * 0.12, dos: -w * 0.1, cou: 0.22,
      eLz: Math.PI - 0.04, eLx: 0.27, cL: 0.06, ePz: 1.7 + w * 0.5 + Math.sin(t * 0.05) * 0.1, ePx: 0.45, cP: 0.5,
      hPz: 0.35 + w * 0.75, gP: 0.55 - w * 0.25, hLz: 0.2 + w * 0.6, gL: 0.75 - w * 0.2, kP: 0.45, kL: 0.45, hPx: 0.06, hLx: 0.06 })
    vitesse = 0.3
  } else if (e === 'corde') {
    const k = Math.sin(s.x * 0.13)   // une main après l'autre
    Object.assign(p, { sol: 0, plP: 0, plL: 0, lean: 0.04 * Math.sin(t * 0.06), cou: 0.15,
      ePz: Math.PI - 0.1 + k * 0.3, eLz: Math.PI - 0.1 - k * 0.3, cP: 0.15 + Math.max(0, k) * 0.45, cL: 0.15 + Math.max(0, -k) * 0.45, ePx: 0.2, eLx: 0.2,
      hPz: 0.35 + k * 0.2, gP: 0.6, hLz: 0.2 - k * 0.2, gL: 0.7, kP: 0.4, kL: 0.4 })
    vitesse = 0.4
  } else if (e === 'tyro') {
    // suspendu par les deux mains à la poignée, les jambes traînent derrière
    const k = Math.sin(t * 0.09)
    Object.assign(p, { sol: 0, plP: 0, plL: 0, lean: 0.06, cou: -0.12, ePz: Math.PI - 0.1, eLz: Math.PI - 0.22, cP: 0.08, cL: 0.14, ePx: 0.2, eLx: 0.2,
      hPz: -0.32 + k * 0.05, gP: 0.75, hLz: -0.12 - k * 0.05, gL: 1.0, kP: 0.5, kL: 0.5, hPx: 0.08, hLx: 0.08 })
    vitesse = 0.3
  } else if (e === 'debout' || e === 'salue' || e === 'parle' || e === 'marche-lente') {
    // humains debout : respiration, salut de la main, gestes en parlant
    const r = Math.sin(t / 30)
    Object.assign(p, { lean: 0.03, dos: 0.02 + r * 0.012, vol: r * 0.12, ePz: 0.08, ePx: 0.13, cP: 0.25, eLz: -0.08, eLx: 0.13, cL: 0.25, hPz: 0.03, gP: 0.04, hLz: -0.03, gL: 0.04 })
    if (e === 'salue') { const w = Math.sin(t * 0.28); Object.assign(p, { ePz: 2.55 + w * 0.2, ePx: 0.35, cP: 0.7 + w * 0.5, bouche: 0.2 }) }
    if (e === 'parle') Object.assign(p, { ePz: 0.5 + Math.sin(t * 0.13) * 0.35, cP: 1.0 + Math.sin(t * 0.17) * 0.3, eLz: 0.25, cL: 0.7, tête: Math.sin(t * 0.09) * 0.06 })
    vitesse = 0.22
  } else if (e === 'grimpe') {
    const k = Math.sin(s.y * 0.18)
    Object.assign(p, { sol: 0, plP: 0, plL: 0, lean: 0.1, cou: -0.2, ePz: Math.PI - 0.5 + k * 0.45, cP: 0.7 - k * 0.35, eLz: Math.PI - 0.5 - k * 0.45, cL: 0.7 + k * 0.35, ePx: 0.4, eLx: 0.4,
      hPz: 0.9 + k * 0.45, gP: 1.4 - k * 0.4, hLz: 0.9 - k * 0.45, gL: 1.4 + k * 0.4, hPx: 0.3, hLx: 0.3, kP: -0.3, kL: -0.3 })
    vitesse = 0.4
  } else if (e === 'nage') {
    const ph = t * 0.16 * (0.6 + sp), a = Math.PI - (ph % DEUX_PI), b = Math.PI - ((ph + Math.PI) % DEUX_PI)
    Object.assign(p, { sol: 0, plP: 0, plL: 0, cz: -(Math.PI / 2 * 0.9 + borne(s.vy * 0.12, -0.6, 0.6)), ePz: a, eLz: b, cP: 0.3, cL: 0.3, ePx: 0.25, eLx: 0.25,
      hPz: 0.1 + Math.sin(t * 0.5) * 0.35, hLz: 0.1 - Math.sin(t * 0.5) * 0.35, gP: 0.3, gL: 0.3, kP: -0.6, kL: -0.6, cou: 0.8, by: 2, tor: Math.sin(ph) * 0.25 })
    vitesse = 1
  } else if (e === 'glisse' && s.pente) {
    const w = Math.sin(t * 0.35) * 0.08   // « surf » sur le tronc, bras écartés pour l'équilibre
    Object.assign(p, { cz: -Math.atan(s.pente.g) * 0.65, lean: 0.12 + w * 0.3, tor: w, dos: 0.1, hPz: 0.75, gP: 1.0, hLz: -0.15, gL: 0.75, hPx: 0.18, hLx: 0.18,
      ePz: 0.95, ePx: 1.1, cP: 0.3, eLz: -0.45, eLx: 1.15, cL: 0.45, cou: 0.2 })
    vitesse = 0.3
  } else if (s.slam) {   // plongeon : roulé en boule, poings levés pour frapper le sol
    Object.assign(p, { sol: 0, plP: 0, plL: 0, lean: 0.45, dos: 0.2, hPz: 1.4, gP: 2.0, hLz: 1.3, gL: 1.95, ePz: 2.9, eLz: 2.8, cP: 0.7, cL: 0.7, ePx: 0.15, eLx: 0.15, cou: 0.1, kP: 0.3, kL: 0.3 })
    vitesse = 0.5
  } else if (e === 'air') {
    const U = { lean: 0.08, hPz: 1.05, gP: 1.35, hLz: -0.25, gL: 0.45, ePz: 2.6, cP: 0.35, eLz: -0.45, cL: 0.55, kP: 0.35, kL: 0.5, cou: 0.05 }
    const A = { lean: 0.28, dos: 0.12, hPz: 1.25, gP: 1.75, hLz: 1.0, gL: 1.7, ePz: 1.35, cP: 0.95, eLz: 1.05, cL: 1.05, kP: 0.3, kL: 0.3, cou: 0.2 }
    const F = { lean: 0.06, hPz: 0.5, gP: 0.55, hLz: 0.15, gL: 0.8, ePz: 2.0, ePx: 0.75, cP: 0.35, eLz: 1.7, eLx: 0.75, cL: 0.4, kP: 0.15, kL: 0.1, cou: 0.1 }
    const wU = borne((-s.vy - 1) / 5, 0, 1), wF = borne((s.vy - 1) / 6, 0, 1)
    let q = mélange({ ...p, ...A }, { ...p, ...U }, wU); q = mélange(q, { ...p, ...F }, wF)
    Object.assign(p, q, { sol: 0, plP: 0, plL: 0 })
    const as = âge('saut')
    if (as >= 0 && as < 7) { const k = 1 - as / 7; p.gL *= 1 - 0.7 * k; p.kL += 0.5 * k; p.hLz -= 0.3 * k }   // impulsion : la jambe d'appui se détend
    vitesse = 0.3
  } else if (e === 'court' && s.sol && s.vx * s.face < -1.2) {   // dérapage : demi-tour à pleine vitesse
    Object.assign(p, { lean: 0.42, dos: 0.1, cou: 0.4, hPz: 1.05, gP: 1.25, hLz: 0.15, gL: 0.95, plP: 1, plL: 0.6, ePz: 1.4, cP: 0.6, eLz: 0.9, cL: 0.8, ePx: 0.35, eLx: 0.35 })
    vitesse = 0.35
  } else if (e === 'court' && sp > (enfant ? 0.5 : 0.62) && !H.habillé) {
    galop(p, H.phase, enfant); vitesse = 0.4
  } else if (e === 'court') {
    bipède(p, H.phase, sp); vitesse = 0.35
  } else {
    // repos : accroupi comme un grand singe, avant-bras pendants entre les genoux, respiration ;
    // après un moment immobile, il regarde autour de lui ou se gratte la tête
    const r = Math.sin(t / 28), lean = enfant ? 0.62 : 0.74
    Object.assign(p, { lean, dos: 0.12 + r * 0.025, cou: (lean + 0.12) * 0.85, tête: -0.04, vol: r * 0.2,
      hPz: lean + 0.95, gP: 1.6, hLz: lean + 0.78, gL: 1.45, hPx: 0.34, hLx: 0.3,
      ePz: lean + 0.42, cP: 0.3, ePx: -0.12, mP: -0.3, eLz: lean + 0.22, cL: 0.55, eLx: -0.08, mL: -0.2 })
    const I = H.immobile
    if (I > 150) {
      const c = (I - 150) % 420
      if (c < 110) p.têteY = Math.sin(c / 110 * DEUX_PI) * 0.8                                  // regarde à gauche et à droite
      else if (c > 220 && c < 330) { const k = Math.sin((c - 220) / 110 * Math.PI); p.ePz += k * 2.0; p.cP += k * 1.9; p.ePx += k * 0.6; p.tête = k * 0.25; p.têteY = -k * 0.3 }   // se gratte la tête
    }
    vitesse = 0.2
  }
  // réception : flexion selon la vitesse de chute (les appuis au sol abaissent le corps d'eux-mêmes)
  const ar = âge('atterri')
  if (ar >= 0 && ar < 12 && s.sol && !s.slam && e !== 'glisse') {
    const k = (1 - ar / 12) * borne(s.anim.vAtterri / 8, 0.3, 1.1)
    p.gP = Math.min(2.1, p.gP + 1.0 * k); p.gL = Math.min(2.1, p.gL + 1.0 * k); p.hPz = Math.min(2.0, p.hPz + 0.7 * k); p.hLz = Math.min(2.0, p.hLz + 0.7 * k)
    p.lean = Math.min(1.0, p.lean + 0.35 * k); p.ePz += 0.5 * k; p.eLz += 0.5 * k; p.plP = 1; p.plL = 1
    vitesse = Math.max(vitesse, 0.55)
  }
  // impact du plongeon : les deux poings frappent le sol
  const ai = âge('impact')
  if (ai >= 0 && ai < 14) {
    Object.assign(p, { sol: 1, mains: 1, plP: 1, plL: 1, lean: 1.0, dos: 0.25, by: 0, vol: 0, hPz: 1.95, gP: 2.1, hLz: 1.75, gL: 2.0, ePz: 1.75, eLz: 1.7, cP: 0.05, cL: 0.1, ePx: 0.05, eLx: 0.05, cou: 0.9, mP: -0.4, mL: -0.4 })
    vitesse = 0.7
  }
  // lancer (fruit ou lance) ou coup de couteau : le haut du corps joue le geste complet
  const al = âge('lancer')
  if (al >= 0 && al < 16 && e !== 'nage') {
    const type = s.anim.typeLancer
    if (type === 'couteau') { if (al < 4) Object.assign(p, { ePz: 2.6, cP: 1.3, ePx: 0.2, tor: -0.35 }); else Object.assign(p, { ePz: 0.55, cP: 0.15, tor: 0.45, ePx: 0.3, lean: p.lean + 0.1 }) }
    else if (al < 3) Object.assign(p, { ePz: type === 'lance' ? -1.6 : -1.3, cP: type === 'lance' ? 0.5 : 1.7, ePx: 0.3, tor: -0.5, lean: p.lean - 0.08 })
    else if (al < 9) Object.assign(p, { ePz: type === 'lance' ? 1.7 : 2.2, cP: 0.1, ePx: 0.15, tor: 0.42, lean: p.lean + 0.12 })
    else Object.assign(p, { ePz: 0.75, cP: 0.35, tor: 0.15 })
    vitesse = 0.65
  }
  // coup reçu : projeté en arrière, bras qui battent
  const at = âge('touché')
  if (at >= 0 && at < 22 && s.statut === 'jeu') {
    const k = 1 - at / 22
    Object.assign(p, { lean: p.lean - 0.6 * k, dos: -0.25 * k, ePz: 2.0, ePx: 0.9, eLz: 1.5, eLx: 0.9, cP: 0.5, cL: 0.6, cou: 0.5 * k, bouche: 1 })
    vitesse = 0.55
  }
  return { p: s.face < 0 ? miroir(p) : p, vitesse }
}

// ---------- application au squelette ----------
function versCorps(H, o, x, y) {   // position d'un point d'un os dans le repère du corps (avant inclinaison générale)
  _v.set(x, y, 0)
  for (; o !== H.corps; o = o.parent) { o.updateMatrix(); _v.applyMatrix4(o.matrix) }
  return _v.y
}
function appliquer(H, p) {
  H.corps.rotation.set(0, 0, p.cz)
  H.bassin.position.y = H.yBassin + p.by
  H.bassin.rotation.set(0, 0, -p.lean)
  H.ventre.rotation.set(0, p.tor * 0.45, -p.dos * 0.55)
  H.poitrine.rotation.set(0, p.tor * 0.55, -p.dos * 0.45)
  H.cou.rotation.set(0, p.têteY * 0.4, p.cou * 0.5)
  H.tête.rotation.set(0, p.têteY * 0.6, p.cou * 0.5 + p.tête)
  const bp = H.brasP, bl = H.brasL, jp = H.jambeP, jl = H.jambeL
  bp.ép.rotation.set(-p.ePx, 0, p.ePz); bp.coude.rotation.set(0, 0, p.cP); bp.main.rotation.set(0, 0, p.mP)
  bl.ép.rotation.set(p.eLx, 0, p.eLz); bl.coude.rotation.set(0, 0, p.cL); bl.main.rotation.set(0, 0, p.mL)
  // la cheville garde le pied à plat sur le sol pendant l'appui (pl), sinon elle suit le tibia
  jp.h.rotation.set(-p.hPx, 0, p.hPz); jp.genou.rotation.set(0, 0, -p.gP); jp.cheville.rotation.set(0, 0, p.kP - p.plP * (p.hPz - p.lean - p.gP))
  jl.h.rotation.set(p.hLx, 0, p.hLz); jl.genou.rotation.set(0, 0, -p.gL); jl.cheville.rotation.set(0, 0, p.kL - p.plL * (p.hLz - p.lean - p.gL))
  const ouv = p.bouche + (H.parle ? H.parle * (0.35 + 0.35 * Math.sin(H.t * 0.55)) : 0)
  H.bouche.scale.set(1, 1 + ouv * 2.4, 1 + ouv * 0.15)
  H.lèvre.position.y = H.yLèvre - ouv * 0.2 * H.D.R
  // appuis : le point le plus bas (talon, orteils, et poings s'ils servent d'appui) touche exactement le sol
  if (p.sol > 0.001) {
    let pied = Infinity, poing = Infinity
    for (const [o, x, y] of H.pieds) pied = Math.min(pied, versCorps(H, o, x, y))
    if (p.mains > 0.001) for (const [o, x, y] of H.poings) poing = Math.min(poing, versCorps(H, o, x, y))
    const bas = pied - p.mains * Math.max(0, pied - poing)
    H.bassin.position.y -= p.sol * bas
  }
  H.bassin.position.y += p.vol
}

// orientation de la gravité vue depuis un os : angle de balancement (z) et d'écart (x) d'une chaîne qui pend librement
function gravitéDans(o) {
  const e = o.matrixWorld.elements, ux = e[1], uy = e[5], uz = e[9], n = Math.hypot(ux, uy, uz) || 1
  return { z: Math.atan2(-ux / n, Math.hypot(uy, uz) / n), x: Math.atan2(uz, uy) }
}
// ressorts : cheveux et pans du pagne suivent la gravité et le mouvement avec un léger retard
function secondaire(H, p, dt) {
  if (dt <= 0) return
  H.racine.updateMatrixWorld(true)
  const avant = H.vx * (H.face || 1), vert = H.vy
  const traîne = borne(avant * 0.1, -0.3, 0.9), soulève = borne(vert * 0.05, -0.3, 0.55)
  // gravité et direction du dos dans le repère de la tête (les mèches ne traversent pas le dos)
  const gT = gravitéDans(H.tête)
  const dosT = -(p.cou + p.tête) * 0.95 - 0.28
  for (const m of H.mèches) {
    let cumul = 0, cumulX = 0
    const côté = Math.sin(m.φ)
    m.segs.forEach((sg, j) => {
      const vent = -traîne * (0.6 + j * 0.3) - soulève * (0.5 + j * 0.3) + Math.sin(H.t * 0.07 + m.phase + j) * 0.03 * (1 + traîne * 4)
      let monde = gT.z + vent
      if (!m.devant) monde = Math.min(monde, dosT - j * 0.04)          // reste posé sur la nuque et le dos
      else monde = borne(monde, -0.9, 0.35)
      const local = monde - cumul
      const k = 1 - Math.pow(1 - [0.3, 0.22, 0.17, 0.13][j], dt)
      sg.a += (mêmeTour(sg.a, local) - sg.a) * k
      const ex = (j === 0 ? gT.x - côté * (m.devant ? 0.05 : 0.14) : -côté * 0.03) - cumulX * (j === 0 ? 0 : 0.5)
      sg.x += (ex - sg.x) * k
      sg.os.rotation.set(sg.x, 0, sg.a)
      cumul += sg.a; cumulX += sg.x
    })
  }
  // pagne : le pan avant est soulevé par la cuisse la plus haute, le pan arrière flotte derrière
  const gB = gravitéDans(H.bassin), haute = Math.max(p.hPz, p.hLz), basse = Math.min(p.hPz, p.hLz)
  const k = 1 - Math.pow(0.7, dt)
  for (const pan of H.pans) {
    // haut du pan : plaqué contre les cuisses ou les fessiers ; bas du pan : retombe selon la gravité, sans rentrer dans les jambes
    const vent = pan.sens > 0 ? borne(avant * 0.04, 0, 0.3) : borne(avant * 0.09, 0, 0.9) + soulève * 0.5
    const c1 = pan.sens > 0 ? Math.max(gB.z - vent, Math.max(0, haute) * 0.85 + 0.02) : Math.min(gB.z - vent, Math.min(0, basse) * 0.85 - 0.06)
    pan.os.rotation.z += (c1 - pan.os.rotation.z) * k
    const libre = gB.z - vent - pan.os.rotation.z
    const c2 = pan.sens > 0 ? borne(libre, -1.3, 0.25) : borne(libre, -0.25, 1.1)
    pan.os2.rotation.z += (c2 - pan.os2.rotation.z) * (1 - Math.pow(0.62, dt))
  }
}

// Met le héros à jour : pose, orientation, appuis, mouvements secondaires
export function animerHéros3D(H, s, t) {
  // une fois le niveau fini, le moteur s'arrête : l'animation (cri de victoire) continue sur l'horloge réelle
  const ms = typeof performance !== 'undefined' ? performance.now() : 0, fini = s.statut === 'gagné' || s.statut === 'perdu'
  let dt = H.dernierT === null ? 1 : borne(s.t - H.dernierT, 0, 4)
  if (fini) { dt = H.dernierMs === undefined ? 1 : borne((ms - H.dernierMs) / (1000 / 60), 0, 4); H.tFin = (H.tFin || 0) + dt; t += H.tFin } else H.tFin = 0
  H.dernierMs = ms
  const dx = H.dernierT === null ? 0 : s.x - H.dernierX
  if (dt > 0) { H.vx = dx / dt; H.vy = (s.y - H.dernierY) / dt }
  const sp = Math.min(1, Math.abs(s.vx) / 4.1)
  if (s.état === 'court' && Math.abs(dx) < 40) {   // la foulée avance avec la distance parcourue (les pieds ne patinent pas)
    const galope = sp > (H.enfant ? 0.5 : 0.62), cycle = (galope ? 86 : 34 + 30 * sp) * (H.enfant ? 0.78 : 1)
    H.phase = (H.phase + Math.abs(dx) * DEUX_PI / cycle) % DEUX_PI
  }
  H.dernierT = s.t; H.dernierX = s.x; H.dernierY = s.y; H.t = t; H.face = s.face
  H.immobile = s.état === 'repos' && s.sol ? H.immobile + dt : 0
  H.victoire = s.statut === 'gagné' ? H.victoire + dt : 0
  const { p, vitesse } = poseCible(H, s, t)
  const P0 = H.pose || (H.pose = { ...p })
  const k = dt > 0 ? 1 - Math.pow(1 - vitesse, dt) : 0
  for (const c in p) {
    if (ANGLES.has(c)) P0[c] = mêmeTour(P0[c], p[c])
    P0[c] += (p[c] - P0[c]) * k
  }
  appliquer(H, P0)
  // clignement des yeux
  H.clin -= dt
  if (H.clin < -7) H.clin = 160 + ((s.t * 7919) % 200)
  H.yeux.scale.y = H.clin < 0 ? 0.15 : 1
  // orientation : trois quarts face caméra, de dos pour grimper, de profil pour nager, de côté pour « surfer »
  const e = s.état
  let visé = e === 'grimpe' ? Math.PI / 2 + (s.face > 0 ? -0.35 : 0.35)
    : e === 'glisse' ? (s.face > 0 ? -1.15 : Math.PI + 1.15)
      : e === 'nage' ? (s.face > 0 ? -0.2 : Math.PI + 0.2)
        : (e === 'liane' || e === 'corde' || e === 'tyro') ? (s.face > 0 ? -0.6 : Math.PI + 0.6)
          : (s.face > 0 ? -0.45 : Math.PI + 0.45)
  if (H.lacetFixe !== undefined) visé = H.lacetFixe   // orientation imposée (séquences animées : de face, de dos…)
  H.lacet = mêmeTour(H.lacet, visé); H.lacet += (visé - H.lacet) * (dt > 0 ? 1 - Math.pow(0.75, dt) : 0)
  H.orient.rotation.y = H.lacet
  secondaire(H, P0, dt)
  // le couteau passe dans la main tournée vers la caméra
  const main = s.face > 0 ? H.brasP.main : H.brasL.main
  if (H.couteau.parent !== main) main.add(H.couteau)
  H.couteau.visible = !!s.couteau
  H.carquois.visible = s.lances > 0
  return P0
}
