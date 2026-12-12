// Voitures 3D : assemblage de la carrosserie lissée, de l'habitacle vitré, des passages de roues, des roues, des feux, rétroviseurs, ailerons…
// Tout est généré par code (aucun modèle, aucune texture externe). Quatre modèles inspirés de familles de voitures réelles, aux noms et aux formes originaux.
import { THREE, texture, tube, mergeGeometries } from './geo3d.js'
import { créerCarrosserie, créerHabitacle } from './carrosserie.js'
import { créerPneuEtJante, matériauxRoues, assemblerRoue, créerÉtrier } from './roues3d.js'
import { DÉFS3D } from './defs3d.js'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'

export const COULEURS = [
  { id: 'rouge', nom: 'Rouge corsa', hex: 0xb3121a }, { id: 'bleu', nom: 'Bleu nuit', hex: 0x14307a }, { id: 'blanc', nom: 'Blanc nacré', hex: 0xe9ebe8 },
  { id: 'jaune', nom: 'Jaune sprint', hex: 0xe3b013 }, { id: 'vert', nom: 'Vert anglais', hex: 0x0f4a2c }, { id: 'argent', nom: 'Gris argent', hex: 0x9a9fa6 },
  { id: 'orange', nom: 'Orange volcan', hex: 0xd9561a }, { id: 'noir', nom: 'Noir onyx', hex: 0x0e0f12 },
]

// Matériaux partagés entre voitures (créés une fois)
let matCommuns = null
function matériaux() {
  if (matCommuns) return matCommuns
  matCommuns = {
    verre: new THREE.MeshPhysicalMaterial({ color: 0x0a1016, metalness: 0, roughness: 0.04, clearcoat: 1, clearcoatRoughness: 0.02, transparent: true, opacity: 0.78, envMapIntensity: 1.6 }),
    noir: new THREE.MeshStandardMaterial({ color: 0x0d0e10, roughness: 0.55, metalness: 0.1 }),
    carbone: new THREE.MeshStandardMaterial({ color: 0x15171a, roughness: 0.32, metalness: 0.35 }),
    chrome: new THREE.MeshStandardMaterial({ color: 0xdfe3e8, roughness: 0.12, metalness: 1 }),
    habitacle: new THREE.MeshStandardMaterial({ color: 0x141517, roughness: 0.85, metalness: 0, side: THREE.DoubleSide }),
    siège: new THREE.MeshStandardMaterial({ color: 0x1b1c1f, roughness: 0.8, metalness: 0 }),
    casque: new THREE.MeshPhysicalMaterial({ color: 0xf2f2f2, roughness: 0.25, metalness: 0, clearcoat: 1 }),
    lentille: new THREE.MeshPhysicalMaterial({ color: 0x1b2128, roughness: 0.04, metalness: 0.2, clearcoat: 1, emissive: 0x9fb4c8, emissiveIntensity: 0.18, transparent: true, opacity: 0.9, envMapIntensity: 1.8 }),
    phare: new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff4dc, emissiveIntensity: 1.4, roughness: 0.3 }),
    reflecteur: new THREE.MeshStandardMaterial({ color: 0x2b2d31, roughness: 0.3, metalness: 0.9 }),
    grille: new THREE.MeshStandardMaterial({ color: 0x0b0c0e, roughness: 0.6, metalness: 0.3 }),
  }
  return matCommuns
}

// Plaque d'immatriculation (texture dessinée, aucun vrai numéro)
function plaque(texte) {
  const t = texture(256, 56, (g, l, h) => {
    g.fillStyle = '#f3f0e4'; g.fillRect(0, 0, l, h); g.strokeStyle = '#1b1b1b'; g.lineWidth = 3; g.strokeRect(2, 2, l - 4, h - 4)
    g.fillStyle = '#1c3d8f'; g.fillRect(2, 2, 22, h - 4); g.fillStyle = '#fff'; g.font = 'bold 11px sans-serif'; g.textAlign = 'center'; g.fillText('F', 13, h / 2 + 4)
    g.fillStyle = '#16161a'; g.font = 'bold 34px "Arial Narrow", Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(texte, l / 2 + 8, h / 2 + 2)
  })
  return new THREE.MeshStandardMaterial({ map: t, roughness: 0.4, metalness: 0 })
}

