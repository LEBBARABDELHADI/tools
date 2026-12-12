// Circuit du jeu de course : un tracé fermé défini par quelques points de contrôle (spline 3D), échantillonné tous les ~2 m.
// Module pur (aucun DOM) : il sert à la physique, à l'IA, au rendu 3D, à la carte et aux tests.
//
// Repère : x vers l'est, z vers le sud (comme une carte vue de dessus), y vers le haut.
// Cap ψ (radians) : convention mathématique vue de dessus, positif vers la gauche : avant = (cos ψ, −sin ψ) en (x, z), gauche = (−sin ψ, −cos ψ).
// Distance curviligne s : en mètres, mesurée à plat le long de l'axe, de 0 (ligne de départ) à `longueur`.
// Latéral d : distance signée à l'axe, positive vers la gauche dans le sens de la course.

export const RAD = Math.PI / 180
const TAU = Math.PI * 2

export const SURFACES = {
  asphalte: { nom: 'asphalte', adhérence: 1, roulement: 0 },
  vibreur: { nom: 'vibreur', adhérence: 0.9, roulement: 0.012 },
  herbe: { nom: 'herbe', adhérence: 0.5, roulement: 0.06 },
  gravier: { nom: 'gravier', adhérence: 0.4, roulement: 0.12 },
}
export const LARGEUR_VIBREUR = 1.3        // bande rouge et blanche au bord de la piste, dans les virages
export const LARGEUR_GRAVIER = 9          // bac à gravier à l'extérieur des virages serrés
export const DISTANCE_MUR = 14            // distance du bord de la piste à la glissière

export const CIRCUIT = {
  id: 'cimes',
  nom: 'Circuit des Cimes',
  échelle: 1.2,        // les coordonnées et altitudes ci-dessous sont multipliées par ce facteur (largeurs et dévers inchangés)
  // [x, z, altitude, largeur de la piste (m), dévers (°, positif : relevé pour un virage à gauche, négatif : pour un virage à droite)]
  points: [
    [-150, 300, 0, 14, 0],       // 0   ligne de départ, cap à l'est
    [30, 300, 0, 14, 0],
    [200, 300, -2, 14, 0],
    [292, 296, -4, 14, 0],       //     fin de la ligne droite : gros freinage
    [352, 270, -6, 13, 2],       // 4   virage 1, à gauche
    [388, 214, -8, 12, 4],
    [396, 138, -8, 12, 3],
    [386, 60, -6, 13, 0],        // 7   montée vers la chicane
    [354, -10, -4, 12, 0],       // 8   chicane : gauche
    [363, -91, 0, 11, -3],       //     droite
    [317, -158, 4, 11, 3],       //     gauche
    [312, -236, 8, 13, 5],       // 11  grande courbe relevée à gauche
    [232, -302, 12, 13, 5],
    [128, -332, 14, 13, 5],
    [18, -326, 14, 13, 3],       // 14  sommet de la côte
    [-92, -300, 12, 13, 0],
    [-192, -268, 8, 13, 0],      //     descente vers l'épingle
    [-272, -216, 5, 12, 3],      // 17  virage à gauche
    [-302, -138, 3, 12, 3],
    [-304, -48, 2, 12, 0],
    [-276, 14, 0, 11, 3],        // 20  entrée dans l'infield
    [-200, 30, -2, 11, 0],
    [-112, 14, -4, 11, 0],
    [-30, 4, -5, 11, -4],        // 23  épingle à droite
    [12, 52, -5, 11, -5],
    [-22, 104, -4, 11, -4],
    [-96, 124, -2, 11, 0],
    [-182, 144, 0, 12, 3],       // 27  retour vers la ligne droite
    [-234, 196, 0, 12, 3],
    [-240, 254, 0, 13, 2],
    [-214, 292, 0, 14, 0],
  ],
}

