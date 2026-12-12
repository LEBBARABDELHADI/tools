// Textures « peintes » générées par programme pour le rendu 3D de Tarzan (aucune image externe).
// Bruit de valeur fractal raccordable (les bords se raccordent pour une répétition sans couture),
// feuilles à transparence, mousse suspendue et décors de fond peints pour chaque ambiance.
import * as THREE from 'three'

export function alea(graine) { let a = graine | 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 } }

// ---------- bruit fractal raccordable ----------
// grille aléatoire de période (px, py) : interpolation douce, raccord parfait aux bords
function grille(px, py, R) { const g = new Float32Array(px * py); for (let i = 0; i < g.length; i++) g[i] = R(); return g }
const lisse = t => t * t * (3 - 2 * t)
function valeur(g, px, py, x, y) {
  const x0 = Math.floor(x), y0 = Math.floor(y), fx = lisse(x - x0), fy = lisse(y - y0)
  const a = ((x0 % px) + px) % px, b = ((y0 % py) + py) % py, a1 = (a + 1) % px, b1 = (b + 1) % py
  const v00 = g[b * px + a], v10 = g[b * px + a1], v01 = g[b1 * px + a], v11 = g[b1 * px + a1]
  return (v00 + (v10 - v00) * fx) * (1 - fy) + (v01 + (v11 - v01) * fx) * fy
}
// renvoie un tableau l×h de valeurs dans [0, 1] ; fx/fy = fréquence de base (entiers → raccordable)
function fractal(l, h, { fx = 4, fy = 4, octaves = 5, gain = 0.5, graine = 1 } = {}) {
  const R = alea(graine), out = new Float32Array(l * h)
  const grilles = []
  for (let o = 0; o < octaves; o++) { const px = fx << o, py = fy << o; grilles.push([grille(px, py, R), px, py]) }
  let total = 0, amp = 1
  for (let o = 0; o < octaves; o++) total += amp, amp *= gain
  for (let y = 0; y < h; y++) for (let x = 0; x < l; x++) {
    let v = 0; amp = 1
    for (let o = 0; o < octaves; o++) { const [g, px, py] = grilles[o]; v += valeur(g, px, py, (x / l) * px, (y / h) * py) * amp; amp *= gain }
    out[y * l + x] = v / total
  }
  return out
}
const mix = (a, b, t) => a + (b - a) * t
const hex = c => [(c >> 16) & 255, (c >> 8) & 255, c & 255]
const borne = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v))

function versTexture(c, { répéter = true, couleur = true } = {}) {
  const t = new THREE.CanvasTexture(c)
  if (répéter) t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapNearestFilter; t.generateMipmaps = true   // filtrage léger (rapide même sans carte graphique)
  if (couleur) t.colorSpace = THREE.SRGBColorSpace
  return t
}
function toile(l, h) { const c = document.createElement('canvas'); c.width = l; c.height = h; return c }

// peint une texture pixel par pixel à partir d'une fonction (x, y, i) → [r, g, b]
function peindre(l, h, f) {
  const c = toile(l, h), g = c.getContext('2d'), img = g.createImageData(l, h), d = img.data
  for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < l; x++, i++) { const [r, v, b, a = 255] = f(x, y, i); d[i * 4] = r; d[i * 4 + 1] = v; d[i * 4 + 2] = b; d[i * 4 + 3] = a }
  g.putImageData(img, 0, 0)
  return c
}

