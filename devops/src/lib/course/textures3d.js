// Textures du circuit dessinées par code (asphalte, vibreurs, gravier, herbe, glissières publicitaires, foule…). Aucun fichier externe.
import { THREE, texture, alea } from './geo3d.js'

// Bruit « tuilable » : on dessine des points au hasard en les répétant de l'autre côté du bord
function points(g, l, h, R, n, couleurs, rmin, rmax) {
  for (let i = 0; i < n; i++) {
    const x = R() * l, y = R() * h, r = rmin + R() * (rmax - rmin); g.fillStyle = couleurs[Math.floor(R() * couleurs.length)]
    for (const dx of [-l, 0, l]) for (const dy of [-h, 0, h]) { g.beginPath(); g.arc(x + dx, y + dy, r, 0, 6.3); g.fill() }
  }
}

export function créerTextures() {
  const T = {}
  // asphalte : grain fin + taches ; lignes blanches de rive et trajectoire plus foncée (gommée) au centre
  T.asphalte = texture(512, 512, (g, l, h) => {
    const R = alea(11); g.fillStyle = '#3a3c40'; g.fillRect(0, 0, l, h)
    points(g, l, h, R, 5200, ['#44464b', '#2f3135', '#4c4e53', '#383a3e'], 0.6, 1.4)
    points(g, l, h, R, 70, ['rgba(20,20,22,.18)', 'rgba(70,72,78,.14)'], 14, 50)
    const bande = g.createLinearGradient(l * 0.25, 0, l * 0.75, 0); bande.addColorStop(0, 'rgba(0,0,0,0)'); bande.addColorStop(0.5, 'rgba(0,0,0,0.22)'); bande.addColorStop(1, 'rgba(0,0,0,0)')
    g.fillStyle = bande; g.fillRect(l * 0.25, 0, l * 0.5, h)
    g.fillStyle = 'rgba(240,240,236,.92)'; g.fillRect(l * 0.014, 0, l * 0.011, h); g.fillRect(l * 0.975, 0, l * 0.011, h)
  }, { répéter: true })
  T.asphalte.wrapS = THREE.ClampToEdgeWrapping
  // vibreur rouge et blanc
  T.vibreur = texture(64, 128, (g, l, h) => { g.fillStyle = '#d8d8d4'; g.fillRect(0, 0, l, h); g.fillStyle = '#c4161c'; g.fillRect(0, 0, l, h / 2); g.fillStyle = 'rgba(0,0,0,.08)'; g.fillRect(0, 0, 3, h); g.fillRect(l - 3, 0, 3, h) }, { répéter: true })
  T.gravier = texture(256, 256, (g, l, h) => { const R = alea(5); g.fillStyle = '#b8a37c'; g.fillRect(0, 0, l, h); points(g, l, h, R, 2600, ['#c9b48a', '#a38d65', '#d3c19b', '#8f7b57'], 0.7, 1.6) }, { répéter: true })
  T.herbe = texture(256, 256, (g, l, h) => { const R = alea(3); g.fillStyle = '#4f7d33'; g.fillRect(0, 0, l, h); points(g, l, h, R, 3200, ['#5d8c3a', '#44702c', '#689a42', '#3d6428', '#76a24c'], 0.8, 2.2); points(g, l, h, R, 30, ['rgba(120,140,60,.25)', 'rgba(40,70,25,.25)'], 10, 30) }, { répéter: true })
  // glissières : bandeaux publicitaires fictifs (noms inventés)
  T.pub = texture(1024, 64, (g, l, h) => {
    const marques = [['NOVA', '#e8e8e8', '#1456b8'], ['TURBO·ONE', '#ffd83a', '#1b1b1b'], ['ARC', '#f2f2f2', '#d4202a'], ['VITESSE', '#1b1b1b', '#e9e9e9'], ['PISTE', '#ffffff', '#16875a'], ['ORION', '#ffffff', '#6a2fa8'], ['CIMES', '#1b1b1b', '#f08a1c'], ['PULSE', '#ffffff', '#1aa1c8']]
    const w = l / marques.length
    marques.forEach(([t, fg, bg], i) => { g.fillStyle = bg; g.fillRect(i * w, 0, w, h); g.fillStyle = fg; g.font = 'bold 40px "Arial Black", Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, i * w + w / 2, h / 2 + 2); g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(i * w, 0, 2, h) })
    g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(0, h - 5, l, 5)
  }, { répéter: true })
  T.pub.wrapT = THREE.ClampToEdgeWrapping
  T.foule = texture(256, 128, (g, l, h) => {
    const R = alea(9); g.fillStyle = '#2b2f36'; g.fillRect(0, 0, l, h)
    const cs = ['#d42a2a', '#2a5ad4', '#e8e8e8', '#f0c020', '#2aa04a', '#1b1b1b', '#d47a2a', '#8a3ad4']
    for (let y = 4; y < h; y += 7) for (let x = 3; x < l; x += 6) { g.fillStyle = cs[Math.floor(R() * cs.length)]; g.fillRect(x + (y % 14 ? 2 : 0), y, 4, 3); g.fillStyle = '#e0b090'; g.fillRect(x + 1 + (y % 14 ? 2 : 0), y - 2, 2, 2) }
  }, { répéter: true })
  T.damier = texture(128, 64, (g, l, h) => { const c = 16; for (let y = 0; y < h; y += c) for (let x = 0; x < l; x += c) { g.fillStyle = (x / c + y / c) % 2 ? '#ffffff' : '#101010'; g.fillRect(x, y, c, c) } }, { répéter: true })
  T.garages = texture(512, 64, (g, l, h) => { g.fillStyle = '#d8d8d4'; g.fillRect(0, 0, l, h); for (let x = 12; x < l - 40; x += 64) { g.fillStyle = '#26282c'; g.fillRect(x, 14, 46, h - 14); g.fillStyle = '#c4161c'; g.fillRect(x, 8, 46, 6) } }, { répéter: true })
  T.bandeauDépart = texture(512, 64, (g, l, h) => { g.fillStyle = '#10131a'; g.fillRect(0, 0, l, h); g.fillStyle = '#ffd83a'; g.font = 'bold 44px "Arial Black", Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('DÉPART · ARRIVÉE', l / 2, h / 2 + 2); for (let x = 0; x < l; x += 16) { g.fillStyle = (x / 16) % 2 ? '#fff' : '#111'; g.fillRect(x, 0, 16, 7); g.fillRect(x + (0), h - 7, 16, 7) } })
  return T
}
