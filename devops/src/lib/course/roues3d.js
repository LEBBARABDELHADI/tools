// Roues des voitures : pneu (flanc, épaulement, rainures), jante à branches, disque de frein et étrier.
// Repère local : l'axe de la roue est Z, la face extérieure (côté jante visible) est vers +Z ; la roue gauche est obtenue par un miroir (scale.z = −1).
import { THREE, révolutionZ, fusion, mergeGeometries } from './geo3d.js'

// Profil du pneu (rayon, position axiale) : bourrelet, flanc bombé, épaulement arrondi, bande de roulement rainurée
function profilPneu(R, Rj, L) {
  const h = L / 2, p = []
  const côté = s => [
    [Rj + 0.004, s * (h - 0.02)], [Rj + 0.022, s * (h + 0.001)], [Rj + (R - Rj) * 0.5, s * (h + 0.004)], [R - 0.03, s * (h - 0.001)], [R - 0.012, s * (h - 0.014)], [R - 0.003, s * (h - 0.04)],
  ]
  const g = côté(-1)
  p.push(...g)
  // bande de roulement : trois rainures
  const rainures = [-0.065, 0, 0.065].map(c => c * (L / 0.26))
  let z = g[g.length - 1][1]
  for (const c of rainures) { p.push([R, c - 0.019], [R - 0.0045, c - 0.012], [R - 0.0045, c + 0.012], [R, c + 0.019]) }
  void z
  p.push(...côté(1).reverse())
  return p.map(([r, a]) => [r, a])
}

// Version légère (voitures de l'ordinateur) : pneu simple et jante à branches plates, le tout dans une seule géométrie colorée par sommets
function pneuEtJanteLégers({ rayon: R, largeur: L, rayonJante: Rj, branches, couleurJante }) {
  const h = L / 2, pneu = révolutionZ([[Rj, -h + 0.02], [Rj + 0.05, -h], [R - 0.03, -h + 0.005], [R, -h + 0.04], [R, h - 0.04], [R - 0.03, h - 0.005], [Rj + 0.05, h], [Rj, h - 0.02]], 18)
  const jante = [], zFace = h - 0.04
  const disque = new THREE.CylinderGeometry(Rj - 0.01, Rj - 0.01, 0.02, 16); disque.rotateX(Math.PI / 2); disque.translate(0, 0, zFace - 0.02); jante.push(disque)
  for (let i = 0; i < branches; i++) { const b = new THREE.BoxGeometry(Rj - 0.03, 0.05, 0.022); b.translate((Rj - 0.03) / 2 + 0.01, 0, zFace); b.rotateZ((2 * Math.PI * i) / branches); jante.push(b) }
  const colorier = (g, c) => { const q = g.toNonIndexed(), n = q.attributes.position.count, a = new Float32Array(n * 3); for (let k = 0; k < n; k++) { a[k * 3] = c.r; a[k * 3 + 1] = c.g; a[k * 3 + 2] = c.b } q.setAttribute('color', new THREE.BufferAttribute(a, 3)); if (!q.attributes.uv) q.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2)); for (const nom of Object.keys(q.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(nom)) q.deleteAttribute(nom); return q }
  const cp = new THREE.Color(0x151517), cj = new THREE.Color(couleurJante)
  const tout = mergeGeometries([colorier(pneu, cp), ...jante.map(g => colorier(g, cj))])
  return { léger: tout }
}

