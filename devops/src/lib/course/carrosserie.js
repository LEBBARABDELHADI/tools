// Carrosserie des voitures : surface lissée construite par sections transversales (comme un « lofting » de modeleur).
// Le corps (capot, ailes, flancs, coffre) est une suite de sections en superellipse dont la hauteur, la largeur et la forme suivent des profils ;
// l'habitacle (pare-brise, toit, vitres) est une seconde surface posée dessus. Les passages de roues sont de vrais trous dans le maillage.
// Repère du modèle : x vers l'avant, y vers le haut, z vers la droite ; l'origine est à la verticale du centre de gravité, au niveau du sol.
import { THREE, profil, rééchantillonner, borner, lisser } from './geo3d.js'

const sgn = x => (x < 0 ? -1 : 1)

// ---------- corps ----------
export function sectionsCarrosserie(def) {
  const bas = profil(def.bas), haut = profil(def.haut), larg = profil(def.larg), crête = def.crêtes ? profil(def.crêtes) : () => 0
  const bombé = typeof def.bombé === 'number' ? (() => def.bombé) : profil(def.bombé || [[def.queue, 0.03], [def.nez, 0.03]]), forme = def.forme ? profil(def.forme) : () => 3
  const fer = (d, l) => { const t = borner(d / l, 0, 1); return Math.pow(1 - Math.pow(1 - t, 2.6), 1 / 2.6) }
  return x => {
    const f = Math.min(fer(def.nez - x, def.arrondiNez), fer(x - def.queue, def.arrondiQueue))
    const y0 = bas(x), y1 = haut(x), w = larg(x)
    return { x, f, y0, y1, yc: (y0 + y1) / 2, hh: ((y1 - y0) / 2) * f, w: w * f, crête: crête(x) * f, bombé: bombé(x) * f, nT: 2.2 + (forme(x) - 2.2) * f, nB: 4.5 }
  }
}
// Contour d'une section (z, y) : superellipse (haut et bas d'exposants différents), bombé du capot et crêtes d'ailes
export function contour(s, K = 220) {
  const pts = []
  for (let k = 0; k <= K; k++) {
    const th = (2 * Math.PI * k) / K, sn = Math.sin(th), cs = Math.cos(th), n = cs >= 0 ? s.nT : s.nB
    const z = s.w * sgn(sn) * Math.pow(Math.abs(sn), 2 / n)
    let y = s.yc + s.hh * sgn(cs) * Math.pow(Math.abs(cs), 2 / n)
    if (cs > 0 && s.w > 1e-6) { const u = Math.abs(z) / s.w; y += s.bombé * (1 - u * u) + s.crête * Math.exp(-(((u - 0.78) / 0.2) ** 2)) }
    pts.push([z, y])
  }
  return pts
}
// Positions des sections : plus serrées près des passages de roues et aux extrémités (arrondis)
function stationsX(def, détail) {
  const base = détail === 'haut' ? 0.075 : 0.24, fin = détail === 'haut' ? 0.032 : 0.12, xs = []
  let x = def.queue
  while (x < def.nez - 1e-6) {
    xs.push(x)
    let d = base
    for (const r of def.roues) if (Math.abs(x - r.x) < r.arche + 0.07) d = fin
    const bout = Math.min(x - def.queue, def.nez - x)
    if (bout < 0.4) d = Math.min(d, Math.max(0.011, bout * 0.2 + 0.011))
    x += d
  }
  xs.push(def.nez)
  return xs
}

