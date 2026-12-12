// Gestion d'une course : départ (feux), voitures du joueur et de l'ordinateur, collisions, tours, temps, classement.
// Module pur et déterministe : un pas fixe de 1/120 s, aucune dépendance au navigateur.
import { PAS_PHYSIQUE, avancer, nouvelleVoiture, placer, impulsion, vitesseMonde } from './voiture.js'
import { SURFACES, DISTANCE_MUR, ligneDeCourse, normaliserAngle } from './piste.js'
import { créerPilote, NIVEAUX_IA } from './ia.js'

const borner = (x, a, b) => (x < a ? a : x > b ? b : x)
export const DURÉE_FEUX = 6        // 5 feux rouges allumés un par un (1 s chacun) puis extinction = départ

// Géométrie d'une voiture dans le plan : centre, avant, gauche, demi-longueur, demi-largeur
const géo = c => { const f = [Math.cos(c.cap), -Math.sin(c.cap)], l = [-Math.sin(c.cap), -Math.cos(c.cap)]; return { x: c.x, z: c.z, f, l, hl: c.spec.longueur * 0.48, hw: c.spec.largeur * 0.5 } }
const coins = g => [[1, 1], [1, -1], [-1, -1], [-1, 1]].map(([a, b]) => [g.x + g.f[0] * g.hl * a + g.l[0] * g.hw * b, g.z + g.f[1] * g.hl * a + g.l[1] * g.hw * b])
const dedans = (g, px, pz, tol = 0.05) => { const dx = px - g.x, dz = pz - g.z; return Math.abs(dx * g.f[0] + dz * g.f[1]) <= g.hl + tol && Math.abs(dx * g.l[0] + dz * g.l[1]) <= g.hw + tol }
// vitesse monde du point (px, pz) d'une voiture
function vitessePoint(c, px, pz) {
  const w = vitesseMonde(c), rx = px - c.x, rz = pz - c.z
  return [w.x + c.r * rz, w.z - c.r * rx]
}

export function créerCourse({ piste, ligne = null, participants, tours = 3, difficulté = 'normal', aides = { abs: true, antipatinage: true, stabilité: true }, graine = 1, rangJoueur = null, élastique = 0.04 }) {
  const L = piste.longueur, lig = ligne || ligneDeCourse(piste)
  let alea = graine >>> 0 || 1; const rnd = () => { alea = (Math.imul(alea, 1664525) + 1013904223) >>> 0; return alea / 4294967296 }
  // ordre sur la grille : l'ordinateur dans un ordre tiré au sort, le joueur au rang demandé (par défaut le dernier)
  const ordre = participants.slice(); const ia = ordre.filter(p => !p.humain), hum = ordre.filter(p => p.humain)
  for (let i = ia.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [ia[i], ia[j]] = [ia[j], ia[i]] }
  const grille = ia.slice(); for (const h of hum) grille.splice(rangJoueur === null ? grille.length : Math.min(grille.length, rangJoueur), 0, h)
  const niveau = NIVEAUX_IA[difficulté] ?? NIVEAUX_IA.normal
  const pilotes = grille.map((def, rang) => {
    const g = piste.grille(rang), c = nouvelleVoiture(def.spec, { x: g.x, y: g.y, z: g.z, cap: g.cap })
    const p = piste.projeter(g.x, g.z)
    const q = {
      id: def.id ?? `v${rang}`, nom: def.nom || def.spec.nom, humain: !!def.humain, spec: def.spec, couleur: def.couleur, rang0: rang, voiture: c, pilote: null, auto: false,
      p, sPrec: p.s, dist: p.s - L, tourK: -1, débutTour: null, tours: [], meilleur: Infinity, dernierTour: null, arrivé: false, tempsArrivée: null, position: rang + 1,
      immobile: 0, contreSens: 0, replacé: 0, graceRemise: 0, ctx: { adhAV: 1, adhAR: 1, roul: 0, penteAvant: 0, penteGauche: 0, aides },
    }
    if (!q.humain) {
      q.pilote = créerPilote(piste, lig, def.spec, { niveau: def.niveau ?? niveau, graine: Math.floor(rnd() * 1e9) })
    }
    return q
  })
  const course = { piste, ligne: lig, L, tours, difficulté, pilotes, phase: 'grille', t: 0, tCourse: 0, feux: 0, événements: [], élastique, classement: pilotes.slice(), joueur: pilotes.find(q => q.humain) || null, fini: false, aides }
  return course
}

