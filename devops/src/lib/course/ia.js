// Pilotes de l'ordinateur : ils suivent la ligne de course (trajectoire qui coupe les virages) à une vitesse calculée d'après les capacités
// de leur voiture (adhérence, appui, puissance, freins), et se décalent pour dépasser. Ils utilisent exactement la même physique que le joueur.
import { courbureTrajectoire } from './piste.js'
import { adhérenceLatérale, accélérationMax, freinageMax, vitesseMax } from './voiture.js'

const borner = (x, a, b) => (x < a ? a : x > b ? b : x)

// Vitesse maximale en chaque point de la ligne de course : limite de virage (adhérence avec l'appui), puis passes avant (accélération) et arrière (freinage)
export function profilVitesse(piste, ligne, spec, sécurité = 0.9) {
  const { n, pas } = piste, k = courbureTrajectoire(piste, ligne), vmax = vitesseMax(spec) * 0.985, v = new Float64Array(n)
  for (let i = 0; i < n; i++) {
    const kk = Math.abs(k[i]); let w = vmax
    if (kk > 1e-4) for (let j = 0; j < 6; j++) w = Math.min(vmax, Math.sqrt((adhérenceLatérale(spec, w) * sécurité) / kk))
    v[i] = w
  }
  for (let tour = 0; tour < 3; tour++) {
    for (let i = 0; i < n; i++) { const j = (i + 1) % n, a = Math.max(0.3, accélérationMax(spec, v[i]) * 0.97); v[j] = Math.min(v[j], Math.sqrt(v[i] * v[i] + 2 * a * pas)) }
    for (let i = n - 1; i >= 0; i--) { const j = (i + 1) % n, a = freinageMax(spec, v[j]) * 0.86; v[i] = Math.min(v[i], Math.sqrt(v[j] * v[j] + 2 * a * pas)) }
  }
  return v
}

// Niveaux de difficulté : part de l'adhérence que le pilote ose utiliser en virage (sécurité) et facteur global sur les vitesses cibles
export const NIVEAUX_IA = { facile: { sécurité: 0.6, vitesse: 0.94 }, normal: { sécurité: 0.76, vitesse: 0.985 }, difficile: { sécurité: 0.86, vitesse: 1 } }