export function créerPneuEtJante({ rayon: R, largeur: L, rayonJante: Rj, branches = 5, couleurJante = 0xb8bcc2, détail = 'haut' }) {
  if (détail !== 'haut') return pneuEtJanteLégers({ rayon: R, largeur: L, rayonJante: Rj, branches, couleurJante })
  const seg = 56
  const pneu = révolutionZ(profilPneu(R, Rj, L), seg)
  // jante : lèvre extérieure, cuvette intérieure, disque central, branches, moyeu
  const demi = L / 2, zFace = demi - 0.045
  const pièces = []
  const cuvette = révolutionZ([[Rj - 0.01, -demi + 0.03], [Rj - 0.012, demi - 0.03]], seg); pièces.push(cuvette)
  const lèvre = new THREE.TorusGeometry(Rj - 0.004, 0.013, 8, seg); lèvre.translate(0, 0, demi - 0.026); pièces.push(lèvre)
  const fond = révolutionZ([[0.0, zFace - 0.03], [Rj - 0.02, zFace - 0.03]], seg); pièces.push(fond)
  // branches : forme effilée (large au moyeu, fine au bord), légèrement bombées
  const n = branches, hub = 0.045, bord = Rj - 0.012
  for (let i = 0; i < n; i++) {
    const s = new THREE.Shape(); const a = (2 * Math.PI * i) / n, w0 = 0.036, w1 = 0.024
    s.moveTo(hub, -w0); s.lineTo(bord, -w1); s.quadraticCurveTo(bord + 0.006, 0, bord, w1); s.lineTo(hub, w0); s.quadraticCurveTo(hub - 0.012, 0, hub, -w0)
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.022, bevelEnabled: true, bevelSize: 0.004, bevelThickness: 0.004, bevelSegments: 1, curveSegments: 6 })
    g.rotateZ(a); g.translate(0, 0, zFace - 0.026)
    pièces.push(g)
  }
  const moyeu = révolutionZ([[0, zFace + 0.012], [0.04, zFace + 0.012], [0.046, zFace - 0.002], [0.046, zFace - 0.03]], 24); pièces.push(moyeu)
  const jante = fusion(pièces.map(g => (g.index ? g.toNonIndexed() : g)))
  // écrous
  const écrous = []
  for (let i = 0; i < 5; i++) { const a = (2 * Math.PI * i) / 5 + 0.3, g = new THREE.CylinderGeometry(0.0095, 0.0095, 0.014, 6); g.rotateX(Math.PI / 2); g.translate(Math.cos(a) * 0.066, Math.sin(a) * 0.066, zFace + 0.014); écrous.push(g) }
  const vis = fusion(écrous.map(g => g.toNonIndexed()))
  // disque de frein ventilé (visible entre les branches) et cuvette sombre
  const disque = révolutionZ([[0.07, -0.015], [0.178, -0.015], [0.178, 0.015], [0.07, 0.015]], seg); disque.translate(0, 0, demi - 0.095)
  return { pneu, jante, vis, disque }
}

// Matériaux des roues
export function matériauxRoues(couleurJante = 0xb8bcc2) {
  return {
    pneu: new THREE.MeshStandardMaterial({ color: 0x131315, roughness: 0.92, metalness: 0 }),
    jante: new THREE.MeshStandardMaterial({ color: couleurJante, roughness: 0.28, metalness: 0.92 }),
    vis: new THREE.MeshStandardMaterial({ color: 0xcfd2d6, roughness: 0.25, metalness: 1 }),
    disque: new THREE.MeshStandardMaterial({ color: 0x5b5d61, roughness: 0.5, metalness: 0.85 }),
    puits: new THREE.MeshStandardMaterial({ color: 0x08090a, roughness: 0.95, metalness: 0, side: THREE.DoubleSide }),
    léger: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.45 }),
  }
}

// Assemblage d'une roue : pivot de direction (braquage autour de Y) → rotation de la roue (autour de Z)
export function assemblerRoue(pièces, mats, { côté = 1, étrier = null, matÉtrier = null, avant = false } = {}) {
  const pivot = new THREE.Group(), miroir = new THREE.Group(), tourne = new THREE.Group()
  miroir.scale.z = côté
  if (pièces.léger) tourne.add(new THREE.Mesh(pièces.léger, mats.léger))
  else tourne.add(new THREE.Mesh(pièces.pneu, mats.pneu), new THREE.Mesh(pièces.jante, mats.jante), new THREE.Mesh(pièces.vis, mats.vis), new THREE.Mesh(pièces.disque, mats.disque))
  miroir.add(tourne)
  if (étrier) { const e = new THREE.Mesh(étrier, matÉtrier); e.position.set(0, 0, 0); miroir.add(e) }
  pivot.add(miroir)
  return { pivot, tourne, miroir, avant }
}

// Étrier de frein : boîtier arrondi posé sur le haut du disque (derrière la jante)
export function créerÉtrier(rayonJante, demiLargeur) {
  const g = new THREE.BoxGeometry(0.095, 0.1, 0.05, 1, 1, 1)
  g.translate(0.05, rayonJante - 0.095, demiLargeur - 0.098)
  return g
}
