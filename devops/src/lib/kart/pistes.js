// Circuits du jeu de kart : routes étroites et sinueuses, tunnels, tremplins, boîtes à objets en rangées, caisses piégées, plaques turbo et fruits.
// Les tracés sont dessinés point par point (ou générés pour les plus simples) ; un test vérifie qu'aucune portion ne touche une autre.
import { créerPiste } from '../course/piste.js'

// boucle simple générée par une formule (sans croisement possible)
function boucle({ N = 30, R, a, b, c = 0, phi, psi = 0, haut, fh = 2, largeur }) {
  const pts = []
  for (let k = 0; k < N; k++) {
    const t = (k / N) * Math.PI * 2, r = R * (1 + a * Math.cos(2 * t + phi) + b * Math.sin(3 * t + psi) + c * Math.cos(5 * t))
    pts.push([r * Math.cos(t), r * Math.sin(t), haut * Math.sin(fh * t + 0.7) + haut, largeur, 0])
  }
  return pts
}
// tracé dessiné : liste de points (x, z), altitudes, largeur
const tracé = (pts, ys, largeur) => pts.map(([x, z], i) => [x, z, ys[i] ?? 0, largeur, 0])

export const CIRCUITS = [
  {
    id: 'plage', nom: 'Plage du Couchant', description: 'Sable doré, palmiers et grand saut au-dessus de la plage : idéal pour apprendre à déraper.',
    échelle: 1, mur: 5, points: boucle({ R: 175, a: 0.22, b: 0.12, c: 0.03, phi: 0.4, haut: 2.5, largeur: 18 }), tunnels: [], tremplins: [0.52], plaques: [0.24, 0.45, 0.74, 0.94], caisses: [[0.07, 'tnt', -0.5], [0.31, 'nitro', 0.45], [0.6, 'tnt', 0.5], [0.8, 'nitro', -0.4]],
    déco: { type: 'plage', route: 'sable', couleurRoute: '#d9b57a', sol: 0x5e9a3a, mur: ['#b98a5a', '#e0b27c'], hauteurMur: 1.6, eau: 0x2fa7d4, ciel: { élévation: 7, azimut: 250 }, brume: 0xf6c9a6, fog: [180, 1500], lumière: { hémi: [0xffe0c0, 0x5a7a3a, 0.7], soleil: [0xffd2a0, 3] } },
  },
  {
    id: 'canyon', nom: 'Canyon des Falaises', description: 'Roche rouge, tunnel creusé dans la falaise et deux tremplins : le moindre écart se paie.',
    échelle: 1, mur: 4, points: boucle({ R: 180, a: 0.26, b: 0.16, c: 0.05, phi: 1.3, psi: 0.8, haut: 8, fh: 3, largeur: 17 }), tunnels: [[0.4, 0.5]], tremplins: [0.2, 0.72], plaques: [0.28, 0.46, 0.8, 0.94], caisses: [[0.08, 'nitro', -0.4], [0.34, 'tnt', 0.5], [0.6, 'nitro', 0.45], [0.88, 'tnt', -0.5]],
    déco: { type: 'canyon', route: 'terre', couleurRoute: '#c98f5b', sol: 0x9c6b3e, mur: ['#a4522f', '#d98a52'], hauteurMur: 8, eau: 0x3a8fb0, ciel: { élévation: 14, azimut: 200 }, brume: 0xf2b88a, fog: [120, 1300], lumière: { hémi: [0xffd8b0, 0x6a3a1a, 0.7], soleil: [0xffe0b0, 3] } },
  },
  {
    id: 'temple', nom: 'Temple de la Jungle', description: 'Dalles de pierre, galeries sombres éclairées de torches et de cristaux, statues aux yeux de feu.',
    échelle: 1.1, mur: 3,
    points: tracé([[0, 0], [80, 0], [150, -10], [190, -50], [195, -110], [165, -150], [120, -140], [100, -100], [60, -90], [30, -130], [35, -190], [70, -230], [60, -280], [10, -300], [-40, -270], [-50, -210], [-90, -170], [-120, -120], [-100, -60], [-60, -20]],
      [0, 0, 1, 3, 5, 6, 5, 3, 2, 2, 3, 5, 7, 8, 7, 5, 3, 2, 1, 0], 15),
    tunnels: [[0.28, 0.4], [0.68, 0.79]], tremplins: [0.06, 0.58], plaques: [0.22, 0.47, 0.76, 0.94], caisses: [[0.15, 'tnt', -0.5], [0.52, 'nitro', 0.4], [0.64, 'tnt', 0.5], [0.88, 'nitro', -0.4]],
    déco: { type: 'temple', route: 'dalles', couleurRoute: '#6f8a80', sol: 0x2f7a42, mur: ['#3f6a5a', '#5a7a5e'], hauteurMur: 7, eau: 0x1a6a6a, ciel: { élévation: 10, azimut: 120 }, brume: 0x24584a, fog: [50, 560], lumière: { hémi: [0x8fd0b0, 0x3a2a10, 0.85], soleil: [0xffd9a0, 2.2] } },
  },
  {
    id: 'lave', nom: 'Grotte de Lave', description: 'Mer de lave, braseros et stalactites : une grotte brûlante aux virages en épingle.',
    échelle: 1.1, mur: 3,
    points: tracé([[0, 0], [90, 8], [160, 40], [200, 100], [190, 170], [140, 200], [85, 185], [50, 140], [0, 165], [-60, 155], [-105, 110], [-115, 50], [-75, 10], [-35, -5]],
      [0, 1, 3, 6, 8, 6, 4, 3, 2, 1, 0, -2, -1, 0], 16),
    tunnels: [[0.14, 0.3], [0.56, 0.74]], tremplins: [0.46, 0.9], plaques: [0.06, 0.24, 0.55, 0.78], caisses: [[0.1, 'tnt', 0.45], [0.38, 'nitro', -0.45], [0.82, 'nitro', 0.4], [0.97, 'tnt', -0.5]],
    déco: { type: 'lave', route: 'dalles', couleurRoute: '#9a6a4a', sol: 0x3a1a10, mur: ['#4a2216', '#6a321e'], hauteurMur: 2.6, eau: 0xff5a10, lave: true, ciel: { élévation: 1.5, azimut: 260 }, brume: 0x5a1a08, fog: [45, 480], lumière: { hémi: [0xffa060, 0x401008, 1.05], soleil: [0xff9a50, 1.7] } },
  },
]

