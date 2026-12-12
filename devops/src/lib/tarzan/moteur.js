// Moteur de « Tarzan » : pur (aucun DOM), pas fixe à 60 Hz, entièrement testable sous Node.
import { NIVEAUX } from './niveaux.js'

export const VUE_L = 640, VUE_H = 360
export const P = {
  w: 22, h: 44, g: 0.55, gChute: 0.72, vmax: 14, marche: 4.1, accSol: 0.55, accAir: 0.38, frein: 0.7,
  saut: 11.6, coupe: 0.5, coyote: 7, tampon: 8, rebond: 7, rebondSaut: 11, ressort: 16.5, inv: 100, pvMax: 5,
  glisseAcc: 0.42, glisseMax: 9, tir: 8.5, tirCd: 16, slamV: 15, lianePomp: 0.00065, lianeMax: 1.35, lianeCd: 16, mortT: 80,
}
export const NB_LETTRES = 6
const TYPES = {
  singe: { w: 30, h: 34, pv: 2, v: 1.1, points: 100 },
  lémurien: { w: 26, h: 26, pv: 1, v: 1.4, points: 100 },
  serpent: { w: 32, h: 16, pv: 1, v: 0.7, points: 100 },
  oiseau: { w: 28, h: 20, pv: 1, v: 1.6, points: 150 },
  aigle: { w: 34, h: 22, pv: 2, v: 1.8, points: 250 },
  sanglier: { w: 44, h: 28, pv: 3, v: 0.9, points: 250 },
  croco: { w: 74, h: 24, pv: 3, v: 1.3, points: 300 },
  panthère: { w: 76, h: 42, pv: 8, v: 1.5, points: 2000 },
  grenouille: { w: 22, h: 16, pv: 1, v: 2.2, points: 80 },
  toucan: { w: 30, h: 20, pv: 1, v: 1.5, points: 150 },
  rhino: { w: 64, h: 40, pv: 6, v: 0.8, points: 500 },
  chasseur: { w: 24, h: 46, pv: 4, v: 1.0, points: 400 },
  clayton: { w: 28, h: 50, pv: 14, v: 1.2, points: 5000 },
  alligator: { w: 76, h: 24, pv: 3, v: 1.0, points: 350 },
}
const sg = v => (v > 0 ? 1 : v < 0 ? -1 : 0)
const sec = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y

export const PV_DIFF = [7, 5, 4], VIT_DIFF = [0.85, 1, 1.2]
export function nouvelÉtat(i, opt = {}) {
  const n = NIVEAUX[i], diff = opt.diff ?? 1, hh = n.jeune ? 36 : 44, pvMax = PV_DIFF[diff]
  const s = {
    niv: i, t: 0, statut: 'jeu', largeur: n.largeur, hauteur: n.hauteur,
    x: n.début[0], y: n.début[1] - hh, w: P.w, h: hh, diff, pvMax, jeune: !!n.jeune, bonus: !!n.bonus, puissance: 0, couteau: false, coupT: 0, conseil: null, vus: {}, vx: 0, vy: 0, face: 1, sol: false, état: 'air', pente: null, sautPrev: false, tirPrev: false, bas: false,
    anim: { saut: -999, atterri: -999, vAtterri: 0, lancer: -999, typeLancer: 'fruit', touché: -999, impact: -999 },
    liane: -1, θ: 0, ω: 0, ℓ: 0, lianeCd: 0, pv: pvMax, vies: 3, fruits: 6, pièces: opt.pièces || 0, bananes: 0, score: 0, lettres: 0, croquis: 0, ennemisTués: 0,
    inv: 0, tirCd: 0, coyote: 0, tampon: 0, slam: false, dropT: 0, mortT: 0, morts: 0, étoiles: 0, point: { x: n.début[0], y: n.début[1] }, ev: [],
    solides: n.solides.map(([x, y, w, h]) => ({ x, y, w, h })),
    branches: n.branches.map(([x, y, w]) => ({ x, y, w })),
    pentes: n.pentes.map(([x0, y0, x1, y1, ch = 0]) => { const g = (y1 - y0) / (x1 - x0); const glisse = g >= 0.33, ext = glisse ? 0 : 16; return { x0, y0, x1, y1, g, glisse, x0c: x0 - ext, x1c: x1 + ext, chaîne: ch } }),
    cachettes: (n.cachettes || []).map(([x, y, contenu]) => ({ x, y, contenu, ouverte: false })),
    eau: n.eau ?? null, tyroliennes: (n.tyroliennes || []).map(([x0, y0, x1, y1]) => ({ x0, y0, x1, y1, L: Math.hypot(x1 - x0, y1 - y0) })), tyro: -1, tyroCd: 0, tyroV: 0, tyroU: 0,
    mobiles: (n.mobiles || []).map(([x0, y0, x1, y1, w, période, phase = 0, type = 'tronc']) => ({ x0, y0, x1, y1, w, période, phase, type, x: x0, y: y0, dx: 0, dy: 0, trompe: 0 })), surMobile: -1,
    cages: (n.cages || []).map(([x, yPieds, qui]) => ({ x, y: yPieds - 46, w: 40, h: 46, qui, pv: 3, vivant: true, inv: 0, libéré: -999 })), libérés: 0,
    figurants: (n.figurants || []).map(([type, x, y, face = 1, txt = '', rayon = 170]) => ({ type, x, y, face, txt, rayon, dit: false })),
    nage: !!n.nage, lances: 0, projE: [], grimpe: -1, grimpeCd: 0, grimpes: (n.grimpes || []).map(([x, y0, y1]) => ({ x, y0, y1 })), corde: -1, cordeCd: 0, cordes: (n.cordes || []).map(([x0, x1, y]) => ({ x0, x1, y })),
    horde: n.poursuite ? { x: n.poursuite.x0, v: n.poursuite.v } : null,
    lianes: n.lianes.map(l => ({ ...l })),
    ressorts: n.ressorts.map(([x, y, v]) => ({ x, y, w: 36, h: 14, t: 0, v })),
    caisses: n.caisses.map(([x, y, c]) => ({ x, y, w: 32, h: 32, contenu: c, vivant: true })),
    points: n.points.map(([x, y]) => ({ x, y, actif: false })),
    objets: n.objets.map(([t, x, y, i2]) => ({ t, x, y, i: i2 ?? 0, pris: false, init: true })), bananesInit: 0,
    ennemis: n.ennemis.map(([type, x, y, x0, x1]) => créerEnnemi(type, x, y, x0, x1)),
    proj: [], portes: [], boss: null, durs: [], arrivée: { ...n.arrivée }, arène: n.arène || null,
    stats: { lettresTot: NB_LETTRES, croquisTot: 4, bananesTot: n.objets.filter(o => o[0] === 'b').length, captifsTot: (n.cages || []).length, cachettesTot: (n.cachettes || []).length },
  }
  if (n.boss) { const b = créerEnnemi(n.boss.type || 'panthère', n.boss.x, n.boss.y, n.boss.x0, n.boss.x1); b.boss = true; s.ennemis.push(b); s.boss = b }
  reconstruire(s)
  return s
}

