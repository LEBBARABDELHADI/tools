// Sons de « Tarzan » : synthèse WebAudio 100 % originale (percussions de jungle + marimba pentatonique). Aucun fichier requis.
const CLÉ_MUET = 'react-blocs-tarzan-muet', CLÉ_VM = 'react-blocs-tarzan-vol-musique', CLÉ_VE = 'react-blocs-tarzan-vol-effets'
const lire = (k, d) => { try { const v = localStorage.getItem(k); return v === null ? d : v } catch { return d } }
const écrire = (k, v) => { try { localStorage.setItem(k, String(v)) } catch { /* stockage indisponible */ } }

let ctx = null, maître = null, bMusique = null, bEffets = null, bruitTampon = null
let muet = lire(CLÉ_MUET, '0') === '1'
const vols = { musique: Number(lire(CLÉ_VM, 0.6)), effets: Number(lire(CLÉ_VE, 0.8)) }
let minuteur = null, étape = 0, prochain = 0, niveauMus = 0, voulu = false, déverrouillé = false
let bAmb = null, eauAmb = false, drone = null

export function activer() {
  try {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext
      if (!AC) return false
      ctx = new AC()
      maître = ctx.createGain(); maître.gain.value = muet ? 0 : 1; maître.connect(ctx.destination)
      bMusique = ctx.createGain(); bMusique.gain.value = vols.musique * 0.5; bMusique.connect(maître)
      bEffets = ctx.createGain(); bEffets.gain.value = vols.effets * 0.7; bEffets.connect(maître)
      bAmb = ctx.createGain(); bAmb.gain.value = vols.musique * 0.9; bAmb.connect(maître)
      const n = ctx.sampleRate; bruitTampon = ctx.createBuffer(1, n, n)
      const d = bruitTampon.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1
    }
    if (ctx.state === 'suspended') ctx.resume().catch(() => {})
    if (!déverrouillé) {
      déverrouillé = true
      try { if (navigator.audioSession) navigator.audioSession.type = 'playback' } catch { /* iOS ancien */ }
      const t = ctx.createBufferSource(); t.buffer = ctx.createBuffer(1, 1, 22050); t.connect(ctx.destination); t.start(0)
    }
    if (voulu && !minuteur) démarrer()
    return ctx.state === 'running'
  } catch { return false }
}
export const actif = () => !!(ctx && ctx.state === 'running')
export const estMuet = () => muet
export function régler(v) { muet = !!v; écrire(CLÉ_MUET, muet ? '1' : '0'); if (maître) maître.gain.value = muet ? 0 : 1 }
export const volume = t => vols[t === 'effets' ? 'effets' : 'musique']
export function régler_volume(t, v) {
  const k = t === 'effets' ? 'effets' : 'musique'; vols[k] = Math.max(0, Math.min(1, v)); écrire(k === 'effets' ? CLÉ_VE : CLÉ_VM, vols[k])
  if (k === 'musique' && bMusique) bMusique.gain.value = vols.musique * 0.5
  if (k === 'musique' && bAmb) bAmb.gain.value = vols.musique * 0.9
  if (k === 'effets' && bEffets) bEffets.gain.value = vols.effets * 0.7
}

function ton(f, t, d, { type = 'sine', v = 0.3, a = 0.005, f2 = null, bus = bEffets } = {}) {
  const o = ctx.createOscillator(), g = ctx.createGain()
  o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + d)
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + d)
  o.connect(g); g.connect(bus); o.start(t); o.stop(t + d + 0.05)
}
function bruit(t, d, { v = 0.2, f = 2000, bus = bEffets, q = 1 } = {}) {
  const s = ctx.createBufferSource(); s.buffer = bruitTampon; s.loop = true
  const fl = ctx.createBiquadFilter(); fl.type = 'bandpass'; fl.frequency.value = f; fl.Q.value = q
  const g = ctx.createGain(); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + d)
  s.connect(fl); fl.connect(g); g.connect(bus); s.start(t); s.stop(t + d + 0.05)
}

