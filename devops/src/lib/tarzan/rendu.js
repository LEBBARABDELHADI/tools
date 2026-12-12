// Rendu de « Tarzan » : 100 % dessiné au canvas (aucune image, aucun asset externe), 640×360 logiques, parallaxe sur 4 plans.
import { VUE_L, VUE_H, P, NB_LETTRES } from './moteur.js'
import { NIVEAUX, LETTRES } from './niveaux.js'

const THÈMES = [
  { ciel: ['#2c8a80', '#9fd2a8'], soleil: '#e8f6c0', loin: '#3f9088', milieu: '#2a7a6c', près: '#1b5a50', herbe: '#5f9a3c', herbe2: '#35702c', terre: '#2f4f2a', terre2: '#233e22', feuille: '#3f9a52', brume: 'rgba(190,240,220,.16)' },
  { ciel: ['#f6a25a', '#fbe1a0'], soleil: '#fff0b8', loin: '#c9795a', milieu: '#8a5a3a', près: '#4a3a24', herbe: '#a9c93a', herbe2: '#7ba02a', terre: '#7a4a2a', terre2: '#58321c', feuille: '#6fa83a', brume: 'rgba(255,220,160,.2)' },
  { ciel: ['#3a2f66', '#e58a72'], soleil: '#ffd0a0', loin: '#6a4a7a', milieu: '#4a3560', près: '#271c3c', herbe: '#6fa84a', herbe2: '#4a8035', terre: '#6a3a30', terre2: '#4a2824', feuille: '#4f8a50', brume: 'rgba(255,170,150,.18)' },
  { ciel: ['#0b4f63', '#3aa89c'], soleil: '#c8fff0', loin: '#1d7a82', milieu: '#17676f', près: '#0e4a56', herbe: '#2f9a78', herbe2: '#1f6e5a', terre: '#223f44', terre2: '#183034', feuille: '#2fa584', brume: 'rgba(130,255,235,.12)' },
  { ciel: ['#3a3a5a', '#a87a5a'], soleil: '#ffd0a0', loin: '#4a4a5a', milieu: '#3a3a48', près: '#22222c', herbe: '#5a7a3a', herbe2: '#3a5a2a', terre: '#4a3a2a', terre2: '#3a2a1e', feuille: '#3f6a40', brume: 'rgba(255,200,160,.14)' },
  { ciel: ['#46562c', '#c2ca8a'], soleil: '#f0e8a8', loin: '#5a6a3a', milieu: '#46562c', près: '#2e3a1c', herbe: '#6a8a3a', herbe2: '#4a6a2a', terre: '#4a4a2a', terre2: '#38381e', feuille: '#5a8a3a', brume: 'rgba(210,220,150,.22)' },
  { ciel: ['#060a1a', '#2a3a72'], soleil: '#dce6ff', loin: '#16204a', milieu: '#101834', près: '#080c1c', herbe: '#2a5a4a', herbe2: '#1a3a3a', terre: '#1c2438', terre2: '#12182a', feuille: '#24503c', brume: 'rgba(120,140,220,.12)' },
]
const caches = new WeakMap()
const h = n => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x) }
const cercle = (c, x, y, r) => { c.beginPath(); c.arc(x, y, r, 0, 6.2832); c.fill() }
const ellipse = (c, x, y, rx, ry, rot = 0) => { c.beginPath(); c.ellipse(x, y, rx, ry, rot, 0, 6.2832); c.fill() }

function dégradés(c, th) {
  let k = caches.get(c); if (!k) { k = {}; caches.set(c, k) }
  if (!k[th]) {
    const g = c.createLinearGradient(0, 0, 0, VUE_H); g.addColorStop(0, THÈMES[th].ciel[0]); g.addColorStop(1, THÈMES[th].ciel[1]); k[th] = g
  }
  return k[th]
}

// ----- décors -----
function fond(c, s, cam, t) {
  const th = NIVEAUX[s.niv].thème, T = THÈMES[th]
  c.fillStyle = dégradés(c, th); c.fillRect(0, 0, VUE_L, VUE_H)
  // lueur du soleil et rayons de lumière qui traversent la canopée
  c.fillStyle = T.soleil; c.globalAlpha = 0.35; cercle(c, 470 - cam.x * 0.02, 50 - cam.y * 0.05, 64); c.globalAlpha = 0.5; cercle(c, 470 - cam.x * 0.02, 50 - cam.y * 0.05, 30); c.globalAlpha = 1
  c.fillStyle = 'rgba(255,255,220,.09)'
  for (let i = 0; i < 4; i++) { const x = 120 + i * 150 - cam.x * 0.05 + Math.sin(t / 90 + i) * 8; c.beginPath(); c.moveTo(x, 0); c.lineTo(x + 70, 0); c.lineTo(x + 20, VUE_H); c.lineTo(x - 60, VUE_H); c.closePath(); c.fill() }
  // collines lointaines
  c.fillStyle = T.loin
  c.beginPath(); c.moveTo(0, VUE_H)
  for (let x = 0; x <= VUE_L + 20; x += 20) { const wx = x + cam.x * 0.12; c.lineTo(x, 210 - cam.y * 0.12 - (Math.sin(wx * 0.007) * 38 + Math.sin(wx * 0.017 + 1) * 18 + 30)) }
  c.lineTo(VUE_L, VUE_H); c.fill()
  parallaxe(c, cam, 0.3, 0.3, 230, 90, T.milieu, T.feuille, 0.5, 17)
  c.fillStyle = T.brume; c.fillRect(0, 120, VUE_L, 180)
  parallaxe(c, cam, 0.55, 0.5, 170, 70, T.près, T.milieu, 0.95, 91)
  // lianes pendantes lointaines
  c.strokeStyle = 'rgba(20,70,50,.55)'; c.lineWidth = 2
  for (let i = -1; i < 8; i++) { const r = h(i + Math.floor(cam.x * 0.4 / 120) * 8), x = i * 120 - (cam.x * 0.4) % 120 + r * 50, l = 70 + r * 110; c.beginPath(); c.moveTo(x, 0); c.quadraticCurveTo(x + Math.sin(t / 60 + i) * 6, l / 2, x + 4, l); c.stroke() }
}

function parallaxe(c, cam, fx, fy, pas, larg, couleur, feuille, alpha, graine) {
  const ox = cam.x * fx, oy = cam.y * fy, i0 = Math.floor(ox / pas) - 1, i1 = i0 + Math.ceil(VUE_L / pas) + 3
  c.globalAlpha = alpha
  for (let i = i0; i <= i1; i++) {
    const r = h(i + graine), x = i * pas - ox + r * 40, w = larg * (0.45 + r * 0.4), hauteur = 260 + r * 160
    c.fillStyle = couleur
    c.fillRect(x - w / 2, 360 - oy - hauteur, w, hauteur + 400)
    c.fillStyle = feuille
    const y0 = 360 - oy - hauteur
    ellipse(c, x, y0, w * 1.5, w * 0.8); ellipse(c, x - w, y0 + 14, w * 1.1, w * 0.6); ellipse(c, x + w, y0 + 10, w * 1.2, w * 0.65)
  }
  c.globalAlpha = 1
}

function herbe(c, x, y, w, T) {
  // sol de jungle : dessus bombé couvert de mousse
  c.fillStyle = T.herbe2
  c.beginPath(); c.moveTo(x, y + 14)
  for (let px = x; px < x + w; px += 24) c.quadraticCurveTo(px + 12, y - 5 - h(px) * 5, px + 24, y + 10 + h(px + 3) * 3)
  c.lineTo(x + w, y + 20); c.lineTo(x, y + 20); c.closePath(); c.fill()
  c.fillStyle = T.herbe
  c.beginPath(); c.moveTo(x, y + 6)
  for (let px = x; px < x + w; px += 24) c.quadraticCurveTo(px + 12, y - 5 - h(px) * 5, px + 24, y + 3 + h(px + 3) * 2)
  c.lineTo(x + w, y + 8); c.lineTo(x, y + 8); c.closePath(); c.fill()
  c.fillStyle = 'rgba(210,255,170,.22)'; for (let px = x + 6; px < x + w; px += 48) ellipse(c, px, y + 1, 12, 2.2)
}

function solide(c, r, T, cam) {
  if (r.x + r.w < cam.x - 10 || r.x > cam.x + VUE_L + 10 || r.y > cam.y + VUE_H + 10) return
  const tronc = r.w <= 320 && r.h >= 250, bas = Math.min(r.h, cam.y + VUE_H - r.y + 40)
  if (tronc) {
    // gros tronc : ombrage cylindrique + écorce
    const g = c.createLinearGradient(r.x, 0, r.x + r.w, 0); g.addColorStop(0, '#3a4a22'); g.addColorStop(0.35, '#7a9040'); g.addColorStop(0.7, '#5a7230'); g.addColorStop(1, '#2c3a1c')
    c.fillStyle = g; c.fillRect(r.x, r.y, r.w, bas)
    c.fillStyle = 'rgba(0,0,0,.16)'; for (let x = r.x + 8; x < r.x + r.w - 6; x += 15) c.fillRect(x, r.y + 10, 3, bas)
    c.fillStyle = T.feuille; ellipse(c, r.x + r.w / 2, r.y - 2, r.w * 0.85, 17); ellipse(c, r.x + 6, r.y + 5, 24, 12); ellipse(c, r.x + r.w - 6, r.y + 5, 24, 12)
    c.fillStyle = 'rgba(210,255,170,.25)'; ellipse(c, r.x + r.w / 2 - 6, r.y - 4, r.w * 0.5, 6)
    return
  }
  c.fillStyle = T.terre; c.fillRect(r.x, r.y + 10, r.w, bas - 10)
  c.fillStyle = T.terre2
  for (let x = r.x + 14; x < r.x + r.w - 10; x += 46) ellipse(c, x, r.y + 34 + h(x) * 40, 13, 5)
  c.fillStyle = 'rgba(0,0,0,.14)'; c.fillRect(r.x, r.y + 60, r.w, bas)
  herbe(c, r.x, r.y, r.w, T)
}