export function créerEnnemi(type, x, yPieds, x0, x1) {
  const d = TYPES[type]
  return { pvMax: d.pv, cd: 0, type, x: x - d.w / 2, y: yPieds - d.h, w: d.w, h: d.h, y0: yPieds - d.h, x0, x1, vx: 0, dir: -1, pv: d.pv, vivant: true, mortT: 0, étourdi: 0, t: Math.floor(x) % 60, état: 'rôde', ét: 0, vy: 0, inv: 0 }
}

function reconstruire(s) {
  s.durs.length = 0
  for (const r of s.solides) s.durs.push(r)
  for (const c of s.caisses) if (c.vivant) s.durs.push(c)
  for (const p of s.portes) s.durs.push(p)
  for (const c of s.cages) if (c.vivant) s.durs.push(c)
}

const surface = (p, fx) => p.y0 + (p.y1 - p.y0) * (Math.max(p.x0, Math.min(p.x1, fx)) - p.x0) / (p.x1 - p.x0)

function mourir(s) {
  if (s.statut !== 'jeu') return
  s.statut = 'mort'; s.mortT = 0; s.vy = -9; s.vx = 0; s.liane = -1; s.tyro = -1; s.corde = -1; s.grimpe = -1; s.surMobile = -1; s.état = 'air'; s.pente = null; s.slam = false
  s.vies--; s.morts++; s.ev.push('mort')
}

function blesser(s, depuis) {
  if (s.inv > 0 || s.statut !== 'jeu') return
  s.pv--; s.inv = P.inv; s.ev.push('touché')
  if (s.liane >= 0) { s.liane = -1; s.lianeCd = P.lianeCd; s.état = 'air' }
  if (s.tyro >= 0) { s.tyro = -1; s.tyroCd = 24; s.état = 'air' }
  s.pente = null; s.slam = false
  const dir = s.x + P.w / 2 < depuis ? -1 : 1
  s.vx = dir * 4.5; s.vy = -6; s.sol = false; s.état = 'air'
  if (s.pv <= 0) mourir(s)
}

function ramasser(s, o) {
  o.pris = true
  switch (o.t) {
    case 'b': s.pièces++; s.bananes++; if (o.init) s.bananesInit++; s.score += 10; s.ev.push('pièce'); if (s.pièces % 100 === 0) { s.vies++; s.ev.push('vie') } break
    case 'f': s.fruits = Math.min(20, s.fruits + 3); s.puissance = Math.max(s.puissance, o.i || 0); s.score += 5; s.ev.push('fruit'); break
    case 'k': s.couteau = true; s.score += 100; s.ev.push('couteau'); break
    case 'j': s.lances = Math.min(9, s.lances + 4); s.score += 100; s.ev.push('couteau'); break
    case 'g': if (s.pv < s.pvMax) { s.pv++; s.ev.push('soin') } else s.score += 50; s.ev.push('banane'); break
    case 'L': s.lettres |= 1 << o.i; s.score += 500; s.ev.push('lettre')
      if (s.lettres === (1 << NB_LETTRES) - 1) { s.vies++; s.ev.push('vie'); s.ev.push('mot') } break
    case 'c': s.croquis |= 1 << o.i; s.score += 1000; s.ev.push('croquis'); break
  }
}

function casserCaisse(s, c) {
  if (!c.vivant) return
  c.vivant = false; s.ev.push('caisse'); reconstruire(s)
  const cx = c.x + c.w / 2, cy = c.y + c.h / 2
  const ajoute = (t, i2 = 0) => s.objets.push({ t, x: cx, y: cy - 6, i: i2, pris: false })
  if (c.contenu === 'b') { for (let k = -1; k <= 1; k++) s.objets.push({ t: 'b', x: cx + k * 22, y: cy - 8 - (k === 0 ? 14 : 0), i: 0, pris: false }) }
  else if (c.contenu === 'f') ajoute('f')
  else if (c.contenu === 'g') ajoute('g')
  else if (c.contenu[0] === 'c') ajoute('c', Number(c.contenu[1]))
}

// ---------- déplacements ----------
function déplacerX(s, dx) {
  s.x += dx
  if (s.x < 0) { s.x = 0; s.vx = 0 }
  if (s.x > s.largeur - P.w) { s.x = s.largeur - P.w; s.vx = 0 }
  for (const r of s.durs) {
    if (s.x < r.x + r.w && s.x + P.w > r.x && s.y < r.y + r.h && s.y + s.h > r.y) {
      const marche = s.y + s.h - r.y   // petite marche (≤ 9 px) : on monte dessus au lieu de se bloquer
      if (marche > 0 && marche <= 9 && s.vy >= 0) { s.y = r.y - s.h; s.sol = true; continue }
      if (dx > 0) s.x = r.x - P.w; else if (dx < 0) s.x = r.x + r.w; else continue
      s.vx = 0
    }
  }
}

function déplacerY(s, dy) {
  const avant = s.y + s.h
  s.y += dy; s.sol = false
  for (const r of s.durs) {
    if (s.x < r.x + r.w && s.x + P.w > r.x && s.y < r.y + r.h && s.y + s.h > r.y) {
      if (dy > 0) { s.y = r.y - s.h; s.sol = true } else if (dy < 0) { s.y = r.y + r.h; s.vy = 0 }
    }
  }
  if (dy >= 0 && s.dropT <= 0) {
    for (const b of s.branches) {
      if (s.x + P.w > b.x + 3 && s.x < b.x + b.w - 3 && avant <= b.y + 1 && s.y + s.h >= b.y) { s.y = b.y - s.h; s.sol = true }
    }
    for (let k = 0; k < s.mobiles.length; k++) {
      const m = s.mobiles[k]   // la plate-forme a déjà bougé ce tour-ci : on tolère qu'elle ait traversé les pieds en montant
      if (s.x + P.w > m.x + 3 && s.x < m.x + m.w - 3 && avant <= m.y + 1 + Math.max(0, -m.dy) && s.y + s.h >= m.y) { s.y = m.y - s.h; s.sol = true; s.surMobile = k }
    }
  }
  if (s.sol && dy > 0) s.vy = 0
}

// Un tronc courbe est une chaîne de petits segments : on passe de l'un à l'autre sans quitter la surface.
function chercherPente(s, fx, suite) {
  const feet = s.y + s.h; let meilleur = null, dm = 1e9
  for (const p of s.pentes) {
    if (fx < p.x0c || fx > p.x1c) continue
    const sy = surface(p, fx), d = Math.abs(feet - sy)
    if (suite) { if (d < 26 && d < dm) { dm = d; meilleur = p } }
    else if (feet >= sy && feet - s.vy <= surface(p, fx - s.vx) + 8 && d < dm) { dm = d; meilleur = p }
  }
  return meilleur
}
function attacher(s, p, fx, bruit) {
  s.pente = p; s.y = surface(p, fx) - s.h; s.sol = true; s.vy = 0; s.slam = false
  if (bruit && p.glisse) s.ev.push('glisse')
}
function surPente(s, jetonSaut) {
  const fx = s.x + P.w / 2
  if (s.pente) {
    const p = s.pente
    if (jetonSaut) { s.pente = null; return }
    if (fx < p.x0c || fx > p.x1c) {
      s.pente = null
      const q = chercherPente(s, fx, true)
      if (q) { attacher(s, q, fx, !p.glisse); return }
      if (p.glisse && fx > p.x1c) s.vy = p.g * s.vx   // lancement : on garde la trajectoire du tronc
      return
    }
    s.y = surface(p, fx) - s.h; s.sol = true; s.vy = 0
    return
  }
  if (s.vy < 0) return
  const q = chercherPente(s, fx, false)
  if (q) attacher(s, q, fx, true)
}

