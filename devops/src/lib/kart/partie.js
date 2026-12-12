// Une course de kart : départ (3 feux rouges puis vert), tours, fruits, boîtes à objets, plaques turbo, tremplins, adversaires, classement.
// Objets : fusée à tête chercheuse, bombe roulante, caisse piégée (posée sur la tête de celui qui la touche), fiole, bouclier, turbo, horloge, masque,
// comète (vise le premier, où qu'il soit). Des caisses TNT et Nitro sont aussi posées sur la piste : on les évite, ou on saute pour se les enlever.
// Avec 10 fruits, les objets sont « boostés » (plus puissants).
import { PAS, nouveauKart, avancerKart, toucher, persoPar, ajouterTurbo, sauter, FENÊTRE } from './kart.js'
import { normaliserAngle } from '../course/piste.js'

export const DURÉE_FEUX = 4
export const POINTS = [10, 8, 6, 5, 4, 3, 2, 1]
export const OBJETS = ['fusée', 'bombe', 'tnt', 'fiole', 'bouclier', 'turbo', 'horloge', 'masque', 'comète']
const borner = (x, a, b) => (x < a ? a : x > b ? b : x)
// niveau des adversaires : vitesse, adresse (tapes turbo, réflexes) et goût pour les objets
export const NIVEAUX = { facile: { vitesse: 0.9, adresse: 0.25, objets: 0.5 }, normal: { vitesse: 0.96, adresse: 0.55, objets: 0.8 }, difficile: { vitesse: 1.0, adresse: 0.85, objets: 1 } }
// poids de tirage des objets selon le rang (premier quart … dernier quart) : les derniers reçoivent les meilleurs objets
const POIDS = { fusée: [1, 3, 4, 4], bombe: [3, 3, 2, 1], tnt: [4, 3, 2, 1], fiole: [4, 3, 2, 1], bouclier: [3, 2, 2, 1], turbo: [2, 3, 3, 3], horloge: [0, 0, 1, 2], masque: [0, 0, 1, 2], comète: [0, 0, 1, 3] }
const ROULETTE = 0.9                     // durée pendant laquelle l'objet « tourne » avant d'être utilisable

export function créerPartie({ circuit, participants, tours = 3, difficulté = 'normal', graine = 1, rangJoueur = null, objets = true }) {
  const { piste, L } = circuit
  let a = graine >>> 0 || 1; const rnd = () => { a = (Math.imul(a, 1664525) + 1013904223) >>> 0; return a / 4294967296 }
  const ordre = participants.filter(p => !p.humain), hum = participants.filter(p => p.humain)
  for (let i = ordre.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [ordre[i], ordre[j]] = [ordre[j], ordre[i]] }
  for (const h of hum) ordre.splice(rangJoueur === null ? ordre.length : Math.min(ordre.length, rangJoueur), 0, h)
  const niv = NIVEAUX[difficulté] || NIVEAUX.normal
  const karts = ordre.map((def, rang) => {
    const g = piste.grille(rang), k = nouveauKart(persoPar(def.perso), { x: g.x, y: g.y, z: g.z, cap: g.cap })
    Object.assign(k, { id: def.id, nom: def.nom, humain: !!def.humain, boss: !!def.boss, rang0: rang, p: piste.projeter(g.x, g.z), tours: [], arrivé: false, tempsArrivée: null, meilleur: Infinity, débutTour: null, position: rang + 1, gazDepuis: 0, auto: false, roulette: 0 })
    k.sPrec = k.p.s; k.dist = k.p.s - L; k.cr = -1
    k.ia = k.humain ? null : { off: (rnd() - 0.5) * 10, phase: rnd() * 6, délai: 0, vitesse: (def.boss ? 1.02 : niv.vitesse) * (0.985 + rnd() * 0.03), adresse: def.boss ? 0.95 : niv.adresse, prochainSaut: 0, piège: 3 + rnd() * 3 }
    return k
  })
  return {
    circuit, piste, L, tours, difficulté, niv, karts, joueur: karts.find(k => k.humain) || null, phase: 'grille', t: 0, tCourse: 0, feux: 0, événements: [], fini: false, rnd, objets,
    boîtes: circuit.boîtes.map(b => ({ ...b, retour: objets ? 0 : 1e9 })), fruits: circuit.fruits.map(f => ({ ...f, retour: 0 })), turbos: circuit.turbos, tremplins: circuit.tremplins || [], projectiles: [], pièges: objets ? (circuit.caisses || []).map(c => ({ type: c.type, x: c.x, y: c.y, z: c.z, id: 'piste', armé: 0, fixe: true })) : [], retours: [], classement: karts.slice(),
  }
}

