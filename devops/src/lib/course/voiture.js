// Physique des voitures du jeu de course : modèle dynamique à deux essieux (« bicyclette ») dans le plan.
//  • pneus à saturation (formule de Pacejka) avec cercle d'adhérence : freiner ou accélérer fort réduit la tenue latérale ;
//  • transfert de charge longitudinal, appui aérodynamique, traînée, résistance au roulement, pente et dévers de la route ;
//  • moteur (courbe de couple, régime limité), boîte automatique avec temps de passage, marche arrière, transmission AR / AV / intégrale ;
//  • braquage réduit avec la vitesse, aides (ABS, antipatinage, stabilité), surfaces (asphalte, vibreur, herbe, gravier).
// Module pur (aucun DOM). Repère de la voiture : u vers l'avant, v vers la gauche, r vitesse de lacet (positive vers la gauche), braquage positif à gauche.
// Cap ψ : avant = (cos ψ, −sin ψ) en (x, z), gauche = (−sin ψ, −cos ψ) (voir piste.js).

export const G = 9.81
export const RHO = 1.225
export const PAS_PHYSIQUE = 1 / 120
export const KX_TRACTION = 1.2           // le pneu adhère un peu mieux en traction qu'en virage (glissement de 10 à 15 %)
export const KX_FREINAGE = 1.1

const borner = (x, a, b) => (x < a ? a : x > b ? b : x)
const lisser = t => { t = borner(t, 0, 1); return t * t * (3 - 2 * t) }
const approcher = (v, cible, vitesseHaut, vitesseBas, dt) => (cible > v ? Math.min(cible, v + vitesseHaut * dt) : Math.max(cible, v - vitesseBas * dt))
const pacejka = (a, B, C, E) => { const x = B * a; return Math.sin(C * Math.atan(x - E * (x - Math.atan(x)))) }
function courbe(points, x) {
  if (x <= points[0][0]) return points[0][1]
  for (let i = 1; i < points.length; i++) if (x <= points[i][0]) { const [x0, y0] = points[i - 1], [x1, y1] = points[i]; return y0 + ((y1 - y0) * (x - x0)) / (x1 - x0) }
  return points[points.length - 1][1]
}