// Projette les quatre roues pour connaître la surface (adhérence) et la pente sous la voiture
function majContexte(course, q) {
  const { piste } = course, c = q.voiture, s = c.spec, a = s.empattement * (1 - s.répAvant), b = s.empattement * s.répAvant
  const co = Math.cos(c.cap), si = Math.sin(c.cap), fx = co, fz = -si, lx = -si, lz = -co, demi = s.voie / 2
  const roue = (long, lat) => { const x = c.x + fx * long + lx * lat, z = c.z + fz * long + lz * lat, p = piste.projeter(x, z, q.p.i); return SURFACES[piste.surface(p)] }
  const AVG = roue(a, demi), AVD = roue(a, -demi), ARG = roue(-b, demi), ARD = roue(-b, -demi)
  q.ctx.adhAV = (AVG.adhérence + AVD.adhérence) / 2; q.ctx.adhAR = (ARG.adhérence + ARD.adhérence) / 2
  q.ctx.roul = Math.max(AVG.roulement, AVD.roulement, ARG.roulement, ARD.roulement)
  c.surface = AVG.nom === ARD.nom ? AVG.nom : (AVG.roulement > ARD.roulement ? AVG.nom : ARD.nom)
  // pente : gradient de l'altitude (le long de la piste et en travers), projeté sur les axes de la voiture
  const p = q.p, gl = piste.PENTE[p.i], gt = -Math.tan(p.dev)
  const gx = gl * p.tx + gt * p.nx, gz = gl * p.tz + gt * p.nz
  q.ctx.penteAvant = gx * fx + gz * fz; q.ctx.penteGauche = gx * lx + gz * lz
}

// Collision entre deux voitures (rectangles orientés, théorème de l'axe séparateur) + impulsion
function collisionVoitures(course, A, B) {
  const a = A.voiture, b = B.voiture
  if (Math.hypot(a.x - b.x, a.z - b.z) > 6.5) return
  const ga = géo(a), gb = géo(b), axes = [ga.f, ga.l, gb.f, gb.l]
  let prof = Infinity, axe = null
  for (const ax of axes) {
    const ra = Math.abs(ga.f[0] * ax[0] + ga.f[1] * ax[1]) * ga.hl + Math.abs(ga.l[0] * ax[0] + ga.l[1] * ax[1]) * ga.hw
    const rb = Math.abs(gb.f[0] * ax[0] + gb.f[1] * ax[1]) * gb.hl + Math.abs(gb.l[0] * ax[0] + gb.l[1] * ax[1]) * gb.hw
    const d = (gb.x - ga.x) * ax[0] + (gb.z - ga.z) * ax[1], rec = ra + rb - Math.abs(d)
    if (rec <= 0) return
    if (rec < prof) { prof = rec; axe = d >= 0 ? [ax[0], ax[1]] : [-ax[0], -ax[1]] }          // normale orientée de A vers B
  }
  // point de contact : moyenne des coins de l'une dans l'autre
  const pts = []
  for (const [x, z] of coins(ga)) if (dedans(gb, x, z, 0.1)) pts.push([x, z])
  for (const [x, z] of coins(gb)) if (dedans(ga, x, z, 0.1)) pts.push([x, z])
  const px = pts.length ? pts.reduce((s, p) => s + p[0], 0) / pts.length : (ga.x + gb.x) / 2, pz = pts.length ? pts.reduce((s, p) => s + p[1], 0) / pts.length : (ga.z + gb.z) / 2
  const [nx, nz] = axe, mA = a.spec.masse, mB = b.spec.masse, IA = mA * a.spec.rayonGiration ** 2, IB = mB * b.spec.rayonGiration ** 2
  const va = vitessePoint(a, px, pz), vb = vitessePoint(b, px, pz), vn = (vb[0] - va[0]) * nx + (vb[1] - va[1]) * nz
  if (vn < 0) {
    const raX = px - a.x, raZ = pz - a.z, rbX = px - b.x, rbZ = pz - b.z
    const ca = raX * nz - raZ * nx, cb = rbX * nz - rbZ * nx
    const J = (-(1 + 0.16) * vn) / (1 / mA + 1 / mB + (ca * ca) / IA + (cb * cb) / IB)
    impulsion(a, px, pz, -nx, -nz, J); impulsion(b, px, pz, nx, nz, J)
    course.événements.push({ type: 'impact', id: A.id, avec: B.id, force: Math.min(1, J / 9000), x: px, z: pz })
  }
  // séparation (au prorata des masses)
  const wa = mB / (mA + mB), wb = mA / (mA + mB), dep = prof + 0.01
  a.x -= nx * dep * wa; a.z -= nz * dep * wa; b.x += nx * dep * wb; b.z += nz * dep * wb
}