// Construit un maillage à partir d'une grille de points P[i][j] (i : section, j : point du contour, j = M répète j = 0) ; renvoie positions, normales, uv, index.
// vers : centre(i) donne un point à l'intérieur de la section i, utilisé pour orienter les normales vers l'extérieur.
export function maillerGrille(P, centre, { fermé = true, éteindre = null } = {}) {
  const S = P.length, M1 = P[0].length, M = fermé ? M1 - 1 : M1 - 1
  const pos = new Float32Array(S * M1 * 3), nor = new Float32Array(S * M1 * 3), uv = new Float32Array(S * M1 * 2)
  const v = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
  const croix = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
  for (let i = 0; i < S; i++) for (let j = 0; j < M1; j++) {
    const k = (i * M1 + j) * 3, p = P[i][j]
    pos[k] = p[0]; pos[k + 1] = p[1]; pos[k + 2] = p[2]
    uv[(i * M1 + j) * 2] = i / (S - 1); uv[(i * M1 + j) * 2 + 1] = j / M
    const ia = Math.max(0, i - 1), ib = Math.min(S - 1, i + 1)
    const jj = j % M, ja = fermé ? (jj - 1 + M) % M : Math.max(0, j - 1), jb = fermé ? (jj + 1) % M : Math.min(M, j + 1)
    const ti = v(P[ib][jj], P[ia][jj]), tj = v(P[i][jb], P[i][ja])
    let n = croix(tj, ti); let l = Math.hypot(n[0], n[1], n[2])
    if (l < 1e-9) n = [i === 0 ? -1 : 1, 0, 0], l = 1
    const c = centre(i), dir = [p[0] - c[0], p[1] - c[1], p[2] - c[2]]
    // orientation vers l'extérieur (test sur le centre de la section)
    if (l > 0 && n[0] * dir[0] + n[1] * dir[1] + n[2] * dir[2] < 0 && Math.hypot(dir[1], dir[2]) > 0.05) n = [-n[0], -n[1], -n[2]]
    nor[k] = n[0] / l; nor[k + 1] = n[1] / l; nor[k + 2] = n[2] / l
  }
  // une orientation globale cohérente : on compare la normale au sommet de la section médiane avec la sortie attendue
  const idx = []
  for (let i = 0; i < S - 1; i++) for (let j = 0; j < M; j++) {
    if (éteindre && éteindre(P, i, j)) continue
    const a = i * M1 + j, b = i * M1 + j + 1, c = (i + 1) * M1 + j + 1, d = (i + 1) * M1 + j
    idx.push(a, b, c, a, c, d)
  }
  // test de l'orientation du premier triangle
  if (idx.length) {
    const a = idx[0], b = idx[1], c = idx[2]
    const pa = [pos[a * 3], pos[a * 3 + 1], pos[a * 3 + 2]], pb = [pos[b * 3], pos[b * 3 + 1], pos[b * 3 + 2]], pc = [pos[c * 3], pos[c * 3 + 1], pos[c * 3 + 2]]
    const n = croix(v(pb, pa), v(pc, pa)), nv = [nor[a * 3], nor[a * 3 + 1], nor[a * 3 + 2]]
    if (n[0] * nv[0] + n[1] * nv[1] + n[2] * nv[2] < 0) for (let t = 0; t < idx.length; t += 3) { const tmp = idx[t + 1]; idx[t + 1] = idx[t + 2]; idx[t + 2] = tmp }
  }
  return { pos, nor, uv, idx }
}

function géométrie({ pos, nor, uv, idx }, couleurs = null) {
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2))
  if (couleurs) g.setAttribute('color', new THREE.BufferAttribute(couleurs, 3))
  g.setIndex(idx)
  g.computeBoundingSphere()
  return g
}

export function créerCarrosserie(def, détail = 'haut') {
  const S = sectionsCarrosserie(def), M = détail === 'haut' ? 150 : 44, xs = stationsX(def, détail)
  const P = xs.map(x => { const s = S(x), ring = rééchantillonner(contour(s, 240), M + 1); return ring.map(([z, y]) => [x, y, z]) })
  const centre = i => { const s = S(xs[i]); return [xs[i], s.yc, 0] }
  // trous : passages de roues (cercle autour de l'axe de la roue, sur les flancs)
  const éteindre = (Pg, i, j) => {
    const cx = (Pg[i][j][0] + Pg[i + 1][j + 1][0]) / 2, cy = (Pg[i][j][1] + Pg[i + 1][j + 1][1]) / 2, cz = (Pg[i][j][2] + Pg[i + 1][j + 1][2]) / 2
    if (Math.abs(cz) < 0.45) return false
    // le passage de roue n'entame pas le dessus du capot : seulement les cellules situées vers l'extérieur de la roue
    for (const r of def.roues) { const dx = cx - r.x, dy = cy - r.y; if (dx * dx + dy * dy < r.arche * r.arche && Math.sign(cz) === Math.sign(r.z) && Math.abs(cz) > Math.abs(r.z) - 0.3) return true }
    return false
  }
  const m = maillerGrille(P, centre, { éteindre })
  // bandes noires (bas de caisse, boucliers) par couleurs de sommets, avec un bord franc mais sans escalier
  const N = P.length * (M + 1), couleurs = new Float32Array(N * 3)
  for (let k = 0; k < N; k++) {
    const x = m.pos[k * 3], y = m.pos[k * 3 + 1]
    let noir = 1 - lisser(def.jupe.y, def.jupe.y + 0.035, y)
    for (const b of def.bandes || []) if (x > b.x0 && x < b.x1) noir = Math.max(noir, 1 - lisser(b.y, b.y + 0.035, y))
    const c = 1 - 0.93 * noir
    couleurs[k * 3] = couleurs[k * 3 + 1] = couleurs[k * 3 + 2] = c
  }
  // recherche d'un point sur le flanc droit par des profils analytiques
  const surfaceCôté = (x, y, côté = 1) => {
    const f = (xx, yy) => { const s = S(xx); const v = borner((yy - s.yc) / Math.max(1e-6, s.hh), -0.9999, 0.9999), n = v >= 0 ? s.nT : s.nB; return [xx, yy, côté * s.w * Math.pow(1 - Math.pow(Math.abs(v), n), 1 / n)] }
    const p = f(x, y), a = f(x + 0.02, y), b = f(x - 0.02, y), c = f(x, y + 0.02), d = f(x, y - 0.02)
    const t1 = [a[0] - b[0], a[1] - b[1], a[2] - b[2]], t2 = [c[0] - d[0], c[1] - d[1], c[2] - d[2]]
    let n = [t1[1] * t2[2] - t1[2] * t2[1], t1[2] * t2[0] - t1[0] * t2[2], t1[0] * t2[1] - t1[1] * t2[0]]; const l = Math.hypot(...n) || 1
    n = n.map(q => q / l); if (n[2] * côté < 0) n = n.map(q => -q)
    return { pos: p, nor: n }
  }
  return { géo: géométrie(m, couleurs), maillage: m, S, xs, P, surfaceCôté, M }
}