// ---------- les quatre voitures (toutes fictives) ----------
export const VOITURES = [
  {
    id: 'aster', nom: 'Aster GT', classe: 'Grand tourisme', transmission: 'AR',
    description: 'Coupé V8 biturbo à moteur avant : puissant, stable, un peu long à mettre en virage.',
    masse: 1580, empattement: 2.74, voie: 1.62, longueur: 4.58, largeur: 1.92, hauteur: 1.3, répAvant: 0.52, hauteurCG: 0.5, rayonGiration: 1.28, rayonRoue: 0.34,
    moteur: { ralenti: 850, rouge: 7200, courbe: [[800, 380], [1500, 560], [2500, 680], [4000, 700], [5000, 690], [6000, 640], [6800, 560], [7200, 500]], freinMoteur: 150, cylindres: 8 },
    boîte: { rapports: [3.62, 2.35, 1.72, 1.34, 1.08, 0.88], arrière: 3.4, finale: 3.5, rendement: 0.9, passage: 0.16, embrayage: 3600 },
    aéro: { cx: 0.32, surface: 2.15, appui: 0.12, répAppuiAvant: 0.42 },
    pneus: { mu: 1.12, B: 14, C: 1.45, E: 0, sensibilité: 0.1 },
    freins: { force: 1.4, répartitionAvant: 0.62 },
    direction: { braquageMax: 0.5, vitesseRéduction: 24 },
  },
  {
    id: 'vega', nom: 'Vega RS', classe: 'Compacte sportive', transmission: 'INT',
    description: 'Compacte turbo à transmission intégrale : agile, très facile à emmener, excellente en sortie de virage.',
    masse: 1410, empattement: 2.63, voie: 1.55, longueur: 4.2, largeur: 1.82, hauteur: 1.44, répAvant: 0.6, hauteurCG: 0.55, rayonGiration: 1.15, rayonRoue: 0.33,
    moteur: { ralenti: 900, rouge: 7000, courbe: [[900, 250], [1500, 380], [2000, 450], [3000, 470], [4500, 460], [5500, 420], [6500, 360], [7000, 330]], freinMoteur: 90, cylindres: 4 },
    boîte: { rapports: [3.6, 2.2, 1.55, 1.18, 0.93, 0.76], arrière: 3.3, finale: 4.0, rendement: 0.86, passage: 0.14, embrayage: 3000 },
    aéro: { cx: 0.34, surface: 2.15, appui: 0.08, répAppuiAvant: 0.4 },
    pneus: { mu: 1.1, B: 15, C: 1.45, E: 0, sensibilité: 0.1 },
    freins: { force: 1.35, répartitionAvant: 0.66 },
    direction: { braquageMax: 0.56, vitesseRéduction: 22 },
  },
  {
    id: 'orion', nom: 'Orion S', classe: 'Supercar', transmission: 'AR',
    description: 'Moteur central, appui aérodynamique et pneus collants : la plus rapide, mais exigeante à la limite.',
    masse: 1390, empattement: 2.68, voie: 1.68, longueur: 4.5, largeur: 1.98, hauteur: 1.14, répAvant: 0.43, hauteurCG: 0.45, rayonGiration: 1.1, rayonRoue: 0.345,
    moteur: { ralenti: 1000, rouge: 8200, courbe: [[1000, 330], [1500, 380], [3000, 470], [4500, 540], [6000, 610], [6800, 620], [7500, 570], [8200, 500]], freinMoteur: 140, cylindres: 8 },
    boîte: { rapports: [3.4, 2.4, 1.85, 1.45, 1.17, 0.97, 0.8], arrière: 3.5, finale: 3.9, rendement: 0.9, passage: 0.1, embrayage: 4200 },
    aéro: { cx: 0.38, surface: 2.0, appui: 1.5, répAppuiAvant: 0.4 },
    pneus: { mu: 1.32, B: 13, C: 1.5, E: -0.2, sensibilité: 0.14 },
    freins: { force: 1.55, répartitionAvant: 0.6 },
    direction: { braquageMax: 0.48, vitesseRéduction: 28 },
  },
  {
    id: 'taurus', nom: 'Taurus V8', classe: 'Muscle car', transmission: 'AR',
    description: 'Gros V8 atmosphérique, lourde et brutale : elle glisse facilement et adore les sorties de virage en dérapage.',
    masse: 1780, empattement: 2.8, voie: 1.64, longueur: 4.78, largeur: 1.95, hauteur: 1.33, répAvant: 0.54, hauteurCG: 0.56, rayonGiration: 1.38, rayonRoue: 0.345,
    moteur: { ralenti: 700, rouge: 6300, courbe: [[700, 400], [1000, 450], [2000, 560], [3000, 640], [4000, 690], [5000, 700], [5800, 660], [6300, 600]], freinMoteur: 170, cylindres: 8 },
    boîte: { rapports: [3.66, 2.43, 1.69, 1.32, 1, 0.74], arrière: 3.4, finale: 3.55, rendement: 0.9, passage: 0.2, embrayage: 3200 },
    aéro: { cx: 0.37, surface: 2.3, appui: 0, répAppuiAvant: 0.4 },
    pneus: { mu: 1.08, B: 13, C: 1.45, E: 0, sensibilité: 0.09 },
    freins: { force: 1.3, répartitionAvant: 0.6 },
    direction: { braquageMax: 0.5, vitesseRéduction: 24 },
  },
]
export const voiturePar = id => VOITURES.find(v => v.id === id) || VOITURES[0]