// Collision d'une voiture avec les glissières : chaque coin qui dépasse est repoussé et rebondit
function collisionMurs(course, q) {
  const { piste } = course, c = q.voiture, g = géo(c), m = c.spec.masse, I = m * c.spec.rayonGiration ** 2
  for (const [x, z] of coins(g)) {
    const p = piste.projeter(x, z, q.p.i), limite = p.hw + DISTANCE_MUR - 0.3, ad = Math.abs(p.d)
    if (ad <= limite) continue
    const sg = p.d > 0 ? -1 : 1, nx = sg * p.nx, nz = sg * p.nz, prof = ad - limite
    const v = vitessePoint(c, x, z), vn = v[0] * nx + v[1] * nz
    if (vn < 0) {
      const rx = x - c.x, rz = z - c.z, cr = rx * nz - rz * nx
      const J = (-(1 + 0.22) * vn) / (1 / m + (cr * cr) / I)
      impulsion(c, x, z, nx, nz, J); c.u *= 0.985
      course.événements.push({ type: 'impact', id: q.id, avec: 'mur', force: Math.min(1, J / 9000), x, z })
    }
    c.x += nx * prof; c.z += nz * prof
  }
}

function majProgression(course, q) {
  const { piste, L } = course, c = q.voiture
  const p = piste.projeter(c.x, c.z, q.p.i)
  let ds = p.s - q.sPrec; if (ds > L / 2) ds -= L; else if (ds < -L / 2) ds += L
  q.dist += ds; q.sPrec = p.s; q.p = p
  c.y = p.y - borner(p.d, -p.hw - 3, p.hw + 3) * Math.tan(p.dev)
  const k = Math.floor(q.dist / L)
  if (k > q.tourK) {
    for (let j = q.tourK + 1; j <= k; j++) {
      const tc = course.tCourse - (q.dist - j * L) / Math.max(1, c.u)
      if (j === 0) q.débutTour = tc
      else if (j >= 1) {
        const durée = tc - q.débutTour; q.tours.push(durée); q.dernierTour = durée; q.débutTour = tc
        if (durée < q.meilleur) q.meilleur = durée
        course.événements.push({ type: 'tour', id: q.id, tour: j, durée, meilleur: durée <= q.meilleur })
        if (j >= course.tours && !q.arrivé) { q.arrivé = true; q.tempsArrivée = tc; course.événements.push({ type: 'arrivée', id: q.id, temps: tc }) }
      }
    }
  }
  q.tourK = k
}

function replacer(course, q, motif) {
  const { piste } = course, c = q.voiture, p = q.p
  const r = piste.replacer(p.s, 0); placer(c, { x: r.x, y: r.y, z: r.z, cap: r.cap }, 0)
  q.p = piste.projeter(c.x, c.z, p.i); q.sPrec = q.p.s; q.immobile = 0; q.graceRemise = 2; q.replacé++
  if (q.pilote) { q.pilote.décalage = 0; q.pilote.cible = 0 }
  course.événements.push({ type: 'replacé', id: q.id, motif })
}

