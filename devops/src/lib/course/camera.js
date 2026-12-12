// Direction de la caméra de poursuite : elle suit à 60 % le cap de la voiture et à 40 % sa direction réelle (utile en dérapage).
// Le mélange se fait sur l'écart angulaire : un mélange direct des angles retournerait la vue au passage de ±π (voiture orientée vers l'ouest).
import { normaliserAngle } from './piste.js'

// capVue : direction actuelle de la caméra ; cap : cap de la voiture ; visée : direction de sa vitesse ; k : part du chemin parcourue à cette image (0 à 1)
export function suivreCap(capVue, cap, visée, k) {
  return capVue + normaliserAngle(cap + normaliserAngle(visée - cap) * 0.4 - capVue) * Math.min(1, Math.max(0, k))
}
