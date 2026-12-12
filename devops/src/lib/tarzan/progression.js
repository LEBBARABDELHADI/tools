// Progression de « Tarzan » : logique pure (aucun DOM), testable sous Node.
// La sauvegarde est indexée par identifiant de niveau : on peut ajouter ou réordonner des niveaux sans perdre la progression.
import { NIVEAUX } from './niveaux.js'

export const CLÉ = 'react-blocs-tarzan'
export const VERSION = 2
// critères d'un niveau : les trois premiers donnent les étoiles, les cinq ensemble donnent le « 100 % »
export const CRITÈRES = [
  ['terminé', 'Terminer le niveau'],
  ['lettres', 'Les 6 lettres T-A-R-Z-A-N'],
  ['croquis', 'Les 4 morceaux du croquis de Jane'],
  ['secrets', 'Tous les trous cachés ouverts'],
  ['pièces', '90 % des pièces'],
]
// ordre des niveaux dans la version 1 de la sauvegarde (indexée par numéro)
const ANCIEN_ORDRE = ['jungle', 'singe', 'gorge', 'ruée', 'nage', 'chasseurs', 'clayton', 'bonus']

export const profilVide = () => ({ version: VERSION, niveaux: {}, succès: {}, vus: {}, apparence: 'normal' })

// Convertit une sauvegarde ancienne (niveaux indexés par numéro) en sauvegarde par identifiant, sans rien perdre.
export function migrer(p) {
  if (!p || typeof p !== 'object') return profilVide()
  const sortie = { ...profilVide(), ...p, version: VERSION }
  const niveaux = {}
  for (const [k, v] of Object.entries(p.niveaux || {})) {
    const id = /^\d+$/.test(k) ? ANCIEN_ORDRE[Number(k)] : k
    if (!id || !v || typeof v !== 'object') continue
    const a = niveaux[id]
    niveaux[id] = a ? { ...a, ...v, étoiles: Math.max(a.étoiles || 0, v.étoiles || 0), meilleur: Math.max(a.meilleur || 0, v.meilleur || 0), crit: { ...(a.crit || {}), ...(v.crit || {}) } } : v
  }
  sortie.niveaux = niveaux
  // les niveaux déjà terminés avant la migration ont forcément été vus
  sortie.vus = { ...Object.fromEntries(Object.entries(niveaux).filter(([, v]) => (v.étoiles || 0) > 0).map(([id]) => [id, true])), ...(p.vus || {}) }
  return sortie
}

// étoiles obtenues sur les niveaux d'histoire (le niveau bonus ne compte pas)
export const étoilesTotal = niveaux => Object.entries(niveaux || {}).filter(([k]) => !NIVEAUX.find(q => q.id === k)?.bonus).reduce((a, [, x]) => a + (x?.étoiles || 0), 0)
export const nbCritères = entrée => CRITÈRES.filter(([k]) => entrée?.crit?.[k]).length
export const pourcentage = entrée => Math.round(100 * nbCritères(entrée) / CRITÈRES.length)
export const pourcentageTotal = niveaux => {
  const tous = NIVEAUX.map(n => niveaux?.[n.id])
  return Math.round(tous.reduce((a, e) => a + pourcentage(e), 0) / tous.length)
}
export const secretDébloqué = niveaux => NIVEAUX.every(n => pourcentage(niveaux?.[n.id]) === 100)
// une séquence du « cinéma » se débloque en trouvant les 6 lettres T-A-R-Z-A-N du niveau
export const séquenceDébloquée = entrée => !!entrée?.crit?.lettres
// la séquence d'un niveau se rejoue une fois ses 6 lettres trouvées ; la fin une fois « Face à Clayton » terminé ; la séquence secrète avec le 100 %
export const séquenceOuverte = (profil, id) => id === 'fin' ? (profil?.niveaux?.clayton?.étoiles || 0) > 0 : id === 'secret' ? !!profil?.secret : séquenceDébloquée(profil?.niveaux?.[id])
export const croquisComplet = niveaux => Object.values(niveaux || {}).some(x => x.crit?.croquis)

