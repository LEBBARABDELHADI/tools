// Croix directionnelle flottante du Super Plombier (logique pure, testable sous Node).
// Le doigt se pose n'importe où dans la zone : c'est là que la croix apparaît. Glisser à gauche ou à droite fait marcher ;
// pousser à fond fait courir (réglable). L'ancre suit le doigt quand il dépasse le rayon, donc changer de sens ne demande
// qu'un petit geste. Hystérésis sur les seuils : pas de tremblement autour d'une limite.
const borner = (v, a, b) => Math.max(a, Math.min(b, v))

export const TAILLES = { petites: 0.82, normales: 1, grandes: 1.22 }       // échelle des touches tactiles
export const SEUILS = { marche: 0.28, arrêt: 0.16, course: 0.82, finCourse: 0.68 }

export function créerCroix({ rayon = 56, courseAuto = true } = {}) {
  let R = rayon, auto = courseAuto, ax = 0, ay = 0, actif = false, dir = 0, course = false, dx = 0, dy = 0
  const état = () => ({ actif, ax, ay, dx, dy, dir, course })
  return {
    régler(o = {}) { if (o.rayon) R = o.rayon; if ('courseAuto' in o) auto = !!o.courseAuto },
    début(x, y) { ax = x; ay = y; actif = true; dir = 0; course = false; dx = 0; dy = 0; return état() },
    bouger(x, y) {
      if (!actif) return état()
      let d = (x - ax) / R
      if (Math.abs(d) > 1) { ax = x - Math.sign(d) * R; d = Math.sign(d) }        // l'ancre suit le doigt
      dx = d; dy = borner((y - ay) / R, -1, 1)
      const a = Math.abs(d)
      dir = a < (dir === 0 ? SEUILS.marche : SEUILS.arrêt) ? 0 : Math.sign(d)
      course = auto && dir !== 0 && a >= (course ? SEUILS.finCourse : SEUILS.course)
      return état()
    },
    fin() { actif = false; dir = 0; course = false; dx = 0; dy = 0; return état() },
  }
}
