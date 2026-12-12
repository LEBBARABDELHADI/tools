// Sons de la course, synthétisés avec WebAudio (aucun fichier) : moteur (régime, charge), pneus qui crissent, vent, passages de rapports, chocs, bips du départ.
const CLÉ_MUET = 'react-blocs-course-muet', CLÉ_VOL = 'react-blocs-course-volume'
const lire = (k, d) => { try { const v = localStorage.getItem(k); return v === null ? d : v } catch { return d } }
const écrire = (k, v) => { try { localStorage.setItem(k, String(v)) } catch { /* stockage indisponible */ } }

export function créerSon() {
  let ctx = null, maître = null, moteur = null, bruit = null, tampon = null, pausé = false
  let muet = lire(CLÉ_MUET, '0') === '1', volume = Number(lire(CLÉ_VOL, 0.7))
  const état = { actif: false }

  function bruitBlanc() {
    const n = ctx.sampleRate * 2, b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0)
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1
    return b
  }
  function boucleBruit(type, freq, q) {
    const s = ctx.createBufferSource(); s.buffer = tampon; s.loop = true
    const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q
    const g = ctx.createGain(); g.gain.value = 0
    s.connect(f); f.connect(g); g.connect(maître); s.start()
    return { f, g }
  }
  function courbeDistorsion(k) { const n = 256, c = new Float32Array(n); for (let i = 0; i < n; i++) { const x = (i * 2) / n - 1; c[i] = ((1 + k) * x) / (1 + k * Math.abs(x)) } return c }

  function activer() {
    try {
      if (!ctx) {
        const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return false
        // iPhone : sans cette ligne, le commutateur « silencieux » coupe tous les sons du navigateur
        try { if (navigator.audioSession) navigator.audioSession.type = 'playback' } catch { /* navigateur plus ancien */ }
        ctx = new AC(); maître = ctx.createGain(); maître.gain.value = muet ? 0 : volume; maître.connect(ctx.destination)
        tampon = bruitBlanc()
        try { const s = ctx.createBufferSource(); s.buffer = ctx.createBuffer(1, 1, 22050); s.connect(ctx.destination); s.start(0) } catch { /* ignoré */ }   // déverrouillage iOS
        // moteur : deux dents de scie (fondamentale et octave inférieure), une onde carrée (harmonique), filtrées et saturées, plus un souffle d'admission
        const mix = ctx.createGain(); mix.gain.value = 0
        const o1 = ctx.createOscillator(); o1.type = 'sawtooth'; const o2 = ctx.createOscillator(); o2.type = 'sawtooth'; const o3 = ctx.createOscillator(); o3.type = 'square'
        const g1 = ctx.createGain(), g2 = ctx.createGain(), g3 = ctx.createGain(); g1.gain.value = 0.5; g2.gain.value = 0.38; g3.gain.value = 0.16
        const filtre = ctx.createBiquadFilter(); filtre.type = 'lowpass'; filtre.frequency.value = 500; filtre.Q.value = 2.5
        const dist = ctx.createWaveShaper(); dist.curve = courbeDistorsion(5)
        const grave = ctx.createBiquadFilter(); grave.type = 'peaking'; grave.frequency.value = 120; grave.gain.value = 6
        o1.connect(g1); o2.connect(g2); o3.connect(g3); g1.connect(filtre); g2.connect(filtre); g3.connect(filtre); filtre.connect(dist); dist.connect(grave); grave.connect(mix); mix.connect(maître)
        o1.start(); o2.start(); o3.start()
        const souffle = boucleBruit('bandpass', 900, 0.8)
        moteur = { o1, o2, o3, filtre, mix, souffle }
        bruit = { pneus: boucleBruit('bandpass', 1900, 3), vent: boucleBruit('highpass', 700, 0.4), hors: boucleBruit('lowpass', 420, 0.7) }
      }
      if (ctx.state === 'suspended' && !pausé) ctx.resume().catch(() => {})     // un contexte mis en pause par le jeu n'est relancé que par reprendre()
      état.actif = ctx.state === 'running'
      return état.actif
    } catch { return false }
  }
  const t = () => ctx.currentTime

  return {
    activer,
    actif: () => !!ctx && ctx.state === 'running',
    // contexte audio et sortie générale (pour brancher une musique qui suit le volume et la coupure du son)
    contexte: () => (ctx && maître ? { ctx, sortie: maître, bruit: tampon } : null),
    estMuet: () => muet,
    volume: () => volume,
    régler(v) { muet = !!v; écrire(CLÉ_MUET, muet ? '1' : '0'); if (maître) maître.gain.setTargetAtTime(muet ? 0 : volume, t(), 0.02) },
    réglerVolume(v) { volume = Math.max(0, Math.min(1, v)); écrire(CLÉ_VOL, volume); if (maître && !muet) maître.gain.setTargetAtTime(volume, t(), 0.02) },
    // Mise à jour continue : rpm, gaz (0..1), vitesse (m/s), dérapage (0..1), surface rugueuse (0..1), cylindres
    maj({ rpm, gaz, vitesse, dérapage, rugueux, cylindres = 8, actif = true }) {
      if (!ctx || ctx.state !== 'running' || !moteur) return
      const f = (rpm / 60) * (cylindres / 2), now = t()
      moteur.o1.frequency.setTargetAtTime(f, now, 0.03); moteur.o2.frequency.setTargetAtTime(f * 0.5, now, 0.03); moteur.o3.frequency.setTargetAtTime(f * 2, now, 0.03)
      moteur.filtre.frequency.setTargetAtTime(380 + rpm * 0.55 + gaz * 900, now, 0.05)
      moteur.mix.gain.setTargetAtTime(actif ? 0.1 + 0.2 * gaz + rpm / 60000 : 0, now, 0.06)
      moteur.souffle.g.gain.setTargetAtTime(actif ? 0.03 + 0.14 * gaz : 0, now, 0.08); moteur.souffle.f.frequency.setTargetAtTime(500 + rpm * 0.4, now, 0.08)
      bruit.pneus.g.gain.setTargetAtTime(actif ? Math.min(0.28, dérapage * 0.35) * Math.min(1, vitesse / 8) : 0, now, 0.04)
      bruit.pneus.f.frequency.setTargetAtTime(1500 + dérapage * 900, now, 0.05)
      bruit.vent.g.gain.setTargetAtTime(actif ? Math.min(0.2, (vitesse / 90) ** 2 * 0.2) : 0, now, 0.1)
      bruit.hors.g.gain.setTargetAtTime(actif ? rugueux * 0.28 * Math.min(1, vitesse / 10) : 0, now, 0.08)
    },
    silence() { if (!ctx || !moteur) return; const now = t(); moteur.mix.gain.setTargetAtTime(0, now, 0.05); moteur.souffle.g.gain.setTargetAtTime(0, now, 0.05); for (const b of Object.values(bruit)) b.g.gain.setTargetAtTime(0, now, 0.05) },
    bip(aigu = false) { if (!ctx || ctx.state !== 'running') return; const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sine'; o.frequency.value = aigu ? 988 : 523; g.gain.setValueAtTime(0.0001, t()); g.gain.exponentialRampToValueAtTime(0.35, t() + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t() + (aigu ? 0.55 : 0.22)); o.connect(g); g.connect(maître); o.start(); o.stop(t() + 0.6) },
    choc(force = 0.5) {
      if (!ctx || ctx.state !== 'running') return
      const s = ctx.createBufferSource(); s.buffer = tampon; const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 700 + force * 1400; const g = ctx.createGain()
      g.gain.setValueAtTime(0.0001, t()); g.gain.exponentialRampToValueAtTime(0.15 + force * 0.5, t() + 0.005); g.gain.exponentialRampToValueAtTime(0.0001, t() + 0.35)
      s.connect(f); f.connect(g); g.connect(maître); s.start(t(), Math.random()); s.stop(t() + 0.4)
      const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(110, t()); o.frequency.exponentialRampToValueAtTime(40, t() + 0.25); const g2 = ctx.createGain(); g2.gain.setValueAtTime(0.4 * force, t()); g2.gain.exponentialRampToValueAtTime(0.0001, t() + 0.3); o.connect(g2); g2.connect(maître); o.start(); o.stop(t() + 0.35)
    },
    passage() { if (!ctx || ctx.state !== 'running') return; const s = ctx.createBufferSource(); s.buffer = tampon; const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 2600; f.Q.value = 1.2; const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t()); g.gain.exponentialRampToValueAtTime(0.09, t() + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t() + 0.1); s.connect(f); f.connect(g); g.connect(maître); s.start(t(), Math.random()); s.stop(t() + 0.12) },
    suspendre() { pausé = true; if (ctx && ctx.state === 'running') ctx.suspend().catch(() => {}) },
    reprendre() { pausé = false; if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {}) },
    détruire() { try { if (ctx) ctx.close() } catch { /* déjà fermé */ } ctx = null; moteur = null },
  }
}