export function créerPilote(piste, ligne, spec, { niveau = NIVEAUX_IA.normal, graine = 1 } = {}) {
  const profil = profilVitesse(piste, ligne, spec, borner(niveau.sécurité, 0.4, 0.97))
  const L = spec.empattement, kLigne = courbureTrajectoire(piste, ligne)
  let alea = graine >>> 0 || 1; const rnd = () => { alea = (Math.imul(alea, 1664525) + 1013904223) >>> 0; return alea / 4294967296 }
  const variation = 1 + (rnd() - 0.5) * 0.03                    // chaque pilote a son propre rythme (± 1,5 %)
  const valeurProfil = s => { const n = profil.length, f = ((s / piste.pas) % n + n) % n, i0 = Math.floor(f) % n, i1 = (i0 + 1) % n; return profil[i0] + (profil[i1] - profil[i0]) * (f - Math.floor(f)) }
  const pilote = {
    profil, niveau, décalage: 0, cible: 0, variation,
    // c : état physique ; p : projection sur la piste ({ s, i, d }) ; voisins : voitures proches [{ ds, rel, u }] (ds > 0 : devant ; rel > 0 : à gauche)
    commandes(c, p, voisins, facteur = 1) {
      const u = Math.max(0, c.u), n = piste.n, pas = piste.pas
      // --- dépassement : on se décale sur le côté le plus dégagé quand une voiture plus lente nous précède ---
      // voisins : ds = distance devant (négative : derrière), rel = position latérale de l'autre voiture par rapport à nous (positive : à gauche)
      let devant = null
      for (const o of voisins) if (o.ds > 0 && o.ds < 32 && Math.abs(o.rel) < 2.6 && (!devant || o.ds < devant.ds)) devant = o
      let ralentir = null
      if (devant) {
        if (pilote.cible === 0) pilote.cible = devant.rel >= 0 ? -1 : 1             // on passe du côté opposé à celui où se trouve l'autre voiture
        const hw = piste.LARG[p.i] - 2.4, cible = borner(pilote.cible * 3.4, -hw, hw), sens = Math.sign(cible - pilote.décalage)
        const occupé = voisins.some(o => Math.abs(o.ds) < 6 && Math.sign(o.rel) === sens && Math.abs(o.rel) < 4)
        if (!occupé) pilote.décalage += borner(cible - pilote.décalage, -1.8 / 120, 1.8 / 120)
        if (Math.abs(pilote.décalage - cible) > 1.2 && devant.ds < 18) ralentir = devant
      } else {
        pilote.cible = 0
        const libre = !voisins.some(o => Math.abs(o.ds) < 7 && Math.abs(o.rel) < 3.6)
        if (libre) pilote.décalage += borner(-pilote.décalage, -1.2 / 120, 1.2 / 120)
      }
      // --- direction : contrôleur de Stanley (erreur de cap + erreur latérale à l'essieu avant) avec anticipation de la courbure de la ligne ---
      // (une simple poursuite d'un point lointain coupe les virages et fait sortir la voiture à l'intérieur)
      const av = L * (1 - spec.répAvant), fx = c.x + Math.cos(c.cap) * av, fz = c.z - Math.sin(c.cap) * av
      const pf = piste.projeter(fx, fz, p.i)
      const interp = (A, s0) => { const f = (((s0 / pas) % n) + n) % n, i0 = Math.floor(f) % n, i1 = (i0 + 1) % n; return A[i0] + (A[i1] - A[i0]) * (f - Math.floor(f)) }
      const offLigne = interp(ligne, pf.s) + pilote.décalage
      const eCT = pf.d - offLigne                                                          // positif : on est à gauche de la ligne
      const pente = (interp(ligne, pf.s + 6) - interp(ligne, pf.s - 6)) / 12
      const capLigne = pf.cap + Math.atan(pente)
      let eCap = capLigne - c.cap; eCap = Math.atan2(Math.sin(eCap), Math.cos(eCap))
      const kAvant = (interp(kLigne, pf.s + 0.25 * u) + interp(kLigne, pf.s + 0.1 * u) + interp(kLigne, pf.s)) / 3
      const deltaFF = Math.atan(L * kAvant * (1 + (u / 33) ** 2))
      const delta = deltaFF + eCap - Math.atan((2.2 * eCT) / (u + 2.5))
      const dmax = spec.direction.braquageMax / (1 + (u / spec.direction.vitesseRéduction) ** 2)
      const limiteVolant = u < 22 ? 0.3 + u / 25 : 1                                  // à basse vitesse, pas de braquage brutal : la voiture réagit tout de suite et oscille
      const volant = borner(delta / dmax, -limiteVolant, limiteVolant)
      // --- vitesse : on regarde le profil devant soi et on calcule la décélération nécessaire pour être à la bonne vitesse en chaque point ---
      const facteurVitesse = niveau.vitesse * variation * facteur, vtop = vitesseMax(spec) * 0.985
      const v0 = valeurProfil(p.s)
      let vObj = Math.min(vtop, v0 * facteurVitesse)
      if (ralentir) vObj = Math.min(vObj, Math.max(2, ralentir.u + 2 + (ralentir.ds - 8) * 0.4))
      let aNécessaire = 0
      const horizon = Math.min(260, 25 + (u * u) / (2 * 4)), pasH = 4
      for (let d = pasH; d <= horizon; d += pasH) {
        const vt = Math.min(vtop, valeurProfil(p.s + d) * facteurVitesse)
        const a = (u * u - vt * vt) / (2 * d); if (a > aNécessaire) aNécessaire = a
      }
      const aFrein = freinageMax(spec, u) * 0.9
      const err = vObj - u
      let gaz = 0, frein = 0
      const besoin = aNécessaire / aFrein                                    // part de la capacité de freinage qu'il faut utiliser pour tenir le profil
      if (besoin > 0.6 || err < -1.2) frein = borner(Math.max(besoin, (-err - 1.2) / 5), 0, 1)
      else if (besoin > 0.4) { /* on laisse rouler : le freinage commencera juste après */ }
      else if (err > 0) gaz = borner(err / 2.2, 0, 1)
      const dérive = Math.abs(c.v) / Math.max(8, u)
      // budget d'adhérence : plus la voiture tourne, moins on peut accélérer (ellipse d'adhérence)
      const demande = Math.abs(c.u * c.r) / Math.max(5, adhérenceLatérale(spec, u))
      if (gaz > 0) gaz = Math.min(gaz, borner(Math.sqrt(Math.max(0, 1 - demande * demande)) * 1.05, 0.12, 1))
      if (frein > 0) frein = Math.min(frein, borner(Math.sqrt(Math.max(0, 1 - demande * demande)) * 1.1, 0.25, 1))     // on ne freine pas à fond en pleine courbe
      if (dérive > 0.18 && gaz > 0) gaz *= 0.45
      if (dérive > 0.45 && u > 10) { gaz = 0; frein = Math.min(frein, 0.25) }
      return { volant, gaz, frein, freinMain: 0 }
    },
  }
  return pilote
}
