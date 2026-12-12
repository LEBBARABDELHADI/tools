// Sauvegarde locale de la course : réglages, meilleurs tours par voiture, statistiques. Lecture robuste (une sauvegarde abîmée n'est jamais écrasée).
export const CLÉ = 'react-blocs-course'
const neuf = () => ({ version: 1, réglages: {}, meilleurs: {}, stats: { courses: 0, victoires: 0, podiums: 0, tours: 0 } })

export function lire(stockage = typeof localStorage !== 'undefined' ? localStorage : null) {
  try {
    const brut = stockage?.getItem(CLÉ)
    if (!brut) return neuf()
    try {
      const p = JSON.parse(brut)
      if (!p || typeof p !== 'object' || Array.isArray(p)) throw new Error('format')
      return { ...neuf(), ...p, réglages: { ...(p.réglages || {}) }, meilleurs: { ...(p.meilleurs || {}) }, stats: { ...neuf().stats, ...(p.stats || {}) }, version: 1 }
    } catch { stockage.setItem(CLÉ + '.sauvegarde', brut); return { ...neuf(), avertissement: true } }
  } catch { return neuf() }
}
export function écrire(p, stockage = typeof localStorage !== 'undefined' ? localStorage : null) { try { stockage?.setItem(CLÉ, JSON.stringify(p)) } catch { /* stockage indisponible */ } }

// Applique le bilan d'une course terminée : meilleurs tours par voiture (avec la difficulté), statistiques
export function appliquerBilan(p, bilan) {
  const m = { ...p.meilleurs }
  if (Number.isFinite(bilan.meilleurTour) && bilan.meilleurTour > 0) {
    const ancien = m[bilan.voiture]
    if (!ancien || bilan.meilleurTour < ancien.temps) m[bilan.voiture] = { temps: bilan.meilleurTour, difficulté: bilan.difficulté, date: bilan.date }
  }
  const s = p.stats
  return { ...p, meilleurs: m, stats: { courses: s.courses + 1, victoires: s.victoires + (bilan.position === 1 ? 1 : 0), podiums: s.podiums + (bilan.position <= 3 ? 1 : 0), tours: s.tours + (bilan.tours || 0) } }
}