// Avance la course d'un pas physique. entrée : commandes du joueur { volant, gaz, frein, freinMain, replacer }
export function avancerCourse(course, entrée = {}, dt = PAS_PHYSIQUE) {
  const { piste, pilotes } = course
  course.t += dt
  if (course.phase === 'grille') {
    const t = course.t; const feux = Math.min(5, Math.floor(t))
    if (feux !== course.feux) { course.feux = feux; if (feux > 0) course.événements.push({ type: 'feu', n: feux }) }
    if (t >= DURÉE_FEUX) { course.phase = 'course'; course.tCourse = 0; course.feux = 0; course.événements.push({ type: 'départ' }) }
  } else course.tCourse += dt
  const enCourse = course.phase !== 'grille'
  const hum = course.joueur

  // --- voisins pour l'IA (devant / derrière, décalage latéral) ---
  for (const q of pilotes) {
    let cmd
    const c = q.voiture
    if (!enCourse) cmd = { gaz: q.humain ? entrée.gaz || 0 : 0, frein: 1, volant: 0, freinMain: 1, sansArrière: true }
    else if (q.humain && !q.auto) {
      cmd = { volant: entrée.volant || 0, gaz: entrée.gaz || 0, frein: entrée.frein || 0, freinMain: entrée.freinMain || 0 }
      if (entrée.replacer && q.graceRemise <= 0) replacer(course, q, 'demande')
    } else {
      const voisins = []
      for (const o of pilotes) {
        if (o === q) continue
        let ds = o.dist - q.dist; if (Math.abs(ds) > 45) continue
        voisins.push({ ds, rel: o.p.d - q.p.d, u: Math.max(0, o.voiture.u) })
      }
      let facteur = 1
      if (hum && !hum.arrivé && course.élastique > 0) {
        const delta = q.dist - hum.dist
        if (delta > 120) facteur = 1 - course.élastique * borner((delta - 120) / 200, 0, 1)
        else if (delta < -60) facteur = 1 + course.élastique * borner((-delta - 60) / 200, 0, 1)
      }
      cmd = q.pilote.commandes(c, q.p, voisins, facteur); cmd.sansArrière = true
    }
    majContexte(course, q)
    avancer(c, cmd, q.ctx, dt)
    if (q.graceRemise > 0) q.graceRemise -= dt
  }
  // --- collisions ---
  for (let i = 0; i < pilotes.length; i++) for (let j = i + 1; j < pilotes.length; j++) collisionVoitures(course, pilotes[i], pilotes[j])
  for (const q of pilotes) collisionMurs(course, q)
  // --- progression, tours, remise en piste ---
  for (const q of pilotes) {
    majProgression(course, q)
    const c = q.voiture
    if (enCourse && !q.arrivé) {
      q.immobile = Math.abs(c.u) < 1.2 ? q.immobile + dt : 0
      const sens = normaliserAngle(c.cap - q.p.cap)
      q.contreSens = Math.abs(sens) > 2.0 && Math.abs(c.u) > 4 ? q.contreSens + dt : 0
      const bloquéAuMur = Math.abs(q.p.d) > q.p.hw + DISTANCE_MUR - 1.2 && Math.abs(c.u) < 3
      if ((q.immobile > 5 || (q.contreSens > 4 && !q.humain) || (bloquéAuMur && q.immobile > 2.5)) && q.graceRemise <= 0) replacer(course, q, q.immobile > 5 ? 'immobile' : 'contresens')
    }
  }
  // --- classement ---
  const ordre = pilotes.slice().sort((a, b) => (a.arrivé && b.arrivé ? a.tempsArrivée - b.tempsArrivée : a.arrivé ? -1 : b.arrivé ? 1 : b.dist - a.dist))
  ordre.forEach((q, i) => { q.position = i + 1 })
  course.classement = ordre
  // --- fin de course : le joueur a franchi la ligne (ou, sans joueur, tout le monde) ; ensuite sa voiture passe en pilotage automatique ---
  if (hum && hum.arrivé && !hum.auto) {
    hum.auto = true
    hum.pilote = créerPilote(piste, course.ligne, hum.spec, { niveau: NIVEAUX_IA.facile, graine: 7 }); hum.pilote.cible = 0
  }
  if (!course.fini && enCourse && (hum ? hum.arrivé : pilotes.every(q => q.arrivé))) { course.fini = true; course.phase = 'fini'; course.événements.push({ type: 'fin' }) }
  return course
}

// Résultats finaux : tableau trié avec le temps, l'écart au vainqueur, le meilleur tour (les voitures non arrivées sont classées à la distance)
export function résultats(course) {
  const premier = course.classement.find(q => q.arrivé)
  return course.classement.map(q => ({
    id: q.id, nom: q.nom, humain: q.humain, position: q.position, arrivé: q.arrivé, temps: q.tempsArrivée, écart: q.arrivé && premier ? q.tempsArrivée - premier.tempsArrivée : null,
    meilleur: Number.isFinite(q.meilleur) ? q.meilleur : null, tours: q.tours.slice(), distance: q.dist, voiture: q.spec.nom, couleur: q.couleur,
  }))
}
export const formaterTemps = t => {
  if (t === null || t === undefined || !Number.isFinite(t)) return '–:––.–––'
  const m = Math.floor(t / 60), s = t - m * 60
  return `${m}:${s < 10 ? '0' : ''}${s.toFixed(3)}`
}
