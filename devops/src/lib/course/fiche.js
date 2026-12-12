// Fiche technique d'une voiture, MESURÉE avec la même simulation que la course (piste plate, aides activées) : rien n'est inventé pour l'affichage.
import { nouvelleVoiture, avancer, PAS_PHYSIQUE, vitesseMax, adhérenceLatérale, G } from './voiture.js'

const PLAT = { adhAV: 1, adhAR: 1, roul: 0, penteAvant: 0, penteGauche: 0, aides: { abs: true, antipatinage: true, stabilité: true } }
const mémoire = new Map()

// Puissance maximale (kW) et couple maximal (N·m) d'après la courbe du moteur
function moteur(spec) {
  let kW = 0, Nm = 0, régimeKW = 0
  for (const [rpm, couple] of spec.moteur.courbe) { const p = (couple * rpm * Math.PI) / 30 / 1000; if (p > kW) { kW = p; régimeKW = rpm } if (couple > Nm) Nm = couple }
  return { kW, Nm, régimeKW }
}

export function fiche(spec) {
  if (mémoire.has(spec.id)) return mémoire.get(spec.id)
  // départ arrêté, plein gaz : temps pour 100 et 200 km/h
  let c = nouvelleVoiture(spec, { x: 0, z: 0, cap: 0 }), t100 = null, t200 = null
  for (let i = 1; i <= 40 * 120 && t200 === null; i++) {
    avancer(c, { gaz: 1, frein: 0, volant: 0, freinMain: 0 }, PLAT, PAS_PHYSIQUE)
    if (t100 === null && c.u >= 100 / 3.6) t100 = i * PAS_PHYSIQUE
    if (t200 === null && c.u >= 200 / 3.6) t200 = i * PAS_PHYSIQUE
  }
  // freinage d'urgence de 100 km/h à l'arrêt
  c = nouvelleVoiture(spec, { x: 0, z: 0, cap: 0 }); c.u = 100 / 3.6; c.rapport = 3
  const x0 = c.x; let freinage = null
  for (let i = 0; i < 8 * 120 && freinage === null; i++) { avancer(c, { gaz: 0, frein: 1, volant: 0, freinMain: 0 }, PLAT, PAS_PHYSIQUE); if (c.u < 0.3) freinage = c.x - x0 }
  const m = moteur(spec)
  const r = {
    vitesseMax: vitesseMax(spec) * 3.6, t0100: t100, t0200: t200, freinage100: freinage,
    tenue100: adhérenceLatérale(spec, 100 / 3.6) / G, tenue200: adhérenceLatérale(spec, 200 / 3.6) / G,
    puissanceKW: m.kW, puissanceCh: m.kW * 1.36, couple: m.Nm, masse: spec.masse, rapportPoids: m.kW * 1.36 / (spec.masse / 1000),
  }
  mémoire.set(spec.id, r)
  return r
}

// Barres de 0 à 1 pour l'affichage (échelles choisies pour que les quatre voitures se distinguent)
const norm = (x, a, b) => Math.max(0.04, Math.min(1, (x - a) / (b - a)))
export function barres(f) {
  return [
    { id: 'vitesse', nom: 'Vitesse de pointe', valeur: norm(f.vitesseMax, 230, 340), texte: `${Math.round(f.vitesseMax)} km/h` },
    { id: 'accélération', nom: 'Accélération', valeur: norm(-f.t0100, -6.2, -2.4), texte: `0-100 en ${f.t0100.toFixed(1).replace('.', ',')} s` },
    { id: 'freinage', nom: 'Freinage', valeur: norm(-f.freinage100, -48, -28), texte: `100-0 en ${Math.round(f.freinage100)} m` },
    { id: 'tenue', nom: 'Tenue de route', valeur: norm((f.tenue100 + f.tenue200) / 2, 0.9, 1.7), texte: `${f.tenue100.toFixed(2).replace('.', ',')} g à 100 · ${f.tenue200.toFixed(2).replace('.', ',')} g à 200 km/h` },
  ]
}