// ---------- matières ----------
function mousse(T = 256) {
  const n = fractal(T, T, { fx: 4, fy: 4, octaves: 6, graine: 11 }), d = fractal(T, T, { fx: 32, fy: 32, octaves: 3, graine: 12 })
  const sombre = hex(0x22401a), moyen = hex(0x4a7a2c), clair = hex(0x8ab048), jaune = hex(0xb8c860)
  return peindre(T, T, (x, y, i) => {
    const a = n[i], b = d[i]
    let c = a < 0.5 ? sombre.map((v, k) => mix(v, moyen[k], borne((a - 0.25) / 0.25))) : moyen.map((v, k) => mix(v, clair[k], borne((a - 0.5) / 0.3)))
    if (b > 0.68) c = c.map((v, k) => mix(v, jaune[k], borne((b - 0.68) * 2.2)))          // brins éclairés
    if (b < 0.3) c = c.map(v => v * (0.65 + b))                                              // creux entre les touffes
    return c
  })
}
function écorce(T = 256) {
  const fibres = fractal(T, T, { fx: 24, fy: 2, octaves: 4, graine: 21 }), n = fractal(T, T, { fx: 4, fy: 4, octaves: 5, graine: 22 }), m = fractal(T, T, { fx: 6, fy: 6, octaves: 4, graine: 23 })
  const fonce = hex(0x2a1e14), brun = hex(0x5a4430), clair = hex(0x8a7454), mousseC = hex(0x4a6a2a)
  return peindre(T, T, (x, y, i) => {
    const f = fibres[i], a = n[i]
    let c = fonce.map((v, k) => mix(v, brun[k], borne(f * 1.4 - 0.2)))
    if (f > 0.62) c = c.map((v, k) => mix(v, clair[k], borne((f - 0.62) * 2.5) * 0.7))
    if (f < 0.32) c = c.map(v => v * 0.6)                                                    // sillons profonds
    if (m[i] > 0.62) c = c.map((v, k) => mix(v, mousseC[k], borne((m[i] - 0.62) * 2.6)))    // plaques de mousse
    return c.map(v => v * (0.85 + a * 0.3))
  })
}
function sentier(T = 256) {
  const n = fractal(T, T, { fx: 4, fy: 4, octaves: 6, graine: 31 }), d = fractal(T, T, { fx: 48, fy: 48, octaves: 2, graine: 32 }), m = fractal(T, T, { fx: 3, fy: 3, octaves: 4, graine: 33 })
  const ombre = hex(0x4a2618), terre = hex(0x7a4430), poussière = hex(0xa66a46), mousseC = hex(0x4f6e2c)
  return peindre(T, T, (x, y, i) => {
    const a = n[i]
    let c = ombre.map((v, k) => mix(v, terre[k], borne(a * 1.6 - 0.3)))
    if (a > 0.6) c = c.map((v, k) => mix(v, poussière[k], borne((a - 0.6) * 2.5)))
    if (d[i] > 0.82) c = c.map(v => v * 0.55)                                                // cailloux
    else if (d[i] > 0.76) c = c.map(v => Math.min(255, v * 1.25))
    if (m[i] > 0.7) c = c.map((v, k) => mix(v, mousseC[k], borne((m[i] - 0.7) * 3)))       // mousse qui gagne le chemin
    return c
  })
}
function roche(T = 256, teinte = 0x46524c) {
  const n = fractal(T, T, { fx: 3, fy: 3, octaves: 6, graine: 41 }), m = fractal(T, T, { fx: 5, fy: 5, octaves: 4, graine: 42 }), fis = fractal(T, T, { fx: 16, fy: 16, octaves: 2, graine: 43 })
  const base = hex(teinte), clair = base.map(v => Math.min(255, v * 1.6)), sombre = base.map(v => v * 0.5), mousseC = hex(0x3f6a2a)
  return peindre(T, T, (x, y, i) => {
    let c = sombre.map((v, k) => mix(v, clair[k], borne(n[i] * 1.3 - 0.15)))
    if (Math.abs(fis[i] - 0.5) < 0.02) c = c.map(v => v * 0.55)                              // fissures
    if (m[i] > 0.58) c = c.map((v, k) => mix(v, mousseC[k], borne((m[i] - 0.58) * 2.4)))
    return c
  })
}

