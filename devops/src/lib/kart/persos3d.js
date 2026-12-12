// Pilotes de kart en 3D, dans le style « mascotte » des jeux de kart des années 1990 : grosse tête, grands yeux brillants,
// sourcils mobiles, sourire plein de dents, gants, bras sur le volant. Personnages originaux (aucun repris d'un jeu existant).
// Le pilote est articulé (buste, tête, yeux, sourcils, bouche, deux bras) pour les expressions : clin d'œil, turbo, peur, joie, tristesse.
// Repère : x vers l'avant, y vers le haut, z vers la droite. Chaque partie est une seule géométrie colorée par sommets.
import { THREE, mergeGeometries } from '../course/geo3d.js'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'

const V = (x, y, z) => new THREE.Vector3(x, y, z)
const NOIR = 0x101014, BLANC = 0xffffff

// lot de pièces colorées par sommets → une géométrie
function lot() {
  const géos = []
  const api = {
    a(g, c, p = [0, 0, 0], { e = null, q = null, s = null } = {}) {
      const x = g.index ? g.toNonIndexed() : g.clone()
      for (const n of Object.keys(x.attributes)) if (n !== 'position' && n !== 'normal') x.deleteAttribute(n)
      const quat = q || new THREE.Quaternion().setFromEuler(new THREE.Euler(...(e || [0, 0, 0]), 'XYZ'))
      x.applyMatrix4(new THREE.Matrix4().compose(V(...p), quat, s ? V(...s) : V(1, 1, 1)))
      const col = new THREE.Color(c), n = x.attributes.position.count, arr = new Float32Array(n * 3)
      for (let i = 0; i < n; i++) { arr[i * 3] = col.r; arr[i * 3 + 1] = col.g; arr[i * 3 + 2] = col.b }
      x.setAttribute('color', new THREE.BufferAttribute(arr, 3)); géos.push(x); return api
    },
    sph(r, c, p, s = null, seg = 16) { return api.a(new THREE.SphereGeometry(r, seg, Math.max(8, Math.round(seg * 0.75))), c, p, { s }) },
    // cylindre (ou tronc de cône) du point a au point b
    seg(a, b, r, c, rb = r, n = 10) { const A = V(...a), B = V(...b), d = B.clone().sub(A), l = d.length(); const q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize()); return api.a(new THREE.CylinderGeometry(rb, r, l, n), c, A.clone().add(B).multiplyScalar(0.5).toArray(), { q }) },
    cône(r, h, c, p, e = [0, 0, 0], s = null, n = 8) { return api.a(new THREE.ConeGeometry(r, h, n), c, p, { e, s }) },
    géo() { return géos.length ? mergeGeometries(géos, false) : null },
  }
  return api
}

let MAT = null
const mats = () => MAT || (MAT = { mat: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, metalness: 0.02 }), brillant: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.16, metalness: 0.04 }) })

// ---------- les personnages ----------
// fourrure, visage (museau, masque), iris, haut (vêtement), bras, gants, sourcils, bouche (« dents », « bec », « large », « grille »)
const PROFILS = {
  'panda roux': { fourrure: 0xd4562a, visage: 0xfbf1e0, iris: 0xe8a018, haut: 0xffc81a, bras: 0x3a1a10, gants: 0xf4f4f4, sourcils: 0xfbf1e0, bouche: 'dents', bouchePos: [0.6, -0.33, 0] },
  pingouin: { fourrure: 0x1f2a44, visage: 0xffffff, iris: 0x2a6aff, haut: 0x1f2a44, bras: 0x1f2a44, gants: 0x1f2a44, sourcils: 0x0c1220, bouche: 'bec', bouchePos: [0.66, -0.2, 0] },
  robot: { fourrure: 0xc0703a, visage: 0x10141a, iris: 0x7affea, haut: 0x8a8f98, bras: 0x9aa0aa, gants: 0x4a4e56, sourcils: 0x6a6e76, bouche: 'grille', bouchePos: [0.58, -0.28, 0] },
  chouette: { fourrure: 0x7a4ab8, visage: 0xf3e3b5, iris: 0xffc81a, haut: 0x7a4ab8, bras: 0x6a3aa8, gants: 0xf3e3b5, sourcils: 0x4a2a7a, bouche: 'bec', bouchePos: [0.64, -0.2, 0] },
  ours: { fourrure: 0x8a5a36, visage: 0xe8c898, iris: 0x6a3a10, haut: 0x2fa38a, bras: 0x8a5a36, gants: 0x6a4024, sourcils: 0x3a2010, bouche: 'dents', bouchePos: [0.62, -0.34, 0] },
  grenouille: { fourrure: 0xe0508a, visage: 0xc8f070, iris: 0x3a1a4a, haut: 0xe0508a, bras: 0xe0508a, gants: 0xf070a0, sourcils: 0x9a2a5a, bouche: 'large', bouchePos: [0.6, -0.2, 0] },
  vautour: { fourrure: 0xd8a0a0, visage: 0xd8a0a0, iris: 0xd01010, sclère: 0xfff2a0, haut: 0x2a1a3a, bras: 0x2a1a3a, gants: 0xf4f4f4, sourcils: 0x1a0a14, bouche: 'bec', bouchePos: [0.66, -0.16, 0], tête: 0.88 },
}
export const profil = espèce => PROFILS[espèce] || PROFILS['panda roux']