// Point de la surface (maillage du corps) le plus proche de p : position et normale
function surfaceProche(corps, p) {
  const pos = corps.m.pos, nor = corps.m.nor; let meilleur = -1, d = Infinity
  for (let k = 0; k < pos.length; k += 3) { const dx = pos[k] - p[0], dy = pos[k + 1] - p[1], dz = pos[k + 2] - p[2], q = dx * dx + dy * dy + dz * dz; if (q < d) { d = q; meilleur = k } }
  return { p: [pos[meilleur], pos[meilleur + 1], pos[meilleur + 2]], n: [nor[meilleur], nor[meilleur + 1], nor[meilleur + 2]] }
}

// Pose une pièce extrudée sur la surface : sa face avant dépasse de `saillie` au-dessus du corps, sa forme (u vers l'extérieur du véhicule, v vers le haut)
function poser(géo, s, côté, saillie = 0.006) {
  const n = new THREE.Vector3(...s.n).normalize(), v = new THREE.Vector3(0, 1, 0)
  let u = new THREE.Vector3().crossVectors(v, n); if (u.lengthSq() < 1e-6) u = new THREE.Vector3(0, 0, 1); u.normalize()
  const vv = new THREE.Vector3().crossVectors(n, u).normalize()
  if (u.z * côté < 0) { u.negate(); vv.copy(new THREE.Vector3().crossVectors(n, u)).normalize() }
  const m = new THREE.Matrix4().makeBasis(u, vv, n)
  géo.computeBoundingBox(); const prof = géo.boundingBox.max.z
  géo.translate(0, 0, saillie - prof); géo.applyMatrix4(m); géo.translate(s.p[0], s.p[1], s.p[2])
  return géo
}

// Fusionne tous les maillages d'un groupe par matériau (un seul appel de dessin par matériau). La peinture (avec ou sans couleurs de sommets) est un seul lot.
function fusionnerParMatériau(groupe, matPeinture, autresPeintures) {
  groupe.updateMatrixWorld(true)
  const seaux = new Map(), meshes = []
  groupe.traverse(o => { if (o.isMesh) meshes.push(o) })
  for (const m of meshes) {
    const mat = autresPeintures.includes(m.material) ? matPeinture : m.material
    let g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone()
    g.applyMatrix4(m.matrixWorld)
    for (const nom of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(nom)) g.deleteAttribute(nom)
    const n = g.attributes.position.count
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2))
    if (!g.attributes.normal) g.computeVertexNormals()
    if (mat === matPeinture && !g.attributes.color) g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3).fill(1), 3))
    if (mat !== matPeinture && g.attributes.color) g.deleteAttribute('color')
    ;(seaux.get(mat) || seaux.set(mat, []).get(mat)).push(g)
  }
  for (const m of meshes) m.parent.remove(m)
  const sortie = []
  for (const [mat, géos] of seaux) { const g = mergeGeometries(géos); if (g) { const mesh = new THREE.Mesh(g, mat); groupe.add(mesh); sortie.push({ mesh, mat }) } }
  return sortie
}