// ---------- étape ----------
export function pas(s, e) {
  s.ev.length = 0
  if (s.statut === 'gagné' || s.statut === 'perdu') return s
  s.t++
  const vyAvant = s.vy
  const sautP = e.saut && !s.sautPrev, tirP = e.tir && !s.tirPrev
  s.sautPrev = !!e.saut; s.tirPrev = !!e.tir
  if (s.statut === 'mort') { mortAnim(s); majObjets(s); majEnnemis(s); majProj(s); majProjE(s); return s }
  if (s.inv > 0) s.inv--
  if (s.tirCd > 0) s.tirCd--
  if (s.lianeCd > 0) s.lianeCd--
  if (s.cordeCd > 0) s.cordeCd--
  if (s.grimpeCd > 0) s.grimpeCd--
  if (s.dropT > 0) s.dropT--
  if (s.tyroCd > 0) s.tyroCd--
  if (s.conseil && s.t - s.conseil.t0 > 330) s.conseil = null
  majMobiles(s)
  const dir = (e.droite ? 1 : 0) - (e.gauche ? 1 : 0)
  if (dir) s.face = dir

  if (s.liane >= 0) joueurLiane(s, e, dir, sautP)
  else if (s.tyro >= 0) joueurTyro(s, e, dir, sautP)
  else if (s.corde >= 0) joueurCorde(s, e, dir, sautP)
  else if (s.grimpe >= 0) joueurGrimpe(s, e, dir, sautP)
  else if (s.nage) joueurNage(s, e, dir)
  else joueurSol(s, e, dir, sautP)

  if (s.coupT > 0) s.coupT--
  if (tirP && s.tirCd === 0 && s.statut === 'jeu') {
    const cible = s.couteau && s.liane < 0 ? ennemiAuContact(s) : null
    if (cible) {
      // coup de couteau : corps à corps, 2 dégâts, ne consomme aucun fruit
      s.tirCd = 20; s.coupT = 12; s.ev.push('couteau_coup'); toucherEnnemi(s, cible, 2)
    } else if (s.lances > 0 && s.liane < 0) {
      // lance : tir tendu, 3 dégâts, traverse jusqu'à 2 ennemis
      s.lances--; s.tirCd = 22; s.ev.push('lancer')
      s.proj.push({ x: s.x + P.w / 2 + s.face * 16, y: s.y + 16, vx: s.face * 11, vy: 0, g: 0, vivant: true, t: 0, dmg: 3, lance: true, perce: 2, touchés: [] })
    } else if (s.fruits > 0) {
      s.fruits--; s.tirCd = P.tirCd; s.ev.push('lancer')
      const bas = !!e.bas && s.sol            // lancer « par en dessous » : tir tendu, plus rapide
      const dmg = s.puissance >= 3 ? 3 : s.puissance >= 2 ? 2 : 1
      s.proj.push({ x: s.x + P.w / 2 + s.face * 14, y: s.y + (bas ? s.h - 14 : 14), vx: s.face * (bas ? P.tir + 2 : P.tir) + (s.liane < 0 ? s.vx * 0.3 : 0), vy: bas ? 0 : -1.2, g: bas ? 0.04 : 0.22, vivant: true, t: 0, dmg, niv: s.puissance })
    }
  }
  conseils(s)
  figurantsMaj(s)
  hordeMaj(s)
  if (s.y > s.hauteur + 80) { mourir(s); s.ev.push('chute') }
  if (s.eau !== null && s.statut === 'jeu' && s.y + s.h > s.eau + 6) { s.ev.push('plouf'); mourir(s) }
  majPointsEtRessorts(s)
  majObjets(s); majEnnemis(s); majProj(s); majProjE(s)
  but(s)
  marquerAnimations(s, vyAvant)
  return s
}

// Horodatage des gestes, pour que le rendu puisse jouer des animations complètes (lancer, réception, coup reçu…)
function marquerAnimations(s, vyAvant) {
  const a = s.anim
  for (const ev of s.ev) {
    if (ev === 'saut') a.saut = s.t
    else if (ev === 'atterrit') { a.atterri = s.t; a.vAtterri = vyAvant }
    else if (ev === 'lancer') { a.lancer = s.t; a.typeLancer = s.proj.length && s.proj[s.proj.length - 1].lance ? 'lance' : 'fruit' }
    else if (ev === 'couteau_coup') { a.lancer = s.t; a.typeLancer = 'couteau' }
    else if (ev === 'touché') a.touché = s.t
    else if (ev === 'impact') a.impact = s.t
  }
}

const CONSEILS = {
  liane: "Penche-toi dans le sens du balancier pour prendre de l'élan, puis saute pour lâcher la liane !",
  glisse: 'Sur un tronc, tu glisses tout seul : saute avant le bout pour aller plus loin !',
  caisse: "Un plongeon (↓ en l'air) ou un fruit casse les caisses.",
  touché: 'Écrase les ennemis en leur sautant dessus, ou lance-leur des fruits (X).',
  couteau: 'Avec le couteau, appuie sur X tout près d’un ennemi pour le trancher.',
  porte: "La panthère charge ! Esquive-la en sautant et vise-la avec tes fruits.",
  point: 'Bien joué ! Si tu tombes, tu repartiras de ce totem.',
  tyro: 'Tu glisses de plus en plus vite ! ← → freine ou accélère, Espace te lâche avec de l\'élan.',
}
function hordeMaj(s) {
  const H = s.horde; if (!H || s.statut !== 'jeu') return
  H.x += H.v * [0.9, 1, 1.1][s.diff]
  if (s.x + P.w * 0.5 < H.x) { s.ev.push('horde'); mourir(s) }
}
function conseils(s) {
  if (s.diff >= 2) return
  if (s.nage && !s.vus.nage && s.t > 40) { s.vus.nage = true; s.conseil = { txt: 'Nage avec ← → · Espace pour monter, ↓ pour descendre. Évite les crocodiles !', t0: s.t } }
  if (s.horde && !s.vus.course && s.t > 40) { s.vus.course = true; s.conseil = { txt: 'Le troupeau arrive ! Cours sans t\'arrêter et saute les obstacles !', t0: s.t } }
  for (const ev of s.ev) {
    const k = ev === 'plongeon' || ev === 'impact' ? 'caisse' : ev
    if (CONSEILS[k] && !s.vus[k] && (k !== 'point' || s.t > 300)) { s.vus[k] = true; s.conseil = { txt: CONSEILS[k], t0: s.t }; break }
  }
}