const EFFETS = {
  saut: t => ton(300, t, 0.18, { type: 'triangle', f2: 640, v: 0.25 }),
  atterrit: t => bruit(t, 0.07, { v: 0.12, f: 400 }),
  pièce: t => { ton(988, t, 0.07, { type: 'square', v: 0.09 }); ton(1480, t + 0.05, 0.14, { type: 'square', v: 0.09 }) },
  banane: t => { ton(330, t, 0.1, { type: 'triangle', v: 0.22 }); ton(440, t + 0.07, 0.14, { type: 'triangle', v: 0.22 }) },
  couteau: t => { for (let i = 0; i < 3; i++) ton([700, 940, 1250][i], t + i * 0.06, 0.12, { type: 'triangle', v: 0.2 }) },
  couteau_coup: t => { bruit(t, 0.1, { v: 0.22, f: 3500, q: 2 }); ton(900, t, 0.1, { type: 'sawtooth', v: 0.08, f2: 300 }) },
  fruit: t => ton(520, t, 0.12, { type: 'triangle', v: 0.2, f2: 780 }),
  régime: t => { ton(520, t, 0.1, { type: 'triangle' }); ton(660, t + 0.08, 0.1, { type: 'triangle' }); ton(880, t + 0.16, 0.18, { type: 'triangle' }) },
  soin: t => ton(440, t, 0.3, { type: 'sine', f2: 880, v: 0.25 }),
  lettre: t => { for (let i = 0; i < 4; i++) ton([660, 880, 990, 1320][i], t + i * 0.07, 0.2, { type: 'triangle', v: 0.22 }) },
  croquis: t => { for (let i = 0; i < 5; i++) ton([523, 659, 784, 1047, 1319][i], t + i * 0.08, 0.28, { type: 'triangle', v: 0.22 }) },
  lancer: t => { bruit(t, 0.12, { v: 0.1, f: 1500 }); ton(700, t, 0.1, { type: 'triangle', f2: 350, v: 0.12 }) },
  coup: t => { bruit(t, 0.1, { v: 0.25, f: 900 }); ton(160, t, 0.12, { type: 'square', v: 0.15, f2: 90 }) },
  écrase: t => { ton(240, t, 0.12, { type: 'square', v: 0.2, f2: 120 }); bruit(t, 0.06, { v: 0.1, f: 600 }) },
  ennemi: t => ton(420, t, 0.25, { type: 'sawtooth', v: 0.12, f2: 90 }),
  touché: t => { ton(260, t, 0.3, { type: 'sawtooth', v: 0.2, f2: 70 }); bruit(t, 0.15, { v: 0.15, f: 700 }) },
  mort: t => { for (let i = 0; i < 4; i++) ton(440 - i * 70, t + i * 0.14, 0.22, { type: 'triangle', v: 0.22 }) },
  caisse: t => { bruit(t, 0.2, { v: 0.35, f: 500 }); ton(110, t, 0.15, { type: 'square', v: 0.2, f2: 60 }) },
  impact: t => { ton(90, t, 0.25, { type: 'sine', v: 0.5, f2: 40 }); bruit(t, 0.15, { v: 0.2, f: 300 }) },
  plongeon: t => ton(500, t, 0.18, { type: 'sawtooth', v: 0.1, f2: 150 }),
  ressort: t => ton(250, t, 0.3, { type: 'triangle', f2: 1100, v: 0.25 }),
  liane: t => { bruit(t, 0.1, { v: 0.1, f: 3000 }); ton(330, t, 0.1, { type: 'triangle', v: 0.12 }) },
  lâche: t => ton(500, t, 0.1, { type: 'triangle', f2: 800, v: 0.12 }),
  glisse: t => bruit(t, 0.35, { v: 0.14, f: 1200, q: 0.5 }),
  point: t => { for (let i = 0; i < 3; i++) ton([392, 523, 659][i], t + i * 0.08, 0.2, { type: 'triangle', v: 0.2 }) },
  vie: t => { for (let i = 0; i < 5; i++) ton([523, 659, 784, 1047, 1319][i], t + i * 0.07, 0.2, { type: 'square', v: 0.1 }) },
  mot: t => { for (let i = 0; i < 6; i++) ton([523, 659, 784, 1047, 1319, 1568][i], t + i * 0.09, 0.3, { type: 'triangle', v: 0.25 }) },
  porte: t => { ton(80, t, 0.5, { type: 'sine', v: 0.5, f2: 40 }); bruit(t, 0.4, { v: 0.25, f: 250 }) },
  boss: t => { for (let i = 0; i < 4; i++) ton(330 * 2 ** (i / 3), t + i * 0.12, 0.35, { type: 'triangle', v: 0.25 }) },
  noix: t => ton(700, t, 0.25, { type: 'sine', f2: 200, v: 0.15 }),
  coup_feu: t => { bruit(t, 0.18, { v: 0.45, f: 1200, q: 0.6 }); ton(120, t, 0.15, { type: 'square', v: 0.2, f2: 50 }) },
  victoire: t => { const m = [523, 659, 784, 1047, 784, 1047, 1319]; m.forEach((f, i) => ton(f, t + i * 0.13, 0.3, { type: 'triangle', v: 0.25 })) },
  perdu: t => { for (let i = 0; i < 5; i++) ton(392 - i * 55, t + i * 0.18, 0.35, { type: 'triangle', v: 0.2 }) },
  pause: t => ton(440, t, 0.1, { type: 'triangle', v: 0.15 }),
  réapparition: t => ton(330, t, 0.25, { type: 'sine', f2: 660, v: 0.2 }),
  plouf: t => { bruit(t, 0.4, { v: 0.4, f: 500, q: 0.7 }); ton(190, t, 0.3, { type: 'sine', v: 0.4, f2: 60 }) },
  croc: t => { ton(120, t, 0.25, { type: 'sawtooth', v: 0.18, f2: 70 }); bruit(t + 0.22, 0.1, { v: 0.3, f: 1800, q: 2 }) },
  libère: t => { bruit(t, 0.12, { v: 0.3, f: 2500, q: 2 }); for (let i = 0; i < 4; i++) ton([392, 523, 659, 784][i], t + 0.1 + i * 0.09, 0.25, { type: 'triangle', v: 0.22 }) },
  trompe: t => { ton(300, t, 0.55, { type: 'sawtooth', v: 0.2, f2: 760 }); ton(450, t + 0.05, 0.5, { type: 'square', v: 0.07, f2: 1050 }) },
  parle: t => { ton(520, t, 0.06, { type: 'triangle', v: 0.1 }); ton(660, t + 0.08, 0.07, { type: 'triangle', v: 0.1 }) },
  tyro: t => { bruit(t, 0.6, { v: 0.2, f: 2500, q: 0.4 }); ton(900, t, 0.3, { type: 'sine', v: 0.07, f2: 1500 }) },
}
export const NOMS_EFFETS = Object.keys(EFFETS)
export function sfx(nom) {
  if (!ctx || ctx.state !== 'running' || muet) return
  const f = EFFETS[nom]; if (f) try { f(ctx.currentTime + 0.005) } catch { /* contexte fermé */ }
}