function branche(c, b, T) {
  const g = c.createLinearGradient(0, b.y, 0, b.y + 15); g.addColorStop(0, '#9ab04a'); g.addColorStop(0.35, '#6e8838'); g.addColorStop(1, '#3a4a22')
  c.fillStyle = g; c.beginPath(); c.roundRect(b.x, b.y, b.w, 15, 7); c.fill()
  c.fillStyle = 'rgba(0,0,0,.2)'; for (let x = b.x + 10; x < b.x + b.w - 6; x += 18) c.fillRect(x, b.y + 5, 2, 9)
  c.fillStyle = T.feuille
  for (let x = b.x + 4; x < b.x + b.w; x += 18) { ellipse(c, x, b.y + 1, 10, 5, -0.3); ellipse(c, x + 8, b.y + 14, 6, 10, 0.5) }
}

const chaînesCache = new WeakMap()
function chaînesDe(s) {
  let m = chaînesCache.get(s.pentes); if (m) return m
  const g = new Map()
  for (const p of s.pentes) { if (!g.has(p.chaîne)) g.set(p.chaîne, []); g.get(p.chaîne).push(p) }
  m = [...g.values()].map(seg => { const pts = seg.map(p => [p.x0, p.y0]); pts.push([seg[seg.length - 1].x1, seg[seg.length - 1].y1]); return { pts, x0: pts[0][0], x1: pts[pts.length - 1][0] } })
  chaînesCache.set(s.pentes, m); return m
}
function tube(c, ch, T) {
  const W = 46, centre = ch.pts.map(([x, y]) => [x, y + W * 0.45])
  const trace = dy => { c.beginPath(); for (let i = 0; i < centre.length; i++) { const [x, y] = centre[i]; if (i) c.lineTo(x, y + dy); else c.moveTo(x, y + dy) } }
  c.lineCap = 'round'; c.lineJoin = 'round'
  trace(0); c.lineWidth = W + 6; c.strokeStyle = '#1a2814'; c.stroke()
  trace(0); c.lineWidth = W; c.strokeStyle = '#43602a'; c.stroke()
  trace(1); c.lineWidth = W * 0.8; c.strokeStyle = '#587c30'; c.stroke()
  trace(-W * 0.12); c.lineWidth = W * 0.46; c.strokeStyle = '#86a848'; c.stroke()
  trace(-W * 0.2); c.lineWidth = W * 0.14; c.strokeStyle = 'rgba(235,255,175,.55)'; c.stroke()
  trace(W * 0.3); c.lineWidth = W * 0.26; c.strokeStyle = 'rgba(12,28,14,.5)'; c.stroke()
  // anneaux d'écorce et touffes de mousse
  c.strokeStyle = 'rgba(15,30,12,.35)'; c.lineWidth = 2
  for (let i = 1; i < centre.length - 1; i += 2) { const [x, y] = centre[i], [xb, yb] = centre[i + 1], a = Math.atan2(yb - y, xb - x) + Math.PI / 2; c.beginPath(); c.moveTo(x + Math.cos(a) * W * 0.2, y + Math.sin(a) * W * 0.2); c.lineTo(x + Math.cos(a) * W * 0.5, y + Math.sin(a) * W * 0.5); c.stroke() }
  c.fillStyle = T.herbe; for (let i = 0; i < ch.pts.length; i += 2) ellipse(c, ch.pts[i][0], ch.pts[i][1] + 1, 9 + (i % 3) * 2, 3.4)
}
function liane(c, l, s, k, t) {
  const att = s.liane === k
  c.strokeStyle = '#1f6a2a'; c.lineWidth = 4; c.lineCap = 'round'
  c.beginPath(); c.moveTo(l.x, l.y)
  if (att) { const hx = s.x + P.w / 2, hy = s.y + 8; c.quadraticCurveTo((l.x + hx) / 2 - Math.sin(s.θ) * 6, (l.y + hy) / 2, hx, hy) }
  else { const sw = Math.sin(t / 50 + k * 2) * 9; c.quadraticCurveTo(l.x + sw * 0.5, l.y + l.l * 0.5, l.x + sw, l.y + l.l) }
  c.stroke()
  c.strokeStyle = '#3fae4a'; c.lineWidth = 1.5; c.stroke()
  c.fillStyle = '#2f8e3a'; ellipse(c, l.x, l.y, 16, 8); ellipse(c, l.x - 10, l.y - 4, 10, 6, -0.4); ellipse(c, l.x + 10, l.y - 3, 10, 6, 0.4)
}