function joueurSol(s, e, dir, sautP) {
  const enAir = !s.sol
  if (s.coyote > 0) s.coyote--
  if (sautP) s.tampon = P.tampon; else if (s.tampon > 0) s.tampon--
  if (s.sol && !(s.pente && s.pente.glisse)) s.coyote = P.coyote
  const surR = !!s.pente, surP = surR && s.pente.glisse   // surR : sur un tronc (rampe ou glissade) ; surP : glissade seulement

  // glisser vers le bas à travers une branche
  if (e.bas && s.sol && !surP && s.branches.some(b => s.x + P.w > b.x && s.x < b.x + b.w && Math.abs(s.y + s.h - b.y) < 2)) { s.dropT = 12; s.sol = false; s.y += 2 }
  // coup de poing au sol
  if (e.bas && !s.sol && !s.slam && s.vy > -3) { s.slam = true; s.vy = P.slamV; s.vx = 0; s.ev.push('plongeon') }

  if (surP) {
    s.vx += s.pente.g * P.glisseAcc + dir * 0.12
    s.vx = Math.max(-P.glisseMax, Math.min(P.glisseMax, s.vx))
    s.état = 'glisse'
  } else if (!s.slam) {
    const acc = s.sol ? P.accSol : P.accAir
    if (dir) {
      const avant = sg(s.vx) === dir ? Math.abs(s.vx) : 0
      if (avant < P.marche) { s.vx += dir * acc; if (sg(s.vx) === dir && Math.abs(s.vx) > P.marche) s.vx = dir * P.marche }
      else s.vx -= dir * (s.sol ? 0.3 : 0.04)
    } else if (s.sol) s.vx = Math.abs(s.vx) <= P.frein ? 0 : s.vx - sg(s.vx) * P.frein
    else s.vx -= sg(s.vx) * Math.min(Math.abs(s.vx), 0.03)
  }

  let saute = false
  if (s.tampon > 0 && (s.sol || s.coyote > 0 || surR) && !s.slam) { saute = true; s.vy = -P.saut; s.sol = false; s.tampon = 0; s.coyote = 0; s.ev.push('saut'); s.sautT = 0 }
  if (s.sautT !== undefined) { s.sautT++; if (!e.saut && s.vy < -4 && s.sautT > 5) { s.vy *= P.coupe; s.sautT = undefined } else if (s.vy >= 0) s.sautT = undefined }

  if (!surR || saute) s.vy = Math.min(P.vmax, s.vy + (s.vy > 0 ? P.gChute : P.g))
  if (s.slam) s.vy = P.slamV

  const mont = surR && !surP && s.vx * s.pente.g < 0   // en montée, le tronc ralentit
  déplacerX(s, mont ? s.vx * (1 - 0.28 * Math.min(1, Math.abs(s.pente.g))) : s.vx)
  if (surR && !saute) { surPente(s, false) } else {
    if (saute) { surPente(s, true) }
    const atterri = !s.sol
    déplacerY(s, s.vy)
    surPente(s, false)
    if (s.sol && atterri && enAir && s.vy >= 0) { /* atterrissage */ }
  }
  if (s.sol && enAir) {
    s.ev.push('atterrit')
    if (s.slam) { s.slam = false; plongeonImpact(s) }
  }
  if (s.slam && s.sol) { s.slam = false; plongeonImpact(s) }

  s.état = s.pente && s.pente.glisse ? 'glisse' : !s.sol ? 'air' : Math.abs(s.vx) > 0.4 ? 'court' : 'repos'

  // accrochage aux lianes
  if (!s.sol && s.lianeCd === 0 && !s.slam && s.statut === 'jeu') {
    const hx = s.x + P.w / 2, hy = s.y + 8
    for (let k = 0; k < s.lianes.length; k++) {
      const l = s.lianes[k], dx = hx - l.x, dy = hy - l.y
      if (Math.abs(dx) < 24 && dy > l.l * 0.4 && dy < l.l + 16) {
        s.liane = k; s.ℓ = Math.max(l.l * 0.5, Math.min(l.l, Math.hypot(dx, dy))); s.θ = Math.atan2(dx, dy)
        s.ω = (s.vx * Math.cos(s.θ) - s.vy * Math.sin(s.θ)) / s.ℓ
        s.ω = Math.max(-0.06, Math.min(0.06, s.ω))
        s.état = 'liane'; s.vx = s.vy = 0; s.ev.push('liane'); break
      }
    }
    if (s.liane < 0 && s.tyroCd === 0) {
      const hx = s.x + P.w / 2, hy = s.y + 4
      for (let k = 0; k < s.tyroliennes.length; k++) {
        const z = s.tyroliennes[k], xa = Math.min(z.x0, z.x1), xb = Math.max(z.x0, z.x1)
        if (hx < xa || hx > xb) continue
        const ly = z.y0 + (z.y1 - z.y0) * (hx - z.x0) / (z.x1 - z.x0)
        if (Math.abs(hy - ly) < 17 && s.vy > -4) {
          s.tyro = k; s.tyroU = Math.hypot(hx - z.x0, ly - z.y0); s.tyroV = Math.max(2.6, Math.abs(s.vx) * 0.8)
          s.vx = s.vy = 0; s.état = 'tyro'; s.ev.push('tyro'); break
        }
      }
    }
    if (s.liane < 0 && s.tyro < 0 && s.grimpeCd === 0) {
      const fx = s.x + P.w / 2
      for (let k = 0; k < s.grimpes.length; k++) {
        const g = s.grimpes[k]
        if (Math.abs(fx - g.x) < 16 && s.y + s.h > g.y0 + 12 && s.y < g.y1 - 10) { s.grimpe = k; s.x = g.x - P.w / 2; s.vx = s.vy = 0; s.état = 'grimpe'; s.ev.push('liane'); break }
      }
    }
    if (s.liane < 0 && s.tyro < 0 && s.cordeCd === 0) {
      const hx = s.x + P.w / 2, hy = s.y + 4
      for (let k = 0; k < s.cordes.length; k++) {
        const c = s.cordes[k]
        if (hx >= c.x0 && hx <= c.x1 && Math.abs(hy - c.y) < 14 && s.vy > -3) { s.corde = k; s.vx = s.vy = 0; s.y = c.y - 6; s.état = 'corde'; s.ev.push('liane'); break }
      }
    }
  }
}

// plates-formes mobiles (troncs, radeaux, Tantor) : va-et-vient sinusoïdal ; le héros posé dessus suit le mouvement
function majMobiles(s) {
  for (const m of s.mobiles) {
    const px = m.x, py = m.y, u = 0.5 - 0.5 * Math.cos(((s.t + m.phase * m.période) / m.période) * 2 * Math.PI)
    m.x = m.x0 + (m.x1 - m.x0) * u; m.y = m.y0 + (m.y1 - m.y0) * u; m.dx = m.x - px; m.dy = m.y - py
    if (m.trompe > 0) m.trompe--
  }
  if (s.surMobile < 0) return
  const m = s.mobiles[s.surMobile]
  const dessus = s.statut === 'jeu' && s.sol && s.liane < 0 && s.corde < 0 && s.grimpe < 0 && s.tyro < 0 && s.x + P.w > m.x - m.dx + 3 && s.x < m.x - m.dx + m.w - 3 && Math.abs(s.y + s.h - (m.y - m.dy)) < 4
  if (dessus) { déplacerX(s, m.dx); s.y = m.y - s.h; s.sol = true } else s.surMobile = -1
}

