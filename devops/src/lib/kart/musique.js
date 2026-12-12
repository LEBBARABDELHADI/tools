// Musiques originales du jeu de kart, jouées par WebAudio (aucun fichier), dans l'esprit des musiques de jeux de kart des années 1990 :
// percussions exotiques, basse ronde ou galopante, mélodie entraînante, accords sur les contretemps. Un morceau par circuit
// (calypso à la plage, western au canyon, tribal au temple, rock à la grotte de lave), le boss en version accélérée, des jingles de fin.
// Toutes les mélodies sont composées pour ce jeu. Le tempo accélère au dernier tour.
const CLÉ = 'react-blocs-kart-musique'
const NOTES = { C: 0, 'C#': 1, Db: 1, D: 2, 'D#': 3, Eb: 3, E: 4, F: 5, 'F#': 6, Gb: 6, G: 7, 'G#': 8, Ab: 8, A: 9, 'A#': 10, Bb: 10, B: 11 }
export const midi = n => { const m = /^([A-G][#b]?)(-?\d)$/.exec(n); if (!m) throw new Error('note inconnue : ' + n); return 12 * (+m[2] + 1) + NOTES[m[1]] }
const fréq = m => 440 * Math.pow(2, (m - 69) / 12)
const QUALITÉS = { '': [0, 4, 7], m: [0, 3, 7], 7: [0, 4, 7, 10], m7: [0, 3, 7, 10], dim: [0, 3, 6] }
export function accord(nom) { const m = /^([A-G][#b]?)(m7|m|7|dim)?$/.exec(nom); if (!m) throw new Error('accord inconnu : ' + nom); return { pc: NOTES[m[1]], int: QUALITÉS[m[2] || ''] } }

// ---------- les morceaux ----------
// mélodies : 8 croches par mesure (note, '-' tenue, '.' silence) ; basse : 16 doubles-croches (R fondamentale, 3, 5, 7, 8 octave)
// batterie : 16 doubles-croches par instrument (x frappe, o frappe douce) ; accomp : moments où sonne l'accord
export const MORCEAUX = {
  plage: {
    tempo: 150, lead: 'steel', basse: 'ronde', accomp: 'orgue', motifAccomp: '..x...x...x...x.',
    batterie: { kick: 'x.......x.......', clap: '....x.......x...', shaker: 'xoooxoooxoooxooo', congaH: '..x..x....x..x..', congaB: '.......x.......x' },
    motifBasse: 'R..5R..5R..5R.5.',
    sections: {
      intro: { accords: ['F', 'C7'], mélodie: null },
      A: { accords: ['F', 'Bb', 'C7', 'F', 'F', 'Bb', 'C7', 'F'], mélodie: 'C5 . F5 . A5 . G5 F5 | D5 - F5 . Bb5 - A5 G5 | E5 . G5 . Bb5 . A5 G5 | A5 - - - F5 . . . | C5 . F5 . A5 . C6 . | D6 - C6 . Bb5 . A5 G5 | G5 . E5 . C5 . E5 G5 | F5 - - - . . . .' },
      B: { accords: ['Dm', 'Dm', 'Gm', 'Gm', 'C', 'C7', 'F', 'F'], mélodie: 'A5 . A5 . A5 G5 F5 . | D5 . F5 . A5 - - . | Bb5 . Bb5 . Bb5 A5 G5 . | D5 . G5 . Bb5 - - . | C6 . Bb5 . A5 . G5 . | E5 . G5 . Bb5 . C6 . | A5 - F5 . C5 . F5 . | F5 - - - . . . .' },
    },
    ordre: ['intro', 'A', 'B', 'A', 'B'], boucle: 1,
  },
  canyon: {
    tempo: 158, lead: 'twang', basse: 'galop', accomp: 'orgue', motifAccomp: '....x.......x...',
    batterie: { kick: 'x...x...x...x...', snare: '....x.......x...', hat: 'x.x.x.x.x.x.x.x.', cloche: 'x.....x.....x...' },
    motifBasse: 'R.RRR.RR5.55R.RR',
    sections: {
      intro: { accords: ['Em', 'Em'], mélodie: null },
      A: { accords: ['Em', 'Em', 'C', 'D', 'Em', 'Em', 'Am', 'B7'], mélodie: 'E5 . . G5 . A5 B5 . | E6 - D6 . B5 . A5 . | G5 . . E5 . G5 C6 . | B5 - A5 . F#5 - D5 . | E5 . . G5 . A5 B5 . | E6 - G6 . F#6 . E6 . | C6 . A5 . E5 . A5 C6 | B5 - - - D#5 . F#5 .' },
      B: { accords: ['C', 'D', 'Em', 'Em', 'C', 'D', 'B7', 'B7'], mélodie: 'G5 - E5 . G5 - C6 . | F#5 - D5 . F#5 - A5 . | B5 . . B5 . A5 G5 . | E5 - - - - - . . | C6 - B5 . G5 - E5 . | D6 - C6 . A5 - F#5 . | D#6 . B5 . F#5 . D#5 . | B5 - - - . . . .' },
    },
    ordre: ['intro', 'A', 'B', 'A', 'B'], boucle: 1,
  },
  temple: {
    tempo: 136, lead: 'marimba', basse: 'ronde', accomp: 'flûte', motifAccomp: 'x...............',
    batterie: { kick: 'x..x..x.x..x..x.', tom: '......x.......xx', congaH: '..x...x...x.x...', congaB: 'x.......x.......', shaker: 'o.o.o.o.o.o.o.o.', bois: '...x.......x....' },
    motifBasse: 'R..R..R.R..5..R.',
    sections: {
      intro: { accords: ['Dm', 'Dm'], mélodie: null },
      A: { accords: ['Dm', 'Dm', 'C', 'C', 'Dm', 'Dm', 'Bb', 'C'], mélodie: 'D5 . F5 . A5 . F5 . | G5 . F5 . E5 . D5 . | E5 . G5 . C6 . G5 . | E5 . D5 . C5 - - . | D5 . F5 . A5 . D6 . | C6 . A5 . G5 . F5 . | D5 . F5 . Bb5 . A5 . | G5 . E5 . C5 - - .' },
      B: { accords: ['Gm', 'Gm', 'Dm', 'Dm', 'Bb', 'C', 'Dm', 'Dm'], mélodie: 'G5 - - - Bb5 - D6 - | C6 - Bb5 - A5 - G5 - | A5 - - - F5 - D5 - | E5 - F5 - A5 - - - | Bb5 - A5 - G5 - F5 - | E5 - G5 - C6 - E6 - | D6 - - - - - - - | . . . . . . . .', lead: 'flûte' },
    },
    ordre: ['intro', 'A', 'B', 'A', 'B'], boucle: 1,
  },
  lave: {
    tempo: 164, lead: 'disto', basse: 'scie', accomp: 'cuivres', motifAccomp: 'x.........x.....',
    batterie: { kick: 'x.....x.x.......', snare: '....x.......x...', hat: 'x.x.x.x.x.x.x.x.', crash: 'x...............' },
    motifBasse: 'R.R.R.R.8.R.R.5.',
    sections: {
      intro: { accords: ['Am', 'E'], mélodie: null },
      A: { accords: ['Am', 'Am', 'F', 'G', 'Am', 'Am', 'F', 'E'], mélodie: 'A5 . . C6 . E6 . D6 | C6 . B5 . A5 . E5 . | F5 . A5 . C6 . A5 . | G5 . B5 . D6 . B5 . | A5 . . C6 . E6 . A6 | G6 . F6 . E6 . D6 . | C6 . A5 . F5 . A5 . | G#5 - - - E5 . . .' },
      B: { accords: ['Dm', 'Dm', 'Am', 'Am', 'F', 'G', 'E', 'E'], mélodie: 'D6 . F6 . A6 . F6 . | E6 . D6 . C6 . A5 . | C6 . B5 . A5 . E5 . | A5 - - - . . . . | F5 . A5 . C6 . F6 . | G5 . B5 . D6 . G6 . | G#5 . B5 . E6 . G#6 . | E6 - - - - - . .' },
    },
    ordre: ['intro', 'A', 'B', 'A', 'B'], boucle: 1,
  },
}
MORCEAUX.boss = { ...MORCEAUX.lave, tempo: 176, batterie: { ...MORCEAUX.lave.batterie, tom: '..............xx', kick: 'x..x..x.x..x....' } }

// découpe d'une section en pas de double-croche
export function compiler(texte) {
  if (!texte) return null
  const mesures = texte.split('|').map(b => b.trim().split(/\s+/))
  for (const m of mesures) if (m.length !== 8) throw new Error('mesure de ' + m.length + ' croches : ' + m.join(' '))
  const pas = mesures.flat(), notes = []
  pas.forEach((t, i) => { if (t === '-' || t === '.') return; let d = 1; while (pas[i + d] === '-') d++; notes[i * 2] = { m: midi(t), d: d * 2 } })
  return { notes, mesures: mesures.length }
}

export const musiqueActivée = () => { try { return localStorage.getItem(CLÉ) !== '0' } catch { return true } }
export const réglerMusique = v => { try { localStorage.setItem(CLÉ, v ? '1' : '0') } catch { /* stockage indisponible */ } }

export function créerMusique(son, { thème = 'plage' } = {}) {
  const S = MORCEAUX[thème] || MORCEAUX.plage
  const sections = Object.fromEntries(Object.entries(S.sections).map(([k, v]) => [k, { ...v, accords: v.accords.map(accord), mel: compiler(v.mélodie) }]))
  let sortie = null, effets = null, prochaine = 0, minuteur = 0, facteur = 1, en = false, voulu = musiqueActivée()
  let iSection = 0, mesure = 0, pas = 0, ctxCourant = null
  const dc = () => 60 / (S.tempo * facteur) / 4                 // durée d'une double-croche

  // ---------- instruments ----------
  function env(ctx, g, t, a, crête, d, fin = 0.0001) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(crête, t + a); g.gain.exponentialRampToValueAtTime(Math.max(fin, 0.0001), t + a + d) }
  function osc(ctx, type, f, t, durée, dest, vol, { a = 0.004, d = durée, filtre = null, q = 0.8, vib = 0, glisse = 0 } = {}) {
    const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.setValueAtTime(f, t)
    if (glisse) o.frequency.exponentialRampToValueAtTime(Math.max(20, f * glisse), t + Math.min(durée, 0.25))
    let n = o
    if (vib) { const l = ctx.createOscillator(), lg = ctx.createGain(); l.frequency.value = 5.6; lg.gain.setValueAtTime(0, t); lg.gain.linearRampToValueAtTime(f * vib, t + 0.15); l.connect(lg); lg.connect(o.frequency); l.start(t); l.stop(t + durée + 0.05) }
    if (filtre) { const b = ctx.createBiquadFilter(); b.type = 'lowpass'; b.frequency.value = filtre; b.Q.value = q; n.connect(b); n = b }
    n.connect(g); g.connect(dest); env(ctx, g, t, a, vol, d); o.start(t); o.stop(t + a + d + 0.05)
  }
  function bruit(ctx, tampon, t, durée, vol, type, fr, q = 1, dest = sortie) {
    if (!tampon) return
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = tampon; f.type = type; f.frequency.value = fr; f.Q.value = q
    env(ctx, g, t, 0.002, vol, durée); s.connect(f); f.connect(g); g.connect(dest); s.start(t, Math.random() * 1.5, durée + 0.05)
  }
  function lead(ctx, type, m, t, d) {
    const f = fréq(m)
    if (type === 'steel') { osc(ctx, 'sine', f, t, d, sortie, 0.11, { d: Math.min(d, 0.5) }); osc(ctx, 'sine', f * 2.01, t, d, sortie, 0.04, { d: Math.min(d, 0.25) }); osc(ctx, 'sine', f * 3.98, t, d, effets, 0.02, { d: 0.12 }) }
    else if (type === 'marimba') { osc(ctx, 'sine', f, t, d, sortie, 0.14, { d: 0.32 }); osc(ctx, 'sine', f * 4, t, d, sortie, 0.035, { d: 0.06 }); osc(ctx, 'triangle', f, t, d, effets, 0.03, { d: 0.25 }) }
    else if (type === 'twang') { osc(ctx, 'sawtooth', f, t, d, sortie, 0.05, { filtre: 2200, q: 2, vib: 0.008, d: Math.max(0.12, d * 0.95) }); osc(ctx, 'sawtooth', f, t, d, effets, 0.03, { filtre: 1800, d: Math.max(0.12, d * 0.9) }) }
    else if (type === 'disto') { osc(ctx, 'sawtooth', f, t, d, distorsion(ctx), 0.07, { filtre: 3200, vib: 0.006, d: Math.max(0.12, d * 0.95) }); osc(ctx, 'square', f * 1.005, t, d, effets, 0.015, { filtre: 2400, d: Math.max(0.12, d * 0.9) }) }
    else if (type === 'flûte') { osc(ctx, 'sine', f, t, d, sortie, 0.09, { a: 0.05, vib: 0.012, d: Math.max(0.2, d * 0.95) }); osc(ctx, 'triangle', f * 2, t, d, effets, 0.015, { a: 0.06, d: Math.max(0.2, d * 0.9) }) }
  }
  let disto = null
  function distorsion(ctx) {
    if (disto) return disto
    const w = ctx.createWaveShaper(), c = new Float32Array(512); for (let i = 0; i < 512; i++) { const x = (i * 2) / 512 - 1; c[i] = ((1 + 6) * x) / (1 + 6 * Math.abs(x)) }
    w.curve = c; const g = ctx.createGain(); g.gain.value = 0.55; w.connect(g); g.connect(sortie); disto = w; return w
  }
  function basse(ctx, type, m, t, d) {
    const f = fréq(m)
    if (type === 'ronde') { osc(ctx, 'triangle', f, t, d, sortie, 0.2, { d: Math.min(d, 0.35) }); osc(ctx, 'sine', f / 2, t, d, sortie, 0.12, { d: Math.min(d, 0.3) }) }
    else if (type === 'galop') osc(ctx, 'sawtooth', f, t, d, sortie, 0.1, { filtre: 700, d: Math.min(d, 0.14) })
    else osc(ctx, 'sawtooth', f, t, d, sortie, 0.12, { filtre: 900, q: 3, d: Math.min(d, 0.2) })
  }
  function accomp(ctx, type, ac, t, d) {
    const notes = ac.int.map(i => { let m = 60 + ac.pc + i; while (m > 72) m -= 12; return m })
    for (const m of notes) {
      if (type === 'orgue') osc(ctx, 'square', fréq(m), t, d, sortie, 0.018, { filtre: 1800, d: Math.min(0.13, d) })
      else if (type === 'cuivres') osc(ctx, 'sawtooth', fréq(m), t, d, sortie, 0.03, { a: 0.03, filtre: 1600, d: Math.min(0.35, d) })
      else if (type === 'flûte') osc(ctx, 'sine', fréq(m), t, d, effets, 0.012, { a: 0.3, d: d * 0.9 })
    }
  }
  function batterie(ctx, tampon, nom, fort, t) {
    const v = fort ? 1 : 0.55
    if (nom === 'kick') osc(ctx, 'sine', 150, t, 0.18, sortie, 0.5 * v, { a: 0.002, glisse: 0.28 })
    else if (nom === 'snare') { bruit(ctx, tampon, t, 0.14, 0.2 * v, 'bandpass', 1900, 0.8); osc(ctx, 'triangle', 190, t, 0.08, sortie, 0.1 * v, { glisse: 0.7 }) }
    else if (nom === 'clap') { for (const dt of [0, 0.012, 0.024]) bruit(ctx, tampon, t + dt, 0.06, 0.12 * v, 'bandpass', 1500, 1.5) }
    else if (nom === 'hat') bruit(ctx, tampon, t, 0.035, 0.05 * v, 'highpass', 8000)
    else if (nom === 'shaker') bruit(ctx, tampon, t, 0.05, 0.045 * v, 'bandpass', 6500, 1.2)
    else if (nom === 'congaH') osc(ctx, 'sine', 330, t, 0.16, sortie, 0.14 * v, { glisse: 0.82 })
    else if (nom === 'congaB') osc(ctx, 'sine', 220, t, 0.2, sortie, 0.15 * v, { glisse: 0.8 })
    else if (nom === 'tom') osc(ctx, 'sine', 120, t, 0.3, sortie, 0.24 * v, { glisse: 0.6 })
    else if (nom === 'bois') osc(ctx, 'square', 880, t, 0.04, sortie, 0.04 * v, { filtre: 2500, q: 6 })
    else if (nom === 'cloche') { osc(ctx, 'square', 560, t, 0.12, sortie, 0.025 * v, { filtre: 3000 }); osc(ctx, 'square', 845, t, 0.12, sortie, 0.02 * v, { filtre: 3000 }) }
    else if (nom === 'crash') bruit(ctx, tampon, t, 1.1, 0.07 * v, 'highpass', 5000)
  }

  function programmer(c, t) {
    const { ctx, bruit: tampon } = c, nomSection = S.ordre[iSection], sec = sections[nomSection], ac = sec.accords[mesure % sec.accords.length], d = dc()
    // batterie
    for (const [nom, motif] of Object.entries(S.batterie)) { const ch = motif[pas]; if ((ch === 'x' || ch === 'o') && !(nom === 'crash' && mesure !== 0)) batterie(ctx, tampon, nom, ch === 'x', t) }
    // basse
    const b = S.motifBasse[pas]
    if (b && b !== '.' && b !== '-') { const base = 36 + ac.pc + (ac.pc > 7 ? -12 : 0); const m = b === 'R' ? base : b === '8' ? base + 12 : b === '5' ? base + 7 : b === '3' ? base + ac.int[1] : b === '7' ? base + (ac.int[3] ?? 10) : base; basse(ctx, S.basse, m, t, d * 2) }
    // accompagnement
    if (S.motifAccomp[pas] === 'x') accomp(ctx, S.accomp, ac, t, S.accomp === 'flûte' ? d * 16 : d * 2)
    // mélodie
    if (sec.mel) { const n = sec.mel.notes[(mesure % sec.mel.mesures) * 16 + pas]; if (n) lead(ctx, sec.lead || S.lead, n.m, t, n.d * d) }
    // pas suivant
    if (++pas >= 16) { pas = 0; if (++mesure >= sec.accords.length) { mesure = 0; iSection++; if (iSection >= S.ordre.length) iSection = S.boucle } }
  }
  function brancher(c) {
    ctxCourant = c.ctx
    const comp = c.ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 3; comp.connect(c.sortie)
    sortie = c.ctx.createGain(); sortie.gain.value = 0.55; sortie.connect(comp)
    // écho léger (croche pointée) pour la mélodie
    const retard = c.ctx.createDelay(1); retard.delayTime.value = dc() * 3; const fb = c.ctx.createGain(); fb.gain.value = 0.28; const lp = c.ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2500
    effets = c.ctx.createGain(); effets.gain.value = 1; effets.connect(sortie); effets.connect(retard); retard.connect(lp); lp.connect(fb); fb.connect(retard); lp.connect(sortie)
    disto = null; prochaine = c.ctx.currentTime + 0.1
  }
  function débrancher() { if (sortie) { try { sortie.disconnect() } catch { /* déjà débranché */ } } sortie = null; effets = null; disto = null; ctxCourant = null }
  function tic() {
    const c = son.contexte?.(); if (!c || c.ctx.state !== 'running' || !voulu) return
    if (!sortie || ctxCourant !== c.ctx) brancher(c)
    if (prochaine < c.ctx.currentTime - 0.5) prochaine = c.ctx.currentTime + 0.05            // après une pause, on repart sans rattrapage
    while (prochaine < c.ctx.currentTime + 0.3) { programmer(c, prochaine); prochaine += dc() }
  }
  return {
    démarrer() { if (en) return; en = true; minuteur = setInterval(tic, 50); tic() },
    arrêter() { en = false; clearInterval(minuteur); débrancher() },
    accélérer(f = 1.12) { facteur = f },
    activer(v) { voulu = !!v; réglerMusique(voulu); if (!voulu) débrancher() },
    activée: () => voulu,
    // jingle de fin de course : fanfare (victoire / podium) ou petite descente (défaite)
    jingle(type = 'victoire') {
      const c = son.contexte?.(); if (!c || c.ctx.state !== 'running') return
      en = false; clearInterval(minuteur); débrancher(); brancher(c)
      const t0 = c.ctx.currentTime + 0.05, n = 60 / 160 / 2
      const suite = type === 'défaite' ? ['G5', 'F#5', 'F5', 'E5', 'D#5'] : ['C5', 'E5', 'G5', 'C6', 'G5', 'C6', 'E6']
      suite.forEach((no, i) => { const fin = i === suite.length - 1, d = fin ? n * 6 : n; lead(c.ctx, type === 'défaite' ? 'marimba' : 'steel', midi(no), t0 + i * n, d); if (fin) for (const m of (type === 'défaite' ? ['C3', 'G3', 'C4', 'D#4'] : ['C3', 'G3', 'C4', 'E4', 'G4'])) basse(c.ctx, 'ronde', midi(m), t0 + i * n, n * 6) })
      if (type !== 'défaite') { batterie(c.ctx, c.bruit, 'crash', true, t0 + (suite.length - 1) * n); batterie(c.ctx, c.bruit, 'kick', true, t0 + (suite.length - 1) * n) }
    },
  }
}

// Musique personnelle (fichier audio choisi par le joueur) : jouée en boucle à la place de la musique du jeu, avec la même interface.
// Elle passe par la sortie générale du jeu (volume et coupure du son), accélère légèrement au dernier tour, et laisse place au jingle de fin.
export function créerMusiquePerso(son, données, { volume = 0.8 } = {}) {
  let tampon = null, source = null, gain = null, voulu = musiqueActivée(), en = false, vitesse = 1, décodage = null, minuteur = 0
  const décoder = () => {
    const c = son.contexte?.(); if (!c || décodage || tampon) return
    décodage = c.ctx.decodeAudioData(données.slice(0)).then(b => { tampon = b; if (en) jouer() }).catch(() => { tampon = null })
  }
  function jouer() {
    const c = son.contexte?.(); if (!c || !tampon || source || !voulu || c.ctx.state !== 'running') return
    gain = c.ctx.createGain(); gain.gain.value = volume; gain.connect(c.sortie)
    source = c.ctx.createBufferSource(); source.buffer = tampon; source.loop = true; source.playbackRate.value = vitesse; source.connect(gain); source.start()
  }
  function couper() { try { source?.stop() } catch { /* déjà arrêtée */ } source = null; try { gain?.disconnect() } catch { /* déjà débranché */ } gain = null }
  return {
    démarrer() { en = true; décoder(); jouer(); clearInterval(minuteur); minuteur = setInterval(() => { décoder(); if (en && !source) jouer() }, 400) },
    arrêter() { en = false; clearInterval(minuteur); couper() },
    accélérer(f = 1.12) { vitesse = f > 1 ? 1.06 : 1; if (source) source.playbackRate.value = vitesse },
    activer(v) { voulu = !!v; réglerMusique(voulu); if (!voulu) couper(); else if (en) jouer() },
    activée: () => voulu,
    jingle(type) { en = false; clearInterval(minuteur); couper(); créerMusique(son).jingle(type) },
  }
}