// ---------- état d'une voiture ----------
export function nouvelleVoiture(spec, { x = 0, y = 0, z = 0, cap = 0 } = {}) {
  return {
    spec, x, y, z, cap, u: 0, v: 0, r: 0, braquage: 0,
    volant: 0, gaz: 0, frein: 0, freinMain: 0,               // commandes lissées
    rapport: 1, passage: 0, rpm: spec.moteur.ralenti, arrière: false, délaiArrière: 0, coupure: 0,
    ax: 0, ay: 0, tangage: 0, roulis: 0, vitessePasse: 0,    // accélérations (m/s²) et assiette de la caisse
    rotAV: 0, rotAR: 0, vitRoues: 0,                         // rotation des roues (visuel)
    dérapage: 0, patinage: 0, blocage: 0, impact: 0,         // indicateurs pour les fumées, le son, la vibration
    chargeAV: 0, chargeAR: 0, force: 0,
    surface: 'asphalte', temps: 0,
  }
}
export const vitesseKmh = c => Math.abs(c.u) * 3.6
export const vitesseMonde = c => ({ x: c.u * Math.cos(c.cap) + c.v * -Math.sin(c.cap), z: -c.u * Math.sin(c.cap) + c.v * -Math.cos(c.cap) })
// Remet une voiture sur une position avec une vitesse donnée (en m/s, vers l'avant)
export function placer(c, { x, y, z, cap }, u = 0) { Object.assign(c, { x, y, z, cap, u, v: 0, r: 0, braquage: 0, volant: 0, gaz: 0, frein: 0, freinMain: 0, rapport: 1, passage: 0, arrière: false, délaiArrière: 0, ax: 0, ay: 0 }) }

const rapportTotal = (spec, rapport) => (rapport < 0 ? -spec.boîte.arrière : spec.boîte.rapports[rapport - 1]) * spec.boîte.finale
const rpmRoues = (spec, u, rapport) => (Math.abs(u) / spec.rayonRoue) * Math.abs(rapportTotal(spec, rapport)) * 30 / Math.PI

// ---------- capacités théoriques (utilisées par l'IA pour calculer ses vitesses cibles) ----------
export function forceMotrice(spec, v, gazPlein = 1) {
  let meilleur = 0
  for (let g = 1; g <= spec.boîte.rapports.length; g++) {
    const rpm = rpmRoues(spec, v, g)
    if (rpm > spec.moteur.rouge) continue
    const f = (courbe(spec.moteur.courbe, Math.max(rpm, spec.moteur.ralenti)) * gazPlein * Math.abs(rapportTotal(spec, g)) * spec.boîte.rendement) / spec.rayonRoue
    if (f > meilleur) meilleur = f
  }
  return meilleur
}
export const appuiAéro = (spec, v) => 0.5 * RHO * spec.aéro.appui * v * v
export const traînée = (spec, v) => 0.5 * RHO * spec.aéro.cx * spec.aéro.surface * v * v
export function vitesseMax(spec) {
  let v = 10
  for (let i = 0; i < 4000; i++) { const f = forceMotrice(spec, v) - traînée(spec, v) - 0.013 * spec.masse * G; if (f <= 0) break; v += 0.05 }
  return v
}
// Décélération latérale maximale (m/s²) à la vitesse v, avec l'appui
export const adhérenceLatérale = (spec, v) => spec.pneus.mu * (G + appuiAéro(spec, v) / spec.masse)
export function accélérationMax(spec, v) {
  const m = spec.masse, N = m * G * (spec.transmission === 'AV' ? spec.répAvant : spec.transmission === 'INT' ? 1 : 1 - spec.répAvant + 0.08) + appuiAéro(spec, v) * 0.55
  const traction = spec.pneus.mu * KX_TRACTION * N * 0.82
  return (Math.min(forceMotrice(spec, v), traction) - traînée(spec, v) - 0.013 * m * G) / m
}
export const freinageMax = (spec, v) => spec.pneus.mu * KX_FREINAGE * 0.93 * (G + appuiAéro(spec, v) / spec.masse) + traînée(spec, v) / spec.masse