// tyrolienne : câble incliné, on glisse du haut vers le bas de plus en plus vite ; ←/→ pour freiner ou accélérer, saut pour lâcher
function joueurTyro(s, e, dir, sautP) {
  const z = s.tyroliennes[s.tyro], ux = (z.x1 - z.x0) / z.L, uy = (z.y1 - z.y0) / z.L
  s.tyroV = Math.min(9, s.tyroV + 0.3 * Math.max(0.05, uy) + (dir === (ux > 0 ? 1 : -1) ? 0.04 : dir ? -0.07 : 0))
  s.tyroV = Math.max(1.4, s.tyroV * 0.9985)
  s.tyroU += s.tyroV
  const fin = s.tyroU >= z.L, u = Math.min(s.tyroU, z.L)
  s.x = z.x0 + ux * u - P.w / 2; s.y = z.y0 + uy * u - 6
  s.vx = ux * s.tyroV; s.vy = uy * s.tyroV; s.face = ux >= 0 ? 1 : -1; s.état = 'tyro'; s.sol = false
  if (sautP || e.bas || fin) {
    s.vx = ux * s.tyroV; s.vy = uy * s.tyroV - (sautP ? 5.5 : 0)
    s.tyro = -1; s.tyroCd = 14; s.état = 'air'; s.ev.push(sautP ? 'saut' : 'lâche')
    s.vy = Math.max(-P.vmax, Math.min(P.vmax, s.vy))
  }
}

// personnages du film : ils parlent quand le héros s'approche (les conseils de Terk disparaissent en difficile)
export const NOMS = { kala: 'Kala', terk: 'Terk', tantor: 'Tantor', jane: 'Jane', porter: 'Professeur Porter', clayton: 'Clayton' }
function figurantsMaj(s) {
  if (s.statut !== 'jeu') return
  const px = s.x + P.w / 2
  for (const f of s.figurants) {
    if (f.dit || !f.txt || Math.abs(px - f.x) > f.rayon) continue
    if (f.type === 'terk' && s.diff >= 2) continue
    f.dit = true; s.conseil = { txt: f.txt, t0: s.t, qui: NOMS[f.type] || '' }; s.ev.push('parle')
  }
}

// cages de captifs : un plongeon, trois fruits ou une lance les brisent ; la sortie reste fermée tant qu'il en reste
function frapperCage(s, c, dégât = 1) {
  if (!c.vivant || c.inv > 0) return
  c.pv -= dégât; c.inv = 8; s.ev.push('caisse')
  if (c.pv <= 0) { c.vivant = false; c.libéré = s.t; s.libérés++; s.score += 1000; s.ev.push('libère'); reconstruire(s) }
}

// corde horizontale : on s'y suspend en sautant dessus et on se déplace à la force des bras
function joueurCorde(s, e, dir, sautP) {
  const k = s.cordes[s.corde]
  s.vx = dir * 2.6; s.vy = 0
  s.x = Math.max(k.x0 - P.w / 2, Math.min(k.x1 - P.w / 2, s.x + s.vx)); s.y = k.y - 6
  s.état = 'corde'
  if (sautP || e.bas) {
    s.corde = -1; s.cordeCd = 14; s.état = 'air'; s.sol = false
    if (sautP) { s.vy = -8.5; s.vx = dir * P.marche; s.ev.push('saut') } else { s.vy = 1 }
  }
}

// grimper : s'accrocher à un tronc vertical en sautant dessus ; ↑/Espace maintenu pour monter, ↓ pour descendre, direction + saut pour s'élancer
function joueurGrimpe(s, e, dir, sautP) {
  const g = s.grimpes[s.grimpe]
  s.x = g.x - P.w / 2; s.vx = 0; s.vy = 0; s.sol = false; s.état = 'grimpe'
  if (sautP && dir) { s.grimpe = -1; s.grimpeCd = 18; s.vx = dir * 4.2; s.vy = -8.5; s.face = dir; s.état = 'air'; s.ev.push('saut'); return }
  if (e.saut) s.y -= 2.6; else if (e.bas) s.y += 2.8
  if (s.y + s.h * 0.5 < g.y0) { s.y = g.y0 - s.h; s.grimpe = -1; s.grimpeCd = 14; s.état = 'repos'; s.ev.push('atterrit'); return }
  if (s.y + s.h > g.y1 + 2) { s.grimpe = -1; s.grimpeCd = 14; s.état = 'air' }
}

function joueurNage(s, e, dir) {
  const hy = (e.saut ? -1 : 0) + (e.bas ? 1 : 0)
  s.vx += dir * 0.32; s.vy += hy * 0.32 + (hy === 0 ? 0.03 : 0)
  s.vx *= 0.93; s.vy *= 0.93
  s.vx = Math.max(-3.8, Math.min(3.8, s.vx)); s.vy = Math.max(-3.8, Math.min(3.8, s.vy))
  s.sol = false; s.pente = null; s.slam = false
  déplacerX(s, s.vx); déplacerY(s, s.vy)
  s.état = 'nage'
}

function joueurLiane(s, e, dir, sautP) {
  const l = s.lianes[s.liane]
  s.ω += -(P.g / s.ℓ) * Math.sin(s.θ)
  if (dir && (sg(s.ω) === dir || Math.abs(s.ω) < 0.012)) s.ω += dir * P.lianePomp
  s.ω *= 0.9996
  s.θ += s.ω
  if (Math.abs(s.θ) > P.lianeMax) { s.θ = sg(s.θ) * P.lianeMax; s.ω *= 0.5 }
  s.x = l.x + s.ℓ * Math.sin(s.θ) - P.w / 2; s.y = l.y + s.ℓ * Math.cos(s.θ) - 8
  s.face = sg(s.ω) || s.face
  s.état = 'liane'
  if (sautP || e.bas) {
    s.vx = s.ℓ * s.ω * Math.cos(s.θ); s.vy = -s.ℓ * s.ω * Math.sin(s.θ) - (sautP ? 3 : 0)
    s.liane = -1; s.lianeCd = P.lianeCd; s.état = 'air'; s.ev.push(sautP ? 'saut' : 'lâche'); s.sol = false
    s.vx = Math.max(-12, Math.min(12, s.vx)); s.vy = Math.max(-P.vmax, Math.min(P.vmax, s.vy))
  }
}