// niveau jouable ? le premier toujours, puis chacun dès que le précédent est terminé ; le bonus avec un croquis complet.
// Un niveau déjà joué reste ouvert même si l'ordre des niveaux a changé depuis (sauvegardes anciennes).
export function débloqué(niveaux, i) {
  const n = NIVEAUX[i]
  if (!n) return false
  if (n.bonus) return croquisComplet(niveaux)
  if ((niveaux?.[n.id]?.étoiles || 0) > 0 || nbCritères(niveaux?.[n.id]) > 0) return true
  return i === 0 || (niveaux?.[NIVEAUX[i - 1].id]?.étoiles || 0) > 0
}

export const SUCCÈS = [
  ['premier', '🌴', 'Premier pas dans la jungle', 'Terminer un niveau', b => b.statut === 'gagné'],
  ['mot', '🔤', 'T-A-R-Z-A-N', 'Trouver les 6 lettres dans un niveau', b => b.nbLettres === 6],
  ['croquis', '🖼️', 'Carnet de Jane', 'Retrouver tous les croquis d\'un niveau', b => b.croquisTot > 0 && b.nbCroquis === b.croquisTot],
  ['intact', '🛡️', 'Intouchable', 'Terminer un niveau sans perdre de vie', b => b.statut === 'gagné' && b.morts === 0],
  ['chasseur', '🥭', 'Lanceur de fruits', 'Vaincre 5 ennemis dans un niveau', b => b.ennemis >= 5],
  ['bananes', '🍌', 'Gros appétit', 'Ramasser 60 bananes dans un niveau', b => b.bananes >= 60],
  ['parfait', '🌟', 'Roi de la jungle', 'Obtenir 3 étoiles sur un niveau', b => b.statut === 'gagné' && b.étoiles === 3],
  ['captifs', '🦍', 'Libérateur', 'Libérer tous les captifs du camp de Clayton', b => b.statut === 'gagné' && b.niveauId === 'captifs'],
  ['cent', '💯', 'Légende à 100 %', 'Réussir tous les critères de tous les niveaux', () => false],
]
export const NIVEAUX_NORMAUX = NIVEAUX.filter(n => !n.bonus).length

// Applique le bilan d'une partie à la sauvegarde (fonction pure : renvoie la nouvelle sauvegarde).
export function appliquerFin(profil, b, jour) {
  const p = migrer(profil)
  const id = NIVEAUX[b.niveau]?.id
  if (!id) return p
  const succès = { ...(p.succès || {}) }
  const gagné = b.statut === 'gagné'
  for (const [sid, , , , test] of SUCCÈS) if (test({ ...b, niveauId: id })) succès[sid] = succès[sid] || jour
  const anc = p.niveaux[id] || {}
  const crit = { ...(anc.crit || {}) }
  if (gagné) for (const [k] of CRITÈRES) crit[k] = crit[k] || !!b.critères[k]
  const niveaux = { ...p.niveaux, [id]: { ...anc, étoiles: Math.max(anc.étoiles || 0, gagné ? b.étoiles : 0), meilleur: Math.max(anc.meilleur || 0, b.score), temps: gagné ? Math.min(anc.temps || Infinity, b.temps) : anc.temps, crit } }
  const nv = { ...p, version: VERSION, pièces: b.pièces, parties: (p.parties || 0) + 1, meilleur: Math.max(p.meilleur || 0, b.score), succès, niveaux, vus: { ...p.vus, [id]: true } }
  if (étoilesTotal(niveaux) >= NIVEAUX_NORMAUX * 3) nv.succès.maître = nv.succès.maître || jour
  if (secretDébloqué(niveaux)) { nv.succès.cent = nv.succès.cent || jour; nv.secret = true }
  return nv
}