const dsBoucle = (L, s1, s0) => { let d = s1 - s0; if (d < -L / 2) d += L; if (d > L / 2) d -= L; return d }
const boosté = k => k.fruits >= 10

function tirerObjet(P, k) {
  if (k.boss) return P.rnd() < 0.5 ? 'tnt' : 'fiole'
  const rang = P.classement.indexOf(k), tier = Math.min(3, Math.floor((rang / Math.max(1, P.karts.length)) * 4))
  let total = 0; for (const o in POIDS) total += POIDS[o][tier]
  let r = P.rnd() * total; for (const o in POIDS) { r -= POIDS[o][tier]; if (r <= 0) return o }
  return 'turbo'
}
function explosion(P, x, z, rayon, par, envol = 6) {
  P.événements.push({ type: 'explosion', x, z, grosse: rayon > 5.5 })
  for (const k of P.karts) if (Math.hypot(k.x - x, k.z - z) < rayon && k.id !== par?.épargné) { if (toucher(k, { envol })) P.événements.push({ type: 'touché', id: k.id, par: par?.id }) }
}
const devant = (P, k, max = 60, lat = 9) => { let c = null, dmin = Infinity; for (const q of P.karts) { if (q === k) continue; const ds = dsBoucle(P.L, q.p.s, k.p.s); if (ds > 2 && ds < max && Math.abs(q.p.d - k.p.d) < lat && ds < dmin) { dmin = ds; c = q } } return c }
const derrière = (P, k, max = 30, lat = 7) => P.karts.some(q => q !== k && dsBoucle(P.L, q.p.s, k.p.s) < -2 && dsBoucle(P.L, q.p.s, k.p.s) > -max && Math.abs(q.p.d - k.p.d) < lat)

// Utilise l'objet du kart ; enArrière = lâché derrière (frein tenu), sinon lancé devant
export function utiliserObjet(P, k, enArrière = false) {
  // une bombe déjà lancée explose quand on appuie de nouveau
  const bombe = P.projectiles.find(p => p.type === 'bombe' && p.id === k.id && p.armé <= 0)
  if (bombe && !k.objet) { bombe.mèche = 0; return true }
  const o = k.objet; if (!o || k.spin > 0 || k.roulette > 0) return false
  const fort = boosté(k); k.objet = null; P.événements.push({ type: 'objet', id: k.id, objet: o, boosté: fort })
  const fx = Math.cos(k.cap), fz = -Math.sin(k.cap)
  const derrièreK = { x: k.x - fx * 3.2, z: k.z - fz * 3.2, y: k.y }
  if (o === 'turbo') ajouterTurbo(k, fort ? 2.4 : 1.6, fort ? 1.38 : 1.32)
  else if (o === 'bouclier') k.bouclier = fort ? 30 : 8
  else if (o === 'masque') { k.masque = fort ? 8 : 6; k.invul = k.masque; k.tnt = 0 }
  else if (o === 'horloge') { for (const q of P.karts) if (q !== k && q.masque <= 0) { q.ralenti = fort ? 6 : 4; q.spin = Math.max(q.spin, 0.8); q.dérive = 0; q.réserve = 0 } P.événements.push({ type: 'horloge', id: k.id }) }
  else if (o === 'tnt') P.pièges.push({ type: fort ? 'nitro' : 'tnt', ...derrièreK, id: k.id, armé: 0.6 })
  else if (o === 'fiole') {
    if (enArrière || k.boss) P.pièges.push({ type: fort ? 'fiole-verte' : 'fiole', ...derrièreK, id: k.id, armé: 0.5 })
    else P.projectiles.push({ type: 'fiole-lancée', vert: fort, x: k.x + fx * 3, z: k.z + fz * 3, y: k.y + 1.5, vx: k.vx + fx * 22, vz: k.vz + fz * 22, vh: 7, h: 1.5, id: k.id, armé: 0.2 })
  } else if (o === 'bombe') {
    if (enArrière) P.projectiles.push({ type: 'bombe', fort, ...derrièreK, vx: -fx * 6, vz: -fz * 6, mèche: 3, id: k.id, armé: 0.5 })
    else P.projectiles.push({ type: 'bombe', fort, x: k.x + fx * 3, z: k.z + fz * 3, y: k.y, vx: k.vx + fx * 26, vz: k.vz + fz * 26, mèche: 3, id: k.id, armé: 0.3 })
  } else if (o === 'comète') {
    const cible = P.classement.find(q => q !== k && !q.arrivé && q.position < k.position)
    if (cible) { P.projectiles.push({ type: 'comète', fort, x: k.x + fx * 3, z: k.z + fz * 3, y: k.y, cap: k.cap, vit: Math.max(fort ? 90 : 78, k.u + 30), cible, ttl: 14, id: k.id, armé: 0.3 }); P.événements.push({ type: 'comète', id: k.id, cible: cible.id }) }
    else ajouterTurbo(k, 1.6, 1.32)           // déjà premier : l'objet devient un turbo
  } else if (o === 'fusée') {
    const cible = enArrière ? null : devant(P, k, 400, 60)
    P.projectiles.push({ type: 'fusée', fort, x: k.x + fx * 3, z: k.z + fz * 3, y: k.y, cap: k.cap, vit: Math.max(fort ? 62 : 52, k.u + 20), cible, ttl: 7, id: k.id, armé: 0.2 })
  }
  return true
}