function corde(c, k, t) {
  const y = k.y, sag = 5
  c.strokeStyle = '#1f6a2a'; c.lineWidth = 5; c.lineCap = 'round'
  c.beginPath(); c.moveTo(k.x0 - 14, y - 2); c.quadraticCurveTo((k.x0 + k.x1) / 2, y + sag * 2, k.x1 + 14, y - 2); c.stroke()
  c.strokeStyle = '#4fbf56'; c.lineWidth = 1.8; c.stroke()
  c.fillStyle = '#2f8e3a'; for (let x = k.x0; x <= k.x1; x += 36) ellipse(c, x, y + sag * (1 - Math.pow((x - (k.x0 + k.x1) / 2) / ((k.x1 - k.x0) / 2), 2)) * 1.6 + 3 + Math.sin(t / 30 + x) * 1, 7, 3, 0.4)
  c.fillStyle = '#2f8e3a'; ellipse(c, k.x0 - 12, y - 3, 14, 8); ellipse(c, k.x1 + 12, y - 3, 14, 8)
}
function croco(c, e, t) {
  const x = e.x + e.w / 2, y = e.y + e.h / 2, f = e.dir, ph = t * 0.12
  c.save(); c.translate(x, y); c.scale(f, 1)
  c.fillStyle = '#7a9a2a'; c.beginPath(); c.moveTo(-36, 0); c.quadraticCurveTo(-52, -6 + Math.sin(ph) * 8, -62, 4 + Math.sin(ph) * 10); c.quadraticCurveTo(-48, 6, -34, 8); c.fill()
  c.fillStyle = '#8aaa30'; ellipse(c, -6, 0, 34, 10)
  c.fillStyle = '#c8d870'; ellipse(c, -4, 6, 28, 4)
  c.fillStyle = '#6a8a24'; for (let i = -3; i <= 2; i++) c.fillRect(i * 9 - 2, -10, 4, 4)
  c.fillStyle = '#7a9a2a'; c.beginPath(); c.moveTo(22, -8); c.lineTo(52, -4); c.lineTo(52, 3); c.lineTo(22, 8); c.closePath(); c.fill()
  c.fillStyle = '#fff'; for (let i = 0; i < 5; i++) { c.beginPath(); c.moveTo(28 + i * 5, 3); c.lineTo(30 + i * 5, 8); c.lineTo(32 + i * 5, 3); c.fill() }
  c.fillStyle = '#ffd23a'; cercle(c, 26, -8, 3); c.fillStyle = '#000'; cercle(c, 26.5, -8, 1.2)
  c.strokeStyle = '#6a8a24'; c.lineWidth = 5; c.lineCap = 'round'; c.beginPath(); c.moveTo(-10, 6); c.lineTo(-16 + Math.sin(ph * 2) * 5, 14); c.moveTo(10, 6); c.lineTo(16 - Math.sin(ph * 2) * 5, 14); c.stroke()
  c.restore()
}
// ---------- nouveautés (version 2D de secours) ----------
function câble2D(c, z, s, k) {
  c.strokeStyle = '#3f4a22'; c.lineWidth = 3; c.lineCap = 'round'; c.beginPath(); c.moveTo(z.x0, z.y0); c.lineTo(z.x1, z.y1); c.stroke()
  c.strokeStyle = '#8aaa44'; c.lineWidth = 1; c.stroke()
  c.fillStyle = '#6b4a2a'; c.fillRect(z.x0 - 9, z.y0 - 6, 6, 70); c.fillRect(z.x1 + 3, z.y1 - 6, 6, 70)
  c.fillStyle = '#5fae48'; ellipse(c, z.x0 - 6, z.y0 - 8, 18, 9); ellipse(c, z.x1 + 6, z.y1 - 8, 18, 9)
  const u = s.tyro === k ? s.tyroU : 0; c.fillStyle = '#c8cdd0'; cercle(c, z.x0 + (z.x1 - z.x0) / z.L * u, z.y0 + (z.y1 - z.y0) / z.L * u - 2, 3)
}
function mobile2D(c, m, t) {
  if (m.type === 'tantor') {
    c.save(); c.translate(m.x + m.w / 2, m.y); if (m.dx < -0.05) c.scale(-1, 1)
    c.fillStyle = '#8d9fb3'; ellipse(c, 0, 24, 40, 24); ellipse(c, -26, 24, 16, 18); ellipse(c, 44, 28, 18, 19)
    c.fillStyle = '#7a8aa0'; ellipse(c, 34, 32, 8, 18, 0.2)
    c.strokeStyle = '#8d9fb3'; c.lineWidth = 8; c.lineCap = 'round'; c.beginPath(); c.moveTo(58, 34); c.quadraticCurveTo(70, 48, 66, 64 + Math.sin(t / 10) * 3); c.stroke()
    c.fillStyle = '#14181e'; cercle(c, 52, 24, 2); c.fillStyle = '#7a8aa0'
    for (const lx of [-28, -8, 14, 34]) c.fillRect(lx - 5, 38 + Math.sin(t * 0.12 + lx) * 2, 10, 30)
    c.restore()
  } else {
    c.fillStyle = '#5a4126'; c.beginPath(); c.roundRect(m.x, m.y, m.w, 22, 10); c.fill(); c.fillStyle = '#7a5a34'; c.fillRect(m.x + 6, m.y + 3, m.w - 12, 4); c.fillStyle = '#c9a46a'; ellipse(c, m.x + 3, m.y + 11, 4, 9); ellipse(c, m.x + m.w - 3, m.y + 11, 4, 9)
  }
}
function cage2D(c, k, t) {
  const gor = k.qui === 'terk' ? '#55555e' : '#3a3532'
  if (k.vivant) {
    c.fillStyle = gor; ellipse(c, k.x + 20, k.y + 31, 12, 13); ellipse(c, k.x + 24, k.y + 17, 7, 7 + Math.sin(t / 30) * 0.4)
    c.strokeStyle = '#3d3b38'; c.lineWidth = 2; for (let i = 0; i <= 8; i++) { c.beginPath(); c.moveTo(k.x + 1 + i * 4.8, k.y + 3); c.lineTo(k.x + 1 + i * 4.8, k.y + k.h - 4); c.stroke() }
    c.fillStyle = '#6b4a2a'; c.fillRect(k.x - 2, k.y - 2, k.w + 4, 4); c.fillRect(k.x - 2, k.y + k.h - 5, k.w + 4, 5)
  } else if (t - k.libéré < 240) {   // le captif s'enfuit
    const a = t - k.libéré, x = k.x + 20 + Math.max(0, a - 30) * 1.4, y = k.y + k.h - 14 - Math.abs(Math.sin(a * 0.2)) * 6
    c.fillStyle = gor; ellipse(c, x, y, 12, 13); ellipse(c, x + 5, y - 14, 7, 7)
  }
}
function figurant2D(c, f, s) {
  const px = s.x + P.w / 2, face = Math.abs(px - f.x) < f.rayon * 1.25 ? (px >= f.x ? 1 : -1) : f.face
  c.save(); c.translate(f.x, f.y); c.scale(face, 1)
  if (f.type === 'kala' || f.type === 'terk') {
    const k = f.type === 'terk' ? 0.78 : 1; c.scale(k, k); c.fillStyle = f.type === 'kala' ? '#3a3532' : '#55555e'
    ellipse(c, 0, -28, 14, 19); ellipse(c, 9, -50, 9, 9); c.fillStyle = '#6a5a4c'; ellipse(c, 15, -48, 5, 4); c.strokeStyle = f.type === 'kala' ? '#3a3532' : '#55555e'; c.lineWidth = 6; c.lineCap = 'round'
    c.beginPath(); c.moveTo(4, -40); c.lineTo(14, -22); c.lineTo(14, -2); c.moveTo(-6, -8); c.lineTo(-6, 0); c.stroke()
  } else if (f.type === 'tantor') {
    c.fillStyle = '#8d9fb3'; ellipse(c, 0, -30, 34, 22); ellipse(c, 34, -34, 15, 17); c.fillRect(-26, -16, 9, 16); c.fillRect(14, -16, 9, 16)
  } else {
    const col = { jane: '#f2ead4', porter: '#9b8b66', clayton: '#7b5a2e' }[f.type] || '#ccc'
    c.fillStyle = '#4a3a28'; c.fillRect(-6, -22, 5, 22); c.fillRect(1, -22, 5, 22)
    c.fillStyle = col; c.beginPath(); c.roundRect(-8, -43, 16, 23, 5); c.fill()
    c.fillStyle = '#e8b890'; cercle(c, 1, -49, 6.4)
    if (f.type === 'jane') { c.fillStyle = '#d9c07a'; ellipse(c, 1, -53, 12, 3); ellipse(c, 1, -56, 6, 4); c.fillStyle = '#6b3a1c'; ellipse(c, -5, -46, 3, 10) }
    else if (f.type === 'porter') { c.fillStyle = '#ece9e2'; ellipse(c, -3, -50, 3, 5); c.strokeStyle = '#c8b060'; c.lineWidth = 1; c.beginPath(); c.arc(4, -49, 2.4, 0, 6.3); c.stroke() }
    else { c.fillStyle = '#3d2c1c'; ellipse(c, 1, -53, 10, 2.5); ellipse(c, 1, -56, 6, 4) }
  }
  c.restore()
}
function tente2D(c, r) {
  c.fillStyle = '#f0e4c0'; c.beginPath(); c.moveTo(r.x - 2, r.y + 14); c.lineTo(r.x + r.w / 2, r.y - 4); c.lineTo(r.x + r.w + 2, r.y + 14); c.closePath(); c.fill()
  c.fillStyle = '#3a2a1a'; c.fillRect(r.x + r.w / 2 - 4, r.y + 3, 8, 11)
}
function ressort(c, r) {
  const k = r.t > 0 ? 0.55 + 0.45 * (1 - r.t / 14) : 1
  c.fillStyle = '#2f7a35'; c.fillRect(r.x + r.w / 2 - 3, r.y + 4, 6, 12)
  c.fillStyle = '#58c050'; c.save(); c.translate(r.x + r.w / 2, r.y + 10); c.scale(1, k); ellipse(c, 0, -2, r.w / 2, 8); c.fillStyle = '#8fe06a'; ellipse(c, -4, -4, r.w / 3, 4); c.restore()
}

function caisse(c, b) {
  c.fillStyle = '#a8742f'; c.fillRect(b.x, b.y, b.w, b.h)
  c.fillStyle = '#6a4418'; c.fillRect(b.x, b.y, b.w, 4); c.fillRect(b.x, b.y + b.h - 4, b.w, 4); c.fillRect(b.x, b.y, 4, b.h); c.fillRect(b.x + b.w - 4, b.y, 4, b.h)
  c.strokeStyle = '#6a4418'; c.lineWidth = 3; c.beginPath(); c.moveTo(b.x + 4, b.y + 4); c.lineTo(b.x + b.w - 4, b.y + b.h - 4); c.moveTo(b.x + b.w - 4, b.y + 4); c.lineTo(b.x + 4, b.y + b.h - 4); c.stroke()
}

function totem(c, p, t) {
  c.fillStyle = '#5a3a1c'; c.fillRect(p.x - 6, p.y - 54, 12, 54)
  c.fillStyle = p.actif ? '#ffd24a' : '#a89070'; c.beginPath(); c.roundRect(p.x - 12, p.y - 52, 24, 20, 4); c.fill()
  c.fillStyle = '#3a2410'; c.fillRect(p.x - 7, p.y - 47, 4, 5); c.fillRect(p.x + 3, p.y - 47, 4, 5); c.fillRect(p.x - 5, p.y - 38, 10, 3)
  if (p.actif) { c.globalAlpha = 0.35 + 0.2 * Math.sin(t / 8); c.fillStyle = '#ffe08a'; cercle(c, p.x, p.y - 42, 22); c.globalAlpha = 1 }
}

function cabane(c, a, ouvert, t) {
  const x = a.x, y = a.y + a.h
  c.fillStyle = '#5a3a1c'; c.fillRect(x - 6, y - 140, 12, 140)
  c.fillStyle = '#8a5a2c'; c.fillRect(x - 10, y - 110, 100, 12)
  c.fillStyle = '#a8743c'; c.fillRect(x + 4, y - 100, 74, 70)
  c.fillStyle = '#6a4418'; c.fillRect(x + 4, y - 100, 74, 5)
  c.fillStyle = '#2f8e3a'; ellipse(c, x + 41, y - 106, 56, 18)
  c.fillStyle = ouvert ? '#fff3b0' : '#3a2410'; c.fillRect(x + 26, y - 78, 30, 48)
  if (ouvert) { c.globalAlpha = 0.3 + 0.2 * Math.sin(t / 10); c.fillStyle = '#ffe890'; cercle(c, x + 41, y - 54, 46); c.globalAlpha = 1 }
  c.fillStyle = ouvert ? '#e84a3a' : '#7a6a5a'; c.beginPath(); c.moveTo(x - 6, y - 140); c.lineTo(x + 28, y - 130 + Math.sin(t / 9) * 2); c.lineTo(x - 6, y - 118); c.fill()
}

// ----- objets à ramasser -----
function banane(c, x, y, t) {
  c.save(); c.translate(x, y + Math.sin(t / 14 + x * 0.05) * 2); c.rotate(-0.5)
  c.strokeStyle = '#8a6a00'; c.lineWidth = 8; c.lineCap = 'round'; c.beginPath(); c.arc(0, 4, 9, 3.6, 5.8); c.stroke()
  c.strokeStyle = '#ffd92a'; c.lineWidth = 5.5; c.beginPath(); c.arc(0, 4, 9, 3.6, 5.8); c.stroke(); c.restore()
}
const FRUITS = [['#6fbf3a', '#b8e86a'], ['#e8c82a', '#fff08a'], ['#e8562a', '#ffa23a'], ['#b02ad8', '#e88aff']]
function pièce(c, x, y, t) {
  // pièce de jungle : disque rouge-orangé avec une empreinte de main
  const yy = y + Math.sin(t / 14 + x * 0.05) * 2, w = Math.abs(Math.cos(t / 20 + x * 0.03)) * 6 + 3
  c.fillStyle = '#7a1e10'; ellipse(c, x, yy, w + 1.6, 10.5); c.fillStyle = '#d8461e'; ellipse(c, x, yy, w, 9); c.fillStyle = '#f08a3a'; ellipse(c, x - w * 0.2, yy - 2, w * 0.7, 5)
  if (Math.floor(x / 20) % 3 === 0 && w > 5) { c.fillStyle = '#ffd890'; c.fillRect(x - w * 0.5, yy - 5, w, 2.5); c.fillRect(x - 1, yy - 5, 2, 10); return }
  if (w > 5) { c.fillStyle = '#7a1e10'; ellipse(c, x, yy + 1.5, w * 0.45, 3.6); for (let i = -2; i <= 2; i++) ellipse(c, x + i * w * 0.2, yy - 3 - (i === 0 || Math.abs(i) === 1 ? 1 : 0), 0.9, 2.2) }
}

