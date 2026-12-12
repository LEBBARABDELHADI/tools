// Kart « arcade » façon jeux de kart des années 1990 : saut, glissade (dérapage) pendant laquelle une jauge se remplit,
// tapes turbo au bon moment (jusqu'à 3 par glissade), réserves de turbo, sauts sur tremplins, caisse piégée sur la tête, masque d'invincibilité.
// Module pur (pas de DOM), pas fixe de 1/60 s.
import { normaliserAngle } from '../course/piste.js'

export const PAS = 1 / 60
export const MUR = 4                 // largeur par défaut du bas-côté avant le mur (chaque circuit peut la changer)
export const G = 30                  // gravité « arcade » (m/s²)
export const FENÊTRE = [0.7, 1.12]   // jauge de glissade : zone où la tape turbo réussit
export const SAUTS_TNT = 4           // nombre de sauts pour se débarrasser de la caisse piégée
const borner = (x, a, b) => (x < a ? a : x > b ? b : x)

// Six personnages originaux : les statistiques changent la façon de conduire
export const PERSOS = [
  { id: 'zephyr', nom: 'Zéphyr', espèce: 'panda roux', emoji: '🦊', corps: 0xd4562a, kart: 0x2f7de1, vitesse: 1, accél: 1, adhérence: 1, poids: 1, desc: 'Le héros toujours souriant, lunettes de course sur le front : équilibré, idéal pour débuter.' },
  { id: 'bulle', nom: 'Bulle', espèce: 'pingouin', emoji: '🐧', corps: 0x2b3a55, kart: 0xf2f2f2, vitesse: 0.97, accél: 1.18, adhérence: 1.15, poids: 0.85, desc: 'Léger et nerveux : accélère fort et tourne court.' },
  { id: 'rouille', nom: 'Rouille', espèce: 'robot', emoji: '🤖', corps: 0xb86a3a, kart: 0xd23a2a, vitesse: 1.05, accél: 0.88, adhérence: 0.9, poids: 1.2, desc: 'Costaud : la plus grande vitesse de pointe.' },
  { id: 'nova', nom: 'Nova', espèce: 'chouette', emoji: '🦉', corps: 0x8a5ad0, kart: 0xffc83a, vitesse: 1.0, accél: 1.05, adhérence: 1.05, poids: 0.95, desc: 'Précise : excellente dans les enchaînements.' },
  { id: 'gus', nom: 'Gus', espèce: 'ours', emoji: '🐻', corps: 0x8a5a36, kart: 0x2fa38a, vitesse: 1.03, accél: 0.95, adhérence: 0.95, poids: 1.3, desc: 'Lourd : pousse les adversaires sans reculer.' },
  { id: 'mirza', nom: 'Mirza', espèce: 'grenouille', emoji: '🐸', corps: 0xe0508a, kart: 0x7a3ad0, vitesse: 0.96, accél: 1.22, adhérence: 1.2, poids: 0.8, desc: 'Agile : démarre vite et glisse facilement.' },
]
// Le boss du mode Aventure (personnage original) : plus rapide, il sème des pièges derrière lui
export const BOSS = { id: 'vorax', nom: 'Comte Vorax', espèce: 'vautour', emoji: '🦅', corps: 0x3a2a4a, kart: 0x1a1a1a, vitesse: 1.06, accél: 1.05, adhérence: 1.05, poids: 1.4, desc: 'Le maître des circuits. Il faut le battre pour gagner la coupe d\'or.' }
export const persoPar = id => (id === BOSS.id ? BOSS : PERSOS.find(p => p.id === id) || PERSOS[0])

export function nouveauKart(perso, { x, y, z, cap }) {
  return {
    perso, x, y, z, cap, vx: 0, vz: 0, u: 0, w: 0, h: 0, vh: 0, enLair: false, tempsAir: 0,
    giration: 0, spin: 0, noyé: 0, invul: 0, bouclier: 0, masque: 0, ralenti: 0, tnt: 0, secousses: 0, nitro: false,
    réserve: 0, puissance: 1, dérive: 0, jauge: 0, turbosGlissade: 0, raté: 0, sautPrécédent: false,
    fruits: 0, objet: null, surface: 'route', p: null, signaux: [], vitesseMaxEff: 34, volant: 0,
  }
}

