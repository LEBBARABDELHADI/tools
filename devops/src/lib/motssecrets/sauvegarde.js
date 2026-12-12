// Sauvegarde locale de « Mots secrets » : statistiques, préférences et partie en cours (reprise après un rechargement ou un changement d'application).
// Lecture robuste : une sauvegarde illisible n'est jamais écrasée (copie de secours), jamais d'erreur si le stockage est indisponible.
export const CLÉ = 'react-blocs-motssecrets'
const neuf = () => ({ version: 1, stats: { parties: 0, victoires: 0 }, préférences: {}, partie: null })

export function lire(stockage = typeof localStorage !== 'undefined' ? localStorage : null) {
  try {
    const brut = stockage?.getItem(CLÉ)
    if (!brut) return neuf()
    try {
      const p = JSON.parse(brut)
      if (!p || typeof p !== 'object' || Array.isArray(p)) throw new Error('format')
      return { ...neuf(), ...p, stats: { ...neuf().stats, ...(p.stats || {}) }, préférences: { ...(p.préférences || {}) }, version: 1 }
    } catch {
      stockage.setItem(CLÉ + '.sauvegarde', brut)
      return { ...neuf(), avertissement: true }
    }
  } catch { return neuf() }
}
export function écrire(p, stockage = typeof localStorage !== 'undefined' ? localStorage : null) {
  try { stockage?.setItem(CLÉ, JSON.stringify(p)) } catch { /* stockage indisponible */ }
}
// Compte une partie terminée (une seule fois : la partie est marquée « finie ») ; victoire = true / false (duo), null (équipes : pas de victoire « à soi »)
export function terminerPartie(p, victoire) {
  return {
    ...p,
    stats: { parties: (p.stats?.parties || 0) + 1, victoires: (p.stats?.victoires || 0) + (victoire ? 1 : 0) },
    partie: p.partie ? { ...p.partie, finie: true } : null,
  }
}