// Tête : base, yeux (lot séparé pour cligner), sourcils, bouche, accessoires propres à l'espèce
function construireTête(espèce) {
  const P = profil(espèce), H = lot(), Y = lot(), S = lot(), B = lot(), R = 0.66
  const yeux = ({ x = 0.6, y = 0.1, z = 0.22, r = 0.15, sx = 0.7, sy = 1.35, iris = P.iris, sclère = P.sclère ?? BLANC } = {}) => {
    for (const s of [-1, 1]) {
      Y.sph(r, sclère, [x, y, s * z], [sx, sy, 1], 18)
      Y.sph(r * 0.58, iris, [x + r * sx * 0.82, y - 0.01, s * z * 0.96], [0.45, sy * 0.9, 0.95], 14)
      Y.sph(r * 0.34, NOIR, [x + r * sx * 1.0, y - 0.01, s * z * 0.94], [0.45, sy * 0.9, 0.95], 12)
      Y.sph(r * 0.15, BLANC, [x + r * sx * 1.12, y + r * 0.35, s * z * 0.84], null, 8)
    }
  }
  const sourcils = ({ x = 0.6, y = 0.35, z = 0.22, couleur = P.sourcils, épais = 1, colère = 0 } = {}) => { for (const s of [-1, 1]) S.a(new RoundedBoxGeometry(0.08, 0.07 * épais, 0.24, 2, 0.03), couleur, [x, y, s * z], { e: [s * (0.18 + colère), 0, 0] }) }
  const [bx, by] = P.bouchePos
  // bouche (centrée sur son origine, pour pouvoir l'ouvrir en changeant son échelle)
  if (P.bouche === 'dents') {
    B.sph(0.2, 0x4a0a10, [0, 0, 0], [0.28, 0.45, 1.25], 14)                 // intérieur sombre
    B.a(new RoundedBoxGeometry(0.06, 0.07, 0.36, 2, 0.02), BLANC, [0.03, 0.05, 0])     // dents du haut
    B.a(new RoundedBoxGeometry(0.05, 0.05, 0.26, 2, 0.02), BLANC, [0.03, -0.06, 0])    // dents du bas
    B.sph(0.08, 0xe05a6a, [0.01, -0.03, 0], [0.4, 0.4, 1.3], 10)                         // langue
  } else if (P.bouche === 'large') {
    B.a(new THREE.TorusGeometry(0.34, 0.035, 8, 20, Math.PI), 0x6a1030, [0, 0, 0], { e: [Math.PI, Math.PI / 2, 0] })
    B.sph(0.16, 0x6a1030, [-0.02, -0.06, 0], [0.25, 0.4, 1.6], 12)
  } else if (P.bouche === 'grille') {
    B.a(new RoundedBoxGeometry(0.06, 0.16, 0.42, 2, 0.03), 0x1a1d22, [0, 0, 0])
    for (let i = -1; i <= 1; i++) B.a(new THREE.BoxGeometry(0.02, 0.11, 0.05), 0x7affea, [0.03, 0, i * 0.12])
  } else {
    // bec : la mâchoire du bas s'ouvre
    B.cône(0.12, 0.3, espèce === 'vautour' ? 0xffd040 : 0xff9a2a, [0.06, 0, 0], [0, 0, -Math.PI / 2], [1, 1, 1.4])
  }
  switch (espèce) {
    case 'panda roux':
      H.sph(R, P.fourrure, [0, 0, 0], [1, 0.95, 1.04], 22)
      H.sph(0.29, P.visage, [0.45, -0.18, 0], [0.85, 0.62, 1.15])                                    // museau blanc
      H.sph(0.08, NOIR, [0.69, -0.08, 0], [1, 0.8, 1.25])                                            // truffe
      for (const s of [-1, 1]) {
        H.sph(0.2, P.visage, [0.36, -0.14, s * 0.36], [0.8, 0.9, 1])                                // joues blanches
        H.sph(0.1, 0x5a2410, [0.54, -0.06, s * 0.22], [0.5, 1.4, 0.6])                              // traits sous les yeux
        H.cône(0.22, 0.4, P.fourrure, [-0.06, 0.6, s * 0.4], [s * 0.45, 0, 0])                      // oreilles
        H.cône(0.13, 0.25, P.visage, [0.0, 0.58, s * 0.4], [s * 0.45, 0, 0])
      }
      for (const [x, z, rz] of [[0.1, 0, 0.5], [-0.06, 0.12, 0.3], [-0.06, -0.12, 0.3], [-0.2, 0, 0.1]]) H.cône(0.1, 0.36, 0xb8401c, [x, 0.66, z], [z * 2, 0, rz])   // mèche en pointes
      H.a(new THREE.TorusGeometry(0.6, 0.05, 8, 40), 0x2a2a2a, [0, 0.3, 0], { e: [Math.PI / 2, 0, 0], s: [1, 1.05, 1] })                                // lunettes de course
      for (const s of [-1, 1]) { H.a(new THREE.TorusGeometry(0.12, 0.035, 8, 20), 0xffc81a, [0.5, 0.4, s * 0.19], { e: [0, Math.PI / 2, -0.5] }); H.a(new THREE.CylinderGeometry(0.1, 0.1, 0.03, 16), 0x4ab8ff, [0.5, 0.4, s * 0.19], { e: [0, 0, Math.PI / 2 - 0.5] }) }
      yeux({ y: 0.08 }); sourcils({ y: 0.27, épais: 1.2 })
      break
    case 'pingouin':
      H.sph(R, P.fourrure, [0, 0, 0], [1, 0.98, 1.02], 22)
      H.sph(0.5, P.visage, [0.3, -0.08, 0], [0.62, 0.86, 1.08], 20)                                  // masque blanc
      H.cône(0.13, 0.32, 0xff9a2a, [0.75, -0.08, 0], [0, 0, -Math.PI / 2], [1, 1, 1.5])               // bec du haut
      for (let i = -1; i <= 1; i++) H.cône(0.06, 0.28, P.fourrure, [i * 0.05 - 0.02, 0.7, i * 0.06], [i * 0.3, 0, -0.2])
      yeux({ x: 0.58, y: 0.14, z: 0.2, r: 0.14 }); sourcils({ y: 0.38, épais: 0.9 })
      break
    case 'robot':
      H.a(new RoundedBoxGeometry(1.12, 1.0, 1.18, 4, 0.2), P.fourrure, [0, 0, 0])
      H.a(new RoundedBoxGeometry(0.06, 0.42, 0.9, 2, 0.04), P.visage, [0.57, 0.1, 0])                   // visière
      for (const s of [-1, 1]) { H.a(new THREE.CylinderGeometry(0.16, 0.16, 0.14, 14), 0x8a8f98, [0, 0, s * 0.62], { e: [Math.PI / 2, 0, 0] }); H.sph(0.06, 0x3a3e46, [0, 0, s * 0.7]) }
      H.seg([0, 0.5, 0], [0, 0.95, 0], 0.03, 0xaaaaaa); H.sph(0.09, 0xff3a3a, [0, 1.0, 0])
      for (let i = 0; i < 3; i++) H.sph(0.035, 0x3a3e46, [0.3 - i * 0.3, 0.5, 0.45])
      for (const s of [-1, 1]) Y.sph(0.1, P.iris, [0.61, 0.12, s * 0.2], [0.35, 1.2, 1.2], 14)       // yeux lumineux
      sourcils({ x: 0.6, y: 0.33, épais: 0.8 })
      break
    case 'chouette':
      H.sph(R, P.fourrure, [0, 0, 0], [1, 0.95, 1.06], 22)
      for (const s of [-1, 1]) { H.sph(0.32, P.visage, [0.4, 0.06, s * 0.21], [0.5, 1, 1], 18); H.cône(0.15, 0.42, 0x5a2a98, [-0.02, 0.62, s * 0.32], [s * 0.4, 0, 0.1]) }
      H.cône(0.08, 0.2, 0xffb02a, [0.72, -0.14, 0], [0, 0, -Math.PI / 2 - 0.5])
      yeux({ x: 0.6, y: 0.08, z: 0.22, r: 0.17, sx: 0.7, sy: 1.15 }); sourcils({ y: 0.34, épais: 1 })
      break
    case 'ours':
      H.sph(R, P.fourrure, [0, 0, 0], [1, 0.95, 1.06], 22)
      H.sph(0.32, P.visage, [0.44, -0.2, 0], [0.8, 0.62, 1.1])                                        // museau
      H.sph(0.1, NOIR, [0.7, -0.08, 0], [1, 0.75, 1.3])
      for (const s of [-1, 1]) { H.sph(0.19, P.fourrure, [-0.04, 0.55, s * 0.42]); H.sph(0.11, P.visage, [0.04, 0.55, s * 0.43], [0.5, 1, 1]) }
      // casquette à l'envers
      H.a(new THREE.SphereGeometry(0.69, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), 0xd8281a, [-0.03, 0.12, 0], { s: [1, 0.85, 1] })
      H.a(new RoundedBoxGeometry(0.5, 0.05, 0.6, 2, 0.02), 0xb81a10, [-0.78, 0.2, 0], { e: [0, 0, 0.15] })
      yeux({ x: 0.58, y: 0.08, z: 0.22, r: 0.13 }); sourcils({ y: 0.27, épais: 1.4 })
      break
    case 'grenouille':
      H.sph(R, P.fourrure, [0, -0.05, 0], [0.98, 0.78, 1.22], 22)
      H.sph(0.3, P.visage, [0.32, -0.2, 0], [0.8, 0.55, 1.4])
      for (const s of [-1, 1]) { H.sph(0.23, P.fourrure, [0.25, 0.4, s * 0.32]); H.sph(0.07, 0xff6a8a, [0.42, -0.12, s * 0.46], [0.5, 0.8, 1]) }
      // fleur sur la tête
      for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; H.sph(0.07, 0xffe24a, [0.0 + Math.cos(a) * 0.09, 0.52, 0.32 + Math.sin(a) * 0.09], [1, 0.5, 1]) }
      H.sph(0.05, 0xff8a1a, [0, 0.55, 0.32])
      yeux({ x: 0.36, y: 0.48, z: 0.32, r: 0.17, sx: 0.85, sy: 1.05 }); sourcils({ x: 0.36, y: 0.7, z: 0.32, épais: 0.9 })
      break
    case 'vautour':
      H.sph(R * 0.9, P.fourrure, [0, 0, 0], [1.08, 1, 0.96], 22)
      H.cône(0.15, 0.5, 0xffd040, [0.72, -0.04, 0], [0, 0, -Math.PI / 2 - 0.35], [1, 1, 1.3])         // bec crochu
      H.a(new THREE.TorusGeometry(0.11, 0.022, 8, 18), 0xffd040, [0.66, 0.1, 0.19], { e: [0, Math.PI / 2, 0] })  // monocle
      for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; H.cône(0.05, 0.16, 0xffd040, [Math.cos(a) * 0.16 - 0.05, 0.66, Math.sin(a) * 0.16]) }   // couronne
      H.a(new THREE.CylinderGeometry(0.2, 0.2, 0.08, 16, 1, true), 0xffd040, [-0.05, 0.58, 0])
      yeux({ x: 0.54, y: 0.1, z: 0.2, r: 0.13, sx: 0.75, sy: 1.0 }); sourcils({ x: 0.58, y: 0.25, épais: 1.5, colère: -0.5 })
      break
    default:
      H.sph(R, P.fourrure, [0, 0, 0]); yeux({}); sourcils({})
  }
  return { H: H.géo(), Y: Y.géo(), S: S.géo(), B: B.géo(), P, bouche: [bx, by] }
}