// ---------- un pas de simulation ----------
// cmd : { volant (−1..1, positif à gauche), gaz (0..1), frein (0..1), freinMain (0..1), sansArrière (vrai : la marche arrière est interdite) }
// ctx : { adhAV, adhAR (multiplicateurs d'adhérence selon la surface), roul (résistance au roulement ajoutée), penteAvant, penteGauche (dénivelé par mètre vers l'avant / vers la gauche), aides: { abs, antipatinage, stabilité } }
export function avancer(c, cmd, ctx, dt = PAS_PHYSIQUE) {
  const s = c.spec, m = s.masse, L = s.empattement, b = s.répAvant * L, a = L - b, R = s.rayonRoue, Iz = m * s.rayonGiration ** 2
  const aides = ctx.aides || { abs: true, antipatinage: true, stabilité: true }
  const vit = Math.abs(c.u)
  c.temps += dt

  // --- commandes lissées (les touches du clavier ou de l'écran sont tout ou rien) ---
  let gazVoulu = borner(cmd.gaz || 0, 0, 1), freinVoulu = borner(cmd.frein || 0, 0, 1)
  // marche arrière : à l'arrêt, frein maintenu sans accélérateur
  if (cmd.sansArrière) { if (c.arrière) { c.arrière = false; c.rapport = 1 }; c.délaiArrière = 0 }       // grille de départ, pilotes de l'ordinateur : jamais de marche arrière
  else if (!c.arrière) {
    if (c.u < 0.8 && freinVoulu > 0.5 && gazVoulu < 0.1) { c.délaiArrière += dt; if (c.délaiArrière > 0.35) { c.arrière = true; c.rapport = -1 } } else c.délaiArrière = 0
  } else if (gazVoulu > 0.2 && c.u > -1.2) { c.arrière = false; c.rapport = 1; c.délaiArrière = 0 }
  if (c.arrière) { const g = gazVoulu; gazVoulu = freinVoulu; freinVoulu = c.u < -0.5 ? g : 0 }
  c.gaz = approcher(c.gaz, gazVoulu, 4.5, 7, dt)
  c.frein = approcher(c.frein, freinVoulu, 7, 9, dt)
  c.freinMain = approcher(c.freinMain, borner(cmd.freinMain || 0, 0, 1), 12, 12, dt)
  const cible = borner(cmd.volant || 0, -1, 1)
  const vitVolant = Math.abs(cible) > Math.abs(c.volant) && Math.sign(cible) === Math.sign(c.volant || cible) ? 3.2 / (1 + vit / 40) : 6
  c.volant = approcher(c.volant, cible, vitVolant, 7, dt)
  const braquageMax = s.direction.braquageMax / (1 + (vit / s.direction.vitesseRéduction) ** 2)
  const braquageVoulu = c.volant * braquageMax
  c.braquage += borner(braquageVoulu - c.braquage, -3 * dt, 3 * dt)
  const delta = c.braquage, cd = Math.cos(delta), sd = Math.sin(delta)

  // --- boîte de vitesses automatique ---
  const rapports = s.boîte.rapports.length
  if (c.passage > 0) c.passage = Math.max(0, c.passage - dt)
  else if (c.rapport >= 1) {
    const rpm = rpmRoues(s, c.u, c.rapport), haut = s.moteur.rouge * (0.6 + 0.33 * c.gaz), bas = s.moteur.rouge * (0.3 + 0.12 * c.gaz)
    if (rpm > haut && c.rapport < rapports && c.gaz > 0.05) { c.rapport++; c.passage = s.boîte.passage }
    else if (c.rapport > 1 && rpm < bas) { c.rapport--; c.passage = s.boîte.passage * 0.6 }
  }
  const total = rapportTotal(s, c.rapport)
  const rpmR = rpmRoues(s, c.u, c.rapport)
  const rpmEmb = c.rapport <= 1 ? s.moteur.ralenti + (s.boîte.embrayage - s.moteur.ralenti) * c.gaz : s.moteur.ralenti
  c.rpm = Math.max(rpmR, rpmEmb, s.moteur.ralenti)
  const marge = s.moteur.rouge + 200
  const limiteur = borner((marge - c.rpm) / 200, 0, 1)
  const embrayé = c.passage <= 0 && c.rapport !== 0
  const coupleMoteur = embrayé ? courbe(s.moteur.courbe, c.rpm) * c.gaz * limiteur : 0
  const coupleFrein = embrayé ? s.moteur.freinMoteur * (1 - c.gaz) * (c.rpm / s.moteur.rouge) : 0
  // positif : pousse vers l'avant ; en marche arrière le rapport est négatif, la force aussi. Le frein moteur s'oppose toujours au mouvement (nul à l'arrêt).
  const Fmoteur = (coupleMoteur * total * s.boîte.rendement) / R - (coupleFrein * Math.abs(total) * s.boîte.rendement * Math.tanh(c.u / 0.5)) / R

  // --- charges verticales ---
  const appui = appuiAéro(s, vit), N0av = m * G * s.répAvant, N0ar = m * G * (1 - s.répAvant)
  let Nav = m * G * (b / L) + appui * s.aéro.répAppuiAvant - (m * c.ax * s.hauteurCG) / L
  let Nar = m * G * (a / L) + appui * (1 - s.aéro.répAppuiAvant) + (m * c.ax * s.hauteurCG) / L
  Nav = Math.max(0.15 * N0av, Nav); Nar = Math.max(0.15 * N0ar, Nar)
  c.chargeAV = Nav; c.chargeAR = Nar
  const sens = s.pneus.sensibilité
  const muAV = s.pneus.mu * ctx.adhAV * (1 - sens * (Nav / N0av - 1)), muAR = s.pneus.mu * ctx.adhAR * (1 - sens * (Nar / N0ar - 1))
  const picAV = muAV * Nav, picAR = muAR * Nar                       // adhérence latérale maximale de chaque essieu

  // --- forces longitudinales par essieu ---
  const part = s.transmission === 'AV' ? [1, 0] : s.transmission === 'INT' ? [0.4, 0.6] : [0, 1]
  let demAV = Fmoteur * part[0], demAR = Fmoteur * part[1]
  const sens_u = Math.tanh(c.u / 0.4)                                   // 0 à l'arrêt, ±1 en mouvement : les freins retiennent sans faire reculer
  const Ffrein = c.frein * s.freins.force * m * G
  let frAV = Ffrein * s.freins.répartitionAvant, frAR = Ffrein * (1 - s.freins.répartitionAvant) + c.freinMain * 1.6 * picAR
  const picXtAV = picAV * KX_TRACTION, picXtAR = picAR * KX_TRACTION, picXfAV = picAV * KX_FREINAGE, picXfAR = picAR * KX_FREINAGE
  if (aides.abs && c.freinMain < 0.1) {
    // ABS avec répartition dynamique : l'essieu arrière ne freine jamais au-delà de 55 % de son adhérence (il reste de la tenue de route), l'avant reprend le reste
    const arrière = Math.min(frAR, 0.55 * picXfAR)
    frAV = Math.min(frAV + (frAR - arrière), 0.94 * picXfAV); frAR = arrière
  }
  if (aides.antipatinage) { demAV = Math.min(demAV, 0.82 * picXtAV); demAR = Math.min(demAR, 0.82 * picXtAR) }       // l'antipatinage laisse de l'adhérence latérale à l'essieu moteur
  let FxAV = demAV - frAV * sens_u, FxAR = demAR - frAR * sens_u
  const gliss = (F, pic) => (Math.abs(F) > pic ? Math.sign(F) * pic * 0.9 : F)       // au-delà du pic : roue qui patine ou qui bloque, un peu moins de force
  const picAVx = FxAV >= 0 ? picXtAV : picXfAV, picARx = FxAR >= 0 ? picXtAR : picXfAR
  const patineAV = Math.abs(FxAV) > picAVx, patineAR = Math.abs(FxAR) > picARx
  FxAV = gliss(FxAV, picAVx); FxAR = gliss(FxAR, picARx)
  c.patinage = Math.max(patineAV && demAV > 0 ? 1 : 0, patineAR && demAR > 0 ? 1 : 0)
  c.blocage = (patineAV && frAV > 0) || (patineAR && frAR > 0) ? 1 : 0

  // --- forces latérales (pneus) ---
  const eps = 1.2
  const vAV = c.v + a * c.r, vAR = c.v - b * c.r
  const vxw = c.u * cd + vAV * sd, vyw = -c.u * sd + vAV * cd
  const alphaAV = Math.atan2(vyw, Math.max(Math.abs(vxw), eps)), alphaAR = Math.atan2(vAR, Math.max(Math.abs(c.u), eps))
  // ellipse d'adhérence : la force longitudinale utilisée réduit d'autant la force latérale disponible
  const capAV = picAV * Math.sqrt(Math.max(0.0144, 1 - (FxAV / picAVx) ** 2)), capAR = picAR * Math.sqrt(Math.max(0.0144, 1 - (FxAR / picARx) ** 2))
  const FywAV = -capAV * pacejka(alphaAV, s.pneus.B, s.pneus.C, s.pneus.E), FyAR = -capAR * pacejka(alphaAR, s.pneus.B, s.pneus.C, s.pneus.E)
  const alphaPic = Math.tan(Math.PI / (2 * s.pneus.C)) / s.pneus.B
  c.dérapage = borner(Math.max(Math.abs(alphaAV), Math.abs(alphaAR)) / alphaPic - 0.6, 0, 1)

  // --- résistances et pente ---
  const traîn = traînée(s, c.u) * Math.sign(c.u), roulement = (0.013 + (ctx.roul || 0)) * m * G * Math.tanh(c.u / 0.5)
  const pente = ctx.penteAvant || 0, penteG = ctx.penteGauche || 0
  const FxCar = FxAV * cd - FywAV * sd + FxAR - traîn - roulement - m * G * pente
  const FyCar = FywAV * cd + FxAV * sd + FyAR - m * G * penteG
  let Mz = a * (FywAV * cd + FxAV * sd) - b * FyAR                      // pas d'amortissement artificiel : tout vient des pneus

  // --- aide à la stabilité : réduit le survirage (vitesse de lacet excessive par rapport au braquage demandé) ---
  if (aides.stabilité && vit > 8) {
    const rVoulu = (c.u * Math.tan(delta)) / L / (1 + (vit / 33) ** 2), dérive = Math.abs(alphaAR) / alphaPic
    const poids = lisser((dérive - 0.7) / 0.6)
    if (poids > 0) Mz += -borner((c.r - rVoulu) * 0.6, -1, 1) * Iz * 5 * poids
  }

  // --- intégration (semi-implicite) avec raccord cinématique à très basse vitesse ---
  const mél = lisser((vit - 0.8) / 4)
  c.ax = (FxCar / m) * mél + (1 - mél) * c.ax * 0.9
  c.ay = (FyCar / m)
  c.u += (FxCar / m + c.v * c.r) * dt
  c.v += ((mél * FyCar) / m - c.u * c.r) * dt
  c.r += ((mél * Mz) / Iz) * dt
  if (mél < 1) {
    const rK = (c.u * Math.tan(delta)) / L, k = Math.min(1, 10 * dt) * (1 - mél)
    c.r += (rK - c.r) * k; c.v += (rK * b - c.v) * k
  }
  c.cap += c.r * dt
  const co = Math.cos(c.cap), si = Math.sin(c.cap), wx = c.u * co - c.v * si, wz = -c.u * si - c.v * co
  c.x += wx * dt; c.z += wz * dt

  // --- indicateurs visuels : assiette, rotation des roues ---
  const tg = borner(-c.ax * 0.011, -0.05, 0.05), ro = borner(-c.ay * 0.012, -0.06, 0.06)      // tangage (nez qui plonge au freinage), roulis (la caisse penche vers l'extérieur)
  c.tangage += (tg - c.tangage) * Math.min(1, 9 * dt); c.roulis += (ro - c.roulis) * Math.min(1, 9 * dt)
  const roule = c.u / R
  c.vitRoues = roule
  const spinAR = part[1] > 0 && c.patinage ? 1 + 0.35 * c.gaz : 1, spinAV = part[0] > 0 && c.patinage ? 1 + 0.35 * c.gaz : 1
  c.rotAV += (c.blocage && frAV > 0 && patineAV ? 0 : roule * spinAV) * dt; c.rotAR += (c.blocage && patineAR && frAR > 0 ? 0 : roule * spinAR) * dt
  c.force = Math.hypot(c.ax, c.ay) / G
  c.impact = Math.max(0, c.impact - 4 * dt)
  return c
}

// Collision : applique une impulsion (N·s) au point (px, pz) du monde dans la direction (nx, nz) (normale unitaire, vers la voiture)
export function impulsion(c, px, pz, nx, nz, J) {
  const m = c.spec.masse, Iz = m * c.spec.rayonGiration ** 2, co = Math.cos(c.cap), si = Math.sin(c.cap)
  const rx = px - c.x, rz = pz - c.z
  // vitesse monde
  const wx = c.u * co - c.v * si, wz = -c.u * si - c.v * co
  // couple : composante z du produit vectoriel dans le repère (x, z) est inversée par rapport au repère mathématique (z vers le sud)
  const moment = -(rx * nz - rz * nx) * J
  const nwx = wx + (nx * J) / m, nwz = wz + (nz * J) / m
  c.u = nwx * co - nwz * si; c.v = -nwx * si - nwz * co
  c.r += moment / Iz
  c.impact = Math.min(1, c.impact + Math.abs(J) / (m * 8))
}
