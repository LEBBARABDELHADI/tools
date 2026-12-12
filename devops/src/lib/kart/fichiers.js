// Fichiers personnels du jeu de kart (musiques, modèle 3D du pilote), gardés dans le navigateur (IndexedDB), jamais envoyés ailleurs.
const BASE = 'react-blocs-kart', MAGASIN = 'fichiers'
export const TAILLE_MAX = { musique: 30 * 1024 * 1024, modèle: 40 * 1024 * 1024 }

function ouvrir() {
  return new Promise((ok, ko) => {
    if (typeof indexedDB === 'undefined') { ko(new Error('Stockage indisponible dans ce navigateur')); return }
    const r = indexedDB.open(BASE, 1)
    r.onupgradeneeded = () => { if (!r.result.objectStoreNames.contains(MAGASIN)) r.result.createObjectStore(MAGASIN) }
    r.onsuccess = () => ok(r.result); r.onerror = () => ko(r.error)
  })
}
async function transaction(mode, f) {
  const db = await ouvrir()
  return new Promise((ok, ko) => { const t = db.transaction(MAGASIN, mode), s = t.objectStore(MAGASIN), r = f(s); t.oncomplete = () => { db.close(); ok(r?.result) }; t.onerror = () => { db.close(); ko(t.error) }; t.onabort = () => { db.close(); ko(t.error) } })
}
// valeur : { nom, type, taille, date, données (ArrayBuffer), réglages }
export const lireFichier = clé => transaction('readonly', s => s.get(clé)).catch(() => null)
export const écrireFichier = (clé, valeur) => transaction('readwrite', s => s.put(valeur, clé))
export const effacerFichier = clé => transaction('readwrite', s => s.delete(clé))
// liste légère (sans les données) pour l'interface
export async function listerFichiers() {
  try {
    const db = await ouvrir()
    return await new Promise((ok, ko) => {
      const t = db.transaction(MAGASIN, 'readonly'), s = t.objectStore(MAGASIN), sortie = {}
      const r = s.openCursor(); r.onsuccess = () => { const c = r.result; if (c) { const { nom, taille, date, réglages } = c.value || {}; sortie[c.key] = { nom, taille, date, réglages }; c.continue() } }
      t.oncomplete = () => { db.close(); ok(sortie) }; t.onerror = () => { db.close(); ko(t.error) }
    })
  } catch { return {} }
}
export const tailleLisible = o => (o > 1024 * 1024 ? `${(o / 1024 / 1024).toFixed(1).replace('.', ',')} Mo` : `${Math.max(1, Math.round(o / 1024))} ko`)