function construireBuste(espèce) {
  const P = profil(espèce), T = lot()
  T.sph(0.42, P.haut, [0, 0.45, 0], [0.85, 1.05, 1.08], 18)
  for (const s of [-1, 1]) T.sph(0.16, P.haut, [0.02, 0.7, s * 0.36])
  T.seg([0, 0.78, 0], [0.04, 1.0, 0], 0.15, P.fourrure)
  if (espèce === 'pingouin') { T.sph(0.33, BLANC, [0.12, 0.42, 0], [0.7, 1, 1]); T.a(new THREE.TorusGeometry(0.3, 0.09, 10, 24), 0xe02a2a, [0.02, 0.86, 0], { e: [Math.PI / 2, 0, 0] }); T.a(new RoundedBoxGeometry(0.1, 0.5, 0.2, 2, 0.04), 0xe02a2a, [-0.3, 0.66, 0.22], { e: [0.3, 0, 0.2] }) }
  else if (espèce === 'panda roux') { T.a(new RoundedBoxGeometry(0.1, 0.5, 0.12, 2, 0.04), 0x2a2a2a, [0.33, 0.45, 0]); T.sph(0.1, 0xd8281a, [0.36, 0.62, 0.16], [0.4, 1, 1]) }
  else if (espèce === 'robot') { T.sph(0.08, 0xffa020, [0.36, 0.55, 0]); T.a(new RoundedBoxGeometry(0.06, 0.2, 0.3, 2, 0.03), 0x3a3e46, [0.34, 0.3, 0]) }
  else if (espèce === 'chouette' || espèce === 'grenouille') T.sph(0.33, profil(espèce).visage, [0.12, 0.4, 0], [0.7, 1, 1])
  else if (espèce === 'ours') { T.sph(0.3, 0x237a68, [0.15, 0.52, 0], [0.6, 0.6, 1]) }
  else if (espèce === 'vautour') { T.a(new THREE.ConeGeometry(0.62, 0.7, 14, 1, true), 0x4a1a5a, [-0.02, 0.85, 0], { e: [Math.PI, 0, 0] }); T.a(new THREE.ConeGeometry(0.2, 0.4, 8), BLANC, [0.3, 0.6, 0], { e: [0, 0, -Math.PI / 2] }) }
  return T.géo()
}