// Ajoute du turbo en réserve (le kart garde une vitesse de pointe plus élevée tant que la réserve n'est pas vide)
export function ajouterTurbo(k, secondes, puissance) {
  k.réserve = Math.min(4, Math.max(k.réserve, 0) + secondes); k.puissance = Math.max(k.réserve > secondes + 0.05 ? k.puissance : 1, puissance)
}

// Saut : hop court au sol (sert à lancer une glissade et à secouer la caisse piégée), ou envol sur un tremplin
export function sauter(k, vitesse = 5.2) { if (k.enLair && vitesse < 8) return false; k.vh = vitesse; k.enLair = true; k.tempsAir = 0; return true }

// cmd : { volant (−1 droite … +1 gauche), gaz 0..1, frein 0..1, saut (maintenu), turbo (appui ponctuel) }
export function avancerKart(k, cmd, piste, dt = PAS) {
  const pr = k.perso, vb = 34 * pr.vitesse, mur = piste.mur ?? MUR
  for (const c of ['invul', 'bouclier', 'spin', 'noyé', 'masque', 'ralenti', 'raté']) if (k[c] > 0) k[c] = Math.max(0, k[c] - dt)
  if (k.réserve > 0) { k.réserve = Math.max(0, k.réserve - dt); if (k.réserve === 0) k.puissance = 1 }
  const libre = k.spin <= 0 && k.noyé <= 0
  const volant = libre ? borner(cmd.volant || 0, -1, 1) : 0, gaz = libre ? cmd.gaz || 0 : 0, frein = libre ? cmd.frein || 0 : 0
  const saut = libre && !!cmd.saut, appuiSaut = saut && !k.sautPrécédent
  k.sautPrécédent = saut; k.volant = volant
  let u = k.vx * Math.cos(k.cap) + k.vz * -Math.sin(k.cap)

  // 1. saut et caisse piégée sur la tête
  if (appuiSaut && !k.enLair) {
    sauter(k); k.signaux.push('saut')
    if (k.tnt > 0 && ++k.secousses >= SAUTS_TNT) { k.tnt = 0; k.secousses = 0; k.signaux.push('tnt-éjectée') }
  }
  if (k.tnt > 0) { k.tnt -= dt; if (k.tnt <= 0) { k.tnt = 0; k.secousses = 0; k.signaux.push('tnt-boum') } }

  // 2. glissade : on la lance en sautant tout en tournant ; la jauge se remplit, une tape turbo dans la zone rouge donne un turbo
  if (k.dérive === 0 && saut && libre && u > 0.45 * vb && Math.abs(volant) > 0.3) { k.dérive = Math.sign(volant); k.jauge = 0; k.turbosGlissade = 0 }
  if (k.dérive !== 0 && (!saut || u < 0.3 * vb || !libre)) { k.dérive = 0; k.jauge = 0 }
  if (k.dérive !== 0) {
    k.jauge += dt / 0.85
    if (cmd.turbo && k.turbosGlissade < 3) {
      if (k.jauge >= FENÊTRE[0] && k.jauge <= FENÊTRE[1]) { const n = ++k.turbosGlissade; ajouterTurbo(k, [0, 0.9, 1.05, 1.25][n], [1, 1.2, 1.27, 1.34][n]); k.jauge = 0; k.signaux.push('turbo' + n) }
      else if (k.jauge >= 0.35) { ajouterTurbo(k, 0.35, 1.12); k.jauge = 0; k.turbosGlissade++; k.signaux.push('turbo-faible') }
    }
    if (k.jauge > 1.3) { k.jauge = 0; k.raté = 0.45; k.signaux.push('raté') }           // trop tard : le moteur pétarade
  }

  // 3. lacet : le cap tourne, la vitesse garde un moment sa direction (c'est ce qui fait glisser)
  const sens = u < -0.5 ? -1 : 1, rapport = Math.min(1, Math.abs(u) / 8), air = k.enLair ? 0.45 : 1
  let lacet
  if (k.dérive !== 0) lacet = k.dérive * (0.75 + 0.62 * volant * k.dérive) * 1.45 * pr.adhérence * air      // volant dans le sens de la glissade : on serre ; à l'opposé : on élargit
  else lacet = volant * (2.2 - 0.9 * Math.min(1, Math.abs(u) / vb)) * pr.adhérence * rapport * sens * air
  if (k.spin > 0) k.giration += 13 * dt; else k.giration = 0
  k.cap = normaliserAngle(k.cap + lacet * dt)

  // 4. vitesse avant / latérale dans le repère du kart
  const fx = Math.cos(k.cap), fz = -Math.sin(k.cap), lx = -Math.sin(k.cap), lz = -Math.cos(k.cap)
  u = k.vx * fx + k.vz * fz; let w = k.vx * lx + k.vz * lz
  const hors = k.surface === 'bas-côté' && !k.enLair
  let vmax = vb * (1 + 0.012 * k.fruits)
  if (k.réserve > 0) vmax *= k.puissance
  if (k.masque > 0) vmax = Math.max(vmax, vb * 1.28)
  if (k.ralenti > 0) vmax *= 0.68
  if (hors && k.réserve <= 0 && k.masque <= 0) vmax *= 0.55
  k.vitesseMaxEff = vmax
  if (!k.enLair) {
    if (gaz > 0) u += (vmax - u) * 0.95 * pr.accél * gaz * dt * (u < vmax ? 1 : 3)
    else u -= u * 0.4 * dt
    if (k.réserve > 0 || k.masque > 0) u += (vmax - u) * 3.5 * dt
    if (u > vmax) u -= (u - vmax) * 1.5 * dt
    if (frein > 0) { if (u > 0.5) u -= 42 * frein * dt; else u = Math.max(-9, u - 15 * frein * dt) }
    if (k.dérive === 0) u -= Math.abs(volant) * Math.max(0, u) * 0.09 * dt          // les virages serrés coûtent un peu de vitesse
    const grip = (k.dérive ? 1.8 : 7.5) * pr.adhérence * (hors ? 0.7 : 1)
    if (k.dérive !== 0) {
      // en glissade, la vitesse se réaligne sur le cap sans perdre son élan : la vitesse latérale est rendue vers l'avant
      const V = Math.hypot(u, w); w *= Math.exp(-grip * dt); u = Math.sign(u || 1) * Math.sqrt(Math.max(0, V * V - w * w)) * (1 - 0.06 * dt)
    } else w *= Math.exp(-grip * dt)
  }
  if (k.spin > 0) { u *= Math.exp(-3 * dt); w *= Math.exp(-3 * dt) }
  k.u = u; k.w = w
  k.vx = fx * u + lx * w; k.vz = fz * u + lz * w
  k.x += k.vx * dt; k.z += k.vz * dt

  // 5. piste : bas-côté, mur, hauteur
  const p = piste.projeter(k.x, k.z, k.p ? k.p.i : -1), d = p.d, ad = Math.abs(d)
  k.surface = ad <= p.hw ? 'route' : 'bas-côté'
  if (ad > p.hw + mur) {
    const sg = Math.sign(d), nx = p.nx * sg, nz = p.nz * sg, exc = ad - (p.hw + mur)
    k.x -= nx * exc; k.z -= nz * exc
    const vn = k.vx * nx + k.vz * nz
    if (vn > 0) { k.vx -= 1.6 * vn * nx; k.vz -= 1.6 * vn * nz; k.vx *= 0.9; k.vz *= 0.9; if (vn > 5) k.signaux.push('mur') }
  }
  k.p = piste.projeter(k.x, k.z, p.i)
  if (k.enLair) {
    k.vh -= G * dt; k.h += k.vh * dt; k.tempsAir += dt
    if (k.h <= 0) {
      k.h = 0; k.vh = 0; k.enLair = false
      if (k.tempsAir > 0.55) { ajouterTurbo(k, Math.min(1.4, (k.tempsAir - 0.3) * 1.4), 1.22); k.signaux.push('atterrissage-turbo') }
      k.tempsAir = 0
    }
  }
  k.y = k.p.y + k.h
}

// Tête-à-queue (explosion, fusée, fiole) : le bouclier et le masque protègent ; renvoie vrai si le kart est touché
export function toucher(k, { durée = 1.3, envol = 0, fruitsPerdus = 3 } = {}) {
  if (k.invul > 0 || k.masque > 0) return false
  if (k.bouclier > 0) { k.bouclier = 0; k.invul = 0.8; k.signaux.push('bouclier'); return false }
  k.spin = durée; k.invul = durée + 1.4; k.dérive = 0; k.jauge = 0; k.réserve = 0; k.puissance = 1
  if (envol) sauter(k, envol)
  k.fruits = Math.max(0, k.fruits - fruitsPerdus)
  k.signaux.push('touché'); return true
}