function couteau(c, x, y, t) {
  const yy = y + Math.sin(t / 12) * 3
  c.fillStyle = 'rgba(255,255,255,.3)'; cercle(c, x, yy, 18)
  c.save(); c.translate(x, yy); c.rotate(-0.7); c.fillStyle = '#dfe6ea'; c.beginPath(); c.moveTo(-3, -12); c.lineTo(3, -12); c.lineTo(3, 6); c.lineTo(-3, 9); c.closePath(); c.fill(); c.fillStyle = '#6a4418'; c.fillRect(-3, 7, 6, 9); c.restore()
}
function mangue(c, x, y, t, niv = 2) {
  const [a, b2] = FRUITS[Math.max(0, Math.min(3, niv))]
  const yy = y + Math.sin(t / 16 + x * 0.04) * 2
  c.fillStyle = a; ellipse(c, x, yy, 9, 8); c.fillStyle = b2; ellipse(c, x - 2, yy - 2, 5, 4)
  c.fillStyle = '#2f8e3a'; ellipse(c, x + 3, yy - 8, 6, 3, -0.5)
}
function régime(c, x, y, t) { const yy = y + Math.sin(t / 15) * 3; for (let i = -1; i <= 1; i++) banane(c, x + i * 9, yy + Math.abs(i) * 2, t); c.fillStyle = '#3a8a2a'; c.fillRect(x - 3, yy - 14, 6, 6) }
function lettre(c, o, t) {
  // lettre dans une bulle translucide
  const yy = o.y + Math.sin(t / 12 + o.i) * 4
  c.fillStyle = 'rgba(200,255,240,.22)'; cercle(c, o.x, yy, 20)
  c.strokeStyle = 'rgba(230,255,250,.85)'; c.lineWidth = 2; c.beginPath(); c.arc(o.x, yy, 16, 0, 6.2832); c.stroke()
  c.fillStyle = 'rgba(255,255,255,.55)'; ellipse(c, o.x - 6, yy - 8, 4, 2.2, -0.6)
  c.fillStyle = '#e8b030'; c.font = 'bold 18px Georgia, serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.strokeStyle = '#6a4408'; c.lineWidth = 2.5; c.strokeText(LETTRES[o.i], o.x, yy + 1); c.fillText(LETTRES[o.i], o.x, yy + 1)
}

function croquis(c, o, t) {
  const yy = o.y + Math.sin(t / 13 + o.i) * 3
  c.save(); c.translate(o.x, yy); c.rotate(Math.sin(t / 30) * 0.12)
  c.fillStyle = 'rgba(255,255,255,.35)'; cercle(c, 0, 0, 22)
  c.fillStyle = '#f6ecd0'; c.fillRect(-12, -15, 24, 30); c.strokeStyle = '#8a6a40'; c.lineWidth = 1.5; c.strokeRect(-12, -15, 24, 30)
  c.beginPath(); c.moveTo(-7, 6); c.quadraticCurveTo(-2, -10, 3, 0); c.quadraticCurveTo(6, 6, 8, -6); c.stroke(); c.restore()
}

// ----- personnages -----
function membre(c, x, y, a1, l1, a2, l2, w, col, bord) {
  const kx = x + Math.sin(a1) * l1, ky = y + Math.cos(a1) * l1, ex = kx + Math.sin(a1 + a2) * l2, ey = ky + Math.cos(a1 + a2) * l2
  c.lineCap = 'round'; c.lineJoin = 'round'
  c.strokeStyle = bord; c.lineWidth = w + 2.4; c.beginPath(); c.moveTo(x, y); c.lineTo(kx, ky); c.lineTo(ex, ey); c.stroke()
  c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.moveTo(x, y); c.lineTo(kx, ky); c.lineTo(ex, ey); c.stroke()
}
const PEAU = '#eb9a5c', PEAU2 = '#c97a40', BORD = '#4a2410', CHEVEUX = '#7a3a1a'

function héros(c, s, t) {
  if (s.inv > 0 && s.statut === 'jeu' && Math.floor(s.inv / 4) % 2 === 0) return
  const fx = s.x + P.w / 2, fy = s.y + s.h, e = s.état, sp = Math.min(1, Math.abs(s.vx) / 4)
  c.save(); c.translate(fx, fy); c.scale(s.face, 1); if (s.h < 44) c.scale(s.h / 44, s.h / 44)
  let pente = 0
  if (e === 'glisse' && s.pente) pente = Math.atan(s.pente.g)
  let lean = 0, aF, aB, jF = 0, jB = 0, bF = 0.2, bB = 0.2, dy = 0
  const ph = t * 0.3 * (0.6 + sp)
  if (s.statut === 'mort') { c.rotate(Math.min(1.6, s.mortT * 0.08)); lean = 0; aF = 2.2; aB = 1.6; jF = 0.2; jB = -0.3 }
  else if (e === 'nage') { c.translate(0, -22); c.rotate(Math.PI / 2 * 0.92 + Math.max(-0.6, Math.min(0.6, s.vy * 0.12))); c.translate(0, 22); const k = Math.sin(t * 0.25 * (0.4 + sp)); aF = 3.0; aB = 2.7; jF = k * 0.7; jB = -k * 0.7; bF = 0.3; bB = 0.3 }
  else if (e === 'grimpe') { const k = Math.sin(s.y * 0.15); aF = Math.PI - 0.3 + k * 0.4; aB = Math.PI - 0.3 - k * 0.4; jF = 0.6 + k * 0.4; jB = 0.6 - k * 0.4; bF = -0.8; bB = -0.8 }
  else if (e === 'corde') { c.translate(0, -44 + 6); c.translate(0, 51); const k = Math.sin(t * 0.3) * (Math.abs(s.vx) > 0.1 ? 1 : 0.15); aF = Math.PI; aB = Math.PI; jF = 0.3 + k * 0.5; jB = -0.1 - k * 0.5; bF = 0.5; bB = 0.5 }
  else if (e === 'tyro') { c.translate(0, -44 + 6); c.translate(0, 51); aF = Math.PI; aB = Math.PI; jF = -0.45; jB = -0.25; bF = 0.7; bB = 0.8 }
  else if (e === 'liane') { c.translate(0, -44 + 8); c.rotate(-s.θ * s.face); c.translate(0, 51); aF = Math.PI; aB = Math.PI; jF = 0.35 + Math.abs(s.ω) * 5; jB = -0.1; bF = 0.5; bB = 0.7 }
  else if (e === 'glisse') { c.rotate(pente); lean = 0.55; aF = 1.9; aB = 1.6; jF = 1.1; jB = 0.7; bF = 0.7; bB = 0.5; dy = 5 }
  else if (s.slam) { lean = 0.1; aF = 3.1; aB = 3.1; jF = 0.5; jB = 0.4; bF = 0.1; bB = 0.1 }
  else if (e === 'air') { if (s.vy < 0) { aF = 2.6; aB = 2.2; jF = 1.2; jB = 0.4; bF = 0.2; bB = 0.4 } else { aF = 1.9; aB = -1.7; jF = 0.5; jB = -0.2; bF = 0.3; bB = 0.3 } lean = 0.1 }
  else if (e === 'court' && sp > 0.7) { const k = Math.sin(ph); lean = 1.0; dy = 7 + Math.abs(Math.cos(ph)) * 2; aF = 1.25 + k * 0.75; aB = 1.25 - k * 0.75; jF = k * 0.8 + 0.2; jB = -k * 0.8 + 0.2; bF = 0.9 + 0.4 * (1 + k); bB = 0.9 + 0.4 * (1 - k) }
  else if (e === 'court') { aF = Math.sin(ph) * 0.95; aB = -aF; jF = Math.sin(ph) * 0.95; jB = -jF; bF = 0.5 * (1 + Math.sin(ph)) ; bB = 0.5 * (1 - Math.sin(ph)); lean = 0.18 * sp; dy = Math.abs(Math.cos(ph)) * -1.5 }
  else { const b = Math.sin(t / 22) * 1; aF = 0.18 + b * 0.02; aB = -0.18; dy = -b * 0.4 }
  const hiy = -21 + dy
  c.save()
  membre(c, -1, hiy, -jB, 10, bB, 11, 6.5, PEAU2, BORD)
  membre(c, 2, hiy, jF, 10, -bF, 11, 6.5, PEAU, BORD)
  // torse
  c.save(); c.translate(0, hiy); c.rotate(lean)
  c.fillStyle = BORD; c.beginPath(); c.roundRect(-7.5, -17, 15, 19, 6); c.fill()
  c.fillStyle = PEAU; c.beginPath(); c.roundRect(-6, -16, 12, 17, 5); c.fill()
  c.fillStyle = PEAU2; c.fillRect(-1, -12, 2, 8)
  // pagne
  c.fillStyle = '#7a4a22'; c.beginPath(); c.moveTo(-7.5, 0); c.lineTo(7.5, 0); c.lineTo(9, 8); c.lineTo(4, 5); c.lineTo(0, 9); c.lineTo(-4, 5); c.lineTo(-9, 8); c.closePath(); c.fill()
  c.fillStyle = '#c89860'; c.fillRect(-7.5, -1, 15, 3)
  // bras arrière
  membre(c, 0, -14, aB, 8, 0.4, 8, 5.5, PEAU2, BORD)
  // tête
  c.fillStyle = CHEVEUX; ellipse(c, -4 - Math.min(5, Math.abs(s.vx)), -26, 7, 6, 0.3)
  c.fillStyle = BORD; cercle(c, 1, -25, 8); c.fillStyle = PEAU; cercle(c, 1, -25, 6.6)
  c.fillStyle = CHEVEUX; c.beginPath(); c.moveTo(-6, -27); c.quadraticCurveTo(0, -36, 8, -28); c.lineTo(7, -25); c.quadraticCurveTo(2, -30, -5, -24); c.closePath(); c.fill()
  c.fillStyle = '#fff'; cercle(c, 4, -25, 1.9); c.fillStyle = '#2a1a0a'; cercle(c, 4.6, -25, 1)
  c.strokeStyle = '#8a4a20'; c.lineWidth = 1; c.beginPath(); c.arc(4, -22, 2.3, 0.2, 2.2); c.stroke()
  // bras avant
  membre(c, 0, -14, aF, 8, 0.4, 8, 5.5, PEAU, BORD)
  c.restore()
  c.restore()
  c.restore()
}