// un bras, de l'épaule (origine) à la main sur le volant ; côté : +1 à droite, −1 à gauche
function construireBras(espèce, côté) {
  const P = profil(espèce), A = lot()
  const coude = [0.34, -0.25, côté * 0.08], main = [0.78, -0.4, -côté * 0.15]
  A.seg([0, 0, 0], coude, 0.105, P.bras, 0.1).sph(0.1, P.bras, coude).seg(coude, main, 0.1, P.bras, 0.095)
  A.sph(0.15, P.gants, main, [1, 0.95, 1]).sph(0.065, P.gants, [main[0] + 0.02, main[1] + 0.1, main[2] - côté * 0.06])
  A.a(new THREE.TorusGeometry(0.1, 0.035, 6, 14), P.gants === BLANC ? 0xd8d8d8 : P.gants, [main[0] - 0.12, main[1] + 0.02, main[2] + côté * 0.01], { e: [0, Math.PI / 2, 0] })   // poignet du gant
  return A.géo()
}

// Pilote complet, articulé ; ses origines : le siège
export function créerPilote3D(perso) {
  const M = mats(), esp = perso.espèce, groupe = new THREE.Group(), corps = new THREE.Group(); groupe.add(corps)        // groupe : placé par le kart ; corps : animé
  const buste = new THREE.Mesh(construireBuste(esp), M.mat); buste.castShadow = true; corps.add(buste)
  const t = construireTête(esp), échelleTête = t.P.tête ?? 1
  const tête = new THREE.Group(); tête.position.set(0.06, 1.32, 0); tête.scale.setScalar(échelleTête); corps.add(tête)
  const tm = new THREE.Mesh(t.H, M.mat); tm.castShadow = true; tête.add(tm)
  const yeux = new THREE.Group(); yeux.position.set(0, 0.1, 0); tête.add(yeux)
  if (t.Y) { const m = new THREE.Mesh(t.Y, M.brillant); m.position.y = -0.1; yeux.add(m) }
  const sourcils = new THREE.Group(); tête.add(sourcils); if (t.S) sourcils.add(new THREE.Mesh(t.S, M.mat))
  const bouche = new THREE.Group(); bouche.position.set(t.bouche[0], t.bouche[1], 0); tête.add(bouche); if (t.B) bouche.add(new THREE.Mesh(t.B, M.mat))
  const bras = [-1, 1].map(s => { const g = new THREE.Group(); g.position.set(0.02, 0.7, s * 0.36); const m = new THREE.Mesh(construireBras(esp, s), M.mat); m.castShadow = true; g.add(m); corps.add(g); return { g, s } })
  const état = { prochainClin: 1 + Math.random() * 3, clin: 0, dernier: 0 }
  return {
    groupe, tête, yeux, sourcils, bouche, bras,
    // expression : 'normal', 'turbo', 'peur', 'saut', 'joie', 'triste'
    animer({ t, volant = 0, dérive = 0, expression = 'normal' }) {
      const dt = Math.min(0.1, Math.max(0, t - état.dernier)); état.dernier = t
      // clignement des yeux
      état.prochainClin -= dt; if (état.prochainClin <= 0) { état.clin = 0.12; état.prochainClin = 2.2 + Math.random() * 3 }
      if (état.clin > 0) état.clin -= dt
      yeux.scale.y = état.clin > 0 ? 0.12 : expression === 'peur' ? 1.25 : 1
      const joie = expression === 'joie', triste = expression === 'triste'
      // buste et tête
      corps.rotation.x = -(volant * 0.1 + dérive * 0.2) + (joie ? Math.sin(t * 6) * 0.08 : 0)
      corps.rotation.z = expression === 'turbo' ? -0.1 : triste ? 0.12 : 0
      corps.position.y = joie ? Math.abs(Math.sin(t * 7)) * 0.12 : 0
      tête.rotation.y = volant * 0.35 + dérive * 0.3 + (joie ? Math.sin(t * 3) * 0.3 : 0)
      tête.rotation.z = expression === 'turbo' ? 0.12 : triste ? -0.3 : expression === 'saut' ? 0.15 : Math.sin(t * 8) * 0.025
      tête.rotation.x = expression === 'peur' ? Math.sin(t * 28) * 0.18 : 0
      // sourcils et bouche
      sourcils.position.y = expression === 'turbo' || expression === 'saut' || joie || expression === 'peur' ? 0.06 : triste ? -0.05 : 0
      const ouvert = expression === 'turbo' ? 1.6 : expression === 'saut' || joie ? 1.9 : expression === 'peur' ? 1.7 : triste ? 0.6 : 1
      bouche.scale.set(1, ouvert, expression === 'peur' ? 0.6 : triste ? 0.7 : joie ? 1.15 : 1)
      // bras : on tourne le volant (une main monte, l'autre descend) ; bras levés de joie ou au saut
      for (const { g, s } of bras) {
        if (joie) { g.rotation.set(-s * 0.3, 0, 1.9 + Math.sin(t * 9 + s) * 0.35) }
        else if (expression === 'saut') g.rotation.set(-s * 0.2, 0, 0.7)
        else g.rotation.set(0, 0, s * volant * 0.38 + (expression === 'peur' ? 0.5 : 0))
      }
    },
  }
}

