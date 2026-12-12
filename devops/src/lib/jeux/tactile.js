// Empêche le menu « Copier / Coller », la loupe et la sélection de texte lors d'un appui long sur les commandes tactiles
// (iOS Safari, Android Chrome). Partagé par Super Plombier et Tarzan.
export const SANS_SÉLECTION = {
  userSelect: 'none', WebkitUserSelect: 'none', WebkitTouchCallout: 'none', touchAction: 'none', WebkitTapHighlightColor: 'transparent',
}

const empêcher = e => { if (e.cancelable) e.preventDefault() }

// Référence-rappel (callback ref) : bloque appui long, sélection et menu contextuel sur un élément et ses enfants.
// Le toucher natif est annulé (passive: false) ; les événements « pointer » utilisés par les commandes restent émis.
// toucher = true : annule aussi le toucher natif (réservé aux commandes : sinon les « click » des boutons des menus ne partiraient plus)
export function créerRefAntiAppuiLong(toucher = true) {
  let précédent = null
  return el => {
    if (précédent) { for (const t of ['touchstart', 'touchmove', 'contextmenu', 'selectstart', 'gesturestart']) précédent.removeEventListener(t, empêcher) }
    précédent = el
    if (!el) return
    if (toucher) for (const t of ['touchstart', 'touchmove']) el.addEventListener(t, empêcher, { passive: false })
    for (const t of ['contextmenu', 'selectstart', 'gesturestart']) el.addEventListener(t, empêcher)
  }
}
