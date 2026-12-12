// Entrées de « Tarzan » : clavier, boutons tactiles et manette (API Gamepad). Aucune allocation par image.
const CLAVIER = {
  ArrowLeft: 'gauche', KeyA: 'gauche', KeyQ: 'gauche', ArrowRight: 'droite', KeyD: 'droite',
  Space: 'saut', ArrowUp: 'saut', KeyW: 'saut', KeyZ: 'saut',
  KeyX: 'tir', KeyJ: 'tir', KeyC: 'tir', ShiftLeft: 'tir', ShiftRight: 'tir',
  ArrowDown: 'bas', KeyS: 'bas',
}
const ACTIONS = ['gauche', 'droite', 'saut', 'tir', 'bas']
const vide = () => ({ gauche: false, droite: false, saut: false, tir: false, bas: false })
const ZONE_MORTE = 0.35

export function créerEntrées(rappels = {}) {
  const clavier = vide(), tactile = vide(), manette = vide(), appui = vide()   // appui : mémorise un appui trop bref pour durer jusqu'à la prochaine image
  const sortie = { ...vide(), appareil: 'clavier', manette: null }
  let startAvant = false, actif = false

  const touche = (v, e) => {
    if (e.code === 'Escape' || e.code === 'KeyP') { if (v && !e.repeat) rappels.pause?.(); e.preventDefault(); return }
    if (e.code === 'KeyF') { if (v && !e.repeat) rappels.plein?.(); e.preventDefault(); return }
    if (e.code === 'KeyM') { if (v && !e.repeat) rappels.muet?.(); e.preventDefault(); return }
    if (rappels.bloqué?.()) return
    const k = CLAVIER[e.code]; if (!k) return
    clavier[k] = v; if (v) appui[k] = true; sortie.appareil = 'clavier'; e.preventDefault()
    if (v) rappels.geste?.()
  }
  const kd = e => touche(true, e), ku = e => touche(false, e)
  const vider = () => { for (const o of [clavier, tactile, manette, appui]) for (const k of ACTIONS) o[k] = false }
  const visible = () => { if (document.hidden) { vider(); rappels.caché?.() } }
  const connexion = e => { sortie.manette = e.gamepad?.id ?? 'manette'; rappels.manette?.(true, sortie.manette) }
  const déconnexion = e => { vider(); sortie.manette = null; rappels.manette?.(false, e.gamepad?.id) }

  function sonder() {
    const pads = navigator.getGamepads ? navigator.getGamepads() : []
    let gp = null
    for (const p of pads) { if (p && p.connected) { if (!gp || (p.mapping === 'standard' && gp.mapping !== 'standard')) gp = p } }
    if (!gp) { for (const k of ACTIONS) manette[k] = false; return }
    sortie.manette = gp.id
    const b = i => !!(gp.buttons[i] && gp.buttons[i].pressed)
    const ax = gp.axes[0] || 0, ay = gp.axes[1] || 0
    manette.gauche = ax < -ZONE_MORTE || b(14)
    manette.droite = ax > ZONE_MORTE || b(15)
    manette.saut = b(0) || b(12) || ay < -0.7
    manette.tir = b(2) || b(1) || b(5) || b(7)
    manette.bas = b(13) || ay > 0.7 || b(3)
    const start = b(9) || b(8)
    if (start && !startAvant) rappels.pause?.()
    startAvant = start
    if (ACTIONS.some(k => manette[k])) { sortie.appareil = 'manette'; rappels.geste?.() }
  }

  return {
    clavier, tactile, manette,
    attacher() {
      if (actif) return; actif = true
      window.addEventListener('keydown', kd); window.addEventListener('keyup', ku); window.addEventListener('blur', vider)
      document.addEventListener('visibilitychange', visible)
      window.addEventListener('gamepadconnected', connexion); window.addEventListener('gamepaddisconnected', déconnexion)
    },
    détacher() {
      if (!actif) return; actif = false
      window.removeEventListener('keydown', kd); window.removeEventListener('keyup', ku); window.removeEventListener('blur', vider)
      document.removeEventListener('visibilitychange', visible)
      window.removeEventListener('gamepadconnected', connexion); window.removeEventListener('gamepaddisconnected', déconnexion)
      vider()
    },
    vider, sonder,
    lire() {
      sonder()
      for (const k of ACTIONS) { sortie[k] = clavier[k] || tactile[k] || manette[k] || appui[k]; appui[k] = false }
      return sortie
    },
    toucherTactile(k, v) { tactile[k] = v; if (v) { appui[k] = true; sortie.appareil = 'tactile'; rappels.geste?.() } },
  }
}