function singe(c, e, t) {
  const x = e.x + e.w / 2, y = e.y + e.h, f = e.dir, cour = Math.abs(e.x - (e.px ?? e.x)) > 0 ? 1 : 0, ph = t * 0.3
  c.save(); c.translate(x, y); c.scale(f, 1)
  if (e.étourdi > 0) c.rotate(Math.sin(t) * 0.1)
  const col = e.étourdi > 0 ? '#d8c8a8' : '#b09670', col2 = '#7a6444'
  c.fillStyle = col2; membreBabouin(c, ph, col2, cour)
  c.fillStyle = col; ellipse(c, 0, -17, 14, 10)
  c.fillStyle = '#9a7a52'; ellipse(c, 3, -14, 8, 6)
  c.fillStyle = col; cercle(c, 10, -27, 9)
  c.fillStyle = '#d08a6a'; ellipse(c, 15, -25, 6, 5); c.fillStyle = '#e8503a'; cercle(c, 17, -24, 2.4)
  c.fillStyle = '#fff'; cercle(c, 11, -29, 2.4); c.fillStyle = '#000'; cercle(c, 12, -29, 1.2)
  c.fillStyle = col2; c.fillRect(8, -35, 8, 3)
  c.restore()
}
function membreBabouin(c, ph, col, cour) {
  c.strokeStyle = col; c.lineWidth = 6; c.lineCap = 'round'
  const a = cour ? Math.sin(ph) * 6 : 0
  c.beginPath(); c.moveTo(-8, -10); c.lineTo(-8 + a, 0); c.moveTo(6, -10); c.lineTo(6 - a, 0); c.moveTo(8, -16); c.lineTo(12 - a, -4); c.moveTo(-10, -18); c.quadraticCurveTo(-24, -20, -22, -34); c.stroke()
}
function lémurien(c, e, t) {
  const x = e.x + e.w / 2, y = e.y + e.h, f = e.dir, ph = t * 0.3
  c.save(); c.translate(x, y); c.scale(f, 1)
  // queue annelée dressée
  for (let i = 0; i < 9; i++) { const u = i / 8, qx = -10 - Math.sin(u * 2.4) * 9 - u * 2, qy = -12 - u * 22 + Math.sin(ph + u) * 1.5; c.fillStyle = i % 2 ? '#2a2a30' : '#dcdcdc'; cercle(c, qx, qy, 4.2 - u * 1.2) }
  const a = Math.sin(ph) * 4
  c.strokeStyle = '#8a8a92'; c.lineWidth = 4; c.lineCap = 'round'; c.beginPath(); c.moveTo(-5, -8); c.lineTo(-5 + a, 0); c.moveTo(6, -8); c.lineTo(6 - a, 0); c.stroke()
  c.fillStyle = '#9a9aa4'; ellipse(c, 0, -13, 12, 8); c.fillStyle = '#e8e8ec'; ellipse(c, 3, -10, 7, 5)
  c.fillStyle = '#b4b4bc'; cercle(c, 11, -19, 7); c.fillStyle = '#f2f2f4'; ellipse(c, 14, -17, 4.5, 3.6)
  c.fillStyle = '#1a1a20'; ellipse(c, 10, -21, 3.2, 2.4, 0.3); c.fillStyle = '#ffd24a'; cercle(c, 10.6, -21, 1.1); cercle(c, 18, -17.5, 1.5)
  c.restore()
}
function serpent(c, e, t) {
  const x = e.x, y = e.y + e.h, f = e.dir
  c.save(); c.translate(x + e.w / 2, y); c.scale(f, 1)
  c.lineCap = 'round'
  for (const [w, col] of [[10, '#1f5a1f'], [7.5, '#4aa83a']]) {
    c.strokeStyle = col; c.lineWidth = w; c.beginPath()
    for (let i = 0; i <= 8; i++) { const px = -16 + i * 4, py = -6 + Math.sin(i * 0.9 + t / 8) * 3 - (i > 6 ? (i - 6) * 3 : 0); i ? c.lineTo(px, py) : c.moveTo(px, py) }
    c.stroke()
  }
  c.fillStyle = '#d9d02a'; for (let i = 1; i < 7; i += 2) cercle(c, -16 + i * 4, -6 + Math.sin(i * 0.9 + t / 8) * 3, 1.6)
  c.fillStyle = '#4aa83a'; ellipse(c, 17, -14, 6, 4); c.fillStyle = '#fff'; cercle(c, 19, -15, 1.4); c.strokeStyle = '#e83a3a'; c.lineWidth = 1; c.beginPath(); c.moveTo(22, -14); c.lineTo(27, -14); c.stroke()
  c.restore()
}
function oiseau(c, e, t) {
  const x = e.x + e.w / 2, y = e.y + e.h / 2, f = e.dir, fl = Math.sin(t / 3)
  c.save(); c.translate(x, y); c.scale(f, 1)
  c.fillStyle = '#e8453a'; ellipse(c, -9, 2, 11, 3.5, 0.2)
  c.fillStyle = '#2a6ad8'; ellipse(c, 0, 0, 12, 8); c.fillStyle = '#ffd24a'; ellipse(c, 2, 3, 7, 4)
  c.fillStyle = '#e8453a'; c.beginPath(); c.moveTo(-3, -2); c.quadraticCurveTo(-2, -22 * fl - 4, 8, -8 * fl - 2); c.quadraticCurveTo(4, -2, -3, -2); c.fill()
  c.fillStyle = '#2a6ad8'; cercle(c, 10, -4, 6); c.fillStyle = '#ffa020'; c.beginPath(); c.moveTo(14, -5); c.lineTo(22, -3); c.lineTo(14, -1); c.fill()
  c.fillStyle = '#fff'; cercle(c, 11, -6, 1.8); c.fillStyle = '#000'; cercle(c, 11.6, -6, 0.9)
  c.restore()
}
function aigle(c, e, t) {
  const x = e.x + e.w / 2, y = e.y + e.h / 2, fl = Math.sin(t / (e.état === 'pique' ? 2 : 4)), pique = e.état === 'pique'
  c.save(); c.translate(x, y); c.scale(e.dir, 1); if (pique) c.rotate(0.7)
  c.fillStyle = '#5a3a20'; c.beginPath(); c.moveTo(-4, -2); c.quadraticCurveTo(-8, -26 * fl - 8, 12, -14 * fl - 4); c.quadraticCurveTo(4, -2, -4, -2); c.fill()
  c.beginPath(); c.moveTo(-4, 2); c.quadraticCurveTo(-10, 24 * fl + 8, 12, 14 * fl + 4); c.quadraticCurveTo(4, 2, -4, 2); c.fill()
  c.fillStyle = '#7a5230'; ellipse(c, 0, 0, 15, 8); c.fillStyle = '#f0e8d8'; cercle(c, 13, -3, 6.5)
  c.fillStyle = '#e8a020'; c.beginPath(); c.moveTo(18, -4); c.lineTo(27, -1); c.lineTo(18, 1); c.fill()
  c.fillStyle = '#000'; cercle(c, 14, -5, 1.4); c.restore()
}
function sanglier(c, e, t) {
  const x = e.x + e.w / 2, y = e.y + e.h, charge = e.état === 'charge', prép = e.état === 'prépare', a = charge ? Math.sin(t * 0.8) * 5 : Math.sin(t * 0.25) * 2
  c.save(); c.translate(x, y); c.scale(e.dir, 1); if (prép) c.translate(0, 2 + Math.sin(t * 3))
  c.strokeStyle = '#3a2418'; c.lineWidth = 5; c.lineCap = 'round'; c.beginPath(); c.moveTo(-12, -8); c.lineTo(-12 + a, 0); c.moveTo(12, -8); c.lineTo(12 - a, 0); c.stroke()
  c.fillStyle = e.étourdi > 0 && !charge ? '#8a7a68' : '#5a3a28'; ellipse(c, 0, -15, 22, 12)
  c.fillStyle = '#3a2418'; c.beginPath(); c.moveTo(-14, -26); for (let i = 0; i < 6; i++) c.lineTo(-14 + i * 5, -28 - (i % 2) * 4); c.lineTo(10, -24); c.fill()
  c.fillStyle = '#6a4630'; ellipse(c, 20, -14, 10, 8); c.fillStyle = '#d8a8a0'; ellipse(c, 28, -12, 4, 5)
  c.fillStyle = '#f4efe0'; c.beginPath(); c.moveTo(22, -9); c.lineTo(27, -17); c.lineTo(25, -8); c.fill()
  c.fillStyle = prép || charge ? '#ff3a2a' : '#ffd23a'; cercle(c, 19, -19, 2); c.restore()
}
function panthère(c, b, t) {
  const x = b.x + b.w / 2, y = b.y + b.h, f = b.dir, ph = t * 0.25
  c.save(); c.translate(x, y); c.scale(f, 1)
  const charge = b.état === 'charge', prép = b.état === 'prépare', saute = b.état === 'saute'
  if (prép) c.translate(Math.sin(t * 2) * 1.5, 4)
  const étire = charge ? 1.15 : 1
  c.scale(étire, prép ? 0.88 : 1)
  const fur = b.étourdi > 0 ? '#5a5a66' : '#25252e', fur2 = '#3a3a46'
  // queue
  c.strokeStyle = fur; c.lineWidth = 7; c.lineCap = 'round'; c.beginPath(); c.moveTo(-30, -26); c.quadraticCurveTo(-52, -34 + Math.sin(ph) * 6, -48, -52); c.stroke()
  // pattes
  const a = charge || (b.état === 'rôde' && b.étourdi === 0) ? Math.sin(ph * 1.6) * 9 : 0
  c.strokeStyle = fur2; c.lineWidth = 9; c.beginPath(); c.moveTo(-22, -16); c.lineTo(-22 + a, 0); c.moveTo(20, -16); c.lineTo(20 - a, 0); c.stroke()
  c.strokeStyle = fur; c.beginPath(); c.moveTo(-14, -16); c.lineTo(-14 - a, 0); c.moveTo(28, -16); c.lineTo(28 + a, 0); c.stroke()
  // corps
  c.fillStyle = fur; ellipse(c, 0, -26, 34, 15)
  c.fillStyle = '#3d3d4c'; for (let i = -3; i <= 3; i++) cercle(c, i * 9, -30 + (i % 2) * 5, 2.4)
  // tête
  c.fillStyle = fur; ellipse(c, 34, -34, 14, 11); c.beginPath(); c.moveTo(27, -43); c.lineTo(29, -53); c.lineTo(35, -44); c.fill()
  c.fillStyle = prép || charge ? '#ff3a2a' : '#ffd23a'; cercle(c, 39, -36, 3); c.fillStyle = '#000'; c.fillRect(38.5, -38, 1.6, 4)
  c.fillStyle = '#d09a9a'; cercle(c, 47, -32, 2.2)
  if (prép || saute) { c.fillStyle = '#fff'; c.beginPath(); c.moveTo(40, -28); c.lineTo(42, -23); c.lineTo(44, -28); c.fill() }
  c.restore()
}

