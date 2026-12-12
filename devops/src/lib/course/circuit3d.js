// Le circuit en 3D : route, vibreurs, bacs à gravier, relief, glissières publicitaires, murs de pneus, arbres, tribunes, stands, portique de départ.
// Tout est construit à partir des données de la piste (piste.js) et de textures dessinées par code ; les éléments répétés sont instanciés.
import { THREE, mergeGeometries, alea, lisser, borner } from './geo3d.js'
import { créerTextures } from './textures3d.js'
import { DISTANCE_MUR, LARGEUR_VIBREUR, LARGEUR_GRAVIER } from './piste.js'

const lisse01 = t => { t = borner(t, 0, 1); return t * t * (3 - 2 * t) }

// Ruban : surface définie par des rangées de points (une rangée par échantillon de la piste), colonnes régulières, UV (u : 0..1 en travers, v : mètres / vMètres)
function ruban(rangées, { pas, vMètres = 12, hautVersLeHaut = true, v0 = 0 } = {}) {
  const n = rangées.length, m = rangées[0].length, pos = new Float32Array(n * m * 3), uv = new Float32Array(n * m * 2), idx = []
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const k = i * m + j, p = rangées[i][j]; pos[k * 3] = p[0]; pos[k * 3 + 1] = p[1]; pos[k * 3 + 2] = p[2]; uv[k * 2] = j / (m - 1); uv[k * 2 + 1] = v0 + (i * pas) / vMètres }
  for (let i = 0; i < n - 1; i++) for (let j = 0; j < m - 1; j++) { const a = i * m + j, b = a + 1, c = (i + 1) * m + j + 1, d = (i + 1) * m + j; idx.push(a, b, c, a, c, d) }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(idx)
  // orientation : la normale du premier triangle doit regarder vers le haut (surfaces horizontales)
  if (hautVersLeHaut && idx.length) {
    const a = idx[0] * 3, b = idx[1] * 3, c = idx[2] * 3, ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2], vx = pos[c] - pos[a], vy = pos[c + 1] - pos[a + 1], vz = pos[c + 2] - pos[a + 2]
    if (uz * vx - ux * vz < 0) for (let t = 0; t < idx.length; t += 3) { const tmp = idx[t + 1]; idx[t + 1] = idx[t + 2]; idx[t + 2] = tmp }
    void uy; void vy
    g.setIndex(idx)
  }
  g.computeVertexNormals(); g.computeBoundingSphere()
  return g
}

// Hauteur du terrain : abords de la route presque plats, collines douces au loin
export function créerHauteurTerrain(piste) {
  const H = (x, z) => 3 + 11 * Math.sin(x / 270 + 1) * Math.cos(z / 330) + 6 * Math.sin(x / 120 + 2) * Math.sin(z / 95) + 2.2 * Math.sin(x / 41) * Math.cos(z / 37)
  return (x, z) => {
    const p = piste.projeter(x, z), t = Math.abs(p.d) - p.hw
    const R = p.y - borner(p.d, -p.hw - 2, p.hw + 2) * Math.tan(p.dev)
    if (t < 1.8) return R - 0.4
    const base = R - 0.4 + 0.35 * lisse01((t - 1.8) / 6.5)
    return base + lisse01((t - 8) / 70) * (H(x, z) - base)
  }
}