function plongeonImpact(s) {
  s.ev.push('impact')
  const cx = s.x + P.w / 2, py = s.y + s.h
  // trous cachés dans le sol ou les troncs : un plongeon les ouvre et fait jaillir leur contenu
  for (const k of s.cachettes) if (!k.ouverte && Math.abs(k.x - cx) < 50 && Math.abs(k.y - py) < 30) {
    k.ouverte = true; s.ev.push('cachette'); s.score += 50
    const sorte = k.contenu[0] === 'c' ? 'c' : k.contenu, n = sorte === 'b' ? 5 : sorte === 'g' ? 2 : 1
    for (let i = 0; i < n; i++) s.objets.push({ t: sorte, x: k.x + (i - (n - 1) / 2) * 20, y: k.y - 30 - (i % 2) * 14, i: sorte === 'c' ? Number(k.contenu[1]) : sorte === 'f' ? 2 : 0, pris: false })
  }
  for (const c of s.caisses) if (c.vivant && Math.abs(c.x + c.w / 2 - cx) < 60 && Math.abs(c.y + c.h - py) < 40) casserCaisse(s, c)
  for (const c of s.cages) if (c.vivant && Math.abs(c.x + c.w / 2 - cx) < 70 && Math.abs(c.y + c.h - py) < 40) frapperCage(s, c, 3)
  // Tantor : un plongeon sur son dos et il lance le héros en l'air d'un coup de trompe
  if (s.surMobile >= 0 && s.mobiles[s.surMobile].type === 'tantor') {
    const m = s.mobiles[s.surMobile]; m.trompe = 28; s.vy = -19; s.sol = false; s.surMobile = -1; s.pente = null; s.ev.push('ressort'); s.ev.push('trompe')
  }
  for (const en of s.ennemis) if (en.vivant && en.type !== 'oiseau' && Math.abs(en.x + en.w / 2 - cx) < 70 && Math.abs(en.y + en.h - py) < 30) toucherEnnemi(s, en, 2)
}

function mortAnim(s) {
  s.mortT++
  s.vy += P.g; s.y += s.vy
  if (s.mortT >= P.mortT) {
    if (s.vies <= 0) { s.statut = 'perdu'; s.ev.push('perdu'); return }
    s.statut = 'jeu'; s.x = s.point.x - P.w / 2; s.y = s.point.y - s.h; s.vx = s.vy = 0; s.pv = s.pvMax; s.inv = 140
    s.sol = false; s.état = 'air'; s.coyote = 0; s.liane = -1; s.lianeCd = 20; s.pente = null; if (s.horde) s.horde.x = s.point.x - 480; s.ev.push('réapparition')
  }
}

function majPointsEtRessorts(s) {
  const cx = s.x + P.w / 2
  for (const p of s.points) if (!p.actif && cx >= p.x && Math.abs(s.y + s.h - p.y) < 160) { p.actif = true; s.point = { x: p.x, y: p.y }; s.ev.push('point') }
  for (const r of s.ressorts) {
    if (r.t > 0) r.t--
    if (s.vy > 0 && s.liane < 0 && s.x + P.w > r.x && s.x < r.x + r.w && s.y + s.h >= r.y && s.y + s.h - s.vy <= r.y + 6) {
      s.vy = -P.ressort; s.sol = false; s.pente = null; s.slam = false; r.t = 14; s.ev.push('ressort')
    }
  }
}

function majObjets(s) {
  if (s.statut !== 'jeu') return
  const cx = s.x + P.w / 2, cy = s.y + s.h / 2
  for (const o of s.objets) {
    if (o.pris) continue
    const r = o.t === 'L' || o.t === 'c' ? 26 : 22
    if (Math.abs(o.x - cx) < r && Math.abs(o.y - cy) < r + 8) ramasser(s, o)
  }
}

function ennemiAuContact(s) {
  const x0 = s.face > 0 ? s.x + P.w : s.x - 34, x1 = x0 + 34
  for (const en of s.ennemis) if (en.vivant && en.x < x1 && en.x + en.w > x0 && en.y < s.y + s.h && en.y + en.h > s.y) return en
  return null
}

function toucherEnnemi(s, en, dégât) {
  if (!en.vivant) return
  if (en.boss && en.état === 'charge' && dégât < 2) return
  if (en.inv > 0) return
  en.pv -= dégât; en.inv = 12; s.ev.push('coup')
  if (en.boss) en.étourdi = Math.max(en.étourdi, en.type === 'clayton' ? 8 : 20)
  if (en.pv <= 0) { en.vivant = false; en.mortT = 0; s.score += TYPES[en.type].points; s.ennemisTués++; s.ev.push('ennemi'); if (en.boss) s.ev.push('boss') }
  else en.étourdi = Math.max(en.étourdi, 30)
}