// Spline de Catmull-Rom centripète (évite boucles et pointes quand les points sont inégalement espacés)
function crCentripète(p0, p1, p2, p3, u) {
  const d = (a, b) => Math.max(1e-4, Math.pow(Math.hypot(b[0] - a[0], b[1] - a[1]), 0.5))
  const t0 = 0, t1 = t0 + d(p0, p1), t2 = t1 + d(p1, p2), t3 = t2 + d(p2, p3), t = t1 + (t2 - t1) * u
  const mél = (a, b, ta, tb) => { const k = (t - ta) / (tb - ta); return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k] }
  const A1 = mél(p0, p1, t0, t1), A2 = mél(p1, p2, t1, t2), A3 = mél(p2, p3, t2, t3)
  const B1 = mél(A1, A2, t0, t2), B2 = mél(A2, A3, t1, t3)
  return mél(B1, B2, t1, t2)
}
const lisse = u => u * u * (3 - 2 * u)
const modulo = (a, n) => ((a % n) + n) % n
const normaliserAngle = a => { a = (a + Math.PI) % TAU; if (a < 0) a += TAU; return a - Math.PI }

// Construit la piste à partir d'une définition. pas : distance entre deux échantillons (m).
export function créerPiste(définition = CIRCUIT, { pas = 2 } = {}) {
  const e = définition.échelle || 1, pts = définition.points.map(([x, z, y, l, d]) => [x * e, z * e, y * e, l, d]), m = pts.length, SOUS = 64
  // 1. échantillonnage dense de la spline (x, z, y) et des grandeurs scalaires (largeur, dévers) lissées entre points de contrôle
  const dens = [] // [x, z, y, largeur, dévers]
  for (let k = 0; k < m; k++) {
    const p0 = pts[modulo(k - 1, m)], p1 = pts[k], p2 = pts[(k + 1) % m], p3 = pts[(k + 2) % m]
    const a = [p0[0], p0[1], p0[2]], b = [p1[0], p1[1], p1[2]], c = [p2[0], p2[1], p2[2]], d = [p3[0], p3[1], p3[2]]
    for (let j = 0; j < SOUS; j++) {
      const u = j / SOUS, q = crCentripète(a, b, c, d, u), w = lisse(u)
      dens.push([q[0], q[1], q[2], p1[3] + (p2[3] - p1[3]) * w, p1[4] + (p2[4] - p1[4]) * w])
    }
  }
  const N = dens.length, cum = new Float64Array(N + 1)
  for (let i = 0; i < N; i++) { const a = dens[i], b = dens[(i + 1) % N]; cum[i + 1] = cum[i] + Math.hypot(b[0] - a[0], b[1] - a[1]) }
  const L0 = cum[N], n = Math.max(8, Math.round(L0 / pas)), ds = L0 / n
  // 2. rééchantillonnage régulier en abscisse curviligne
  const X = new Float64Array(n), Z = new Float64Array(n), Y = new Float64Array(n), LARG = new Float64Array(n), DEV = new Float64Array(n)
  for (let i = 0, k = 0; i < n; i++) {
    const s = i * ds
    while (k < N - 1 && cum[k + 1] < s) k++
    const f = (s - cum[k]) / Math.max(1e-9, cum[k + 1] - cum[k]), a = dens[k], b = dens[(k + 1) % N]
    X[i] = a[0] + (b[0] - a[0]) * f; Z[i] = a[1] + (b[1] - a[1]) * f; Y[i] = a[2] + (b[2] - a[2]) * f
    LARG[i] = (a[3] + (b[3] - a[3]) * f) / 2; DEV[i] = (a[4] + (b[4] - a[4]) * f) * RAD
  }
  // 3. direction, courbure, pente
  const TX = new Float64Array(n), TZ = new Float64Array(n), NX = new Float64Array(n), NZ = new Float64Array(n), CAP = new Float64Array(n), K = new Float64Array(n), PENTE = new Float64Array(n)
  for (let i = 0; i < n; i++) {
    const a = modulo(i - 1, n), b = (i + 1) % n, dx = X[b] - X[a], dz = Z[b] - Z[a], l = Math.hypot(dx, dz) || 1
    TX[i] = dx / l; TZ[i] = dz / l; NX[i] = TZ[i]; NZ[i] = -TX[i]; CAP[i] = Math.atan2(-TZ[i], TX[i]); PENTE[i] = (Y[b] - Y[a]) / l
  }
  const K0 = new Float64Array(n)
  for (let i = 0; i < n; i++) { const a = modulo(i - 1, n); K0[i] = normaliserAngle(CAP[i] - CAP[a]) / ds }       // positif : virage à gauche
  for (let i = 0; i < n; i++) K[i] = (K0[modulo(i - 1, n)] + 2 * K0[i] + K0[(i + 1) % n]) / 4
  // 4. vibreurs (à l'intérieur des virages, un peu avant et après) et bacs à gravier (à l'extérieur des virages serrés)
  const marge = Math.round(25 / ds), vibG = new Uint8Array(n), vibD = new Uint8Array(n), gravG = new Uint8Array(n), gravD = new Uint8Array(n)
  for (let i = 0; i < n; i++) {
    if (K[i] > 0.006) vibG[i] = 1; else if (K[i] < -0.006) vibD[i] = 1
    if (K[i] > 0.01) gravD[i] = 1; else if (K[i] < -0.01) gravG[i] = 1
  }
  const étendre = tab => { const sortie = tab.slice(); for (let i = 0; i < n; i++) if (tab[i]) for (let j = -marge; j <= marge; j++) sortie[modulo(i + j, n)] = 1; return sortie }
  const VIB_G = étendre(vibG), VIB_D = étendre(vibD), GRAV_G = étendre(gravG), GRAV_D = étendre(gravD)
  const L = n * ds

  // index spatial (cases de 40 m) pour retrouver vite les échantillons proches d'un point quelconque
  const CASE = 40, cases = new Map(), clé = (a, b) => a * 73856 + b * 19349 + 5e6
  for (let i = 0; i < n; i++) { const cx = Math.floor(X[i] / CASE), cz = Math.floor(Z[i] / CASE), c = clé(cx, cz); (cases.get(c) || cases.set(c, []).get(c)).push(i) }

  const piste = {
    définition, nom: définition.nom, n, pas: ds, longueur: L,
    X, Y, Z, TX, TZ, NX, NZ, CAP, K, PENTE, LARG, DEV, VIB_G, VIB_D, GRAV_G, GRAV_D,
    // ----- accès par abscisse (interpolation linéaire) -----
    à(s) {
      const f = modulo(s, L) / ds, i = Math.floor(f) % n, j = (i + 1) % n, t = f - Math.floor(f)
      const l = (A) => A[i] + (A[j] - A[i]) * t
      const tx = l(TX), tz = l(TZ), nn = Math.hypot(tx, tz) || 1
      return { i, t, s: modulo(s, L), x: l(X), y: l(Y), z: l(Z), tx: tx / nn, tz: tz / nn, nx: tz / nn, nz: -tx / nn, cap: CAP[i] + normaliserAngle(CAP[j] - CAP[i]) * t, k: l(K), hw: l(LARG), dev: l(DEV), pente: l(PENTE) }
    },
    // Point de la piste à la distance s, décalé latéralement de d (m) : { x, y, z } avec le dévers
    point(s, d = 0) {
      const p = this.à(s)
      return { x: p.x + p.nx * d, y: p.y - d * Math.tan(p.dev), z: p.z + p.nz * d, cap: p.cap }
    },
    // ----- projection d'un point (x, z) sur l'axe -----
    // hint : indice d'échantillon proche (recherche locale rapide) ; sans indice, recherche globale par l'index spatial.
    projeter(x, z, hint = -1) {
      let meilleur = -1, dmin = Infinity
      const essayer = i => { const dx = x - X[i], dz = z - Z[i], q = dx * dx + dz * dz; if (q < dmin) { dmin = q; meilleur = i } }
      if (hint >= 0) { for (let o = -30; o <= 30; o++) essayer(modulo(hint + o, n)) }
      if (meilleur < 0 || dmin > 900) {                                                  // pas d'indice, ou on s'est éloigné de plus de 30 m : recherche par cases
        const cx = Math.floor(x / CASE), cz = Math.floor(z / CASE)
        for (let r = 0; r <= 25; r++) {
          for (let a = cx - r; a <= cx + r; a++) for (let b = cz - r; b <= cz + r; b++) {
            if (Math.max(Math.abs(a - cx), Math.abs(b - cz)) !== r) continue
            const liste = cases.get(clé(a, b)); if (liste) for (const i of liste) essayer(i)
          }
          if (meilleur >= 0 && Math.sqrt(dmin) <= r * CASE) break                         // plus aucune case non visitée ne peut être plus proche
        }
        if (meilleur < 0) for (let i = 0; i < n; i++) essayer(i)
      }
      // affinage sur les deux segments voisins
      let i = meilleur, t = 0, meilleurD = Infinity
      for (const k of [modulo(meilleur - 1, n), meilleur]) {
        const k2 = (k + 1) % n, sx = X[k2] - X[k], sz = Z[k2] - Z[k], q = sx * sx + sz * sz || 1
        const u = Math.max(0, Math.min(1, ((x - X[k]) * sx + (z - Z[k]) * sz) / q)), qx = X[k] + sx * u, qz = Z[k] + sz * u, dd = (x - qx) ** 2 + (z - qz) ** 2
        if (dd < meilleurD) { meilleurD = dd; i = k; t = u }
      }
      const j = (i + 1) % n, tx = TX[i] + (TX[j] - TX[i]) * t, tz = TZ[i] + (TZ[j] - TZ[i]) * t, nn = Math.hypot(tx, tz) || 1
      const nx = tz / nn, nz = -tx / nn
      const qx = X[i] + (X[j] - X[i]) * t, qz = Z[i] + (Z[j] - Z[i]) * t
      const d = (x - qx) * nx + (z - qz) * nz
      const hw = LARG[i] + (LARG[j] - LARG[i]) * t, dev = DEV[i] + (DEV[j] - DEV[i]) * t
      const yc = Y[i] + (Y[j] - Y[i]) * t
      return { i, t, s: (i + t) * ds, d, hw, dev, y: yc, tx: tx / nn, tz: tz / nn, nx, nz, cap: CAP[i] + normaliserAngle(CAP[j] - CAP[i]) * t }
    },
    // Surface sous un point déjà projeté
    surface(p) {
      const ad = Math.abs(p.d), i = p.i
      if (ad <= p.hw) return 'asphalte'
      const gauche = p.d > 0, vib = gauche ? VIB_G[i] : VIB_D[i], grav = gauche ? GRAV_G[i] : GRAV_D[i]
      if (vib && ad <= p.hw + LARGEUR_VIBREUR) return 'vibreur'
      if (grav && ad <= p.hw + LARGEUR_VIBREUR + LARGEUR_GRAVIER) return 'gravier'
      return 'herbe'
    },
    // Altitude du sol sous (x, z) : celle de la route (avec le dévers), prolongée en palier de chaque côté
    altitude(x, z, hint = -1) {
      const p = this.projeter(x, z, hint), d = Math.max(-p.hw - 3, Math.min(p.hw + 3, p.d))
      return p.y - d * Math.tan(p.dev)
    },
    // Pente de la route en un point projeté : composantes du gradient d'altitude le long de la piste (dy/ds) et en travers (dy/dd)
    gradient(p) { return { longitudinal: PENTE[p.i], transversal: -Math.tan(p.dev) } },
    // Emplacement sur la grille de départ : rang 0 = pole position, deux colonnes décalées
    grille(rang) {
      const colonne = rang % 2, ligne = Math.floor(rang / 2), s = L - 7 - ligne * 9 - colonne * 4.5, d = (colonne ? -1 : 1) * 3.2
      const p = this.point(s, d)
      return { s, d, x: p.x, y: p.y, z: p.z, cap: p.cap }
    },
    // Voiture replacée sur la piste, au milieu, dans le bon sens
    replacer(s, d = 0) { const p = this.point(s, d); return { s, x: p.x, y: p.y, z: p.z, cap: p.cap } },
  }
  return piste
}