export function construireCircuit(piste, { qualité = 'moyenne', graine = 7 } = {}) {
  const T = créerTextures(), groupe = new THREE.Group(), n = piste.n, pas = piste.pas, L = piste.longueur
  const rnd = alea(graine), hauteur = créerHauteurTerrain(piste)
  const pt = (i, d, dy = 0) => { const k = ((i % n) + n) % n; return [piste.X[k] + piste.NX[k] * d, piste.Y[k] - d * Math.tan(piste.DEV[k]) + dy, piste.Z[k] + piste.NZ[k] * d] }
  const mat = (opts) => new THREE.MeshStandardMaterial(opts)
  const ajouter = (g, m, ombre = false, reçoit = true) => { const o = new THREE.Mesh(g, m); o.castShadow = ombre; o.receiveShadow = reçoit; groupe.add(o); return o }
  const ombres = qualité !== 'basse'

  // ----- route -----
  const rangéesRoute = []
  for (let i = 0; i <= n; i++) { const k = i % n, hw = piste.LARG[k]; rangéesRoute.push([pt(i, -hw), pt(i, -hw / 3), pt(i, hw / 3), pt(i, hw)]) }
  const route = ajouter(ruban(rangéesRoute, { pas, vMètres: 14 }), mat({ map: T.asphalte, roughness: 0.92, metalness: 0 }), false, ombres)
  route.renderOrder = 1

  // ligne de départ (damier) et emplacements de la grille
  const ligneDépart = ruban([0, 1.2].map(s => { const k = Math.round(s / pas) % n, hw = piste.LARG[k]; return [pt(k, -hw, 0.012), pt(k, hw, 0.012)] }), { pas: 1.2, vMètres: 1 })
  ligneDépart.attributes.uv.array.forEach((_, q, a) => { if (q % 2 === 0) a[q] *= 14; else a[q] *= 1 })
  const damier = T.damier.clone(); damier.needsUpdate = true; damier.repeat.set(1, 1)
  const ld = ajouter(ligneDépart, mat({ map: damier, roughness: 0.8 }), false, ombres); ld.renderOrder = 2
  const cases = []
  for (let r = 0; r < 16; r++) {
    const g = piste.grille(r), s = g.s, k = Math.round(s / pas)
    for (const dd of [-1.1, 1.1]) { const a = pt(k, g.d + dd, 0.014), b = pt(k - 1, g.d + dd, 0.014); void a; void b }
    const fr = (d1, d2, s1, s2) => { const rows = [piste.point(s1, d1), piste.point(s1, d2), piste.point(s2, d2), piste.point(s2, d1)]; return rows }
    const x0 = g.d - 1.1, x1 = g.d + 1.1, q = fr(x0, x1, s + 0.0, s - 0.14)
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(q.flatMap(p => [p.x, p.y + 0.014, p.z]), 3)); geo.setIndex([0, 1, 2, 0, 2, 3]); geo.computeVertexNormals(); cases.push(geo)
    const q2 = fr(x0, x0 + 0.14, s, s - 2.6), q3 = fr(x1 - 0.14, x1, s, s - 2.6)
    for (const qq of [q2, q3]) { const gg = new THREE.BufferGeometry(); gg.setAttribute('position', new THREE.Float32BufferAttribute(qq.flatMap(p => [p.x, p.y + 0.014, p.z]), 3)); gg.setIndex([0, 1, 2, 0, 2, 3]); gg.computeVertexNormals(); cases.push(gg) }
  }
  for (const g of cases) { g.deleteAttribute('normal'); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2)); g.computeVertexNormals() }
  const caseMesh = ajouter(mergeGeometries(cases.map(g => g.toNonIndexed ? g.toNonIndexed() : g)), mat({ color: 0xf4f4f0, roughness: 0.7, side: THREE.DoubleSide }), false, ombres); caseMesh.renderOrder = 2

  // ----- vibreurs et bacs à gravier : suites de tronçons là où les indicateurs de la piste le demandent -----
  const tronçons = (drapeau, côté) => {
    const sorties = []; let courant = null
    for (let i = 0; i <= n; i++) { const k = i % n, actif = drapeau[k] === 1; if (actif) { if (!courant) { courant = [] } courant.push(i) } else if (courant) { sorties.push(courant); courant = null } }
    if (courant) sorties.push(courant)
    return sorties.map(liste => ({ liste, côté }))
  }
  const vibreurs = [...tronçons(piste.VIB_G, 1), ...tronçons(piste.VIB_D, -1)], graviers = [...tronçons(piste.GRAV_G, 1), ...tronçons(piste.GRAV_D, -1)]
  const gVib = [], gGrav = []
  for (const { liste, côté } of vibreurs) {
    if (liste.length < 3) continue
    const rows = liste.map(i => { const hw = piste.LARG[i % n]; return [pt(i, côté * hw, 0.028), pt(i, côté * (hw + LARGEUR_VIBREUR), 0.028)] })
    gVib.push(ruban(rows, { pas, vMètres: 1.3, v0: (liste[0] * pas) / 1.3 }))
  }
  for (const { liste, côté } of graviers) {
    if (liste.length < 3) continue
    const rows = liste.map(i => { const hw = piste.LARG[i % n] + LARGEUR_VIBREUR; return [pt(i, côté * hw, 0.01), pt(i, côté * (hw + LARGEUR_GRAVIER), -0.02)] })
    gGrav.push(ruban(rows, { pas, vMètres: 6, v0: (liste[0] * pas) / 6 }))
  }
  if (gVib.length) ajouter(mergeGeometries(gVib), mat({ map: T.vibreur, roughness: 0.7 }), false, ombres).renderOrder = 2
  if (gGrav.length) ajouter(mergeGeometries(gGrav), mat({ map: T.gravier, roughness: 1 }), false, ombres)

  // ----- terrain -----
  {
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity
    for (let i = 0; i < n; i++) { x0 = Math.min(x0, piste.X[i]); x1 = Math.max(x1, piste.X[i]); z0 = Math.min(z0, piste.Z[i]); z1 = Math.max(z1, piste.Z[i]) }
    const marge = 520, pasT = qualité === 'basse' ? 22 : 15
    x0 -= marge; x1 += marge; z0 -= marge; z1 += marge
    const nx = Math.ceil((x1 - x0) / pasT), nz = Math.ceil((z1 - z0) / pasT), pos = new Float32Array((nx + 1) * (nz + 1) * 3), uv = new Float32Array((nx + 1) * (nz + 1) * 2), col = new Float32Array((nx + 1) * (nz + 1) * 3), idx = []
    for (let iz = 0; iz <= nz; iz++) for (let ix = 0; ix <= nx; ix++) {
      const k = iz * (nx + 1) + ix, x = x0 + ix * pasT, z = z0 + iz * pasT, y = hauteur(x, z)
      pos[k * 3] = x; pos[k * 3 + 1] = y; pos[k * 3 + 2] = z; uv[k * 2] = x / 9; uv[k * 2 + 1] = z / 9
      const v = 0.88 + 0.12 * Math.sin(x / 55) * Math.cos(z / 63) + 0.06 * Math.sin(x / 17 + z / 23), altitude = borner((y - 3) / 14, -1, 1), sec = 0.9 + 0.5 * Math.max(0, altitude)
      col[k * 3] = v * (0.9 + 0.1 * sec) * (sec > 1 ? 1.1 : 1); col[k * 3 + 1] = v; col[k * 3 + 2] = v * 0.85
    }
    for (let iz = 0; iz < nz; iz++) for (let ix = 0; ix < nx; ix++) { const a = iz * (nx + 1) + ix, b = a + 1, c = a + nx + 2, d = a + nx + 1; idx.push(a, c, b, a, d, c) }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals()
    ajouter(g, mat({ map: T.herbe, vertexColors: true, roughness: 1 }), false, ombres)
  }

  // ----- glissières (mur de béton + bandeaux publicitaires) et lisse sommitale -----
  for (const côté of [1, -1]) {
    const rows = [], rowsLisse = []
    for (let i = 0; i <= n; i++) { const hw = piste.LARG[i % n], d = côté * (hw + DISTANCE_MUR), k = i % n, x = piste.X[k] + piste.NX[k] * d, z = piste.Z[k] + piste.NZ[k] * d, y = hauteur(x, z)
      rows.push([[x, y - 0.1, z], [x, y + 0.95, z]]); rowsLisse.push([[x, y + 0.95, z], [x, y + 1.08, z]]) }
    const g = ruban(rows, { pas, vMètres: 24, hautVersLeHaut: false }), gl = ruban(rowsLisse, { pas, vMètres: 24, hautVersLeHaut: false })
    ajouter(g, mat({ map: T.pub, roughness: 0.55, metalness: 0.1, side: THREE.DoubleSide }), ombres, ombres)
    ajouter(gl, mat({ color: 0xbfc4ca, roughness: 0.35, metalness: 0.85, side: THREE.DoubleSide }), false, false)
  }

  // ----- murs de pneus (piles de pneus) à l'extérieur des virages serrés -----
  {
    const pile = []; const tireG = new THREE.CylinderGeometry(0.33, 0.33, 0.26, 8)
    for (let h = 0; h < 3; h++) { const g = tireG.clone(); g.translate(0, 0.13 + h * 0.27, 0); pile.push(g.toNonIndexed()) }
    const géoPile = mergeGeometries(pile.map(g => { g.deleteAttribute('uv'); return g }))
    const positions = []
    for (let i = 0; i < n; i += Math.round(1.4 / pas) || 1) {
      const K = piste.K[i % n]; if (Math.abs(K) < 0.011) continue
      const côté = K > 0 ? -1 : 1, hw = piste.LARG[i % n], d = côté * (hw + LARGEUR_VIBREUR + LARGEUR_GRAVIER + 0.6), p = pt(i, d)
      if (Math.abs(d) > hw + DISTANCE_MUR - 0.8) continue
      positions.push([p[0], hauteur(p[0], p[2]), p[2], Math.atan2(-piste.TZ[i % n], piste.TX[i % n])])
    }
    if (positions.length) {
      const im = new THREE.InstancedMesh(géoPile, new THREE.MeshStandardMaterial({ color: 0x1a1a1c, roughness: 0.95 }), positions.length), m = new THREE.Matrix4(), q = new THREE.Quaternion(), c = new THREE.Color()
      positions.forEach((p, k) => { q.setFromEuler(new THREE.Euler(0, p[3], 0)); m.compose(new THREE.Vector3(p[0], p[1], p[2]), q, new THREE.Vector3(1, 1, 1)); im.setMatrixAt(k, m); c.setHex(k % 2 ? 0xd8d8d8 : 0xc8202a).multiplyScalar(0.8); im.setColorAt(k, c) })
      im.castShadow = ombres; im.receiveShadow = false; groupe.add(im)
    }
  }

  // ----- arbres (instances) -----
  if (qualité !== 'basse') {
    const nbArbres = qualité === 'haute' ? 900 : 520
    const tronc = new THREE.CylinderGeometry(0.22, 0.34, 2.2, 6); tronc.translate(0, 1.1, 0)
    const cônes = [0, 1, 2].map(h => { const g = new THREE.ConeGeometry(2.0 - h * 0.45, 3.6 - h * 0.5, 8); g.translate(0, 3 + h * 1.8, 0); return g })
    const feuillage = mergeGeometries(cônes.map(g => { g.deleteAttribute('uv'); return g.toNonIndexed() })), troncNI = tronc.toNonIndexed(); troncNI.deleteAttribute('uv')
    const imF = new THREE.InstancedMesh(feuillage, new THREE.MeshStandardMaterial({ color: 0x2f6b34, roughness: 0.95 }), nbArbres), imT = new THREE.InstancedMesh(troncNI, new THREE.MeshStandardMaterial({ color: 0x5a3f28, roughness: 1 }), nbArbres)
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), c = new THREE.Color(); let placés = 0, essais = 0
    while (placés < nbArbres && essais < nbArbres * 30) {
      essais++
      const i = Math.floor(rnd() * n), côté = rnd() < 0.5 ? 1 : -1, d = côté * (piste.LARG[i] + DISTANCE_MUR + 4 + rnd() * 80)
      const x = piste.X[i] + piste.NX[i] * d, z = piste.Z[i] + piste.NZ[i] * d, p = piste.projeter(x, z, i)
      if (Math.abs(p.d) < p.hw + DISTANCE_MUR + 5) continue                 // jamais près d'une piste (y compris un autre tronçon)
      const y = hauteur(x, z), s = 0.8 + rnd() * 1.1
      q.setFromEuler(new THREE.Euler(0, rnd() * 6.28, 0)); m.compose(new THREE.Vector3(x, y - 0.1, z), q, new THREE.Vector3(s, s * (0.9 + rnd() * 0.3), s))
      imF.setMatrixAt(placés, m); imT.setMatrixAt(placés, m); c.setHex(0x2f6b34).offsetHSL((rnd() - 0.5) * 0.06, (rnd() - 0.5) * 0.2, (rnd() - 0.5) * 0.12); imF.setColorAt(placés, c); placés++
    }
    imF.count = imT.count = placés; imF.castShadow = imT.castShadow = ombres
    groupe.add(imF, imT)
  }

  // ----- tribunes (côté droit de la ligne droite), stands (côté gauche), portique de départ -----
  const boîtes = []
  const boîte = (l, h, p, centre, yaw, y0) => { const g = new THREE.BoxGeometry(l, h, p); g.rotateY(yaw); g.translate(centre[0], y0 + h / 2, centre[1]); return g }
  const tribunes = []
  {
    const s0 = L - 170, s1 = L + 20, côté = -1
    for (let s = s0; s < s1; s += 4.2) {
      const k = Math.round((s % L) / pas) % n, hw = piste.LARG[k], yaw = Math.atan2(-piste.TZ[k], piste.TX[k])
      for (let rang = 0; rang < 9; rang++) {
        const d = côté * (hw + DISTANCE_MUR + 8 + rang * 1.9), p = piste.point(s % L, d); const base = p.y - 0.2
        const g = boîte(4.25, 0.5 + rang * 0.62, 1.9, [p.x, p.z], yaw, base); g.deleteAttribute('uv')
        tribunes.push(g)
      }
      if (Math.round(s / 4.2) % 6 === 0) for (const dd of [8.5, 8.5 + 9 * 1.9]) { const p = piste.point(s % L, côté * (hw + DISTANCE_MUR + dd)); boîtes.push(boîte(0.3, 8.2, 0.3, [p.x, p.z], yaw, p.y - 0.2)) }
    }
    const rows = []
    for (let s = s0; s <= s1; s += 4.2) { const k = Math.round((s % L) / pas) % n, hw = piste.LARG[k]; const a = piste.point(s % L, côté * (hw + DISTANCE_MUR + 7), 0), b = piste.point(s % L, côté * (hw + DISTANCE_MUR + 8 + 9 * 1.9 + 1), 0); rows.push([[a.x, a.y + 9.1, a.z], [b.x, b.y + 11.2, b.z]]) }
    const toit = ruban(rows, { pas: 4.2, vMètres: 40, hautVersLeHaut: false }); toit.deleteAttribute('uv'); toit.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(toit.attributes.position.count * 2), 2))
    ajouter(toit, mat({ color: 0xcfd3d8, roughness: 0.5, metalness: 0.3, side: THREE.DoubleSide }), ombres, false)
  }
  if (tribunes.length) {
    const g = mergeGeometries(tribunes.map(q => q.toNonIndexed ? q.toNonIndexed() : q)); const uvs = g.attributes.position.count
    g.setAttribute('uv', new THREE.BufferAttribute(Float32Array.from({ length: uvs * 2 }, (_, i) => (i % 2 ? (g.attributes.position.getY(Math.floor(i / 2)) * 0.5) : (g.attributes.position.getX(Math.floor(i / 2)) * 0.25 + g.attributes.position.getZ(Math.floor(i / 2)) * 0.25))), 2))
    ajouter(g, mat({ map: T.foule, roughness: 0.9 }), ombres, ombres)
  }
  if (boîtes.length) ajouter(mergeGeometries(boîtes.map(g => { g.deleteAttribute('uv'); return g.toNonIndexed() })), mat({ color: 0x9aa0a8, roughness: 0.5, metalness: 0.6 }), ombres, false)
  // stands : longue façade basse avec portes de garage, côté gauche
  {
    const garages = [], s0 = L - 120, s1 = L + 60
    for (let s = s0; s < s1; s += 8) {
      const k = Math.round((s % L) / pas) % n, hw = piste.LARG[k], yaw = Math.atan2(-piste.TZ[k], piste.TX[k]), p = piste.point(s % L, hw + DISTANCE_MUR + 9)
      const g = boîte(8.1, 5.2, 9, [p.x, p.z], yaw, p.y - 0.2); g.deleteAttribute('uv'); garages.push(g)
    }
    if (garages.length) {
      const g = mergeGeometries(garages.map(q => q.toNonIndexed())), c = g.attributes.position.count
      g.setAttribute('uv', new THREE.BufferAttribute(Float32Array.from({ length: c * 2 }, (_, i) => (i % 2 ? g.attributes.position.getY(Math.floor(i / 2)) * 0.19 : (g.attributes.position.getX(Math.floor(i / 2)) + g.attributes.position.getZ(Math.floor(i / 2))) * 0.12)), 2))
      ajouter(g, mat({ map: T.garages, roughness: 0.7 }), ombres, ombres)
    }
  }
  // portique de départ : deux pylônes, poutre, bandeau, cinq feux rouges
  const feux = []
  {
    const k = 0, hw = piste.LARG[k], yaw = Math.atan2(-piste.TZ[k], piste.TX[k]), s = 0.2, p0 = piste.point(s, 0), grp = new THREE.Group()
    grp.position.set(p0.x, p0.y, p0.z); grp.rotation.y = yaw
    const mc = mat({ color: 0x23262b, roughness: 0.5, metalness: 0.6 })
    for (const c of [-1, 1]) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.7, 9.4, 0.9), mc); m.position.set(0, 4.7, c * (hw + 1.6)); m.castShadow = ombres; grp.add(m) }
    const poutre = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.3, 2 * (hw + 1.6) + 0.7), mc); poutre.position.set(0, 9.6, 0); poutre.castShadow = ombres; grp.add(poutre)
    const bandeau = new THREE.Mesh(new THREE.PlaneGeometry(2 * hw - 2, 2.4), new THREE.MeshStandardMaterial({ map: T.bandeauDépart, roughness: 0.6, side: THREE.DoubleSide })); bandeau.rotation.y = -Math.PI / 2; bandeau.position.set(0.0, 11.2, 0); grp.add(bandeau)
    const boîtierFeux = new THREE.Mesh(new THREE.BoxGeometry(0.5, 1.1, 8), new THREE.MeshStandardMaterial({ color: 0x0b0c0e, roughness: 0.6 })); boîtierFeux.position.set(-0.7, 8.6, 0); grp.add(boîtierFeux)
    for (let i = 0; i < 5; i++) {
      const m = new THREE.MeshStandardMaterial({ color: 0x300606, emissive: 0xff1208, emissiveIntensity: 0, roughness: 0.3 })
      const l = new THREE.Mesh(new THREE.SphereGeometry(0.34, 14, 10), m); l.position.set(-1.0, 8.6, -3 + i * 1.5); grp.add(l); feux.push(m)
    }
    groupe.add(grp)
  }

  const allumerFeux = n => { feux.forEach((m, i) => { m.emissiveIntensity = i < n ? 3.2 : 0 }) }
  allumerFeux(0)
  return {
    groupe, hauteur, allumerFeux,
    détruire() { groupe.traverse(o => { if (o.geometry) o.geometry.dispose() }) },
  }
}

export { lisser }