function majEnnemis(s) {
  const px = s.x + P.w / 2
  for (const c of s.cages) if (c.inv > 0) c.inv--
  for (const en of s.ennemis) {
    if (!en.vivant) { if (en.mortT < 40) en.mortT++; continue }
    if (en.inv > 0) en.inv--
    en.t++
    if (en.type === 'panthère') bossIA(s, en)
    else if (en.type === 'clayton') claytonIA(s, en)
    else if (en.étourdi > 0) en.étourdi--
    else {
      const d = TYPES[en.type], vit = VIT_DIFF[s.diff]
      if (en.type === 'aigle') {
        // vol ondulé ; pique vers le héros quand il passe dessous, puis remonte
        if (en.état === 'pique') { en.ét++; en.x += en.vx; en.y += en.vy; if (en.ét > 38 || en.y > en.y0 + 150) { en.état = 'remonte'; en.ét = 0 } }
        else if (en.état === 'remonte') { en.y += (en.y0 - en.y) * 0.06; en.x += en.dir * d.v * vit; if (Math.abs(en.y - en.y0) < 4) en.état = 'rôde' }
        else {
          en.x += en.dir * d.v * vit; en.y = en.y0 + Math.sin(en.t / 24) * 22
          if (en.x < en.x0) en.dir = 1; else if (en.x + en.w > en.x1) en.dir = -1
          const dx = px - (en.x + en.w / 2), dy = s.y - en.y
          if (s.statut === 'jeu' && en.ét++ > 90 && Math.abs(dx) < 140 && dy > 40 && dy < 260) { en.état = 'pique'; en.ét = 0; const L = Math.hypot(dx, dy) || 1; en.vx = (dx / L) * 4.5; en.vy = (dy / L) * 4.5; en.dir = dx >= 0 ? 1 : -1 }
        }
      } else if (en.type === 'sanglier' || en.type === 'rhino') {
        const dx = px - (en.x + en.w / 2), mêmeNiveau = Math.abs(s.y + s.h - (en.y + en.h)) < 40
        if (en.état === 'prépare') { en.ét++; if (en.ét > 34) { en.état = 'charge'; en.ét = 0; en.vx = en.dir * (en.type === 'rhino' ? 5.4 : 4.4) * vit } }
        else if (en.état === 'charge') { en.ét++; en.x += en.vx; if (en.x < en.x0 || en.x + en.w > en.x1 || en.ét > 60) { en.x = Math.max(en.x0, Math.min(en.x1 - en.w, en.x)); en.état = 'repos'; en.ét = 0; en.étourdi = 40 } }
        else {
          if (en.état === 'repos') en.état = 'rôde'
          en.x += en.dir * d.v * vit
          if (en.x < en.x0) { en.x = en.x0; en.dir = 1 } else if (en.x + en.w > en.x1) { en.x = en.x1 - en.w; en.dir = -1 }
          if (s.statut === 'jeu' && mêmeNiveau && Math.abs(dx) < 230 && (en.ét = (en.ét || 0) + 1) > 20) { en.dir = dx >= 0 ? 1 : -1; en.état = 'prépare'; en.ét = 0 }
        }
      } else if (en.type === 'grenouille') {
        // bonds réguliers
        if (en.état === 'saut') { en.x += en.vx; en.vy += 0.45; en.y += en.vy; if (en.y >= en.y0) { en.y = en.y0; en.état = 'rôde'; en.ét = 0 } }
        else if (++en.ét > 55) { if (en.x <= en.x0 + 4) en.dir = 1; else if (en.x + en.w >= en.x1 - 4) en.dir = -1; en.état = 'saut'; en.vy = -7; en.vx = en.dir * d.v * vit }
        en.x = Math.max(en.x0, Math.min(en.x1 - en.w, en.x))
      } else if (en.type === 'toucan') {
        // vole et lâche des noix de coco au-dessus du héros
        en.x += en.dir * d.v * vit; en.y = en.y0 + Math.sin(en.t / 26) * 14
        if (en.x < en.x0) en.dir = 1; else if (en.x + en.w > en.x1) en.dir = -1
        if (en.cd > 0) en.cd--
        else if (s.statut === 'jeu' && Math.abs(px - (en.x + en.w / 2)) < 26 && s.y > en.y) { en.cd = 100; s.projE.push({ type: 'noix', x: en.x + en.w / 2, y: en.y + en.h, vx: en.dir * 0.6, vy: 1, g: 0.3, vivant: true, t: 0 }); s.ev.push('noix') }
      } else if (en.type === 'chasseur') {
        // patrouille ; s'arrête, vise puis tire quand le héros est à portée
        const dx = px - (en.x + en.w / 2), àPortée = Math.abs(dx) < 340 && Math.abs(s.y + s.h - (en.y + en.h)) < 90 && s.statut === 'jeu'
        if (en.cd > 0) en.cd--
        if (en.état === 'vise') { en.dir = dx >= 0 ? 1 : -1; if (++en.ét > 42 * (s.diff === 2 ? 0.75 : 1)) { tirer(s, en, en.dir); en.état = 'rôde'; en.cd = 80; en.ét = 0 } }
        else {
          en.x += en.dir * d.v * vit
          if (en.x < en.x0) { en.x = en.x0; en.dir = 1 } else if (en.x + en.w > en.x1) { en.x = en.x1 - en.w; en.dir = -1 }
          if (àPortée && en.cd === 0) { en.état = 'vise'; en.ét = 0 }
        }
      } else if (en.type === 'alligator') {
        // patrouille à fleur d'eau ; mâchoires ouvertes quand le héros passe au-dessus, puis bondit
        if (en.état === 'bondit') { en.vy += 0.5; en.y += en.vy; en.x += en.dir * 1.4; if (en.y >= en.y0) { en.y = en.y0; en.état = 'rôde'; en.ét = 0; en.cd = 70 } }
        else if (en.état === 'prépare') { if (++en.ét > 20 / vit) { en.état = 'bondit'; en.vy = -10.5; s.ev.push('croc') } }
        else {
          if (en.cd > 0) en.cd--
          en.x += en.dir * d.v * vit
          if (en.x < en.x0) { en.x = en.x0; en.dir = 1 } else if (en.x + en.w > en.x1) { en.x = en.x1 - en.w; en.dir = -1 }
          const dx = px - (en.x + en.w / 2), haut = en.y - (s.y + s.h)
          if (s.statut === 'jeu' && en.cd === 0 && Math.abs(dx) < 80 && haut > -12 && haut < 150) { en.état = 'prépare'; en.ét = 0; en.dir = dx >= 0 ? 1 : -1 }
        }
      } else if (en.type === 'oiseau') {
        en.vx = en.dir * d.v; en.x += en.vx; en.y = en.y0 + Math.sin(en.t / 22) * 34
        if (en.x < en.x0) en.dir = 1; else if (en.x + en.w > en.x1) en.dir = -1
      } else {
        const proche = en.type === 'singe' && Math.abs(px - (en.x + en.w / 2)) < 150 && Math.abs(s.y + s.h - (en.y + en.h)) < 50 && s.statut === 'jeu'
        const v = (proche ? 2.2 : d.v) * vit
        if (proche) en.dir = px > en.x + en.w / 2 ? 1 : -1
        en.x += en.dir * v
        if (en.x < en.x0) { en.x = en.x0; en.dir = 1 } else if (en.x + en.w > en.x1) { en.x = en.x1 - en.w; en.dir = -1 }
      }
    }
    if (s.statut !== 'jeu') continue
    const hit = { x: en.x + 3, y: en.y + 2, w: en.w - 6, h: en.h - 3 }
    if (sec(s, hit) && s.inv === 0) {
      const dessus = s.vy > 0.5 && s.liane < 0 && s.y + s.h - s.vy * 1.5 <= en.y + 12
      if (dessus && !(en.boss && en.état === 'charge')) {
        toucherEnnemi(s, en, 1); s.vy = -P.rebond - (s.sautPrev ? 4 : 0); s.sol = false; s.pente = null; s.ev.push('écrase')
      } else if (en.étourdi === 0 || en.boss) blesser(s, en.x + en.w / 2)
    }
  }
}

function tirer(s, en, dir) {
  s.projE.push({ type: 'balle', x: en.x + en.w / 2 + dir * 16, y: en.y + 16, vx: dir * 6.5, vy: 0, g: 0, vivant: true, t: 0 }); s.ev.push('coup_feu')
}

function majProjE(s) {
  for (const p of s.projE) {
    if (!p.vivant) continue
    p.t++; p.x += p.vx; p.y += p.vy; p.vy += p.g
    if (p.t > 160 || p.y > s.hauteur + 40) { p.vivant = false; continue }
    for (const r of s.durs) if (p.x > r.x && p.x < r.x + r.w && p.y > r.y && p.y < r.y + r.h) { p.vivant = false; break }
    if (p.vivant && s.statut === 'jeu' && p.x > s.x && p.x < s.x + P.w && p.y > s.y && p.y < s.y + s.h) { p.vivant = false; if (s.inv === 0) blesser(s, p.x - p.vx * 4) }
  }
  let j = 0
  for (let i = 0; i < s.projE.length; i++) if (s.projE[i].vivant) s.projE[j++] = s.projE[i]
  s.projE.length = j
}