// Éléments posés sur la piste, en abscisse curviligne s et décalage latéral d (gauche positif)
export function créerCircuit(id) {
  const def = CIRCUITS.find(c => c.id === id) || CIRCUITS[0], piste = créerPiste(def, { pas: 3 }), L = piste.longueur
  piste.mur = def.mur ?? 4
  const norm = s => ((s % L) + L) % L
  const sur = (s, d) => { const q = piste.point(norm(s), d); return { s: norm(s), d, x: q.x, y: q.y, z: q.z, cap: q.cap } }
  const hw = s => piste.LARG[Math.floor(norm(s) / piste.pas) % piste.n]
  const tunnels = (def.tunnels || []).map(([a, b]) => [a * L, b * L])
  const dansTunnel = s => tunnels.some(([a, b]) => norm(s) >= a && norm(s) <= b)
  const boîtes = [], turbos = [], fruits = [], tremplins = []
  // rangées de 4 boîtes en travers de la route
  for (const f of [0.12, 0.37, 0.63, 0.86]) { const s = f * L, h = hw(s); for (const k of [-0.6, -0.2, 0.2, 0.6]) boîtes.push(sur(s, k * h)) }
  for (const f of def.plaques || [0.22, 0.47, 0.75, 0.94]) turbos.push(sur(f * L, ((f * 17) % 1 - 0.5) * hw(f * L) * 0.8))
  for (const f of [0.03, 0.17, 0.3, 0.42, 0.53, 0.67, 0.8, 0.91]) for (let i = 0; i < 4; i++) fruits.push(sur(f * L + i * 5, Math.sin(f * 40) * hw(f * L) * 0.5))
  for (const f of def.tremplins || []) tremplins.push({ ...sur(f * L, 0), larg: hw(f * L) * 2 })
  // caisses piégées fixes : TNT (se colle sur la tête) et Nitro (explose au contact), posées à des endroits à éviter
  const caisses = (def.caisses || []).map(([f, type, k]) => ({ type, ...sur(f * L, k * hw(f * L)) }))
  return { def, piste, L, boîtes, turbos, fruits, tremplins, caisses, tunnels, dansTunnel, sur }
}