// ---------- habitacle (pare-brise, toit, vitres) ----------
export function créerHabitacle(def, détail = 'haut') {
  const c = def.cabine, M = détail === 'haut' ? 70 : 26, nC = c.exposant ?? 2.3
  const hr = profil(c.toit), lb = profil(c.larg), yB = c.ceinture
  const pas = détail === 'haut' ? 0.05 : 0.17, xs = [], x0 = Math.min(c.xA, c.xD), x1 = Math.max(c.xA, c.xD)       // de l'arrière vers l'avant
  for (let x = x0; x < x1 - 1e-6;) { xs.push(x); const bout = Math.min(x - x0, x1 - x); x += Math.max(0.012, Math.min(pas, bout * 0.25 + 0.012)) }
  xs.push(x1)
  const P = xs.map(x => {
    const h = hr(x), w = lb(x), pts = []
    for (let k = 0; k <= 160; k++) { const th = (Math.PI * k) / 160, cs = Math.cos(th), sn = Math.sin(th); pts.push([w * sgn(cs) * Math.pow(Math.abs(cs), 2 / nC), yB + h * Math.pow(Math.abs(sn), 2 / nC)]) }
    return rééchantillonner(pts, M + 1).map(([z, y]) => [x, y, z])
  })
  const centre = i => [xs[i], yB, 0]
  // classification des quadrilatères : vitres (pare-brise, lunette, côtés) ou peinture (toit, montants)
  const estVitre = (Pg, i, j) => {
    const a = Pg[i][j], b = Pg[i + 1][j + 1], x = (a[0] + b[0]) / 2, y = (a[1] + b[1]) / 2, z = Math.abs((a[2] + b[2]) / 2)
    const h = hr(x), w = lb(x); if (h < 0.012) return false
    const phi = (y - yB) / h, lam = z / w
    if (x > c.xB + 0.03 && lam < 0.84 && phi > 0.04) return true                     // pare-brise (x croît vers l'avant)
    if (x < c.xC - 0.03 && lam < 0.82 && phi > 0.04) return true                     // lunette arrière
    if (x <= c.latérales[0] && x >= c.latérales[1] && lam > 0.8 && phi > 0.05 && phi < 0.82) { for (const p of c.piliers || []) if (Math.abs(x - p[0]) < p[1] / 2) return false; return true }   // vitres latérales
    return false
  }
  const peinture = maillerGrille(P, centre, { éteindre: (Pg, i, j) => estVitre(Pg, i, j) })
  const verre = maillerGrille(P, centre, { éteindre: (Pg, i, j) => !estVitre(Pg, i, j) })
  // le verre est légèrement en retrait (6 mm) de la peinture : joint sombre autour de chaque vitre
  for (let k = 0; k < verre.pos.length; k += 3) { verre.pos[k] -= verre.nor[k] * 0.006; verre.pos[k + 1] -= verre.nor[k + 1] * 0.006; verre.pos[k + 2] -= verre.nor[k + 2] * 0.006 }
  return { peinture: géométrie(peinture), verre: géométrie(verre), P, xs, hauteurToit: hr, largeurBase: lb }
}