// Clayton : garde ses distances, vise et tire en rafale, puis fonce à la machette (vulnérable après la charge)
function claytonIA(s, b) {
  const px = s.x + P.w / 2, bx = b.x + b.w / 2, dir = px > bx ? 1 : -1, dist = Math.abs(px - bx)
  if (!s.arène || s.x < s.arène.x) { b.état = 'attend'; return }
  porteArène(s)
  if (b.étourdi > 0) { b.étourdi--; return }
  b.ét++; b.dir = dir
  if (b.état === 'attend') { b.état = 'rôde'; b.ét = 0 }
  if (b.état === 'rôde') {
    if (dist > 230) b.x += dir * 1.3; else if (dist < 140) b.x -= dir * 1.1
    if (b.ét > 80) { b.ét = 0; b.état = b.t % 3 === 0 ? 'charge' : 'vise'; if (b.état === 'charge') b.vx = dir * 5.5 }
  } else if (b.état === 'vise') {
    if (b.ét === 36 || b.ét === 48 || b.ét === 60) tirer(s, b, dir)
    if (b.ét > 70) { b.état = 'rôde'; b.ét = 0 }
  } else if (b.état === 'charge') {
    b.x += b.vx
    if (b.ét > 45 || b.x <= b.x0 || b.x + b.w >= b.x1) { b.état = 'rôde'; b.ét = 0; b.étourdi = 50 }
  }
  b.x = Math.max(b.x0, Math.min(b.x1 - b.w, b.x))
}

function porteArène(s) {
  if (s.portes.length === 0 && s.x > s.arène.x + 40 && s.statut === 'jeu') { s.portes.push({ x: s.arène.porte, y: 0, w: 40, h: Math.max(700, s.hauteur) }); reconstruire(s); s.ev.push('porte') }
}

function bossIA(s, b) {
  const px = s.x + P.w / 2, bx = b.x + b.w / 2
  const dir = px > bx ? 1 : -1
  if (!s.arène || s.x < s.arène.x) { b.état = 'attend'; return }
  if (b.étourdi > 0) { b.étourdi--; b.état = b.état === 'charge' ? 'rôde' : b.état }
  b.ét++
  if (b.état === 'attend') { b.état = 'rôde'; b.ét = 0 }
  if (b.état === 'rôde') {
    b.dir = dir; if (b.étourdi === 0) b.x += dir * 1.5
    if (b.ét > 90) { b.état = Math.abs(px - bx) < 260 && (b.t % 2 === 0) ? 'prépare' : 'saute'; b.ét = 0; b.dir = dir; if (b.état === 'saute') { b.vy = -12; b.vx = dir * 4.2 } }
  } else if (b.état === 'prépare') {
    b.dir = dir; if (b.ét > 40) { b.état = 'charge'; b.ét = 0; b.vx = dir * 7 }
  } else if (b.état === 'charge') {
    b.x += b.vx
    if (b.ét > 55 || b.x < b.x0 || b.x + b.w > b.x1) { b.état = 'rôde'; b.ét = 0; b.étourdi = 45 }
  } else if (b.état === 'saute') {
    b.x += b.vx; b.vy += 0.55; b.y += b.vy
    if (b.y >= b.y0) { b.y = b.y0; b.état = 'rôde'; b.ét = 0; b.vy = 0 }
  }
  b.x = Math.max(b.x0, Math.min(b.x1 - b.w, b.x))
  porteArène(s)   // la porte de l'arène se referme derrière le joueur
}

function majProj(s) {
  for (const p of s.proj) {
    if (!p.vivant) continue
    p.t++; p.x += p.vx; p.y += p.vy; p.vy += p.g ?? 0.22
    if (p.t > (p.lance ? 70 : 110) || p.y > s.hauteur) { p.vivant = false; continue }
    for (const r of s.durs) {
      if (p.x > r.x && p.x < r.x + r.w && p.y > r.y && p.y < r.y + r.h) { p.vivant = false; if (r.contenu !== undefined) casserCaisse(s, r); else if (r.qui !== undefined) frapperCage(s, r, p.dmg || 1); break }
    }
    if (!p.vivant) continue
    for (const en of s.ennemis) {
      if (en.vivant && p.x > en.x && p.x < en.x + en.w && p.y > en.y && p.y < en.y + en.h) {
        if (p.lance) { if (p.touchés.includes(en)) continue; p.touchés.push(en); toucherEnnemi(s, en, p.dmg); if (--p.perce <= 0) { p.vivant = false; break } continue }
        toucherEnnemi(s, en, p.dmg || 1); p.vivant = false; break
      }
    }
  }
  let j = 0
  for (let i = 0; i < s.proj.length; i++) if (s.proj[i].vivant) s.proj[j++] = s.proj[i]
  s.proj.length = j
}

function but(s) {
  if (s.statut !== 'jeu') return
  if (s.boss && s.boss.vivant) return
  const a = s.arrivée
  if (s.cages.some(c => c.vivant)) {
    if (s.x + P.w > a.x - 60 && !s.vus.cages) { s.vus.cages = true; s.conseil = { txt: `Libère tous les captifs avant de partir (${s.libérés}/${s.stats.captifsTot}) !`, t0: s.t, qui: 'Terk' } }
    return
  }
  if (s.x < a.x + a.l && s.x + P.w > a.x && s.y < a.y + a.h && s.y + s.h > a.y) {
    s.statut = 'gagné'; s.étoiles = étoiles(s); s.ev.push('victoire')
  }
}

// critères de complétion d'un niveau : les trois premiers donnent les étoiles, les cinq ensemble donnent le « 100 % »
export function critères(s) {
  return {
    terminé: s.statut === 'gagné',
    lettres: s.lettres === (1 << NB_LETTRES) - 1,
    croquis: s.croquis === (1 << s.stats.croquisTot) - 1,
    secrets: s.cachettes.every(k => k.ouverte),
    pièces: s.bananesInit >= Math.ceil(0.9 * s.stats.bananesTot),
  }
}
export function étoiles(s) { const c = critères(s); return (c.terminé ? 1 : 0) + (c.terminé && c.lettres ? 1 : 0) + (c.terminé && c.croquis ? 1 : 0) }
export const nbBits = n => { let k = 0; while (n) { k += n & 1; n >>= 1 } return k }

// ---------- caméra ----------
export function créerCaméra(s) { const c = { x: 0, y: 0 }; recaler(c, s); return c }
const borne = (v, a, b) => Math.max(a, Math.min(b, v))
export function recaler(c, s) {
  c.x = borne(s.x + P.w / 2 - VUE_L / 2, 0, s.largeur - VUE_L)
  c.y = borne(s.y - 200, 0, s.hauteur - VUE_H)
}
export function majCaméra(c, s) {
  if (s.statut === 'mort' && s.mortT > 8) return c
  const cible = s.x + P.w / 2 + s.face * 70 + (s.état === 'glisse' || s.état === 'tyro' ? s.vx * 14 : 0) - VUE_L / 2
  c.x += (borne(cible, 0, s.largeur - VUE_L) - c.x) * 0.1
  const cy = borne(s.y - 190, 0, s.hauteur - VUE_H)
  c.y += (cy - c.y) * (s.sol || s.liane >= 0 ? 0.09 : 0.05)
  c.x = borne(c.x, 0, s.largeur - VUE_L); c.y = borne(c.y, 0, s.hauteur - VUE_H)
  return c
}