function commandesIA(P, k) {
  const { piste, L } = P, ia = k.ia, v = Math.abs(k.u)
  let off = ia.off
  for (const q of P.karts) { if (q === k) continue; const ds = dsBoucle(L, q.p.s, k.p.s); if (ds > 0 && ds < 10 && Math.abs(q.p.d - k.p.d) < 3) off = borner(k.p.d + (k.p.d > q.p.d ? 4 : -4), -k.p.hw + 2, k.p.hw - 2) }
  for (const c of P.pièges) { if (c.armé > 0 && c.id === k.id) continue; c.p = c.p || piste.projeter(c.x, c.z); const ds = dsBoucle(L, c.p.s, k.p.s); if (ds > 1 && ds < 26 + 0.4 * v && Math.abs(c.p.d - k.p.d) < 3.2) off = borner(c.p.d + (k.p.d >= c.p.d ? 4.2 : -4.2), -k.p.hw + 2, k.p.hw - 2) }
  off = borner(off, -(k.p.hw || 7) + 2, (k.p.hw || 7) - 2)
  const cible = piste.point((k.p.s + 9 + 0.4 * v) % L, off)
  const err = normaliserAngle(Math.atan2(-(cible.z - k.z), cible.x - k.x) - k.cap)
  const ctrl = { volant: borner(err * 2.4, -1, 1), gaz: 1, frein: 0, saut: false, turbo: false }
  if (k.p.hw && Math.abs(k.p.d) > k.p.hw + 1) ctrl.volant = borner(-k.p.d * 0.4 + err, -1, 1)
  // glissade dans les grandes courbes, avec tapes turbo selon l'adresse
  const virage = normaliserAngle(piste.CAP[Math.floor(((k.p.s + 30) % L) / piste.pas) % piste.n] - k.cap)
  if (v > 20 && Math.abs(virage) > 0.5) { ctrl.saut = true; ctrl.volant = borner(Math.sign(virage) * 0.75 + err * 1.5, -1, 1) }
  if (k.dérive !== 0 && k.jauge >= FENÊTRE[0] + 0.05 && P.rnd() < ia.adresse * 0.08) ctrl.turbo = true
  // caisse piégée sur la tête : sauter pour la faire tomber
  if (k.tnt > 0) { ia.prochainSaut -= PAS; if (ia.prochainSaut <= 0) { ctrl.saut = !k.sautPrécédent; ia.prochainSaut = 0.35 + (1 - ia.adresse) * 0.6 } }
  // objets
  if (k.objet && k.roulette <= 0) {
    ia.délai += PAS
    if (ia.délai > 0.8 + ia.phase * 0.25) {
      const o = k.objet, av = devant(P, k), ar = derrière(P, k)
      let ok = false, arrière = false
      if (o === 'turbo' || o === 'masque' || o === 'horloge') ok = true
      else if (o === 'comète') ok = true
      else if (o === 'bouclier') ok = ar || P.projectiles.some(p => p.cible === k)
      else if (o === 'fusée') ok = !!devant(P, k, 220, 40)
      else if (o === 'bombe') { ok = !!av || ar; arrière = !av }
      else if (o === 'tnt' || o === 'fiole') { ok = ar || ia.délai > 6; arrière = true }
      if (!ok && ia.délai > 10) { ok = true; arrière = true }
      if (ok && P.rnd() < P.niv.objets) { utiliserObjet(P, k, arrière); ia.délai = 0 }
    }
  }
  // le boss sème des pièges régulièrement
  if (k.boss) { ia.piège -= PAS; if (ia.piège <= 0 && P.phase === 'course') { ia.piège = 3.5 + P.rnd() * 2.5; k.objet = k.objet || tirerObjet(P, k); k.roulette = 0; utiliserObjet(P, k, true) } }
  return ctrl
}