function solÀ(s, x) {
  let y = Infinity
  for (const r of s.solides) if (x >= r.x && x <= r.x + r.w && r.h > 100) y = Math.min(y, r.y)
  for (const p of s.pentes) if (x >= p.x0 && x <= p.x1) y = Math.min(y, p.y0 + (p.y1 - p.y0) * (x - p.x0) / (p.x1 - p.x0))
  return y === Infinity ? s.y + s.h : y
}
function troupeau(c, s, cam, t) {
  const H = s.horde, ox = cam.x - 40
  // nuage de poussière devant et derrière le troupeau
  const g = c.createLinearGradient(H.x - 240, 0, H.x + 30, 0); g.addColorStop(0, 'rgba(120,80,40,.0)'); g.addColorStop(1, 'rgba(120,80,40,.55)')
  c.fillStyle = g; c.fillRect(Math.max(ox, H.x - 240), cam.y, Math.min(270, H.x + 30 - ox), VUE_H)
  for (let k = 0; k < 16; k++) {
    const x = H.x - k * 17 - (k % 3) * 6, y = solÀ(s, x) + (k % 4) * 3 - (k % 2) * 2
    if (x < ox - 60 || x > cam.x + VUE_L + 60) continue
    const ph = t * 0.45 + k * 1.3, a = Math.sin(ph) * 6, sc = 1 - k * 0.03
    c.save(); c.translate(x, y); c.scale(sc, sc)
    c.strokeStyle = '#2a1a10'; c.lineWidth = 6; c.lineCap = 'round'; c.beginPath(); c.moveTo(-16, -18); c.lineTo(-16 + a, 0); c.moveTo(-6, -18); c.lineTo(-6 - a, 0); c.moveTo(10, -18); c.lineTo(10 + a, 0); c.moveTo(20, -18); c.lineTo(20 - a, 0); c.stroke()
    c.fillStyle = k % 2 ? '#3a2616' : '#4a3220'; ellipse(c, 0, -26, 30, 15); ellipse(c, 24, -34, 14, 12)
    c.fillStyle = '#e8e0c8'; c.beginPath(); c.moveTo(26, -42); c.quadraticCurveTo(30, -56, 40, -52); c.lineTo(34, -44); c.fill()
    c.fillStyle = '#f2c860'; cercle(c, 29, -36, 1.6)
    c.restore()
    if (k % 2 === 0) { c.fillStyle = 'rgba(180,140,90,.35)'; cercle(c, x - 8 + Math.sin(t / 5 + k) * 4, y - 4, 16 + (k % 3) * 4) }
  }
}
function troncGrimpe(c, g) {
  c.fillStyle = '#4a3a24'; c.fillRect(g.x - 13, g.y0 - 20, 26, g.y1 - g.y0 + 20)
  c.fillStyle = 'rgba(0,0,0,.2)'; c.fillRect(g.x + 4, g.y0 - 20, 9, g.y1 - g.y0 + 20)
  c.strokeStyle = '#2f8a38'; c.lineWidth = 3; c.beginPath(); for (let y = g.y0 - 20; y < g.y1; y += 14) { c.moveTo(g.x - 13, y); c.lineTo(g.x + 13, y + 9) } c.stroke()
}
function lancePickup(c, x, y, t) {
  const yy = y + Math.sin(t / 12) * 3
  c.fillStyle = 'rgba(255,255,255,.3)'; cercle(c, x, yy, 18)
  c.save(); c.translate(x, yy); c.rotate(-0.7); c.fillStyle = '#8a5a2c'; c.fillRect(-1.5, -16, 3, 30); c.fillStyle = '#dfe6ea'; c.beginPath(); c.moveTo(-4, -16); c.lineTo(0, -26); c.lineTo(4, -16); c.fill(); c.restore()
}
function grenouille(c, e) {
  const x = e.x + e.w / 2, y = e.y + e.h
  c.save(); c.translate(x, y); c.scale(e.dir, 1)
  c.fillStyle = '#3a9a3a'; ellipse(c, 0, -7, 11, 7); c.fillStyle = '#8ad850'; ellipse(c, 2, -5, 7, 3.5)
  c.fillStyle = '#ffd23a'; cercle(c, 5, -13, 3); cercle(c, -1, -13, 3); c.fillStyle = '#000'; cercle(c, 5.5, -13, 1.3); cercle(c, -0.5, -13, 1.3)
  c.restore()
}
function toucan(c, e, t) {
  const x = e.x + e.w / 2, y = e.y + e.h / 2, fl = Math.sin(t / 4)
  c.save(); c.translate(x, y); c.scale(e.dir, 1)
  c.fillStyle = '#1a1a22'; ellipse(c, 0, 0, 12, 8); c.beginPath(); c.moveTo(-2, -2); c.quadraticCurveTo(-4, -20 * fl - 4, 10, -8 * fl - 2); c.quadraticCurveTo(4, -2, -2, -2); c.fill()
  c.fillStyle = '#fff'; ellipse(c, 6, 1, 5, 4); c.fillStyle = '#ff8a20'; c.beginPath(); c.moveTo(9, -5); c.quadraticCurveTo(26, -6, 24, 2); c.lineTo(9, 0); c.fill()
  c.fillStyle = '#000'; cercle(c, 8, -3, 1.2); c.restore()
}
function rhino(c, e, t) {
  const x = e.x + e.w / 2, y = e.y + e.h, a = e.état === 'charge' ? Math.sin(t * 0.8) * 5 : Math.sin(t * 0.2) * 2
  c.save(); c.translate(x, y); c.scale(e.dir, 1)
  c.strokeStyle = '#5a5a60'; c.lineWidth = 8; c.lineCap = 'round'; c.beginPath(); c.moveTo(-18, -10); c.lineTo(-18 + a, 0); c.moveTo(16, -10); c.lineTo(16 - a, 0); c.stroke()
  c.fillStyle = '#7a7a82'; ellipse(c, 0, -22, 32, 17); ellipse(c, 30, -20, 13, 11)
  c.fillStyle = '#e8e0c8'; c.beginPath(); c.moveTo(38, -24); c.lineTo(46, -40); c.lineTo(44, -22); c.fill()
  c.fillStyle = e.état === 'prépare' || e.état === 'charge' ? '#ff3a2a' : '#222'; cercle(c, 30, -25, 2)
  c.restore()
}
function humain(c, e, t) {
  const cl = e.type === 'clayton', x = e.x + e.w / 2, y = e.y + e.h, a = e.état === 'rôde' || e.état === 'charge' ? Math.sin(t * 0.3) * 0.6 : 0
  c.save(); c.translate(x, y); c.scale(e.dir, 1)
  c.lineCap = 'round'; c.strokeStyle = cl ? '#5a4a30' : '#4a5a3a'; c.lineWidth = 6
  c.beginPath(); c.moveTo(-3, -22); c.lineTo(-3 - Math.sin(a) * 10, 0); c.moveTo(3, -22); c.lineTo(3 + Math.sin(a) * 10, 0); c.stroke()
  c.fillStyle = cl ? '#c8b070' : '#8a9a5a'; c.beginPath(); c.roundRect(-8, -42, 16, 22, 4); c.fill()
  c.fillStyle = '#e8b890'; cercle(c, 1, -48, 6); c.fillStyle = cl ? '#3a2a1a' : '#6a5a3a'; c.fillRect(-6, -55, 14, 4)
  c.strokeStyle = '#3a2a1a'; c.lineWidth = 3; c.beginPath(); c.moveTo(2, -36); c.lineTo(e.état === 'vise' ? 26 : 18, e.état === 'vise' ? -36 : -26); c.stroke()
  if (e.état === 'charge') { c.strokeStyle = '#dfe6ea'; c.lineWidth = 3; c.beginPath(); c.moveTo(8, -40); c.lineTo(22, -56); c.stroke() }
  c.restore()
}
function projectile(c, p) {
  if (p.lance) { c.save(); c.translate(p.x, p.y); c.scale(Math.sign(p.vx) || 1, 1); c.strokeStyle = '#8a5a2c'; c.lineWidth = 3; c.beginPath(); c.moveTo(-22, 0); c.lineTo(8, 0); c.stroke(); c.fillStyle = '#dfe6ea'; c.beginPath(); c.moveTo(8, -4); c.lineTo(18, 0); c.lineTo(8, 4); c.fill(); c.restore(); return } const [a, b2] = FRUITS[p.niv || 0]; c.fillStyle = a; cercle(c, p.x, p.y, 5 + (p.dmg > 1 ? 1 : 0)); c.fillStyle = b2; cercle(c, p.x - 1, p.y - 1.5, 2.4) }