// ---------- feuillages (fond transparent) ----------
function feuille(g, x, y, ang, L, larg, c1, c2) {
  g.save(); g.translate(x, y); g.rotate(ang)
  const dg = g.createLinearGradient(0, -larg, 0, larg); dg.addColorStop(0, c2); dg.addColorStop(0.5, c1); dg.addColorStop(1, c2)
  g.fillStyle = dg; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(L * 0.45, -larg, L, 0); g.quadraticCurveTo(L * 0.45, larg, 0, 0); g.fill()
  g.restore()
}
function palme() {
  const c = toile(256, 128), g = c.getContext('2d'), R = alea(51)
  g.strokeStyle = '#3a5a1e'; g.lineWidth = 3; g.beginPath(); g.moveTo(4, 64); g.quadraticCurveTo(128, 50, 252, 70); g.stroke()
  for (let i = 0; i < 34; i++) {
    const u = i / 34, x = 6 + u * 240, y = 64 - Math.sin(u * 3) * 8 + u * 6, L = (1 - Math.abs(u - 0.35) * 1.2) * 56 + 8
    for (const s of [-1, 1]) feuille(g, x, y, s * (1.05 + R() * 0.25) + 0.25, L, 4 + R() * 2, R() < 0.5 ? '#3f7a2a' : '#4a8a30', '#244a16')
  }
  return versTexture(c, { répéter: false })
}
function largeFeuille() {
  const c = toile(128, 256), g = c.getContext('2d')
  const dg = g.createLinearGradient(0, 0, 128, 0); dg.addColorStop(0, '#1f4a18'); dg.addColorStop(0.5, '#3f8a30'); dg.addColorStop(1, '#1f4a18')
  g.fillStyle = dg; g.beginPath(); g.moveTo(64, 252); g.bezierCurveTo(-10, 180, 0, 40, 64, 4); g.bezierCurveTo(128, 40, 138, 180, 64, 252); g.fill()
  g.strokeStyle = 'rgba(190,230,140,.55)'; g.lineWidth = 2.2; g.beginPath(); g.moveTo(64, 250); g.lineTo(64, 8); g.stroke()
  g.lineWidth = 1; g.strokeStyle = 'rgba(160,210,120,.35)'
  for (let y = 30; y < 240; y += 12) { g.beginPath(); g.moveTo(64, y); g.quadraticCurveTo(40, y - 10, 14, y - 22); g.moveTo(64, y); g.quadraticCurveTo(88, y - 10, 114, y - 22); g.stroke() }
  g.globalCompositeOperation = 'destination-out'                                                     // déchirures naturelles
  for (const [y, s] of [[90, -1], [150, 1], [190, -1]]) { g.beginPath(); g.moveTo(64 + s * 70, y - 14); g.lineTo(64 + s * 10, y); g.lineTo(64 + s * 70, y + 4); g.fill() }
  return versTexture(c, { répéter: false })
}
function fougère() {
  const c = toile(128, 256), g = c.getContext('2d'), R = alea(61)
  g.strokeStyle = '#2f5a1c'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(64, 254); g.quadraticCurveTo(58, 120, 70, 6); g.stroke()
  for (let i = 0; i < 26; i++) {
    const u = i / 26, y = 248 - u * 238, x = 64 + Math.sin(u * 2) * 4, L = (1 - u) * 50 + 8
    for (const s of [-1, 1]) feuille(g, x, y, s > 0 ? -0.5 - R() * 0.2 : Math.PI + 0.5 + R() * 0.2, L, 3.5, R() < 0.5 ? '#4a8a2e' : '#3a7424', '#1f4414')
  }
  return versTexture(c, { répéter: false })
}
function mousseSuspendue() {
  const c = toile(128, 256), g = c.getContext('2d'), R = alea(71)
  for (let i = 0; i < 46; i++) {
    const x = R() * 128, L = 80 + R() * 170, w = 1 + R() * 2.4
    g.strokeStyle = R() < 0.5 ? 'rgba(40,70,30,.9)' : 'rgba(70,100,46,.85)'; g.lineWidth = w
    g.beginPath(); g.moveTo(x, 0); for (let y = 0; y < L; y += 10) g.lineTo(x + Math.sin(y * 0.05 + i) * 5, y); g.stroke()
  }
  return versTexture(c, { répéter: false })
}