export function avancerPartie(P, entrée = {}, dt = PAS) {
  const { piste, L, karts } = P
  P.t += dt
  if (P.phase === 'grille') {
    const f = Math.min(3, Math.floor(P.t)); if (f !== P.feux) { P.feux = f; if (f > 0) P.événements.push({ type: 'feu', n: f }) }
    if (entrée.gaz) { for (const k of karts) if (k.humain && !k.gazDepuis) k.gazDepuis = P.t } else for (const k of karts) if (k.humain && P.t < DURÉE_FEUX - 0.6) k.gazDepuis = 0
    if (P.t >= DURÉE_FEUX) {
      P.phase = 'course'; P.tCourse = 0; P.feux = 0; P.événements.push({ type: 'départ' })
      for (const k of karts) if (k.humain) {
        const tg = k.gazDepuis ? P.t - k.gazDepuis : 0
        if (k.gazDepuis && tg < 0.5) { ajouterTurbo(k, 1.2, 1.32); P.événements.push({ type: 'départ-parfait', id: k.id }) }
        else if (k.gazDepuis && tg > 1.6) { k.noyé = 1; P.événements.push({ type: 'moteur-noyé', id: k.id }) }
      } else if (P.rnd() < P.niv.adresse) ajouterTurbo(k, 0.9, 1.28)
    }
  } else P.tCourse += dt
  const enCourse = P.phase !== 'grille', hum = P.joueur
  for (const k of karts) {
    if (k.roulette > 0) k.roulette -= dt
    let cmd
    if (!enCourse) cmd = { volant: 0, gaz: 0, frein: 0 }
    else if (k.humain && !k.auto) {
      cmd = { volant: entrée.volant || 0, gaz: entrée.gaz || 0, frein: entrée.frein || 0, saut: !!entrée.saut, turbo: !!entrée.turbo }
      if (entrée.objet) utiliserObjet(P, k, (entrée.frein || 0) > 0.4)
    } else {
      cmd = commandesIA(P, k)
      let f = k.ia ? k.ia.vitesse : 0.96
      if (hum && !hum.arrivé && k.ia && !k.boss) { const delta = k.dist - hum.dist; f *= delta > 60 ? 1 - 0.06 * borner((delta - 60) / 150, 0, 1) : delta < -40 ? 1 + 0.05 * borner((-delta - 40) / 150, 0, 1) : 1 }
      const base = persoPar(k.perso.id); if (Math.abs(k.perso.vitesse - base.vitesse * f) > 1e-6) k.perso = { ...base, vitesse: base.vitesse * f }
    }
    avancerKart(k, cmd, piste, dt)
    if (!enCourse) { k.vx = k.vz = k.u = k.w = 0 }                     // sur la grille, les karts restent immobiles (le moteur peut rugir)
    if (k.signaux.includes('tnt-boum')) { k.invul = 0; toucher(k, { envol: 8 }); P.événements.push({ type: 'explosion', x: k.x, z: k.z, grosse: true }) }
  }
  // collisions entre karts (le masque renverse les autres)
  for (let i = 0; i < karts.length; i++) for (let j = i + 1; j < karts.length; j++) {
    const A = karts[i], B = karts[j], dx = B.x - A.x, dz = B.z - A.z, d = Math.hypot(dx, dz)
    if (d < 2.4 && d > 1e-4 && Math.abs(A.h - B.h) < 1.5) {
      if (A.masque > 0 && B.masque <= 0 && toucher(B, { envol: 5 })) P.événements.push({ type: 'touché', id: B.id, par: A.id })
      if (B.masque > 0 && A.masque <= 0 && toucher(A, { envol: 5 })) P.événements.push({ type: 'touché', id: A.id, par: B.id })
      const nx = dx / d, nz = dz / d, rec = 2.4 - d, mA = A.perso.poids, mB = B.perso.poids, tot = mA + mB
      A.x -= nx * rec * (mB / tot); A.z -= nz * rec * (mB / tot); B.x += nx * rec * (mA / tot); B.z += nz * rec * (mA / tot)
      const vr = (B.vx - A.vx) * nx + (B.vz - A.vz) * nz
      if (vr < 0) { const imp = -vr * 0.9; A.vx -= nx * imp * (mB / tot); A.vz -= nz * imp * (mB / tot); B.vx += nx * imp * (mA / tot); B.vz += nz * imp * (mA / tot); if (imp > 3 && (A.humain || B.humain)) P.événements.push({ type: 'choc', force: Math.min(1, imp / 12) }) }
    }
  }
  // fruits, boîtes, plaques turbo, tremplins
  for (const k of karts) {
    if (k.h < 2) {
      for (const f of P.fruits) { if (f.retour > 0) continue; if (Math.abs(f.x - k.x) < 2.3 && Math.abs(f.z - k.z) < 2.3) { if (k.fruits < 10) k.fruits++; f.retour = 10; if (k.humain) P.événements.push({ type: 'fruit', n: k.fruits }) } }
      for (const b of P.boîtes) { if (b.retour > 0) continue; if (Math.hypot(b.x - k.x, b.z - k.z) < 3) { b.retour = 4; if (!k.objet && !k.boss) { k.objet = tirerObjet(P, k); k.roulette = k.humain ? ROULETTE : 0.3; P.événements.push({ type: 'boîte', id: k.id, objet: k.objet }) } else P.événements.push({ type: 'boîte-vide', id: k.id }) } }
    }
    for (const t of P.turbos) { if (!k.enLair && Math.abs(dsBoucle(L, k.p.s, t.s)) < 3.5 && Math.abs(k.p.d - t.d) < 4.5 && k.réserve < 1.1) { ajouterTurbo(k, 1.2, 1.3); P.événements.push({ type: 'plaque', id: k.id }) } }
    for (const r of P.tremplins) { const ds = dsBoucle(L, k.p.s, r.s), dp = dsBoucle(L, k.sPrec, r.s); if (!k.enLair && dp < 0 && ds >= 0 && Math.abs(k.p.d) < r.larg / 2 + 1 && k.u > 8) { sauter(k, 7 + Math.min(6, k.u * 0.12)); P.événements.push({ type: 'tremplin', id: k.id }) } }
    for (const s of k.signaux.splice(0)) if (k.humain) P.événements.push({ type: s, id: k.id }); else if (s === 'tnt-éjectée') P.événements.push({ type: s, id: k.id })
  }
  for (const f of P.fruits) if (f.retour > 0) f.retour -= dt
  for (const b of P.boîtes) if (b.retour > 0) b.retour -= dt
  // projectiles
  for (const pr of P.projectiles) {
    pr.armé -= dt
    if (pr.type === 'bombe') {
      // la bombe roule en suivant la piste
      const q = piste.projeter(pr.x, pr.z), sp = Math.hypot(pr.vx, pr.vz)
      if (sp > 8) { const c = piste.point((q.s + (pr.vx * Math.cos(q.cap) - pr.vz * Math.sin(q.cap) >= 0 ? 12 : -12) + L) % L, q.d * 0.9), a = Math.atan2(c.z - pr.z, c.x - pr.x), cur = Math.atan2(pr.vz, pr.vx), na = cur + borner(normaliserAngle(a - cur), -3 * dt, 3 * dt); pr.vx = Math.cos(na) * sp; pr.vz = Math.sin(na) * sp }
      pr.x += pr.vx * dt; pr.z += pr.vz * dt; pr.vx *= Math.exp(-0.25 * dt); pr.vz *= Math.exp(-0.25 * dt); pr.mèche -= dt; pr.y = q.y
      let boum = pr.mèche <= 0; if (pr.armé <= 0) for (const k of karts) if (Math.hypot(k.x - pr.x, k.z - pr.z) < 2.2) boum = true
      if (Math.abs(q.d) > q.hw + (piste.mur ?? 4)) boum = true
      if (boum) { pr.mort = true; explosion(P, pr.x, pr.z, pr.fort ? 8.5 : 6, { id: pr.id }, 7) }
    } else if (pr.type === 'fusée' || pr.type === 'comète') {
      pr.ttl -= dt
      if (pr.cible && (pr.cible.arrivé || (pr.type === 'fusée' && dsBoucle(L, pr.cible.p.s, piste.projeter(pr.x, pr.z).s) < -20))) pr.cible = null
      let ang
      if (pr.cible) ang = Math.atan2(-(pr.cible.z - pr.z), pr.cible.x - pr.x)
      else { const q = piste.projeter(pr.x, pr.z), c = piste.point((q.s + 14) % L, 0); ang = Math.atan2(-(c.z - pr.z), c.x - pr.x) }
      const vir = pr.type === 'comète' ? 5 : 3.4; pr.cap += borner(normaliserAngle(ang - pr.cap), -vir * dt, vir * dt)
      pr.x += Math.cos(pr.cap) * pr.vit * dt; pr.z += -Math.sin(pr.cap) * pr.vit * dt; pr.y = piste.projeter(pr.x, pr.z).y
      let boum = pr.ttl <= 0; if (pr.armé <= 0) for (const k of karts) if (k.id !== pr.id && (pr.type !== 'comète' || k === pr.cible) && Math.hypot(k.x - pr.x, k.z - pr.z) < 2.3) boum = true      // la comète traverse le peloton : elle ne touche que sa cible
      if (boum) { pr.mort = true; if (pr.type === 'comète') explosion(P, pr.x, pr.z, pr.fort ? 7 : 5, { id: pr.id }, 9); else explosion(P, pr.x, pr.z, pr.fort ? 5.5 : 3.6, { id: pr.id }, 7) }
    } else if (pr.type === 'fiole-lancée') {
      pr.x += pr.vx * dt; pr.z += pr.vz * dt; pr.vh -= 25 * dt; pr.h += pr.vh * dt
      const q = piste.projeter(pr.x, pr.z); pr.y = q.y + Math.max(0, pr.h)
      if (pr.h <= 0) { pr.mort = true; P.pièges.push({ type: pr.vert ? 'fiole-verte' : 'fiole', x: pr.x, z: pr.z, y: q.y, id: pr.id, armé: 0 }) }
    }
  }
  // pièges posés
  for (const c of P.pièges) {
    c.armé -= dt; if (c.armé > 0) continue
    for (const k of karts) {
      if (k.h > 1.6 || Math.hypot(k.x - c.x, k.z - c.z) > 2.2) continue
      c.mort = true
      if (c.fixe) P.retours.push({ type: c.type, x: c.x, y: c.y, z: c.z, id: 'piste', armé: 0, fixe: true, t: 14 })
      if (c.type === 'tnt') {
        if (k.masque > 0 || k.bouclier > 0) { if (k.bouclier > 0) { k.bouclier = 0; k.invul = 0.6 } P.événements.push({ type: 'explosion', x: c.x, z: c.z }) }
        else if (k.tnt <= 0) { k.tnt = 3; k.secousses = 0; P.événements.push({ type: 'tnt-posée', id: k.id }) }
      } else if (c.type === 'nitro') explosion(P, c.x, c.z, 4, { id: c.id }, 8)
      else { if (toucher(k, { durée: 1.0, fruitsPerdus: 2 })) { P.événements.push({ type: 'touché', id: k.id, par: c.id }); if (c.type === 'fiole-verte') k.ralenti = 3 } P.événements.push({ type: 'éclaboussure', x: c.x, z: c.z, vert: c.type === 'fiole-verte' }) }
      break
    }
  }
  P.projectiles = P.projectiles.filter(x => !x.mort); P.pièges = P.pièges.filter(x => !x.mort)
  for (const r of P.retours) { r.t -= dt; if (r.t <= 0 && !karts.some(k => Math.hypot(k.x - r.x, k.z - r.z) < 6)) { r.fait = true; delete r.t; P.pièges.push(r) } }
  P.retours = P.retours.filter(r => !r.fait)
  // karts bloqués contre un mur ou à contresens : remis au milieu de la piste, dans le bon sens
  if (enCourse) for (const k of karts) {
    if (k.arrivé && !k.humain) continue
    const lent = Math.abs(k.u) < 2.5 && k.spin <= 0 && k.noyé <= 0 && !k.enLair
    k.bloqué = lent ? (k.bloqué || 0) + dt : 0
    k.contre = Math.abs(normaliserAngle(k.cap - k.p.cap)) > 2.2 && Math.abs(k.u) > 3 ? (k.contre || 0) + dt : 0
    if (k.bloqué > 2.5 || k.contre > 3.5) {
      const q = piste.point(k.p.s, 0); Object.assign(k, { x: q.x, z: q.z, y: q.y, cap: q.cap, vx: 0, vz: 0, u: 0, w: 0, h: 0, vh: 0, enLair: false, dérive: 0, jauge: 0, bloqué: 0, contre: 0, invul: Math.max(k.invul, 1.2) })
      k.p = piste.projeter(k.x, k.z, k.p.i); P.événements.push({ type: 'replacé', id: k.id })
    }
  }
  // progression, tours, arrivée
  for (const k of karts) {
    const ds = dsBoucle(L, k.p.s, k.sPrec); k.sPrec = k.p.s; k.dist += ds
    const c = Math.floor(k.dist / L)
    if (enCourse && !k.arrivé && c > k.cr) {
      k.cr = c
      if (c >= 1) { const t = P.tCourse - k.débutTour; k.tours.push(t); if (t < k.meilleur) k.meilleur = t; if (k.humain && c < P.tours) P.événements.push({ type: 'tour', tour: c + 1, meilleur: t <= k.meilleur }) }
      k.débutTour = P.tCourse
    }
    if (enCourse && !k.arrivé && k.dist >= P.tours * L) { k.arrivé = true; k.tempsArrivée = P.tCourse; P.événements.push({ type: 'arrivée', id: k.id }); if (k.humain) { k.auto = true; k.ia = { off: 0, phase: 0, délai: 0, vitesse: 0.92, adresse: 0.5, prochainSaut: 0, piège: 99 } } }
  }
  P.classement = karts.slice().sort((a, b) => (a.arrivé && b.arrivé ? a.tempsArrivée - b.tempsArrivée : a.arrivé ? -1 : b.arrivé ? 1 : b.dist - a.dist))
  P.classement.forEach((k, i) => { k.position = i + 1 })
  if (!P.fini && enCourse && (hum ? hum.arrivé : karts.every(k => k.arrivé))) { P.fini = true; P.phase = 'fini'; P.événements.push({ type: 'fin' }) }
  return P
}

export function résultats(P) {
  return P.classement.map(k => ({ id: k.id, nom: k.nom, humain: k.humain, boss: k.boss, perso: k.perso.id, position: k.position, arrivé: k.arrivé, temps: k.tempsArrivée, meilleur: Number.isFinite(k.meilleur) ? k.meilleur : null, points: POINTS[k.position - 1] || 0 }))
}
