// Sauvegarde locale du jeu de kart : réglages, records par circuit (course et contre-la-montre), trophées de coupe, mode Aventure, statistiques.
// Une sauvegarde abîmée n'est jamais écrasée (copie de sécurité).
export const CLÉ = 'react-blocs-kart'
const neuf = () => ({ version: 2, réglages: {}, records: {}, recordsClm: {}, trophées: { or: 0, argent: 0, bronze: 0 }, aventure: { trophées: {}, boss: false }, stats: { courses: 0, victoires: 0, podiums: 0 } })
export function lire(st = typeof localStorage !== 'undefined' ? localStorage : null) {
  try {
    const brut = st?.getItem(CLÉ); if (!brut) return neuf()
    try {
      const p = JSON.parse(brut); if (!p || typeof p !== 'object' || Array.isArray(p)) throw new Error('format')
      const n = neuf(), av = p.aventure || {}
      return { ...n, ...p, réglages: { ...(p.réglages || {}) }, records: { ...(p.records || {}) }, recordsClm: { ...(p.recordsClm || {}) }, trophées: { ...n.trophées, ...(p.trophées || {}) }, aventure: { trophées: { ...(av.trophées || {}) }, boss: !!av.boss }, stats: { ...n.stats, ...(p.stats || {}) }, version: 2 }
    } catch { st.setItem(CLÉ + '.sauvegarde', brut); return { ...neuf(), avertissement: true } }
  } catch { return neuf() }
}
export function écrire(p, st = typeof localStorage !== 'undefined' ? localStorage : null) { try { st?.setItem(CLÉ, JSON.stringify(p)) } catch { /* stockage indisponible */ } }
// b : { circuitId, meilleurTour, position, date, mode ('rapide' | 'coupe' | 'aventure' | 'boss' | 'clm'), temps }
export function appliquerBilan(p, b) {
  const records = { ...p.records }, recordsClm = { ...p.recordsClm }, a = records[b.circuitId]
  if (Number.isFinite(b.meilleurTour) && b.meilleurTour > 0 && (!a || b.meilleurTour < a.temps)) records[b.circuitId] = { temps: b.meilleurTour, date: b.date }
  if (b.mode === 'clm' && Number.isFinite(b.temps) && b.temps > 0 && (!recordsClm[b.circuitId] || b.temps < recordsClm[b.circuitId].temps)) recordsClm[b.circuitId] = { temps: b.temps, date: b.date }
  const aventure = { trophées: { ...p.aventure.trophées }, boss: p.aventure.boss }
  if (b.mode === 'aventure' && b.position === 1) aventure.trophées[b.circuitId] = b.date || true
  if (b.mode === 'boss' && b.position === 1) aventure.boss = true
  const s = p.stats, course = b.mode !== 'clm'
  return { ...p, records, recordsClm, aventure, stats: { courses: s.courses + (course ? 1 : 0), victoires: s.victoires + (course && b.position === 1 ? 1 : 0), podiums: s.podiums + (course && b.position <= 3 ? 1 : 0) } }
}
export const donnerTrophée = (p, rang) => (rang > 3 ? p : { ...p, trophées: { ...p.trophées, [['or', 'argent', 'bronze'][rang - 1]]: p.trophées[['or', 'argent', 'bronze'][rang - 1]] + 1 } })
// circuits ouverts dans l'Aventure : le premier, puis chacun après le trophée du précédent ; le boss après tous les trophées
export const circuitOuvert = (p, ids, i) => i === 0 || !!p.aventure.trophées[ids[i - 1]]
export const bossOuvert = (p, ids) => ids.every(id => p.aventure.trophées[id])