// ---------- décors de fond peints (raccordables horizontalement) ----------
function répété(g, l, f) { for (const dx of [-l, 0, l]) { g.save(); g.translate(dx, 0); f(); g.restore() } }
export function décorPeint(ambiance, profondeur, graine) {
  const l = 1024, h = 512, c = toile(l, h), g = c.getContext('2d'), R = alea(graine)
  const [ciel0, ciel1] = ambiance.ciel
  if (profondeur === 0) {
    const dg = g.createLinearGradient(0, 0, 0, h); dg.addColorStop(0, ciel0); dg.addColorStop(0.55, ciel1); dg.addColorStop(1, ciel0)
    g.fillStyle = dg; g.fillRect(0, 0, l, h)
    if (ambiance.nuit) {   // ciel étoilé et lune
      for (let i = 0; i < 160; i++) { g.fillStyle = `rgba(255,255,230,${0.35 + R() * 0.65})`; const r = 0.6 + R() * 1.5; g.fillRect(R() * l, R() * h * 0.6, r, r) }
      const lune = g.createRadialGradient(l * 0.7, 80, 4, l * 0.7, 80, 70); lune.addColorStop(0, 'rgba(240,245,255,1)'); lune.addColorStop(0.25, 'rgba(220,230,255,.85)'); lune.addColorStop(1, 'rgba(160,180,255,0)'); g.fillStyle = lune; g.fillRect(l * 0.7 - 80, 0, 160, 170)
    }
    // troncs lointains dans la brume, voûte de feuillage, lumière qui filtre
    for (let i = 0; i < 26; i++) {
      const x = R() * l, w = 10 + R() * 34, a = 0.18 + R() * 0.22
      répété(g, l, () => { g.fillStyle = `rgba(20,50,40,${a})`; g.fillRect(x - w / 2, 0, w, h) })
    }
    for (let i = 0; i < 40; i++) {
      const x = R() * l, y = R() * 140, r = 40 + R() * 90
      répété(g, l, () => { g.fillStyle = `rgba(20,60,40,${0.25 + R() * 0.2})`; g.beginPath(); g.ellipse(x, y, r * 1.4, r * 0.7, 0, 0, 6.3); g.fill() })
    }
    for (let i = 0; i < 7; i++) {
      const x = R() * l
      répété(g, l, () => { const dl = g.createLinearGradient(x, 0, x + 120, h); dl.addColorStop(0, 'rgba(255,255,220,.16)'); dl.addColorStop(1, 'rgba(255,255,220,0)'); g.fillStyle = dl; g.beginPath(); g.moveTo(x, 0); g.lineTo(x + 50, 0); g.lineTo(x + 170, h); g.lineTo(x + 90, h); g.fill() })
    }
  } else {
    // plan intermédiaire : silhouettes plus sombres sur fond transparent
    const ton = profondeur === 1 ? [26, 64, 44] : [14, 40, 28]
    for (let i = 0; i < (profondeur === 1 ? 14 : 9); i++) {
      const x = R() * l, w = 22 + R() * 50
      répété(g, l, () => {
        g.fillStyle = `rgb(${ton[0]},${ton[1]},${ton[2]})`; g.fillRect(x - w / 2, 0, w, h)
        g.fillStyle = 'rgba(0,0,0,.22)'; g.fillRect(x + w * 0.15, 0, w * 0.35, h)
        // racines-contreforts au pied
        g.fillStyle = `rgb(${ton[0]},${ton[1]},${ton[2]})`; g.beginPath(); g.moveTo(x - w / 2, h - 60); g.quadraticCurveTo(x - w * 1.4, h - 10, x - w * 1.8, h); g.lineTo(x + w * 1.8, h); g.quadraticCurveTo(x + w * 1.4, h - 10, x + w / 2, h - 60); g.fill()
      })
    }
    for (let i = 0; i < 30; i++) {
      const x = R() * l, y = R() * 90, r = 30 + R() * 70
      répété(g, l, () => { g.fillStyle = `rgba(${ton[0] + 10},${ton[1] + 20},${ton[2] + 10},.95)`; g.beginPath(); g.ellipse(x, y, r * 1.3, r * 0.6, R() - 0.5, 0, 6.3); g.fill() })
    }
    for (let i = 0; i < 26; i++) {
      const x = R() * l, L = 60 + R() * 200
      répété(g, l, () => { g.strokeStyle = `rgba(${ton[0] + 20},${ton[1] + 30},${ton[2] + 10},.8)`; g.lineWidth = 1.5 + R() * 2; g.beginPath(); g.moveTo(x, 40); g.quadraticCurveTo(x + 8, 40 + L / 2, x + 2, 40 + L); g.stroke() })
    }
    // fourrés au sol
    for (let i = 0; i < 40; i++) {
      const x = R() * l, r = 20 + R() * 50
      répété(g, l, () => { g.fillStyle = `rgba(${ton[0] + 6},${ton[1] + 14},${ton[2] + 6},1)`; g.beginPath(); g.ellipse(x, h - 10, r * 1.5, r, 0, 0, 6.3); g.fill() })
    }
  }
  const t = versTexture(c, { répéter: true }); t.wrapT = THREE.ClampToEdgeWrapping
  return t
}

// ---------- ensemble ----------
export function créerTexturesRéalistes() {
  return {
    mousse: versTexture(mousse()),
    écorce: versTexture(écorce()),
    sentier: versTexture(sentier()),
    roche: versTexture(roche()),
    rocheSombre: versTexture(roche(256, 0x2e3a30)),
    palme: palme(),
    large: largeFeuille(),
    fougère: fougère(),
    mousseSuspendue: mousseSuspendue(),
  }
}