// ----- interface -----
function texte(c, t, x, y, taille, col, align = 'left') {
  c.font = `bold ${taille}px ui-rounded, "Trebuchet MS", sans-serif`; c.textAlign = align; c.textBaseline = 'middle'
  c.lineWidth = 3; c.strokeStyle = 'rgba(30,18,6,.85)'; c.lineJoin = 'round'; c.strokeText(t, x, y); c.fillStyle = col; c.fillText(t, x, y)
}
function pastilleFruit(c, x, y, niv) {
  const [a, b2] = FRUITS[Math.max(0, Math.min(3, niv))]
  c.fillStyle = a; ellipse(c, x, y + 8, 14, 11); ellipse(c, x, y - 4, 10, 9); ellipse(c, x, y - 13, 6, 6)
  c.fillStyle = b2; ellipse(c, x - 4, y + 4, 5, 4); ellipse(c, x - 3, y - 6, 3.4, 3)
  c.fillStyle = '#2f8e3a'; ellipse(c, x + 3, y - 19, 8, 3.2, -0.5)
}
function pièceEmpreinte(c, x, y) {
  c.fillStyle = 'rgba(255,230,120,.4)'; ellipse(c, x, y, 17, 20); c.fillStyle = '#b8801a'; ellipse(c, x, y, 14, 17); c.fillStyle = '#f0c040'; ellipse(c, x, y, 11.5, 14.5)
  c.fillStyle = '#9a6008'; ellipse(c, x, y + 3, 5, 6); for (let i = -2; i <= 1; i++) ellipse(c, x + i * 3 + 1.5, y - 5 - (i === -1 || i === 0 ? 1.5 : 0), 1.5, 3.2)
}
function chiffre(c, t, x, y, taille, align = 'left') {
  c.font = `italic 900 ${taille}px Georgia, serif`; c.textAlign = align; c.textBaseline = 'middle'
  c.lineWidth = 4; c.strokeStyle = 'rgba(70,30,0,.9)'; c.lineJoin = 'round'; c.strokeText(t, x, y); c.fillStyle = '#ffc830'; c.fillText(t, x, y)
}
// Bannière façon PlayStation : la lettre ramassée grossit au centre, puis le mot TARZAN s'affiche (lettres trouvées allumées)
function bannièreLettre(c, s, L) {
  const a = L.âge
  if (a < 50) {
    const k = 2.4 - Math.min(1, a / 18) * 1.4, al = a < 36 ? 1 : 1 - (a - 36) / 14
    c.save(); c.globalAlpha = al; c.translate(VUE_L / 2, 150); c.scale(k, k)
    c.font = 'bold 64px Georgia, serif'; c.textAlign = 'center'; c.textBaseline = 'middle'
    const g = c.createLinearGradient(0, -30, 0, 30); g.addColorStop(0, '#ffd890'); g.addColorStop(0.5, '#e88a2a'); g.addColorStop(1, '#8a3a10')
    c.lineWidth = 6; c.strokeStyle = '#3a1a06'; c.strokeText(LETTRES[L.i], 0, 0); c.fillStyle = g; c.fillText(LETTRES[L.i], 0, 0); c.restore()
  }
  if (a > 30 && a < 170) {
    const al = Math.min(1, (a - 30) / 14) * Math.min(1, (170 - a) / 25)
    c.save(); c.globalAlpha = al; c.font = 'bold 50px Georgia, serif'; c.textBaseline = 'middle'; c.textAlign = 'center'
    const g = c.createLinearGradient(0, 110, 0, 160); g.addColorStop(0, '#ffd890'); g.addColorStop(0.5, '#e88a2a'); g.addColorStop(1, '#8a3a10')
    for (let i = 0; i < NB_LETTRES; i++) {
      const x = VUE_L / 2 + (i - 2.5) * 44, on = !!(s.lettres & (1 << i))
      c.globalAlpha = al * (on ? 1 : 0.28); c.lineWidth = 5; c.strokeStyle = '#3a1a06'; c.strokeText(LETTRES[i], x, 135); c.fillStyle = on ? g : '#8a6a4a'; c.fillText(LETTRES[i], x, 135)
    }
    c.restore()
  }
}
function hud(c, s, ui) {
  if (ui.lettre) bannièreLettre(c, s, ui.lettre)
  // haut gauche : fruit + munitions
  pastilleFruit(c, 30, 28, s.puissance); chiffre(c, String(s.fruits), 52, 36, 20)
  if (s.couteau) couteau(c, 100, 32, 0)
  if (s.lances > 0) { lancePickup(c, 128, 34, 0); chiffre(c, String(s.lances), 142, 40, 16) }
  // haut droite : pièce + total
  pièceEmpreinte(c, VUE_L - 36, 28); chiffre(c, String(s.pièces % 100), VUE_L - 38, 46, 18, 'center')
  // lettres (bulles) au centre
  for (let i = 0; i < NB_LETTRES; i++) { const on = !!(s.lettres & (1 << i)), x = VUE_L / 2 - 66 + i * 23; c.fillStyle = on ? 'rgba(255,200,48,.95)' : 'rgba(10,50,45,.45)'; cercle(c, x + 10, 17, 10); c.strokeStyle = 'rgba(230,255,250,.7)'; c.lineWidth = 1.5; c.beginPath(); c.arc(x + 10, 17, 10, 0, 6.2832); c.stroke(); c.fillStyle = on ? '#6a3a08' : 'rgba(255,255,255,.5)'; c.font = 'bold 12px Georgia, serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(LETTRES[i], x + 10, 18) }
  const nc = s.stats.croquisTot
  for (let i = 0; i < nc; i++) { c.fillStyle = s.croquis & (1 << i) ? '#f6ecd0' : 'rgba(0,0,0,.35)'; c.fillRect(VUE_L / 2 - 33 + i * 18, 34, 12, 14); c.strokeStyle = '#8a6a40'; c.lineWidth = 1; c.strokeRect(VUE_L / 2 - 33 + i * 18, 34, 12, 14) }
  if (s.stats.captifsTot > 0) {   // captifs libérés
    const m = `CAPTIFS ${s.libérés}/${s.stats.captifsTot}`, w = 84; c.fillStyle = 'rgba(10,20,14,.55)'; c.beginPath(); c.roundRect((VUE_L - w) / 2, 52, w, 16, 8); c.fill()
    c.fillStyle = s.libérés === s.stats.captifsTot ? '#ffd24a' : '#fff'; c.font = 'bold 10px ui-rounded, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(m, VUE_L / 2, 60.5)
  }
  // bas gauche : portrait + barre de vie en liane (vert = santé, rouge = perdue)
  const by = VUE_H - 18, bx = 66, bw = 250
  c.fillStyle = '#1b4a26'; cercle(c, 36, VUE_H - 32, 26); c.fillStyle = '#3d8a3a'; cercle(c, 36, VUE_H - 32, 23)
  c.fillStyle = CHEVEUX; ellipse(c, 33, VUE_H - 34, 16, 18); c.fillStyle = PEAU; ellipse(c, 37, VUE_H - 30, 11, 14)
  c.fillStyle = CHEVEUX; c.beginPath(); c.moveTo(25, VUE_H - 40); c.quadraticCurveTo(36, VUE_H - 54, 50, VUE_H - 38); c.lineTo(46, VUE_H - 36); c.quadraticCurveTo(36, VUE_H - 44, 28, VUE_H - 34); c.closePath(); c.fill()
  c.fillStyle = '#fff'; ellipse(c, 41, VUE_H - 32, 2.6, 2); c.fillStyle = '#2a1a0a'; cercle(c, 41.6, VUE_H - 32, 1.1)
  const frac = Math.max(0, s.pv) / s.pvMax
  c.lineCap = 'round'
  c.strokeStyle = '#7a1414'; c.lineWidth = 8; c.beginPath(); c.moveTo(bx, by); c.lineTo(bx + bw, by); c.stroke()
  if (frac > 0) { c.strokeStyle = '#2f9a3a'; c.beginPath(); c.moveTo(bx, by); c.lineTo(bx + bw * frac, by); c.stroke() }
  c.strokeStyle = 'rgba(255,255,255,.28)'; c.lineWidth = 1.5
  for (let x = bx; x < bx + bw - 6; x += 9) { c.beginPath(); c.moveTo(x, by - 3); c.lineTo(x + 6, by + 3); c.stroke() }
  // bas droite : feuille + vies
  c.save(); c.translate(VUE_L - 40, VUE_H - 30); c.rotate(-0.4); c.fillStyle = '#2f8a3a'; ellipse(c, 0, 0, 30, 15); c.fillStyle = '#58b850'; ellipse(c, -4, -3, 22, 8); c.restore()
  chiffre(c, String(Math.max(0, s.vies)), VUE_L - 38, VUE_H - 30, 22, 'center')
  if (s.conseil) {
    const m = `${s.conseil.qui || 'Terk'} : ${s.conseil.txt}`, w = Math.min(VUE_L - 40, 20 + m.length * 5.4)
    c.fillStyle = 'rgba(255,248,220,.95)'; c.beginPath(); c.roundRect((VUE_L - w) / 2, VUE_H - 84, w, 24, 10); c.fill(); c.strokeStyle = '#8a5a20'; c.lineWidth = 2; c.stroke()
    c.fillStyle = '#3a2410'; c.font = 'bold 11px ui-rounded, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(m, VUE_L / 2, VUE_H - 72)
  }
  if (s.boss && s.boss.vivant && s.arène && s.x > s.arène.x - 200) {
    const w = 220, x = (VUE_L - w) / 2, y = 56
    c.fillStyle = 'rgba(0,0,0,.5)'; c.beginPath(); c.roundRect(x - 3, y - 3, w + 6, 16, 7); c.fill()
    c.fillStyle = '#e8453a'; c.beginPath(); c.roundRect(x, y, w * Math.max(0, s.boss.pv) / (s.boss.pvMax || 8), 10, 5); c.fill()
    texte(c, s.boss.type === 'clayton' ? 'CLAYTON' : 'PANTHÈRE', VUE_L / 2, y + 22, 11, '#fff', 'center')
  }
  if (ui.aide) texte(c, ui.aide, VUE_L / 2, VUE_H - 40, 11, '#fff', 'center')
  if (ui.avert) { c.fillStyle = 'rgba(255,210,74,.92)'; c.fillRect(0, 70, VUE_L, 20); c.fillStyle = '#4a2a00'; c.font = 'bold 12px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(ui.avert, VUE_L / 2, 81) }
}

export function dessiner(c, s, cam, ui, fx) {
  const T = THÈMES[NIVEAUX[s.niv].thème], t = s.t
  fond(c, s, cam, t)
  c.save()
  const ox = Math.round(cam.x), oy = Math.round(cam.y)
  c.translate(-ox, -oy)
  const vx0 = ox - 40, vx1 = ox + VUE_L + 40
  const vis = (x, w = 0) => x + w > vx0 && x < vx1
  for (const r of s.solides) solide(c, r, T, cam)
  for (const b of s.branches) if (vis(b.x, b.w)) branche(c, b, T)
  for (const m of s.mobiles) if (vis(m.x - 60, m.w + 120)) mobile2D(c, m, t)
  for (let k = 0; k < s.tyroliennes.length; k++) { const z = s.tyroliennes[k]; if (vis(Math.min(z.x0, z.x1) - 20, Math.abs(z.x1 - z.x0) + 40)) câble2D(c, z, s, k) }
  for (const ch of chaînesDe(s)) if (vis(ch.x0 - 30, ch.x1 - ch.x0 + 60)) tube(c, ch, T)
  for (const p of s.points) if (vis(p.x - 20, 40)) totem(c, p, t)
  cabane(c, s.arrivée, !s.boss || !s.boss.vivant, t)
  for (const r of s.ressorts) if (vis(r.x, r.w)) { if (r.v === 'tente') tente2D(c, r); else ressort(c, r) }
  for (const b of s.caisses) if (b.vivant && vis(b.x, b.w)) caisse(c, b)
  for (const p of s.portes) { c.fillStyle = '#4a3a2a'; c.fillRect(p.x, oy, p.w, VUE_H); c.fillStyle = '#6a5238'; for (let y = oy; y < oy + VUE_H; y += 22) c.fillRect(p.x + 4, y, p.w - 8, 18) }
  for (const o of s.objets) {
    if (o.pris || !vis(o.x - 20, 40)) continue
    if (o.t === 'b') pièce(c, o.x, o.y, t); else if (o.t === 'k') couteau(c, o.x, o.y, t); else if (o.t === 'j') lancePickup(c, o.x, o.y, t); else if (o.t === 'f') mangue(c, o.x, o.y, t, o.i); else if (o.t === 'g') régime(c, o.x, o.y, t)
    else if (o.t === 'L') lettre(c, o, t); else if (o.t === 'c') croquis(c, o, t)
  }
  for (let k = 0; k < s.lianes.length; k++) if (vis(s.lianes[k].x - 40, 80)) liane(c, s.lianes[k], s, k, t)
  for (const k of s.cordes) if (vis(k.x0 - 30, k.x1 - k.x0 + 60)) corde(c, k, t)
  for (const g of s.grimpes) if (vis(g.x - 30, 60)) troncGrimpe(c, g)
  for (const k of s.cachettes) if (vis(k.x - 40, 80)) { c.fillStyle = k.ouverte ? '#1a120a' : 'rgba(40,28,12,.55)'; ellipse(c, k.x, k.y + 4, 26, k.ouverte ? 7 : 4); if (!k.ouverte) { c.strokeStyle = 'rgba(20,12,4,.6)'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(k.x - 18, k.y + 3); c.lineTo(k.x - 4, k.y + 6); c.lineTo(k.x + 8, k.y + 2); c.lineTo(k.x + 20, k.y + 5); c.stroke() } }
  for (const e of s.ennemis) {
    if (!vis(e.x - 40, e.w + 80)) continue
    if (!e.vivant) { c.globalAlpha = 1 - e.mortT / 40; c.save(); c.translate(0, -e.mortT * 0.8) }
    if (e.type === 'lémurien') lémurien(c, e, t); else if (e.type === 'singe') singe(c, e, t); else if (e.type === 'serpent') serpent(c, e, t); else if (e.type === 'oiseau') oiseau(c, e, t); else if (e.type === 'aigle') aigle(c, e, t); else if (e.type === 'sanglier') sanglier(c, e, t); else if (e.type === 'croco' || e.type === 'alligator') croco(c, e, t); else if (e.type === 'grenouille') grenouille(c, e); else if (e.type === 'toucan') toucan(c, e, t); else if (e.type === 'rhino') rhino(c, e, t); else if (e.type === 'chasseur' || e.type === 'clayton') humain(c, e, t); else panthère(c, e, t)
    if (!e.vivant) { c.restore(); c.globalAlpha = 1 }
  }
  for (const f of s.figurants) if (vis(f.x - 60, 120)) figurant2D(c, f, s)
  for (const k of s.cages) if (vis(k.x - 30, 400)) cage2D(c, k, t)
  for (const p of s.proj) projectile(c, p)
  for (const p of s.projE) { if (p.type === 'noix') { c.fillStyle = '#6a4418'; cercle(c, p.x, p.y, 6); c.fillStyle = '#8a5a28'; cercle(c, p.x - 2, p.y - 2, 2.5) } else { c.fillStyle = '#ffe08a'; c.fillRect(p.x - 5, p.y - 1.5, 10, 3) } }
  if (s.horde) troupeau(c, s, cam, t)
  if (s.nage) { c.fillStyle = 'rgba(20,120,140,.16)'; c.fillRect(cam.x - 10, cam.y - 10, VUE_L + 20, VUE_H + 20) }
  if (s.eau !== null) { c.fillStyle = NIVEAUX[s.niv].thème === 5 ? 'rgba(60,90,44,.82)' : 'rgba(40,140,150,.62)'; c.fillRect(cam.x - 10, s.eau, VUE_L + 20, VUE_H + 600) }
  héros(c, s, t)
  if (s.coupT > 0) { c.save(); c.translate(s.x + P.w / 2 + s.face * 20, s.y + s.h * 0.45); c.scale(s.face, 1); c.strokeStyle = `rgba(255,255,255,${s.coupT / 12})`; c.lineWidth = 4; c.lineCap = 'round'; c.beginPath(); c.arc(0, 0, 18, -1.1, 1.1); c.stroke(); c.restore() }
  fx?.dessiner(c)
  c.restore()
  // feuillage de premier plan (profondeur)
  c.fillStyle = T.près; c.globalAlpha = 0.9
  for (let i = -1; i < 5; i++) { const x = i * 190 - (cam.x * 1.3) % 190, r = h(i + Math.floor(cam.x * 1.3 / 190)); ellipse(c, x + r * 40, VUE_H + 6, 60 + r * 30, 24 + r * 10) }
  c.globalAlpha = 1
  if (s.horde && s.statut === 'jeu') { const d = s.x - s.horde.x; if (d < 300) { const a = Math.min(0.6, (300 - d) / 300 * 0.6) * (0.75 + 0.25 * Math.sin(t / 5)); const gr = c.createLinearGradient(0, 0, 140, 0); gr.addColorStop(0, `rgba(210,40,20,${a})`); gr.addColorStop(1, 'rgba(210,40,20,0)'); c.fillStyle = gr; c.fillRect(0, 0, 140, VUE_H) } }
  hud(c, s, ui)
}

export { THÈMES }
// HUD seul (au-dessus du rendu 3D) + halo d'alerte du troupeau
export function dessinerHUD(c, s, ui) {
  c.clearRect(0, 0, VUE_L, VUE_H)
  if (ui.vignette) { const v = c.createRadialGradient(VUE_L / 2, VUE_H / 2, VUE_H * 0.35, VUE_L / 2, VUE_H / 2, VUE_L * 0.62); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(4,14,10,.42)'); c.fillStyle = v; c.fillRect(0, 0, VUE_L, VUE_H) }
  if (s.horde && s.statut === 'jeu') { const d = s.x - s.horde.x; if (d < 300) { const a = Math.min(0.6, (300 - d) / 300 * 0.6) * (0.75 + 0.25 * Math.sin(s.t / 5)); const gr = c.createLinearGradient(0, 0, 140, 0); gr.addColorStop(0, `rgba(210,40,20,${a})`); gr.addColorStop(1, 'rgba(210,40,20,0)'); c.fillStyle = gr; c.fillRect(0, 0, 140, VUE_H) } }
  hud(c, s, ui)
}