// Expression d'un pilote d'après l'état de son kart
export function expressionKart(k) {
  if (k.arrivé) return k.position <= 3 ? 'joie' : 'triste'
  if (k.spin > 0 || k.tnt > 0) return 'peur'
  if (k.réserve > 0 || k.masque > 0) return 'turbo'
  if (k.enLair && k.h > 0.6) return 'saut'
  return 'normal'
}

// Portraits (têtes vues de trois quarts) rendus une fois et gardés en mémoire : pour le tableau de bord et le menu
const portraits = new Map()
export function portraitsDe(persos) {
  const manquants = persos.filter(p => !portraits.has(p.id))
  if (manquants.length) {
    let renderer = null
    try {
      const c = document.createElement('canvas'); c.width = c.height = 128
      renderer = new THREE.WebGLRenderer({ canvas: c, alpha: true, antialias: true, preserveDrawingBuffer: true })
      renderer.setSize(128, 128, false); renderer.outputColorSpace = THREE.SRGBColorSpace
      const scène = new THREE.Scene(), cam = new THREE.PerspectiveCamera(30, 1, 0.1, 20)
      scène.add(new THREE.HemisphereLight(0xffffff, 0x404060, 1.6)); const d = new THREE.DirectionalLight(0xffffff, 2.2); d.position.set(3, 3, 2); scène.add(d)
      cam.position.set(2.25, 0.3, 0.85); cam.lookAt(0, 0.04, 0)
      for (const p of manquants) {
        const pil = créerPilote3D(p), tête = pil.tête; tête.position.set(0, 0, 0); tête.rotation.set(0, 0.25, 0)
        scène.add(tête); renderer.render(scène, cam); portraits.set(p.id, c.toDataURL('image/png')); scène.remove(tête)
        tête.traverse(o => { if (o.geometry) o.geometry.dispose() }); pil.groupe.traverse(o => { if (o.geometry) o.geometry.dispose() })
      }
    } catch { /* WebGL indisponible : le tableau de bord gardera les émojis */ }
    if (renderer) { renderer.dispose(); renderer.forceContextLoss?.() }
  }
  return Object.fromEntries(persos.filter(p => portraits.has(p.id)).map(p => [p.id, portraits.get(p.id)]))
}