export function créerVoiture3D(spec, { couleur = 0xb3121a, détail = 'haut', plaqueTexte = 'MS-024-TS' } = {}) {
  const d = DÉFS3D[spec.id]; if (!d) throw new Error('voiture inconnue : ' + spec.id)
  const bas = détail !== 'haut'
  const M = matériaux(), racine = new THREE.Group(), caisse = new THREE.Group()
  racine.add(caisse)
  const corps = créerCarrosserie(d.carrosserie, détail)
  const hab = créerHabitacle(d.carrosserie, détail)
  const peinture = new THREE.MeshPhysicalMaterial({ color: couleur, metalness: 0.3, roughness: 0.36, clearcoat: 1, clearcoatRoughness: 0.03, vertexColors: true, envMapIntensity: 1 })
  const peintureHab = peinture.clone(); peintureHab.vertexColors = false
  // formes lissées et extrusions : moins de segments pour les voitures de l'ordinateur
  const formeLisse = (pts, n = bas ? 14 : 48) => { const c = new THREE.SplineCurve([...pts, pts[0]].map(p => new THREE.Vector2(p[0], p[1]))); return new THREE.Shape(c.getPoints(n)) }
  const extruder = (forme, profondeur, biseau = 0.004) => new THREE.ExtrudeGeometry(forme, bas ? { depth: profondeur, bevelEnabled: false, curveSegments: 3 } : { depth: profondeur, bevelEnabled: true, bevelSize: biseau, bevelThickness: biseau, bevelSegments: 2, curveSegments: 10 })
  const ajouter = (g, mat, parent = caisse) => { const m = new THREE.Mesh(g, mat); parent.add(m); return m }
  ajouter(corps.géo, peinture); ajouter(hab.peinture, peintureHab); ajouter(hab.verre, M.verre)
  // intérieur sombre vu à travers les vitres (réduit à une coque pour les voitures de l'ordinateur)
  const yB = d.carrosserie.cabine.ceinture, cabX = d.interieur
  const hCab = Math.max(...d.carrosserie.cabine.toit.map(p => p[1])), hs = Math.min(0.42, hCab * 0.78)
  ajouter(new THREE.BoxGeometry(cabX.longueur, 0.32, 1.34), M.habitacle).position.set(cabX.x, yB - 0.12, 0)
  if (!bas) {
    ajouter(new RoundedBoxGeometry(0.34, 0.16, 1.1, 3, 0.05), M.habitacle).position.set(cabX.tableau, yB - 0.08, 0)
    for (const z of [-0.38, 0.38]) {
      const siège = ajouter(new RoundedBoxGeometry(0.2, hs, 0.42, 3, 0.06), M.siège); siège.position.set(cabX.siège, yB + hs / 2 - 0.1, z); siège.rotation.z = 0.2
      ajouter(new RoundedBoxGeometry(0.46, 0.12, 0.42, 3, 0.04), M.siège).position.set(cabX.siège + 0.2, yB - 0.1, z)
    }
    const volant = ajouter(new THREE.TorusGeometry(0.16, 0.016, 8, 24), M.noir); volant.position.set(cabX.tableau - 0.2, yB + hs * 0.25, -0.38); volant.rotation.y = Math.PI / 2; volant.rotation.x = -0.35
    const tête = ajouter(new THREE.SphereGeometry(0.11, 16, 12), M.casque); tête.position.set(cabX.siège + 0.02, yB + hCab * 0.62, -0.38); tête.scale.set(1.1, 1, 0.95)
    ajouter(new RoundedBoxGeometry(0.2, 0.26, 0.46, 3, 0.07), M.noir).position.set(cabX.siège + 0.02, yB + hCab * 0.62 - 0.2, -0.38)
  } else {
    const tête = ajouter(new THREE.SphereGeometry(0.11, 8, 6), M.casque); tête.position.set(cabX.siège + 0.02, yB + hCab * 0.62, -0.38)
  }

  // roues, puits de roue et liserés d'arche
  const mats = matériauxRoues(d.roues.couleurJante)
  const roues = [], pivotsAvant = [], demiVoie = d.roues.z
  const pièces = { avant: créerPneuEtJante({ ...d.roues.avant, rayonJante: d.roues.rayonJante, branches: d.roues.branches, couleurJante: d.roues.couleurJante, détail }), arrière: créerPneuEtJante({ ...d.roues.arrière, rayonJante: d.roues.rayonJante, branches: d.roues.branches, couleurJante: d.roues.couleurJante, détail }) }
  const matÉtrier = new THREE.MeshStandardMaterial({ color: d.roues.couleurÉtrier, roughness: 0.35, metalness: 0.2 })
  for (const essieu of ['avant', 'arrière']) for (const côté of [1, -1]) {
    const r = d.roues[essieu], p = pièces[essieu]
    const w = assemblerRoue(p, mats, { côté, étrier: bas ? null : créerÉtrier(d.roues.rayonJante, r.largeur / 2), matÉtrier, avant: essieu === 'avant' })
    w.pivot.position.set(r.x, r.rayon, côté * demiVoie); racine.add(w.pivot); roues.push({ ...w, essieu, côté }); if (essieu === 'avant') pivotsAvant.push(w.pivot)
    const arche = d.carrosserie.roues.find(q => Math.abs(q.x - r.x) < 0.01).arche
    const cyl = new THREE.CylinderGeometry(arche - 0.012, arche - 0.012, 0.36, bas ? 14 : 40, 1, true, Math.PI / 2 - 0.35, Math.PI + 0.7); cyl.rotateX(Math.PI / 2); cyl.translate(r.x, r.rayon, côté * demiVoie)
    const fond = new THREE.CircleGeometry(arche - 0.012, bas ? 14 : 40, -0.35, Math.PI + 0.7); fond.translate(r.x, r.rayon, côté * (demiVoie - r.largeur / 2 - 0.035))
    ajouter(cyl, M.habitacle); ajouter(fond, M.habitacle)
    if (!bas) {                                                         // liseré noir de l'arche posé sur la surface du flanc
      const pts = []
      for (let k = -10; k <= 190; k += 6) { const a = (k * Math.PI) / 180, x = r.x + Math.cos(a) * (arche + 0.004), y = r.rayon + Math.sin(a) * (arche + 0.004); const sf = corps.surfaceCôté(x, y, côté); pts.push([sf.pos[0] + sf.nor[0] * 0.004, sf.pos[1] + sf.nor[1] * 0.004, sf.pos[2] + sf.nor[2] * 0.004]) }
      ajouter(tube(pts, 0.019, 6), M.noir)
    }
  }

  // pièces propres à chaque modèle : phares, feux, calandre, rétroviseurs, échappements, ailerons…
  const feuMat = new THREE.MeshStandardMaterial({ color: 0x5a0000, emissive: 0xff1208, emissiveIntensity: 0.9, roughness: 0.25 })
  d.pièces({ THREE, M, corps: { ...corps, m: corps.maillage }, formeLisse, extruder, poser, surfaceProche, ajouter, caisse, feuMat, peinture, peintureHab, tube, RoundedBoxGeometry, couleur, bas })
  const plaqueMesh = !bas ? (() => { const sp = surfaceProche({ m: corps.maillage }, [d.carrosserie.queue, 0.62, 0]); const g = new THREE.PlaneGeometry(0.5, 0.11); const mm = new THREE.Mesh(g, plaque(plaqueTexte)); const n = new THREE.Vector3(...sp.n); mm.position.set(sp.p[0], sp.p[1], sp.p[2]).addScaledVector(n, 0.012); mm.lookAt(mm.position.clone().add(n)); caisse.add(mm); return mm })() : null

  // fusion par matériau : on garde quelques appels de dessin par voiture
  const lots = fusionnerParMatériau(caisse, peinture, [peintureHab])
  for (const l of lots) l.mesh.castShadow = l.mat === peinture
  if (plaqueMesh) { /* la plaque a été fusionnée avec sa texture ? non : matériau propre, conservé ci-dessus */ }
  for (const r of roues) r.tourne.traverse(o => { if (o.isMesh) o.castShadow = true })

  // ombre douce au sol (en plus de l'ombre projetée)
  const ombreTex = texture(128, 128, (g, l, h) => { const gr = g.createRadialGradient(l / 2, h / 2, 4, l / 2, h / 2, l / 2); gr.addColorStop(0, 'rgba(0,0,0,0.85)'); gr.addColorStop(0.6, 'rgba(0,0,0,0.45)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, l, h) }, { couleur: false })
  const ombre = new THREE.Mesh(new THREE.PlaneGeometry(spec.longueur * 1.12, spec.largeur * 1.22), new THREE.MeshBasicMaterial({ map: ombreTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }))
  ombre.rotation.x = -Math.PI / 2; ombre.position.set(-0.05, 0.012, 0); ombre.renderOrder = 1; racine.add(ombre)

  return {
    groupe: racine, caisse, roues, pivotsAvant, spec, peinture: [peinture, peintureHab], feuMat, ombre,
    colorier(hex) { peinture.color.setHex(hex); peintureHab.color.setHex(hex) },
    freiner(f) { feuMat.emissiveIntensity = 0.9 + 2.6 * f },
    détruire() { racine.traverse(o => { if (o.geometry) o.geometry.dispose() }) },
  }
}

// Place la voiture : position du centre de gravité, cap, assiette de la route (tangage et dévers), roulis dynamique de la caisse, braquage et rotation des roues
export function animerVoiture3D(v, { x, y, z, cap, pentePitch = 0, penteRoll = 0, tangage = 0, roulis = 0, braquage = 0, rotAV = 0, rotAR = 0, frein = 0 }) {
  const g = v.groupe
  g.position.set(x, y, z); g.rotation.order = 'YZX'
  g.rotation.set(0, cap, 0); g.rotation.z = pentePitch; g.rotation.x = penteRoll
  v.caisse.rotation.z = -tangage; v.caisse.rotation.x = -roulis
  for (const r of v.roues) { r.tourne.rotation.z = -(r.essieu === 'avant' ? rotAV : rotAR); if (r.avant) r.pivot.rotation.y = braquage }
  v.freiner(frein)
}
