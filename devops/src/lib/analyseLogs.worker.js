// Analyse de logs dans un fil séparé : l'interface reste fluide même avec un gros fichier.
import { analyserLogs } from './analyseLogs.js'

self.onmessage = e => {
  const { id, texte } = e.data
  try { self.postMessage({ id, r: analyserLogs(texte) }) } catch (err) { self.postMessage({ id, erreur: String(err?.message || err) }) }
}
