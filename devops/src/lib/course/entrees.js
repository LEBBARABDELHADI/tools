// Commandes de la course : clavier, manette et écran tactile fusionnés en un seul état { volant, gaz, frein, freinMain, replacer }.
// volant : −1 (tout à droite) … +1 (tout à gauche) comme dans la physique ; l'interface tactile fournit des valeurs analogiques.
const TOUCHES = {
  gauche: ['ArrowLeft', 'KeyA', 'KeyQ'], droite: ['ArrowRight', 'KeyD'], gaz: ['ArrowUp', 'KeyW', 'KeyZ'], frein: ['ArrowDown', 'KeyS'], freinMain: ['Space'],
  caméra: ['KeyC'], replacer: ['KeyR', 'Backspace'], pause: ['KeyP', 'Escape'], muet: ['KeyM'],
}
const nomTouche = code => Object.keys(TOUCHES).find(k => TOUCHES[k].includes(code))

export function créerEntrées({ surPause, surCaméra, surMuet, surGeste, actif = () => true } = {}) {
  const enfoncées = new Set(), tactile = { volant: 0, gaz: 0, frein: 0, freinMain: 0, replacer: false }
  const pad = { précédent: {} }
  let appareil = 'clavier', manette = null
  const bas = e => {
    if (e.target && /^(input|textarea|select)$/i.test(e.target.tagName)) return
    const k = nomTouche(e.code); if (!k) return
    if (['gauche', 'droite', 'gaz', 'frein', 'freinMain'].includes(k) || e.code.startsWith('Arrow') || e.code === 'Space') e.preventDefault()
    appareil = manette ? 'manette' : 'clavier'
    if (e.repeat) return
    if (k === 'pause') surPause?.(); else if (k === 'caméra') surCaméra?.(); else if (k === 'muet') surMuet?.(); else if (k === 'replacer') tactile.replacer = true
    enfoncées.add(k); surGeste?.()
  }
  const haut = e => { const k = nomTouche(e.code); if (k) enfoncées.delete(k) }
  const perte = () => { enfoncées.clear() }
  const connexion = e => { manette = e.gamepad?.id ?? 'manette' }
  const déconnexion = () => { manette = null }
  const front = (clé, valeur, rappel) => { const avant = pad.précédent[clé]; pad.précédent[clé] = valeur; if (valeur && !avant) rappel?.() }

  return {
    attacher() { window.addEventListener('keydown', bas); window.addEventListener('keyup', haut); window.addEventListener('blur', perte); window.addEventListener('gamepadconnected', connexion); window.addEventListener('gamepaddisconnected', déconnexion) },
    détacher() { window.removeEventListener('keydown', bas); window.removeEventListener('keyup', haut); window.removeEventListener('blur', perte); window.removeEventListener('gamepadconnected', connexion); window.removeEventListener('gamepaddisconnected', déconnexion) },
    tactile,
    vider() { enfoncées.clear(); tactile.volant = tactile.gaz = tactile.frein = tactile.freinMain = 0; tactile.replacer = false },
    appareil: () => appareil,
    // état à appliquer à ce pas de simulation
    lire({ autoGaz = false } = {}) {
      if (!actif()) return { volant: 0, gaz: 0, frein: 1, freinMain: 0, replacer: false }
      let volant = 0, gaz = 0, frein = 0, freinMain = 0
      if (enfoncées.has('gauche')) volant += 1; if (enfoncées.has('droite')) volant -= 1
      if (enfoncées.has('gaz')) gaz = 1; if (enfoncées.has('frein')) frein = 1; if (enfoncées.has('freinMain')) freinMain = 1
      // manette (standard) : stick gauche, gâchettes, A = frein à main, Y = caméra, X = replacer, Start = pause
      const pads = typeof navigator !== 'undefined' && navigator.getGamepads ? navigator.getGamepads() : []
      const g = Array.from(pads || []).find(p => p && p.connected)
      if (g) {
        manette = g.id; const ax = Math.abs(g.axes[0]) > 0.1 ? g.axes[0] : 0
        if (ax) { volant = -ax; appareil = 'manette' }
        const gt = g.buttons[7]?.value || 0, ft = g.buttons[6]?.value || 0
        if (gt > 0.05) { gaz = Math.max(gaz, gt); appareil = 'manette' }
        if (ft > 0.05) { frein = Math.max(frein, ft); appareil = 'manette' }
        if (g.buttons[0]?.pressed) freinMain = 1
        front('y', !!g.buttons[3]?.pressed, surCaméra); front('start', !!g.buttons[9]?.pressed, surPause); front('x', !!g.buttons[2]?.pressed, () => { tactile.replacer = true })
        if (g.buttons[12]?.pressed) gaz = 1; if (g.buttons[13]?.pressed) frein = 1
        if (g.buttons[14]?.pressed) volant = 1; if (g.buttons[15]?.pressed) volant = -1
      }
      // tactile : analogique, prioritaire quand il est utilisé
      if (tactile.volant) { volant = tactile.volant; appareil = 'tactile' }
      if (tactile.gaz) { gaz = Math.max(gaz, tactile.gaz); appareil = 'tactile' }
      if (tactile.frein) { frein = Math.max(frein, tactile.frein); appareil = 'tactile' }
      if (tactile.freinMain) freinMain = 1
      if (autoGaz && !frein) gaz = Math.max(gaz, 1)
      const replacer = tactile.replacer; tactile.replacer = false
      return { volant: Math.max(-1, Math.min(1, volant)), gaz, frein, freinMain, replacer }
    },
  }
}
