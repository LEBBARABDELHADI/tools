// Outils géométriques pour les voitures 3D : profils lissés, révolutions, tubes, textures dessinées par code.
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

export { THREE, mergeGeometries }
export const borner = (x, a, b) => (x < a ? a : x > b ? b : x)
export const lisser = (a, b, x) => { const t = borner((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t) }

// Interpolation cubique monotone (PCHIP) : une courbe lisse qui ne dépasse jamais ses points (pas d'ondulations sur un profil de carrosserie)
export function profil(points) {
  points = points.slice().sort((a, b) => a[0] - b[0])
  const n = points.length, xs = points.map(p => p[0]), ys = points.map(p => p[1]), h = [], d = [], m = new Array(n)
  for (let i = 0; i < n - 1; i++) { h[i] = xs[i + 1] - xs[i]; d[i] = (ys[i + 1] - ys[i]) / h[i] }
  m[0] = d[0]; m[n - 1] = d[n - 2]
  for (let i = 1; i < n - 1; i++) {
    if (d[i - 1] * d[i] <= 0) m[i] = 0
    else { const w1 = 2 * h[i] + h[i - 1], w2 = h[i] + 2 * h[i - 1]; m[i] = (w1 + w2) / (w1 / d[i - 1] + w2 / d[i]) }
  }
  return x => {
    if (x <= xs[0]) return ys[0]
    if (x >= xs[n - 1]) return ys[n - 1]
    let i = 0; while (i < n - 2 && x > xs[i + 1]) i++
    const t = (x - xs[i]) / h[i], t2 = t * t, t3 = t2 * t
    return (2 * t3 - 3 * t2 + 1) * ys[i] + (t3 - 2 * t2 + t) * h[i] * m[i] + (-2 * t3 + 3 * t2) * ys[i + 1] + (t3 - t2) * h[i] * m[i + 1]
  }
}

// Ré-échantillonne une polyligne ouverte ou fermée en m points régulièrement espacés (par longueur d'arc)
export function rééchantillonner(pts, m, fermé = false) {
  const n = pts.length, cum = new Float64Array(n); let L = 0
  for (let i = 1; i < n; i++) { L += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); cum[i] = L }
  const sortie = []
  for (let j = 0; j < m; j++) {
    const t = fermé ? j / m : j / (m - 1)
    if (L < 1e-9) { sortie.push(pts[Math.min(n - 1, Math.floor(t * (n - 1)))]); continue }
    const s = t * L; let k = 1; while (k < n - 1 && cum[k] < s) k++
    const f = (s - cum[k - 1]) / Math.max(1e-12, cum[k] - cum[k - 1])
    sortie.push([pts[k - 1][0] + (pts[k][0] - pts[k - 1][0]) * f, pts[k - 1][1] + (pts[k][1] - pts[k - 1][1]) * f])
  }
  return sortie
}

// Surface de révolution autour de l'axe Y à partir d'un profil [[rayon, hauteur], ...] (LatheGeometry), couchée pour avoir l'axe le long de Z (roues)
export function révolutionZ(profilPts, segments = 32, centrée = true) {
  const g = new THREE.LatheGeometry(profilPts.map(([r, h]) => new THREE.Vector2(r, h)), segments)
  g.rotateX(Math.PI / 2)
  if (centrée) g.computeBoundingBox()
  return g
}

// Tube épais le long d'une suite de points 3D
export function tube(points, rayon, segmentsTube = 6, fermé = false) {
  const courbe = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(p[0], p[1], p[2])), fermé, 'centripetal')
  return new THREE.TubeGeometry(courbe, Math.max(8, points.length * 2), rayon, segmentsTube, fermé)
}

// Toile (canvas) → texture
export function texture(l, h, dessiner, { répéter = false, couleur = true, anisotropie = 4 } = {}) {
  const c = document.createElement('canvas'); c.width = l; c.height = h
  dessiner(c.getContext('2d'), l, h)
  const t = new THREE.CanvasTexture(c)
  if (couleur) t.colorSpace = THREE.SRGBColorSpace
  if (répéter) t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.anisotropy = anisotropie
  return t
}

export function alea(graine) { let a = graine | 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 } }

// Fusionne des géométries (index et attributs communs) ; toutes doivent avoir les mêmes attributs
export function fusion(géos) {
  const utiles = géos.filter(Boolean).map(g => (g.index ? g : g))
  if (!utiles.length) return null
  // même présence d'attributs partout : on garde position / normal / uv
  const propres = utiles.map(g => { const c = g.clone(); for (const nom of Object.keys(c.attributes)) if (!['position', 'normal', 'uv'].includes(nom)) c.deleteAttribute(nom); if (!c.attributes.uv) c.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(c.attributes.position.count * 2), 2)); return c.index ? c.toNonIndexed() : c })
  return mergeGeometries(propres, false)
}
