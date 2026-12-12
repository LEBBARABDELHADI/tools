// Commandes du kart : clavier, manette et écran tactile fusionnés en { volant, gaz, frein, saut, turbo, objet } (volant : −1 droite … +1 gauche).
// saut est maintenu (saut puis glissade en tournant) ; turbo et objet sont des appuis ponctuels.
const TOUCHES = {
  gauche: ['ArrowLeft', 'KeyA', 'KeyQ'], droite: ['ArrowRight', 'KeyD'], gaz: ['ArrowUp', 'KeyW', 'KeyZ'], frein: ['ArrowDown', 'KeyS'],
  saut: ['Space', 'KeyJ'], turbo: ['ShiftLeft', 'ShiftRight', 'KeyK', 'KeyB'], objet: ['KeyE', 'KeyX', 'Enter', 'KeyL'], pause: ['KeyP', 'Escape'], muet: ['KeyM'],
}
const nom = code => Object.keys(TOUCHES).find(k => TOUCHES[k].includes(code))

export function créerEntrées({ surPause, surMuet, surGeste, actif = () => true } = {}) {
  const bas = new Set(), tactile = { volant: 0, gaz: 0, frein: 0, saut: 0, turbo: false, objet: false }, pad = {}
  let objet = false, turbo = false
  const kd = e => {
    if (e.target && /^(input|textarea|select)$/i.test(e.target.tagName)) return
    const k = nom(e.code); if (!k) return
    e.preventDefault(); if (e.repeat) return
    if (k === 'pause') surPause?.(); else if (k === 'muet') surMuet?.(); else if (k === 'objet') objet = true; else if (k === 'turbo') turbo = true
    bas.add(k); surGeste?.()
  }
  const ku = e => { const k = nom(e.code); if (k) bas.delete(k) }
  const perte = () => bas.clear()
  const front = (c, v, f) => { const a = pad[c]; pad[c] = v; if (v && !a) f?.() }
  return {
    attacher() { window.addEventListener('keydown', kd); window.addEventListener('keyup', ku); window.addEventListener('blur', perte) },
    détacher() { window.removeEventListener('keydown', kd); window.removeEventListener('keyup', ku); window.removeEventListener('blur', perte) },
    tactile,
    vider() { bas.clear(); tactile.volant = tactile.gaz = tactile.frein = tactile.saut = 0; tactile.turbo = tactile.objet = false; objet = turbo = false },
    lire({ autoGaz = false } = {}) {
      if (!actif()) return { volant: 0, gaz: 0, frein: 1, saut: false, turbo: false, objet: false }
      let volant = (bas.has('gauche') ? 1 : 0) - (bas.has('droite') ? 1 : 0), gaz = bas.has('gaz') ? 1 : 0, frein = bas.has('frein') ? 1 : 0, saut = bas.has('saut'), t = turbo, o = objet
      // manette standard : stick, RT/A gaz, LT/X frein, R1 saut, L1 turbo, B objet, Start pause
      const g = Array.from((typeof navigator !== 'undefined' && navigator.getGamepads?.()) || []).find(p => p && p.connected)
      if (g) {
        const ax = Math.abs(g.axes[0]) > 0.12 ? g.axes[0] : 0; if (ax) volant = -ax
        gaz = Math.max(gaz, g.buttons[7]?.value || 0, g.buttons[0]?.pressed ? 1 : 0); frein = Math.max(frein, g.buttons[6]?.value || 0, g.buttons[2]?.pressed ? 1 : 0)
        if (g.buttons[5]?.pressed) saut = true
        front('l1', !!g.buttons[4]?.pressed, () => { t = true }); front('b', !!(g.buttons[1]?.pressed || g.buttons[3]?.pressed), () => { o = true }); front('st', !!g.buttons[9]?.pressed, surPause)
        if (g.buttons[14]?.pressed) volant = 1; if (g.buttons[15]?.pressed) volant = -1
      }
      if (tactile.volant) volant = tactile.volant
      if (tactile.gaz) gaz = Math.max(gaz, tactile.gaz)
      if (tactile.frein) frein = Math.max(frein, tactile.frein)
      if (tactile.saut) saut = true
      if (tactile.turbo) { t = true; tactile.turbo = false }
      if (tactile.objet) { o = true; tactile.objet = false }
      if (autoGaz && !frein) gaz = 1
      objet = false; turbo = false
      return { volant: Math.max(-1, Math.min(1, volant)), gaz, frein, saut, turbo: t, objet: o }
    },
  }
}