// Musique : 16 pas par mesure (croche), tambours + marimba (gamme pentatonique), une mélodie par niveau.
const NOTE = d => 220 * 2 ** (d / 12)
const PENTA = [0, 3, 5, 7, 10, 12, 15, 17, 19, 22]   // degrés en demi-tons
const MÉLODIES = [
  // chaque mesure : 16 pas, -1 = silence, sinon indice dans PENTA
  [[3, -1, 4, -1, 5, -1, 4, 3, -1, 2, -1, 3, -1, -1, -1, -1], [3, -1, 4, -1, 6, -1, 5, 4, -1, 3, -1, 2, 1, -1, -1, -1], [5, -1, 6, -1, 7, -1, 6, 5, -1, 4, -1, 5, -1, -1, 3, -1], [2, -1, 3, -1, 4, 3, 2, -1, 1, -1, 2, -1, 0, -1, -1, -1]],
  [[5, -1, -1, 4, -1, 3, -1, -1, 4, -1, 5, -1, 6, -1, 5, -1], [4, -1, -1, 3, -1, 2, -1, -1, 3, -1, 4, -1, 5, -1, 4, -1], [6, -1, 7, -1, 6, -1, 5, -1, 4, -1, 5, 6, -1, 5, -1, -1], [3, -1, 2, -1, 3, -1, 4, -1, 3, 2, -1, 1, -1, -1, 0, -1]],
  [[0, -1, 2, 0, -1, 2, 3, -1, 2, -1, 0, -1, 3, -1, 4, -1], [0, -1, 2, 0, -1, 2, 4, -1, 3, -1, 2, -1, 1, -1, 0, -1], [5, -1, 4, 5, -1, 4, 3, -1, 4, -1, 5, -1, 6, -1, 7, -1], [6, -1, 5, -1, 4, -1, 3, 2, -1, 3, -1, 2, 1, -1, 0, -1]],
  // marais : lent, notes espacées
  [[0, -1, -1, -1, 2, -1, -1, -1, 3, -1, -1, -1, 2, -1, -1, -1], [0, -1, -1, -1, 2, -1, -1, -1, 4, -1, 3, -1, 2, -1, -1, -1], [5, -1, -1, -1, 4, -1, -1, -1, 3, -1, -1, -1, 2, -1, -1, -1], [1, -1, -1, -1, 0, -1, -1, -1, -1, -1, -1, -1, 2, -1, 1, -1]],
  // nuit : motif obstiné et tendu
  [[0, -1, 0, -1, 3, -1, 0, -1, 2, -1, 0, -1, 4, -1, 3, -1], [0, -1, 0, -1, 3, -1, 0, -1, 2, -1, 3, -1, 5, -1, 4, -1], [0, -1, 0, -1, 4, -1, 0, -1, 3, -1, 0, -1, 6, -1, 5, -1], [7, -1, 5, -1, 4, -1, 3, -1, 2, -1, 3, -1, 1, -1, 0, -1]],
]
const TEMPO = [0.17, 0.15, 0.135, 0.2, 0.14]
function jouerPas() {
  while (prochain < ctx.currentTime + 0.25) {
    const m = MÉLODIES[niveauMus % MÉLODIES.length], mes = Math.floor(étape / 16) % m.length, p = étape % 16, t = prochain
    const n = m[mes][p]
    if (n >= 0) { ton(NOTE(PENTA[n]) * 2, t, 0.35, { type: 'sine', v: 0.45, bus: bMusique }); ton(NOTE(PENTA[n]) * 4, t, 0.12, { type: 'triangle', v: 0.1, bus: bMusique }) }
    if (p % 8 === 0) ton(NOTE(PENTA[0]) / 2, t, 0.4, { type: 'triangle', v: 0.5, bus: bMusique })
    if (p % 8 === 4 && mes % 2 === 1) ton(NOTE(PENTA[3]) / 2, t, 0.3, { type: 'triangle', v: 0.35, bus: bMusique })
    if (p % 4 === 0) { ton(110, t, 0.18, { type: 'sine', f2: 55, v: p % 8 === 0 ? 0.8 : 0.5, bus: bMusique }) }
    else if (p % 2 === 0) bruit(t, 0.05, { v: 0.12, f: 5000, bus: bMusique })
    if (p === 6 || p === 14) ton(190, t, 0.12, { type: 'sine', f2: 120, v: 0.45, bus: bMusique })
    prochain += TEMPO[niveauMus % TEMPO.length]; étape++
  }
}
// Ambiance de jungle : oiseaux, trilles, cris lointains, insectes (ou bulles sous l'eau), tirés au hasard
function sonsAmbiance() {
  const t = ctx.currentTime + 0.02, r = Math.random(), a = { type: 'sine', bus: bAmb }
  if (eauAmb) {
    if (r < 0.05) for (let i = 0; i < 3; i++) ton(300 + Math.random() * 500, t + i * 0.07, 0.12, { ...a, f2: 900 + Math.random() * 600, v: 0.05 })
    else if (r > 0.996) ton(80, t, 1.2, { ...a, f2: 55, v: 0.09 })
    return
  }
  if (r < 0.035) { const f = 2200 + Math.random() * 2200; for (let i = 0; i < 2 + Math.floor(Math.random() * 4); i++) ton(f, t + i * 0.09, 0.07, { ...a, f2: f * 1.35, v: 0.05 }) }
  else if (r < 0.045) { const f = 3000 + Math.random() * 1500; for (let i = 0; i < 8; i++) ton(f + (i % 2) * 400, t + i * 0.045, 0.04, { ...a, v: 0.035 }) }
  else if (r < 0.049) { for (let i = 0; i < 3; i++) ton(520 - i * 40, t + i * 0.18, 0.16, { type: 'triangle', bus: bAmb, f2: 380 - i * 30, v: 0.045 }) }
  else if (r < 0.052) { ton(330, t, 0.35, { ...a, f2: 290, v: 0.05 }); ton(330, t + 0.45, 0.35, { ...a, f2: 290, v: 0.05 }) }
}
function démarrerDrone() {
  if (drone || eauAmb) return
  const src = ctx.createBufferSource(); src.buffer = bruitTampon; src.loop = true
  const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 4800; f.Q.value = 6
  const g = ctx.createGain(); g.gain.value = 0.012
  const lfo = ctx.createOscillator(), prof = ctx.createGain(); lfo.frequency.value = 7; prof.gain.value = 0.009; lfo.connect(prof); prof.connect(g.gain)
  src.connect(f); f.connect(g); g.connect(bAmb); src.start(); lfo.start()
  drone = { src, lfo }
}
function arrêterDrone() { if (drone) { try { drone.src.stop(); drone.lfo.stop() } catch { /* déjà arrêté */ } drone = null } }
function démarrer() { étape = 0; prochain = ctx.currentTime + 0.1; démarrerDrone(); minuteur = setInterval(() => { if (ctx && ctx.state === 'running') { jouerPas(); if (!muet) sonsAmbiance() } else if (ctx) prochain = Math.max(prochain, ctx.currentTime) }, 60) }
export function musique(marche, niveau = 0, options = {}) {
  voulu = !!marche; niveauMus = niveau; eauAmb = !!options.eau
  if (!marche) { if (minuteur) { clearInterval(minuteur); minuteur = null } if (ctx) arrêterDrone(); return }
  if (ctx && !minuteur) démarrer()
}
export function suspendre() { if (ctx && ctx.state === 'running') ctx.suspend().catch(() => {}) }
export function reprendre() { if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {}) }
export const __état = () => ({ contexte: ctx ? ctx.state : null, muet, vols: { ...vols }, musique: !!minuteur, ambiance: !!drone || (!!minuteur && eauAmb) })