// ---------- ligne de course : trajectoire de courbure minimale ----------
// On cherche les décalages latéraux qui minimisent la somme des carrés de la dérivée seconde de la trajectoire (donc de sa courbure), sans sortir
// de la largeur utile : c'est le tracé extérieur - corde - extérieur des pilotes. Résolution d'un système linéaire (Cholesky) sur un échantillonnage
// grossier, avec des pénalités sur les nœuds qui touchent le bord (méthode des contraintes actives par itérations).
export function ligneDeCourse(piste, { marge = 2.2, pas = 10 } = {}) {
  const { n, X, Z, NX, NZ, LARG, longueur } = piste
  const m = Math.max(16, Math.round(longueur / pas)), g = n / m
  const px = new Float64Array(m), pz = new Float64Array(m), nx = new Float64Array(m), nz = new Float64Array(m), lim = new Float64Array(m)
  for (let k = 0; k < m; k++) { const i = Math.floor(k * g) % n; px[k] = X[i]; pz[k] = Z[i]; nx[k] = NX[i]; nz[k] = NZ[i]; lim[k] = Math.max(0, LARG[i] - marge) }
  // système H e = rhs
  const H = new Float64Array(m * m), rhs = new Float64Array(m)
  const base = new Float64Array(m * m), rhsBase = new Float64Array(m)
  for (let k = 0; k < m; k++) {
    const ia = (k - 1 + m) % m, ib = (k + 1) % m
    const ax = px[ia] - 2 * px[k] + px[ib], az = pz[ia] - 2 * pz[k] + pz[ib]
    const idx = [ia, k, ib], co = [[nx[ia], nz[ia]], [-2 * nx[k], -2 * nz[k]], [nx[ib], nz[ib]]]
    for (let p = 0; p < 3; p++) {
      rhsBase[idx[p]] -= co[p][0] * ax + co[p][1] * az
      for (let q = 0; q < 3; q++) base[idx[p] * m + idx[q]] += co[p][0] * co[q][0] + co[p][1] * co[q][1]
    }
  }
  const e = new Float64Array(m), actif = new Float64Array(m), cible = new Float64Array(m), L = new Float64Array(m * m), y = new Float64Array(m)
  const résoudre = () => {
    H.set(base); rhs.set(rhsBase)
    for (let k = 0; k < m; k++) { H[k * m + k] += 1e-3; if (actif[k]) { H[k * m + k] += 1e5; rhs[k] += 1e5 * cible[k] } }
    // Cholesky H = L Lᵀ
    for (let i = 0; i < m; i++) for (let j = 0; j <= i; j++) {
      let somme = H[i * m + j]; for (let k = 0; k < j; k++) somme -= L[i * m + k] * L[j * m + k]
      if (i === j) L[i * m + i] = Math.sqrt(Math.max(somme, 1e-12)); else L[i * m + j] = somme / L[j * m + j]
    }
    for (let i = 0; i < m; i++) { let somme = rhs[i]; for (let k = 0; k < i; k++) somme -= L[i * m + k] * y[k]; y[i] = somme / L[i * m + i] }
    for (let i = m - 1; i >= 0; i--) { let somme = y[i]; for (let k = i + 1; k < m; k++) somme -= L[k * m + i] * e[k]; e[i] = somme / L[i * m + i] }
  }
  for (let it = 0; it < 14; it++) {
    résoudre()
    let nouveaux = 0
    for (let k = 0; k < m; k++) if (!actif[k] && Math.abs(e[k]) > lim[k] + 0.01) { actif[k] = 1; cible[k] = Math.sign(e[k]) * lim[k]; nouveaux++ }
    if (!nouveaux) break
  }
  // interpolation sur l'échantillonnage fin, puis léger lissage et bornes
  const dec = new Float64Array(n)
  for (let i = 0; i < n; i++) {
    const f = i / g, k = Math.floor(f) % m, k2 = (k + 1) % m, u = f - Math.floor(f), w = u * u * (3 - 2 * u)
    dec[i] = e[k] + (e[k2] - e[k]) * w
  }
  const sortie = new Float64Array(n)
  for (let i = 0; i < n; i++) { let somme = 0; for (let j = -4; j <= 4; j++) somme += dec[modulo(i + j, n)]; const lm = Math.max(0, LARG[i] - marge); sortie[i] = Math.max(-lm, Math.min(lm, somme / 9)) }
  return sortie
}

// Courbure signée (positive : à gauche) d'une trajectoire donnée par ses décalages latéraux
export function courbureTrajectoire(piste, dec) {
  const { n, X, Z, NX, NZ, pas } = piste, qx = new Float64Array(n), qz = new Float64Array(n), k = new Float64Array(n)
  for (let i = 0; i < n; i++) { qx[i] = X[i] + NX[i] * dec[i]; qz[i] = Z[i] + NZ[i] * dec[i] }
  for (let i = 0; i < n; i++) {
    const a = modulo(i - 1, n), b = (i + 1) % n
    const c1 = Math.atan2(-(qz[i] - qz[a]), qx[i] - qx[a]), c2 = Math.atan2(-(qz[b] - qz[i]), qx[b] - qx[i])
    k[i] = normaliserAngle(c2 - c1) / pas
  }
  const lissé = new Float64Array(n)
  for (let i = 0; i < n; i++) lissé[i] = (k[modulo(i - 1, n)] + 2 * k[i] + k[(i + 1) % n]) / 4
  return lissé
}

export { modulo, normaliserAngle }
