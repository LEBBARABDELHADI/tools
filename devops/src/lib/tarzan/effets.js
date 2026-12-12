// Particules (poussière, éclats, étincelles) : tableau fixe réutilisé, aucune allocation par image.
const N = 120
export function créerEffets() {
  const p = Array.from({ length: N }, () => ({ vivant: false, x: 0, y: 0, vx: 0, vy: 0, l: 0, max: 1, r: 2, c: '#fff', g: 0.15 }))
  let i = 0
  return {
    p,
    émettre(x, y, n, o = {}) {
      for (let k = 0; k < n; k++) {
        const q = p[i = (i + 1) % N], a = (o.angle ?? -Math.PI / 2) + (Math.random() - 0.5) * (o.dispersion ?? Math.PI)
        const v = (o.vitesse ?? 2) * (0.4 + Math.random() * 0.8)
        q.vivant = true; q.x = x + (Math.random() - 0.5) * (o.largeur ?? 6); q.y = y; q.vx = Math.cos(a) * v; q.vy = Math.sin(a) * v
        q.l = 0; q.max = (o.vie ?? 30) * (0.6 + Math.random() * 0.6); q.r = (o.r ?? 2.5) * (0.6 + Math.random() * 0.6); q.c = o.c ?? '#e8d8a8'; q.g = o.g ?? 0.15; q.star = !!o.étoile; q.rot = Math.random() * 6
      }
    },
    maj() { for (const q of p) { if (!q.vivant) continue; q.l++; if (q.l > q.max) { q.vivant = false; continue } q.x += q.vx; q.y += q.vy; q.vy += q.g; q.vx *= 0.98 } },
    dessiner(c) {
      for (const q of p) { if (!q.vivant) continue; c.globalAlpha = 1 - q.l / q.max; c.fillStyle = q.c; c.beginPath()
        const r = q.r * (1 - 0.4 * q.l / q.max)
        if (q.star) { for (let i = 0; i < 16; i++) { const a = q.rot + i * Math.PI / 8, rr = i % 2 ? r * 0.55 : r * 1.25 + (i % 4) * r * 0.15; c.lineTo(q.x + Math.cos(a) * rr, q.y + Math.sin(a) * rr) } c.closePath() }
        else c.arc(q.x, q.y, r, 0, 6.283)
        c.fill() }
      c.globalAlpha = 1
    },
    vider() { for (const q of p) q.vivant = false },
  }
}
