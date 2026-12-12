// Rendu 3D (2,5D façon PlayStation) de « Tarzan » avec three.js.
// Le moteur reste en 2D (plan de jeu z = 0) ; ce fichier construit et anime le monde en 3D :
// décor en profondeur, troncs courbes en tubes, personnages en volumes animés, objets qui tournent, brouillard, éclats.
// Repère : x moteur → X, y moteur (vers le bas) → −Y. Tout est généré par code (aucun modèle ni texture externe).
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { P, NOMS } from './moteur.js'
import { NIVEAUX, LETTRES } from './niveaux.js'
import { créerTexturesRéalistes, décorPeint } from './textures3d.js'
import { matériauMoussu, géoMassif, uvBoîte, uvÉchelle, touffe, palmier } from './decor3d.js'
import { créerHéros3D, animerHéros3D } from './heros3d.js'
import { modèleGorille, animerGorille, modèleÉléphant, animerÉléphant, modèleCage, modèleCâble, modèleTente, modèleTorche, animerTorche } from './acteurs3d.js'

// les textures peintes coûtent quelques dizaines de millisecondes : générées une fois par session
let texturesRéalistes = null
export const réalistes = () => texturesRéalistes || (texturesRéalistes = créerTexturesRéalistes())

export const AMB = [
  { fond: 0x235a4a, brouillard: 0x2f6c5c, soleil: 0xfff2c0, ciel: ['#1f5a4a', '#7ab8a0'], feuillage: 0x2a6438, loin: 0x17463a },
  { fond: 0xd08a50, brouillard: 0xd89a60, soleil: 0xffe0a0, ciel: ['#e8904a', '#fbe1a0'], feuillage: 0x6a8a2a, loin: 0x8a5a3a },
  { fond: 0x4a3a6a, brouillard: 0x6a4a6a, soleil: 0xffc0a0, ciel: ['#3a2f66', '#e58a72'], feuillage: 0x3f6a48, loin: 0x3a2a50 },
  { fond: 0x0e5a6a, brouillard: 0x1a7a80, soleil: 0xc8fff0, ciel: ['#0b4f63', '#3aa89c'], feuillage: 0x1f7a60, loin: 0x0f4a52 },
  { fond: 0x3a3a50, brouillard: 0x4a4458, soleil: 0xffd0a0, ciel: ['#3a3a5a', '#a87a5a'], feuillage: 0x3a6040, loin: 0x2a2a38 },
  { fond: 0x6a7a44, brouillard: 0x889a58, soleil: 0xf0e8a8, ciel: ['#46562c', '#c2ca8a'], feuillage: 0x4a6a28, loin: 0x3a4a28, expo: 1.2 },                                  // marais brumeux
  { fond: 0x0b1226, brouillard: 0x16204a, soleil: 0x9ab4ff, ciel: ['#060a1a', '#2a3a72'], feuillage: 0x1c3a3a, loin: 0x0d1630, nuit: true, expo: 1.6, hémi: 1.2, sol: 1.3, contre: 0.45, hémiCouleur: 0x8090e0, solCouleur: 0x101830 },   // nuit
]

// ---------- textures générées (basse définition, filtrage « au plus proche » comme sur PlayStation) ----------
function alea(graine) { let a = graine | 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 } }
function texture(l, h, peindre, répéter = true) {
  const c = document.createElement('canvas'); c.width = l; c.height = h
  peindre(c.getContext('2d'), l, h)
  const t = new THREE.CanvasTexture(c)
  t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter; t.generateMipmaps = false
  if (répéter) { t.wrapS = t.wrapT = THREE.RepeatWrapping }
  t.colorSpace = THREE.SRGBColorSpace
  return t
}
function taches(g, l, h, base, couleurs, n, r, graine) {
  const R = alea(graine); g.fillStyle = base; g.fillRect(0, 0, l, h)
  for (let i = 0; i < n; i++) { g.fillStyle = couleurs[Math.floor(R() * couleurs.length)]; const x = R() * l, y = R() * h, rr = r * (0.4 + R()); g.beginPath(); g.ellipse(x, y, rr, rr * (0.5 + R() * 0.6), R() * 3, 0, 6.3); g.fill() }
}
function créerTextures() {
  return {
    mousse: texture(64, 64, (g, l, h) => { taches(g, l, h, '#4f7a2c', ['#5f8c34', '#3f6a24', '#6e9a3c', '#355e22', '#7aa846'], 140, 5, 3); g.fillStyle = 'rgba(30,50,20,.35)'; for (let x = 0; x < l; x += 16) g.fillRect(x, 0, 2, h) }),
    écorce: texture(64, 64, (g, l, h) => { taches(g, l, h, '#4a3a24', ['#5a4a2c', '#3a2c1c', '#6a5434'], 90, 4, 5); g.fillStyle = 'rgba(20,12,6,.45)'; const R = alea(9); for (let i = 0; i < 14; i++) { const x = R() * l; g.fillRect(x, 0, 2, h) } }),
    terre: texture(64, 64, (g, l, h) => taches(g, l, h, '#2e3a22', ['#3a4a2a', '#25301c', '#43502c', '#1c2614'], 120, 6, 7)),
    roche: texture(64, 64, (g, l, h) => taches(g, l, h, '#3a4a48', ['#4a5a56', '#2a3836', '#56685f'], 110, 7, 11)),
    caisse: texture(32, 32, (g) => { g.fillStyle = '#a8742f'; g.fillRect(0, 0, 32, 32); g.fillStyle = '#6a4418'; g.fillRect(0, 0, 32, 3); g.fillRect(0, 29, 32, 3); g.fillRect(0, 0, 3, 32); g.fillRect(29, 0, 3, 32); g.strokeStyle = '#6a4418'; g.lineWidth = 3; g.beginPath(); g.moveTo(3, 3); g.lineTo(29, 29); g.moveTo(29, 3); g.lineTo(3, 29); g.stroke() }, false),
    pièceT: texture(32, 32, (g) => { g.fillStyle = '#c8501e'; g.beginPath(); g.arc(16, 16, 16, 0, 6.3); g.fill(); g.strokeStyle = '#7a2a10'; g.lineWidth = 3; g.beginPath(); g.arc(16, 16, 12, 0, 6.3); g.stroke(); g.fillStyle = '#ffd890'; g.fillRect(9, 9, 14, 4); g.fillRect(14, 9, 4, 15) }, false),
    pièce: texture(32, 32, (g) => { g.fillStyle = '#d8461e'; g.beginPath(); g.arc(16, 16, 16, 0, 6.3); g.fill(); g.fillStyle = '#f08a3a'; g.beginPath(); g.arc(14, 13, 11, 0, 6.3); g.fill(); g.fillStyle = '#7a1e10'; g.beginPath(); g.ellipse(16, 19, 6, 7, 0, 0, 6.3); g.fill(); for (let i = -2; i <= 2; i++) { g.beginPath(); g.ellipse(16 + i * 3.4, 10 - (Math.abs(i) < 2 ? 1.5 : 0), 1.4, 3.4, 0, 0, 6.3); g.fill() } }, false),
    papier: texture(32, 40, (g) => { g.fillStyle = '#f6ecd0'; g.fillRect(0, 0, 32, 40); g.strokeStyle = '#8a6a40'; g.lineWidth = 2; g.strokeRect(1, 1, 30, 38); g.beginPath(); g.moveTo(6, 30); g.quadraticCurveTo(12, 6, 18, 20); g.quadraticCurveTo(22, 30, 26, 10); g.stroke() }, false),
    étoile: texture(32, 32, (g) => { g.fillStyle = '#fff'; g.beginPath(); for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8, r = i % 2 ? 7 : 15; g.lineTo(16 + Math.cos(a) * r, 16 + Math.sin(a) * r) } g.closePath(); g.fill() }, false),
    rond: texture(32, 32, (g) => { const d = g.createRadialGradient(16, 16, 1, 16, 16, 16); d.addColorStop(0, 'rgba(255,255,255,1)'); d.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = d; g.fillRect(0, 0, 32, 32) }, false),
    totem: texture(32, 32, (g) => { g.fillStyle = '#a8906a'; g.fillRect(0, 0, 32, 32); g.fillStyle = '#3a2410'; g.fillRect(6, 9, 6, 6); g.fillRect(20, 9, 6, 6); g.fillRect(9, 21, 14, 4) }, false),
  }
}
function texteTexture(txt, couleur = '#e8b030') {
  return texture(64, 64, (g) => { g.font = 'bold 44px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 6; g.strokeStyle = '#5a3808'; g.strokeText(txt, 32, 35); g.fillStyle = couleur; g.fillText(txt, 32, 35) }, false)
}

// ---------- briques de modélisation ----------
const lambert = (c, o = {}) => new THREE.MeshLambertMaterial({ color: c, ...o })
function boule(r, mat, sx = 1, sy = 1, sz = 1, seg = 10) { const m = new THREE.Mesh(new THREE.SphereGeometry(r, seg + 2, seg), mat); m.scale.set(sx, sy, sz); return m }
function cylindre(r1, r2, h, mat, seg = 10) { return new THREE.Mesh(new THREE.CylinderGeometry(r1, r2, h, seg), mat) }
// membre articulé : pivot à l'épaule/hanche, segment haut puis bas (vers −Y), angles comme dans le rendu 2D
function membre(l1, l2, r, mat) {
  const haut = new THREE.Group(), s1 = cylindre(r, r * 0.85, l1, mat); s1.position.y = -l1 / 2; haut.add(s1)
  const bas = new THREE.Group(); bas.position.y = -l1; haut.add(bas)
  const s2 = cylindre(r * 0.85, r * 0.7, l2, mat); s2.position.y = -l2 / 2; bas.add(s2)
  const bout = boule(r * 0.95, mat); bout.position.y = -l2; bas.add(bout)
  return { haut, bas }
}
const poser = (m, a1, a2) => { m.haut.rotation.z = a1; m.bas.rotation.z = a2 }

// ---------- animaux (volumes simples, couleurs de la jungle) ----------
export function modèleAnimal(type) {
  const g = new THREE.Group(), anim = {}
  const pattes = (mat, pos, l = 12, r = 2.6) => pos.map(([x, z]) => { const m = membre(l * 0.5, l * 0.5, r, mat); m.haut.position.set(x, l, z); g.add(m.haut); return m })
  if (type === 'singe' || type === 'lémurien') {
    const lem = type === 'lémurien', poil = lambert(lem ? 0x9a9aa4 : 0xb09670), clair = lambert(lem ? 0xeeeeee : 0xd8c8a8)
    const c = boule(lem ? 11 : 14, poil, 1.1, 0.75, 0.8); c.position.y = lem ? 13 : 18; g.add(c)
    const v = boule(lem ? 7 : 9, clair, 1, 0.7, 0.8); v.position.set(3, lem ? 11 : 15, 0); g.add(v)
    const tê = boule(lem ? 6.5 : 8.5, poil); tê.position.set(lem ? 11 : 12, lem ? 20 : 28, 0); g.add(tê)
    const mu = boule(lem ? 3.4 : 4.6, lem ? clair : lambert(0xd08a6a)); mu.position.set(lem ? 16 : 18, lem ? 19 : 26, 0); g.add(mu)
    for (const z of [-2.6, 2.6]) { const o = boule(1.3, lambert(lem ? 0xffd24a : 0x1a1a1a)); o.position.set(lem ? 14 : 16, lem ? 22 : 30, z); g.add(o) }
    anim.pattes = pattes(poil, [[-6, -5], [6, -5], [-6, 5], [6, 5]], lem ? 9 : 12)
    const q = new THREE.Group(); q.position.set(-12, lem ? 14 : 18, 0); g.add(q); anim.queue = q
    for (let i = 0; i < 10; i++) { const u = i / 9, b = boule(lem ? 3.6 - u * 1.2 : 2.6, lem ? (i % 2 ? lambert(0x2a2a30) : clair) : poil); b.position.set(-Math.sin(u * 2.4) * 10 - u * 2, u * 26, 0); q.add(b) }
  } else if (type === 'serpent') {
    const pts = []; for (let i = 0; i <= 10; i++) pts.push(new THREE.Vector3(-16 + i * 3.6, 4 + Math.sin(i * 0.9) * 3 + (i > 8 ? (i - 8) * 4 : 0), Math.cos(i * 0.9) * 3))
    const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, 4, 6), lambert(0x4aa83a)); g.add(m); anim.corps = m
    const tê = boule(5, lambert(0x3f9a32), 1.3, 0.8, 1); tê.position.set(22, 13, 0); g.add(tê)
  } else if (type === 'oiseau' || type === 'aigle') {
    const ai = type === 'aigle', plume = lambert(ai ? 0x6a4a2a : 0x2a6ad8), rouge = lambert(0xe8453a)
    const c = boule(ai ? 13 : 11, plume, 1.2, 0.65, 0.7); c.position.y = 11; g.add(c)
    const tê = boule(ai ? 7 : 6, ai ? lambert(0xf0e8d8) : plume); tê.position.set(ai ? 14 : 12, 15, 0); g.add(tê)
    const bec = new THREE.Mesh(new THREE.ConeGeometry(2.4, 8, 4), lambert(0xffa020)); bec.rotation.z = -Math.PI / 2; bec.position.set(ai ? 22 : 19, 14, 0); g.add(bec)
    const q = new THREE.Mesh(new THREE.BoxGeometry(14, 2, 7), ai ? plume : rouge); q.position.set(-15, 10, 0); g.add(q)
    anim.ailes = [-1, 1].map(sz => { const p = new THREE.Group(); p.position.set(0, 14, sz * 4); const a = new THREE.Mesh(new THREE.BoxGeometry(14, 1.5, ai ? 26 : 20), ai ? plume : rouge); a.position.z = sz * (ai ? 13 : 10); p.add(a); g.add(p); return { p, sz } })
  } else if (type === 'sanglier') {
    const poil = lambert(0x5a3a28), sombre = lambert(0x3a2418)
    const c = boule(22, poil, 1, 0.6, 0.62); c.position.y = 16; g.add(c)
    const tê = boule(10, lambert(0x6a4630), 1.1, 0.85, 0.85); tê.position.set(22, 15, 0); g.add(tê)
    const gr = boule(4, lambert(0xd8a8a0)); gr.position.set(31, 13, 0); g.add(gr)
    for (const z of [-4, 4]) { const d = new THREE.Mesh(new THREE.ConeGeometry(1.3, 8, 4), lambert(0xf4efe0)); d.position.set(27, 10, z); d.rotation.z = -0.6; g.add(d) }
    for (let i = 0; i < 6; i++) { const cr = new THREE.Mesh(new THREE.ConeGeometry(2.4, 8, 4), sombre); cr.position.set(-14 + i * 5, 29, 0); g.add(cr) }
    anim.pattes = pattes(sombre, [[-12, -6], [12, -6], [-12, 6], [12, 6]], 9, 3)
  } else if (type === 'panthère') {
    const fur = lambert(0x25252e), fur2 = lambert(0x3a3a46)
    const c = boule(36, fur, 1, 0.42, 0.42); c.position.y = 26; g.add(c)
    const tê = boule(13, fur, 1.1, 0.9, 0.9); tê.position.set(36, 34, 0); g.add(tê)
    for (const z of [-6, 6]) { const o = new THREE.Mesh(new THREE.ConeGeometry(3, 7, 4), fur); o.position.set(32, 46, z); g.add(o) }
    anim.yeux = [-5, 5].map(z => { const o = boule(2.4, new THREE.MeshBasicMaterial({ color: 0xffd23a })); o.position.set(46, 36, z); g.add(o); return o })
    const pts = [[-34, 26], [-50, 34], [-52, 50], [-46, 58]].map(([x, y]) => new THREE.Vector3(x, y, 0))
    g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 10, 3.4, 5), fur))
    anim.pattes = pattes(fur2, [[-22, -8], [22, -8], [-22, 8], [22, 8]], 16, 4.4)
  } else if (type === 'grenouille') {
    const v = lambert(0x3a9a3a), c = boule(11, v, 1, 0.6, 0.9); c.position.y = 7; g.add(c)
    const ve = boule(7, lambert(0x8ad850), 1, 0.5, 0.8); ve.position.set(3, 5, 0); g.add(ve)
    for (const z of [-4, 4]) { const o = boule(3, lambert(0xffd23a)); o.position.set(5, 13, z); g.add(o) }
    anim.pattes = pattes(v, [[-7, -6], [-7, 6]], 8, 2.4)
  } else if (type === 'toucan') {
    const noir = lambert(0x1a1a22), c = boule(12, noir, 1.2, 0.7, 0.7); c.position.y = 10; g.add(c)
    const blanc = boule(6, lambert(0xffffff)); blanc.position.set(8, 11, 0); g.add(blanc)
    const bec = new THREE.Mesh(new THREE.ConeGeometry(4, 18, 5), lambert(0xff8a20)); bec.rotation.z = -Math.PI / 2; bec.position.set(20, 12, 0); g.add(bec)
    anim.ailes = [-1, 1].map(sz => { const p = new THREE.Group(); p.position.set(0, 13, sz * 4); const a = new THREE.Mesh(new THREE.BoxGeometry(14, 1.5, 22), noir); a.position.z = sz * 11; p.add(a); g.add(p); return { p, sz } })
  } else if (type === 'rhino') {
    const gris = lambert(0x7a7a82), c = boule(32, gris, 1, 0.55, 0.55); c.position.y = 24; g.add(c)
    const tê = boule(14, gris, 1.2, 0.85, 0.85); tê.position.set(32, 22, 0); g.add(tê)
    const corne = new THREE.Mesh(new THREE.ConeGeometry(4, 16, 5), lambert(0xe8e0c8)); corne.position.set(44, 32, 0); corne.rotation.z = -0.4; g.add(corne)
    anim.pattes = pattes(lambert(0x5a5a62), [[-18, -9], [18, -9], [-18, 9], [18, 9]], 14, 5)
  } else if (type === 'chasseur' || type === 'clayton') {
    const cl = type === 'clayton', tenue = lambert(cl ? 0xc8b070 : 0x8a9a5a), jambe = lambert(cl ? 0x5a4a30 : 0x4a5a3a), peau = lambert(0xe8b890)
    const t = boule(8, tenue, 1, 1.4, 0.8); t.position.y = 32; g.add(t)
    const tê = boule(6, peau); tê.position.set(1, 48, 0); g.add(tê)
    const ch = cylindre(8, 8, 3, lambert(cl ? 0x3a2a1a : 0x6a5a3a), 8); ch.position.set(0, 54, 0); g.add(ch)
    anim.pattes = pattes(jambe, [[0, -3], [0, 3]], 22, 3)
    const bras = membre(9, 9, 2.4, tenue); bras.haut.position.set(2, 40, 5); g.add(bras.haut); anim.bras = bras
    const fusil = new THREE.Mesh(new THREE.BoxGeometry(26, 2.5, 2.5), lambert(0x3a2a1a)); fusil.position.set(8, -10, 0); bras.bas.add(fusil)
    anim.humain = true
  } else if (type === 'croco' || type === 'alligator') {
    const gat = type === 'alligator', vert = lambert(gat ? 0x5a6a2a : 0x7a9a2a), clair = lambert(gat ? 0xa8b060 : 0xc8d870)
    const c = boule(34, vert, 1, 0.32, 0.45); c.position.y = 12; g.add(c)
    const v = boule(28, clair, 1, 0.18, 0.4); v.position.y = 8; g.add(v)
    const m1 = new THREE.Mesh(new THREE.BoxGeometry(30, 5, 12), vert); m1.position.set(40, 14, 0); g.add(m1)
    const m2 = new THREE.Mesh(new THREE.BoxGeometry(28, 4, 11), vert); m2.position.set(40, 8, 0); g.add(m2); anim.mâchoire = m2
    const q = new THREE.Mesh(new THREE.ConeGeometry(9, 36, 5), vert); q.rotation.z = Math.PI / 2; q.position.set(-46, 12, 0); g.add(q); anim.queue = q
    for (const z of [-5, 5]) { const o = boule(2.6, lambert(0xffd23a)); o.position.set(28, 19, z); g.add(o) }
  }
  return { g, anim }
}
export function animerAnimal(m, e, t) {
  const a = m.anim, ph = t * 0.3
  if (a.pattes) a.pattes.forEach((p, i) => poser(p, Math.sin(ph * (e.état === 'charge' ? 2 : 1) + i * Math.PI) * 0.5, 0.2))
  if (a.queue) a.queue.rotation.z = Math.sin(ph * 0.5) * 0.2
  if (a.ailes) a.ailes.forEach(({ p, sz }) => { p.rotation.x = sz * Math.sin(t / (e.état === 'pique' ? 2 : 4)) * 0.9 })
  if (a.corps) a.corps.rotation.x = Math.sin(t / 8) * 0.15
  if (a.mâchoire) a.mâchoire.rotation.z = e.type === 'alligator' && (e.état === 'prépare' || e.état === 'bondit') ? -0.95 : -Math.abs(Math.sin(t / 20)) * 0.3
  if (a.humain) { poser(a.bras, e.état === 'vise' ? 1.57 : e.état === 'charge' ? 2.6 : 0.4, 0.1); if (e.état === 'vise') a.pattes.forEach(p => poser(p, 0, 0)) }
  if (a.yeux) a.yeux.forEach(o => o.material.color.setHex(e.état === 'prépare' || e.état === 'charge' ? 0xff3a2a : 0xffd23a))
}

export function modèleGnou() {
  const g = new THREE.Group(), p = lambert(0xa87a6a), s = lambert(0x8a6050)
  const c = boule(40, p, 1, 0.62, 0.62); c.position.y = 46; g.add(c)
  const t = boule(20, p, 1, 1, 0.9); t.position.set(36, 58, 0); g.add(t)
  for (const z of [-16, 16]) { const o = boule(14, p, 0.3, 1, 1); o.position.set(28, 60, z); g.add(o) }
  const trompe = new THREE.Mesh(new THREE.CylinderGeometry(5, 3, 30, 6), p); trompe.position.set(52, 40, 0); trompe.rotation.z = 0.3; g.add(trompe)
  for (const z of [-7, 7]) { const k = new THREE.Mesh(new THREE.ConeGeometry(3, 18, 5), lambert(0xf4efe0)); k.position.set(48, 46, z); k.rotation.z = -1.9; g.add(k) }
  const pattes = [[-22, -12], [22, -12], [-22, 12], [22, 12]].map(([x, z]) => { const m = membre(14, 14, 7, s); m.haut.position.set(x, 28, z); g.add(m.haut); return m })
  return { g, pattes }
}

// ---------- scène ----------
export function créerRendu3D(canvas) {
  let renderer
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance' })
    if (!renderer.getContext()) return null
  } catch { return null }
  renderer.setPixelRatio(1)
  renderer.outputColorSpace = THREE.SRGBColorSpace
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.25
  const scène = new THREE.Scene()
  const caméra = new THREE.PerspectiveCamera(42, 16 / 9, 20, 4000)
  const tex = créerTextures()
  const hémi = new THREE.HemisphereLight(0xd8f0d0, 0x2a3420, 1.35); scène.add(hémi)
  const contre = new THREE.DirectionalLight(0x9fd8c8, 0.55); contre.position.set(400, 200, -300); scène.add(contre)
  const soleil = new THREE.DirectionalLight(0xfff2c0, 2.1); soleil.position.set(-300, 600, 500); scène.add(soleil); scène.add(soleil.target)
  let monde = null, dyn = null, niv = -1, étatPrécédent = null
  const vue = { recul: 380, hauteur: 50, gros: 0 }   // cadrage de la caméra (le gros plan sert aux captures de test)
  let apparence = 'normal'
  let tarzan = créerHéros3D(false); scène.add(tarzan.racine)
  const ombre = new THREE.Mesh(new THREE.CircleGeometry(12, 12), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.35, depthWrite: false })); ombre.rotation.x = -Math.PI / 2; scène.add(ombre)
  const lianeMat = lambert(0x2f8a38)
  const déco = []
  for (let i = 0; i < 5; i++) {
    const g = new THREE.Group(), coul = [0xc070e0, 0xf0a0d8, 0x80c0ff][i % 3]
    const ailes = [-1, 1].map(c => { const a = new THREE.Mesh(new THREE.CircleGeometry(5, 6), new THREE.MeshLambertMaterial({ color: coul, side: THREE.DoubleSide })); a.position.z = c * 4; a.rotation.x = Math.PI / 2; g.add(a); return a })
    g.userData = { ailes, oiseau: false }; scène.add(g); déco.push(g)
  }
  const colombe = new THREE.Group(); { const b = lambert(0xf4f4ee); colombe.add(boule(8, b, 1.4, 0.7, 0.7)); const t = boule(4.5, b); t.position.set(10, 3, 0); colombe.add(t); colombe.userData = { ailes: [-1, 1].map(c => { const p = new THREE.Group(); p.position.z = c * 3; const a = new THREE.Mesh(new THREE.BoxGeometry(10, 1, 18), b); a.position.z = c * 9; p.add(a); colombe.add(p); return p }), oiseau: true } }
  scène.add(colombe)
  const tige = cylindre(2.2, 2.2, 1, lianeMat, 5)
  // particules : un sprite par case du tableau d'effets
  const sprites = []
  const étoileMat = new THREE.SpriteMaterial({ map: tex.étoile, transparent: true, depthWrite: false })
  const rondMat = new THREE.SpriteMaterial({ map: tex.rond, transparent: true, depthWrite: false })
  for (let i = 0; i < 120; i++) { const sp = new THREE.Sprite(étoileMat.clone()); sp.visible = false; scène.add(sp); sprites.push(sp) }
  const projectiles = []
  for (let i = 0; i < 12; i++) { const m = boule(5, lambert(0xe8562a)); m.visible = false; scène.add(m); projectiles.push(m) }
  const FRUITS = [0x6fbf3a, 0xe8c82a, 0xe8562a, 0xb02ad8]
  const lancesM = []
  for (let i = 0; i < 4; i++) { const g = new THREE.Group(); const h = cylindre(1.4, 1.4, 34, lambert(0x8a5a2c), 5); h.rotation.z = Math.PI / 2; g.add(h); const p = new THREE.Mesh(new THREE.ConeGeometry(3.2, 10, 4), lambert(0xdfe6ea)); p.rotation.z = -Math.PI / 2; p.position.x = 21; g.add(p); g.visible = false; scène.add(g); lancesM.push(g) }
  const projEM = []
  for (let i = 0; i < 12; i++) { const m = boule(5, lambert(0x6a4418)); m.visible = false; scène.add(m); projEM.push(m) }

  const vider = obj => { const gardées = new Set([...Object.values(tex), ...Object.values(réalistes())]); obj.traverse(o => { if (o.isSkinnedMesh) o.skeleton.dispose(); if (o.geometry) o.geometry.dispose(); const ms = Array.isArray(o.material) ? o.material : o.material ? [o.material] : []; for (const m of ms) { if (m.map && !gardées.has(m.map)) m.map.dispose(); m.dispose() } }) }

  function construireMonde(s) {
    if (monde) { scène.remove(monde); vider(monde) }
    monde = new THREE.Group(); scène.add(monde)
    const n = NIVEAUX[s.niv], A = AMB[n.thème] || AMB[0], TR = réalistes()
    scène.background = new THREE.Color(A.fond)
    scène.fog = new THREE.FogExp2(A.brouillard, n.nage ? 0.0013 : n.thème === 5 ? 0.0012 : n.thème === 6 ? 0.0011 : 0.00085)
    hémi.color.setHex(n.nage ? 0xa0fff0 : A.hémiCouleur ?? 0xd8f0d0); hémi.groundColor.setHex(A.solCouleur ?? 0x2a3420); soleil.color.setHex(A.soleil)
    renderer.toneMappingExposure = A.expo ?? 1.25; hémi.intensity = A.hémi ?? 1.35; soleil.intensity = A.sol ?? 2.1; contre.intensity = A.contre ?? 0.55
    const R = alea(s.niv * 101 + 7), bas = s.hauteur + 260
    // matériaux partagés (indispensable pour la fusion des maillages)
    const moussuRoche = matériauMoussu(TR.mousse, n.nage ? TR.roche : TR.rocheSombre)
    const moussuÉcorce = matériauMoussu(TR.mousse, TR.écorce)
    const sentierMat = new THREE.MeshLambertMaterial({ map: TR.sentier })
    const écorceMat = new THREE.MeshLambertMaterial({ map: TR.écorce })
    const feuilles = k => new THREE.MeshLambertMaterial({ map: TR[k], alphaTest: 0.5, side: THREE.DoubleSide })
    const palmeMat = feuilles('palme'), largeMat = feuilles('large'), fougèreMat = feuilles('fougère'), mousseSusp = feuilles('mousseSuspendue')
    // fonds peints en trois plans de profondeur (brume, forêt intermédiaire, silhouettes proches)
    for (const [p, z, hauteur] of [[0, -1500, 2400], [1, -900, 1700]]) {
      const t = décorPeint(A, p, s.niv * 13 + p * 7), larg = s.largeur + 5000
      t.repeat.set(larg / (hauteur * 2), 1)
      const m = new THREE.Mesh(new THREE.PlaneGeometry(larg, hauteur), new THREE.MeshBasicMaterial({ map: t, alphaTest: p ? 0.4 : 0, fog: p > 0, toneMapped: false, depthWrite: p > 0 }))
      m.position.set(s.largeur / 2, -s.hauteur / 2 + (p ? 120 : 0), z); m.name = 'fond' + p; monde.add(m)
    }
    // grands arbres en profondeur (vrais volumes, contreforts au pied)
    for (let x = -300; x < s.largeur + 300; x += 210 + R() * 160) {
      const z = -230 - R() * 200, ray = 16 + R() * 26, h = s.hauteur + 1400
      const t = new THREE.Mesh(uvÉchelle(new THREE.CylinderGeometry(ray * 0.85, ray * 1.15, h, 12, 1, true), (ray * 6.3) / 110, h / 110), écorceMat); t.position.set(x, -s.hauteur + h / 2 - 300, z); monde.add(t)
      for (let k = 0; k < 4; k++) { const c = new THREE.Mesh(new THREE.ConeGeometry(ray * 0.55, 160, 6, 1, true), écorceMat); const a = k * 1.57 + R(); c.position.set(x + Math.cos(a) * ray, -s.hauteur + 40, z + Math.sin(a) * ray); c.rotation.set(Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5); monde.add(c) }
    }
    // palmiers à mi-profondeur
    for (let x = 100 + R() * 300; x < s.largeur; x += 380 + R() * 320) { const pm = palmier(écorceMat, palmeMat, 700 + R() * 300, Math.floor(R() * 1e6)); pm.position.set(x, -s.hauteur - 120, -330 - R() * 160); monde.add(pm) }
    // rayons de lumière
    const rayonMat = new THREE.MeshBasicMaterial({ color: 0xfffff0, transparent: true, opacity: 0.06, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false, toneMapped: false })
    for (let x = 0; x < s.largeur; x += 420 + R() * 300) { const r = new THREE.Mesh(new THREE.PlaneGeometry(90 + R() * 80, 1600), rayonMat); r.position.set(x, -s.hauteur / 2, -180 - R() * 200); r.rotation.z = -0.35; r.name = 'rayon'; monde.add(r) }
    // mousse et lianes qui pendent de la canopée
    const géoSusp = new THREE.PlaneGeometry(70, 220); géoSusp.translate(0, -110, 0)
    for (let x = 0; x < s.largeur; x += 90 + R() * 120) { const m = new THREE.Mesh(géoSusp, mousseSusp); m.position.set(x, -(R() * Math.max(80, s.hauteur - 560)) + 40, -60 - R() * 220); m.scale.set(0.7 + R() * 0.7, 0.6 + R() * 0.9, 1); m.rotation.y = (R() - 0.5) * 0.8; monde.add(m) }
    // sol : massifs moussus traversés par un sentier, souches, rondins, rochers
    for (const r of s.solides) {
      const hv = Math.min(r.h, bas - r.y), cx = r.x + r.w / 2
      if (r.h <= 60 && r.w <= 70) { // rondin couché
        const m = new THREE.Mesh(uvÉchelle(new THREE.CylinderGeometry(r.h / 2, r.h / 2, 160, 14), 1.4, 1.5), moussuÉcorce); m.rotation.x = Math.PI / 2; m.position.set(cx, -(r.y + r.h / 2), -10); monde.add(m); continue
      }
      if (n.nage && (r.y <= 0 || r.h < 400 && r.w <= 200)) { // rochers sous l'eau
        const m = new THREE.Mesh(uvBoîte(new THREE.BoxGeometry(r.w, hv, 220, 2, 2, 2), r.w, hv, 220), moussuRoche); m.position.set(cx, -(r.y + hv / 2), -50); monde.add(m); continue
      }
      if (r.w <= 320 && r.h >= 250) { // souche de tronc géant, contreforts et mousse au sommet
        const ray = r.w / 2, m = new THREE.Mesh(uvÉchelle(new THREE.CylinderGeometry(ray * 0.94, ray * 1.12, hv, 20), (ray * 6.3) / 110, hv / 110), moussuÉcorce); m.position.set(cx, -(r.y + hv / 2), 0); monde.add(m)
        for (let k = 0; k < 5; k++) { const a = k * 1.25 + R(), c = new THREE.Mesh(new THREE.ConeGeometry(ray * 0.35, 120, 7), moussuÉcorce); c.position.set(cx + Math.cos(a) * ray * 1.05, -(r.y + hv) + 50, Math.sin(a) * ray * 1.05); c.rotation.set(Math.sin(a) * 0.4, 0, -Math.cos(a) * 0.4); monde.add(c) }
        for (let k = 0; k < 3; k++) { const f = touffe(k % 2 ? fougèreMat : largeMat, { n: 5, l: 34, h: 70, graine: Math.floor(R() * 1e6) }); f.position.set(cx + (k - 1) * ray * 0.6, -r.y, -ray * 0.55 - R() * 20); monde.add(f) }
        continue
      }
      const m = new THREE.Mesh(géoMassif(r, bas, Math.floor(R() * 1e6), { sentier: !n.nage }), [moussuRoche, n.nage ? moussuRoche : sentierMat]); monde.add(m)
      if (n.nage) continue
      // végétation : fougères et larges feuilles sur le talus arrière, rochers moussus
      for (let x = r.x + 20 + R() * 40; x < r.x + r.w - 20; x += 60 + R() * 70) {
        const f = touffe(R() < 0.55 ? fougèreMat : largeMat, { n: 4 + Math.floor(R() * 3), l: 30, h: 56 + R() * 30, graine: Math.floor(R() * 1e6) })
        f.position.set(x, -r.y + 18 + R() * 20, -80 - R() * 50); monde.add(f)
        if (R() < 0.18) { const b = new THREE.Mesh(new THREE.DodecahedronGeometry(26 + R() * 40, 1), moussuRoche); b.position.set(x + 30, -r.y + 20, -150 - R() * 60); b.scale.set(1.3, 0.7, 1); monde.add(b) }
      }
      // grandes feuilles au premier plan (cadrent l'image comme dans le jeu d'origine)
      for (let x = r.x + 60 + R() * 120; x < r.x + r.w - 40; x += 240 + R() * 220) {
        const f = touffe(R() < 0.5 ? largeMat : palmeMat, { n: 5, l: 44, h: 110, ouverture: 0.6, graine: Math.floor(R() * 1e6) })
        f.position.set(x, -r.y - 150, 175 + R() * 70); monde.add(f)
      }
    }
    // branches (plates-formes fines) habillées de feuilles
    for (const b of s.branches) {
      const m = new THREE.Mesh(uvÉchelle(new THREE.CylinderGeometry(7, 8, b.w + 20, 12), 0.5, (b.w + 20) / 110), moussuÉcorce); m.rotation.z = Math.PI / 2; m.position.set(b.x + b.w / 2, -b.y - 7, 0); monde.add(m)
      for (let x = b.x + 8; x < b.x + b.w; x += 34) { const f = touffe(fougèreMat, { n: 3, l: 22, h: 40, graine: Math.floor(R() * 1e6), ancrage: 'haut' }); f.position.set(x, -b.y - 12, -4); f.rotation.x = Math.PI; monde.add(f) }
    }
    // troncs courbes : tubes moussus suivant exactement la surface du moteur
    const groupes = new Map(); for (const p of s.pentes) { const clé = p.chaîne ? 'c' + p.chaîne : 'p' + p.x0 + ',' + p.y0; if (!groupes.has(clé)) groupes.set(clé, []); groupes.get(clé).push(p) }
    for (const seg of groupes.values()) {
      const RT = 24, pts = seg.map(p => new THREE.Vector3(p.x0, -(p.y0 + RT), 0)); const d = seg[seg.length - 1]; pts.push(new THREE.Vector3(d.x1, -(d.y1 + RT), 0))
      if (pts.length === 2) pts.splice(1, 0, pts[0].clone().lerp(pts[1], 0.5))
      const courbe = new THREE.CatmullRomCurve3(pts), long = courbe.getLength()
      const m = new THREE.Mesh(uvÉchelle(new THREE.TubeGeometry(courbe, Math.max(12, pts.length * 3), RT, 14), long / 110, (RT * 6.3) / 110), moussuÉcorce); monde.add(m)
      for (const p of [pts[0], pts[pts.length - 1]]) { const b = boule(RT * 1.02, moussuÉcorce, 1, 1, 1, 14); b.position.copy(p); monde.add(b) }
      for (let i = 1; i < pts.length - 1; i += 2) { const f = touffe(R() < 0.5 ? fougèreMat : largeMat, { n: 4, l: 26, h: 46, graine: Math.floor(R() * 1e6) }); f.position.set(pts[i].x, pts[i].y + RT - 4, -RT * 0.7); monde.add(f) }
    }
    // troncs à grimper, enlacés de lianes
    for (const gr of s.grimpes) {
      const h = gr.y1 - gr.y0 + 40, m = new THREE.Mesh(uvÉchelle(new THREE.CylinderGeometry(14, 17, h, 14), 0.9, h / 110), moussuÉcorce); m.position.set(gr.x, -(gr.y0 - 20 + h / 2), -16); monde.add(m)
      for (let y = gr.y0; y < gr.y1; y += 22) { const a = new THREE.Mesh(new THREE.TorusGeometry(15.5, 1.8, 6, 16), lianeMat); a.position.set(gr.x, -y, -16); a.rotation.set(Math.PI / 2, 0.3, 0); monde.add(a) }
    }
    // cordes horizontales
    for (const k of s.cordes) { const c = new THREE.QuadraticBezierCurve3(new THREE.Vector3(k.x0 - 14, -k.y + 2, 0), new THREE.Vector3((k.x0 + k.x1) / 2, -k.y - 10, 0), new THREE.Vector3(k.x1 + 14, -k.y + 2, 0)); monde.add(new THREE.Mesh(new THREE.TubeGeometry(c, 24, 3, 8), lianeMat)) }
    // points d'accroche des lianes : bouquets de palmes
    for (const l of s.lianes) { const f = touffe(palmeMat, { n: 6, l: 90, h: 40, ouverture: 0.3, graine: Math.floor(R() * 1e6), ancrage: 'gauche' }); f.position.set(l.x, -l.y, -4); monde.add(f) }
    // cabane d'arrivée (bois et toit de palmes)
    const a = s.arrivée, cab = new THREE.Group(); cab.position.set(a.x + a.l / 2, -(a.y + a.h), -30)
    const murs = new THREE.Mesh(uvBoîte(new THREE.BoxGeometry(76, 64, 50), 76, 64, 50), écorceMat); murs.position.y = 32; cab.add(murs)
    for (let k = 0; k < 8; k++) { const f = new THREE.Mesh(new THREE.PlaneGeometry(70, 46), palmeMat); f.position.set(0, 78, 0); f.rotation.set(-0.9, (k / 8) * Math.PI * 2, 0); f.translateZ(18); cab.add(f) }
    const porte = new THREE.Mesh(new THREE.PlaneGeometry(26, 40), new THREE.MeshBasicMaterial({ color: 0x3a2410 })); porte.position.set(0, 20, 25.5); cab.add(porte); cab.userData.porte = porte
    monde.add(cab); monde.userData.cabane = cab
    // eau mortelle (rivière de Tantor, marais) : surface semi-transparente, rides qui défilent, nénuphars
    if (s.eau !== null) {
      const marais = n.thème === 5, largeur = s.largeur + 1600
      const eau = new THREE.Mesh(new THREE.PlaneGeometry(largeur, 700), new THREE.MeshLambertMaterial({ color: marais ? 0x3b5a2c : 0x2a8a96, transparent: true, opacity: marais ? 0.92 : 0.8, depthWrite: false }))
      eau.rotation.x = -Math.PI / 2; eau.position.set(s.largeur / 2, -s.eau, 0); eau.name = 'eau'; monde.add(eau)
      const rides = texture(64, 32, (g, l, h) => { g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 1.2; const Q = alea(5); for (let i = 0; i < 9; i++) { const x = Q() * l, y = Q() * h, w = 6 + Q() * 12; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + w / 2, y - 2.5, x + w, y); g.stroke() } })
      rides.repeat.set(largeur / 150, 700 / 150); const ridesMat = new THREE.MeshBasicMaterial({ map: rides, transparent: true, opacity: marais ? 0.35 : 0.55, depthWrite: false, blending: THREE.AdditiveBlending, fog: true })
      const surface = new THREE.Mesh(new THREE.PlaneGeometry(largeur, 700), ridesMat); surface.rotation.x = -Math.PI / 2; surface.position.set(s.largeur / 2, -s.eau + 0.6, 0); surface.name = 'rides'; monde.add(surface)
      monde.userData.rides = rides
      if (marais) { const pad = lambert(0x3f7a35, { side: THREE.DoubleSide }); for (let k = 0; k < 120; k++) { const d = new THREE.Mesh(new THREE.CircleGeometry(8 + R() * 9, 9), pad); d.rotation.x = -Math.PI / 2; d.position.set(R() * s.largeur, -s.eau + 1.2, -70 + R() * 190); monde.add(d) } }
    }
    // eau (niveau à la nage)
    if (n.nage) { const surf = new THREE.Mesh(new THREE.PlaneGeometry(s.largeur + 1200, 600), new THREE.MeshBasicMaterial({ color: 0x3ac8c0, transparent: true, opacity: 0.12, depthWrite: false, side: THREE.DoubleSide })); surf.rotation.x = Math.PI / 2; surf.position.set(s.largeur / 2, -40, 0); monde.add(surf) }
    fusionner(monde)
    niv = s.niv
  }

  // Regroupe les maillages statiques qui partagent un matériau en un seul (beaucoup moins d'appels de dessin)
  function fusionner(groupe) {
    const parMat = new Map(), àRetirer = []
    groupe.updateMatrixWorld(true)
    groupe.traverse(o => {
      if (!o.isMesh || o.isInstancedMesh || Array.isArray(o.material) || o.name || o.material.transparent || o.parent?.userData?.porte) return
      if (o === groupe || o.parent?.parent === groupe && o.parent.userData.porte) return
      const clé = o.material.uuid
      if (!parMat.has(clé)) parMat.set(clé, { mat: o.material, géos: [] })
      const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone()
      g.applyMatrix4(o.matrixWorld)
      for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal' && !(k === 'uv' && o.material.map)) g.deleteAttribute(k)
      if (o.material.map && !g.attributes.uv) return
      parMat.get(clé).géos.push(g); àRetirer.push(o)
    })
    for (const o of àRetirer) o.parent.remove(o)
    for (const { mat, géos } of parMat.values()) { if (!géos.length) continue; const m = new THREE.Mesh(mergeGeometries(géos, false), mat); groupe.add(m); for (const g of géos) g.dispose() }
  }

  function construireDynamique(s) {
    if (dyn) { scène.remove(dyn.g); vider(dyn.g) }
    const g = new THREE.Group(); scène.add(g)
    const obj = [], enn = [], cais = [], ress = [], tot = [], gnous = []
    const mPièce = [new THREE.MeshLambertMaterial({ color: 0xb8401a }), new THREE.MeshLambertMaterial({ map: tex.pièce }), new THREE.MeshLambertMaterial({ map: tex.pièce })]
    const géoPièce = new THREE.CylinderGeometry(9, 9, 3, 14)
    // toutes les pièces dans un seul maillage instancié (un appel de dessin au lieu d'une centaine)
    const nbP = s.objets.filter(o => o.t === 'b').length + 40
    const pièces = new THREE.InstancedMesh(géoPièce, mPièce, nbP); pièces.frustumCulled = false; g.add(pièces)
    const mPièceT = [mPièce[0], new THREE.MeshLambertMaterial({ map: tex.pièceT }), new THREE.MeshLambertMaterial({ map: tex.pièceT })]
    const piècesT = new THREE.InstancedMesh(géoPièce, mPièceT, nbP); piècesT.frustumCulled = false; g.add(piècesT)
    const idxPièce = []
    for (const o of s.objets) {
      let m
      if (o.t === 'b') { idxPièce.push(obj.length); obj.push(null); continue }
      else if (o.t === 'f') { m = new THREE.Group(); m.add(boule(8, lambert(FRUITS[o.i] ?? FRUITS[2]))); const f = boule(5, lambert(0x2f8e3a), 1.4, 0.4, 0.8); f.position.set(3, 8, 0); m.add(f) }
      else if (o.t === 'g') { m = new THREE.Group(); for (let k = -1; k <= 1; k++) { const b = new THREE.Mesh(new THREE.TorusGeometry(8, 2.6, 5, 10, Math.PI * 0.8), lambert(0xffd92a)); b.position.set(k * 6, 0, k * 2); b.rotation.z = 0.6 + k * 0.2; m.add(b) } }
      else if (o.t === 'j') { m = new THREE.Group(); const h = cylindre(1.6, 1.6, 34, lambert(0x8a5a2c), 5); m.add(h); const p = new THREE.Mesh(new THREE.ConeGeometry(3.5, 9, 4), lambert(0xdfe6ea)); p.position.y = 21; m.add(p); m.rotation.z = -0.7 }
      else if (o.t === 'k') { m = new THREE.Group(); const l = new THREE.Mesh(new THREE.BoxGeometry(3, 18, 5), lambert(0xdfe6ea)); l.position.y = 4; m.add(l); const p = new THREE.Mesh(new THREE.BoxGeometry(4, 9, 6), lambert(0x6a4418)); p.position.y = -8; m.add(p) }
      else if (o.t === 'L') { m = new THREE.Group(); m.add(new THREE.Mesh(new THREE.SphereGeometry(17, 12, 8), new THREE.MeshLambertMaterial({ color: 0xc8fff0, transparent: true, opacity: 0.28, depthWrite: false }))); const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: texteTexture(LETTRES[o.i]), transparent: true })); sp.scale.set(22, 22, 1); m.add(sp) }
      else if (o.t === 'c') { m = new THREE.Group(); const pl = new THREE.Mesh(new THREE.PlaneGeometry(22, 28), new THREE.MeshLambertMaterial({ map: tex.papier, side: THREE.DoubleSide })); m.add(pl); const halo = new THREE.Sprite(rondMat.clone()); halo.scale.set(50, 50, 1); halo.material.opacity = 0.4; m.add(halo) }
      else m = new THREE.Group()
      m.position.set(o.x, -o.y, 0); g.add(m); obj.push(m)
    }
    for (const e of s.ennemis) { const md = modèleAnimal(e.type); g.add(md.g); enn.push(md) }
    const caisseMat = new THREE.MeshLambertMaterial({ map: tex.caisse })
    for (const c of s.caisses) { const m = new THREE.Mesh(new THREE.BoxGeometry(c.w, c.h, 32), caisseMat); m.position.set(c.x + c.w / 2, -(c.y + c.h / 2), 0); g.add(m); cais.push(m) }
    for (const r of s.ressorts) {
      if (r.v === 'tente') { const m = modèleTente(); m.position.set(r.x + r.w / 2, -(r.y + 14), 0); m.userData.tente = true; g.add(m); ress.push(m); continue }
      const m = boule(r.w / 2, lambert(0x58c050), 1, 0.3, 0.9); m.position.set(r.x + r.w / 2, -r.y - 4, 0); g.add(m); ress.push(m)
    }
    for (const p of s.points) {
      const t = new THREE.Group(); t.position.set(p.x, -p.y, -12)
      const mât = cylindre(5, 6, 50, lambert(0x5a3a1c)); mât.position.y = 25; t.add(mât)
      const tête = new THREE.Mesh(new THREE.BoxGeometry(24, 20, 16), [lambert(0x8a7050), lambert(0x8a7050), lambert(0x8a7050), lambert(0x8a7050), new THREE.MeshLambertMaterial({ map: tex.totem }), lambert(0x8a7050)]); tête.position.y = 50; t.add(tête)
      const lueur = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex.rond, color: 0xffe08a, transparent: true, opacity: 0, depthWrite: false })); lueur.scale.set(70, 70, 1); lueur.position.y = 48; t.add(lueur)
      g.add(t); tot.push({ t, lueur })
    }
    if (s.horde) for (let k = 0; k < 14; k++) { const md = modèleGnou(); md.g.scale.setScalar(1 - k * 0.025); g.add(md.g); gnous.push(md) }
    const trous = s.cachettes.map(k => { const m = new THREE.Mesh(new THREE.CircleGeometry(24, 10), new THREE.MeshBasicMaterial({ color: 0x1a120a, transparent: true, opacity: 0.55 })); m.rotation.x = -Math.PI / 2; m.scale.y = 0.55; m.position.set(k.x, -k.y + 1.5, 10); g.add(m); return m })
    const portes = []
    // plates-formes mobiles : troncs flottants ou Tantor
    const matTronc = new THREE.MeshLambertMaterial({ map: réalistes().écorce })
    const mobs = s.mobiles.map(m => {
      if (m.type === 'tantor') { const md = modèleÉléphant({ échelle: m.w / 88 }); g.add(md.g); return { ...md, type: 'tantor', dir: 1 } }
      const grp = new THREE.Group(), r = 11.5
      const tronc = new THREE.Mesh(uvÉchelle(new THREE.CylinderGeometry(r, r, m.w, 14), m.w / 110, 1), matTronc); tronc.rotation.z = Math.PI / 2; grp.add(tronc)
      for (const sx of [-1, 1]) { const bout = new THREE.Mesh(new THREE.CircleGeometry(r * 0.96, 14), lambert(0xc9a46a)); bout.position.x = sx * (m.w / 2 + 0.3); bout.rotation.y = sx * Math.PI / 2; grp.add(bout) }
      g.add(grp); return { g: grp, type: 'tronc', dir: 1 }
    })
    // cages de captifs
    const cages = s.cages.map(c => {
      const o = c.qui === 'kala' ? { pelage: 0x3a3532, échelle: 0.62 } : c.qui === 'terk' ? { pelage: 0x55555e, visage: 0x7a6a60, échelle: 0.5 } : { pelage: 0x3d3630, échelle: 0.55 }
      const md = modèleCage(o); md.g.scale.setScalar(0.86); g.add(md.g); return { ...md, dir: 0 }
    })
    // personnages du film qui parlent à l'approche du héros
    const étatFictif = f => ({ état: 'debout', statut: 'jeu', vx: 0, vy: 0, x: f.x, y: -44, t: 0, face: f.face, sol: true, slam: false, ω: 0, θ: 0, pente: null, mortT: 0, couteau: false, lances: 0, h: 44, jeune: false, inv: 0, niv: 0, anim: { saut: -999, atterri: -999, vAtterri: 0, lancer: -999, typeLancer: 'fruit', touché: -999, impact: -999 } })
    const figs = s.figurants.map(f => {
      if (f.type === 'jane' || f.type === 'porter' || f.type === 'clayton') { const H = créerHéros3D(false, f.type); g.add(H.racine); return { f, H, st: étatFictif(f) } }
      if (f.type === 'kala' || f.type === 'terk') { const md = modèleGorille(f.type === 'kala' ? { pelage: 0x3a3532, échelle: 1 } : { pelage: 0x55555e, visage: 0x7a6a60, échelle: 0.78 }); g.add(md.g); return { f, md } }
      if (f.type === 'tantor') { const md = modèleÉléphant({ échelle: 0.9 }); g.add(md.g); return { f, éléphant: md } }
      return { f }
    })
    // tyroliennes : câble, poteaux et poignée qui suit le héros
    const câbles = s.tyroliennes.map(z => { const c = modèleCâble(z, tex.rond); g.add(c.g); c.u = 0; return c })
    // torches de la nuit
    const torches = []
    if (NIVEAUX[s.niv].thème === 6) for (const r of s.solides) if (r.w >= 300) for (let x = r.x + 160; x < r.x + r.w - 60; x += 360) { const m = modèleTorche(tex.rond); m.g.position.set(x, -r.y, -50); g.add(m.g); torches.push(m) }
    dyn = { piècesT, trous, g, obj, enn, cais, ress, tot, gnous, portes, pièces, nbP, mobs, cages, figs, câbles, torches }
  }

  const zéro = new THREE.Matrix4().makeScale(0, 0, 0)
  const mtxP = new THREE.Matrix4(), vP = new THREE.Vector3(), qP = new THREE.Quaternion(), eP = new THREE.Euler(), sP = new THREE.Vector3()
  const solÀ = (s, x) => {
    let y = Infinity
    for (const r of s.solides) if (x >= r.x && x <= r.x + r.w && r.y >= s.y + s.h - 2) y = Math.min(y, r.y)
    for (const b of s.branches) if (x >= b.x && x <= b.x + b.w && b.y >= s.y + s.h - 2) y = Math.min(y, b.y)
    for (const p of s.pentes) if (x >= p.x0 && x <= p.x1) { const sy = p.y0 + (p.y1 - p.y0) * (x - p.x0) / (p.x1 - p.x0); if (sy >= s.y + s.h - 4) y = Math.min(y, sy) }
    for (const m of s.mobiles) if (x >= m.x && x <= m.x + m.w && m.y >= s.y + s.h - 4) y = Math.min(y, m.y)
    return y
  }

  function dessiner(s, cam, fx, t) {
    if (s.niv !== niv) construireMonde(s)
    if (s !== étatPrécédent) { construireDynamique(s); étatPrécédent = s }
    // caméra : légèrement au-dessus et en arrière du plan de jeu, comme la caméra latérale du jeu d'origine
    const cx = cam.x + 320, cy = -(cam.y + 180)
    if (vue.gros) { const hx = s.x + P.w / 2, hy = -(s.y + s.h * 0.55); caméra.position.set(hx + vue.gros * 0.35, hy + vue.gros * 0.12, vue.gros); caméra.lookAt(hx, hy, 0) }   // gros plan (outil de test)
    else { caméra.position.set(cx, cy + vue.hauteur, vue.recul); caméra.lookAt(cx, cy + 2, 0) }
    soleil.position.set(cx - 300, cy + 600, 500); soleil.target.position.set(cx, cy, 0)
    // héros : modèle adulte ou enfant selon le niveau ; placé avant d'être animé (les cheveux et le pagne suivent la gravité réelle)
    const variante = apparence === 'doré' ? 'doré' : null
    if (tarzan.enfant !== !!s.jeune || tarzan.variante !== variante) { scène.remove(tarzan.racine); vider(tarzan.racine); tarzan = créerHéros3D(!!s.jeune, variante); scène.add(tarzan.racine) }
    const H = tarzan
    H.racine.scale.setScalar(H.D.échelle * s.h / (H.enfant ? 36 : 44))
    if (s.état === 'liane' || s.état === 'corde' || s.état === 'tyro') {
      // la main tenant la liane reste exactement au point d'accroche ; le corps pend dessous
      H.racine.position.set(s.x + P.w / 2, -(s.y + 8), 0); H.corps.position.y = -H.handHaut
      H.balance.rotation.z = s.état === 'liane' ? s.θ * 0.9 : 0
    } else {
      H.racine.position.set(s.x + P.w / 2, -(s.y + s.h), 0); H.corps.position.y = 0; H.balance.rotation.z = 0
    }
    animerHéros3D(H, s, t)
    const clign = s.inv > 0 && s.statut === 'jeu' && s.t - s.anim.touché > 22 && Math.floor(s.inv / 4) % 2 === 0
    H.racine.visible = !clign
    // ombre portée
    const yo = s.nage ? Infinity : solÀ(s, s.x + P.w / 2)
    ombre.visible = isFinite(yo) && s.statut === 'jeu'
    if (ombre.visible) { ombre.position.set(s.x + P.w / 2, -yo + 1, 0); const d = Math.max(0, Math.min(1, 1 - (yo - s.y - s.h) / 220)); ombre.scale.setScalar(0.5 + d * 0.6); ombre.material.opacity = 0.35 * d }
    // liane accrochée ou au repos
    const lianes = monde.userData.lianes || (monde.userData.lianes = s.lianes.map(() => { const m = tige.clone(); monde.add(m); return m }))
    s.lianes.forEach((l, i) => {
      const m = lianes[i]; let x2, y2
      if (s.liane === i) { x2 = s.x + P.w / 2; y2 = s.y + 8 } else { x2 = l.x + Math.sin(t / 50 + i * 2) * 9; y2 = l.y + l.l }
      const dx = x2 - l.x, dy = y2 - l.y, L = Math.hypot(dx, dy)
      m.position.set((l.x + x2) / 2, -(l.y + y2) / 2, 0); m.scale.set(1, L, 1); m.rotation.set(0, 0, Math.atan2(dx, dy))
    })
    // objets
    let ip = 0
    if (s.objets.length > dyn.obj.length && s.objets.filter(o => o.t === 'b').length > dyn.nbP) construireDynamique(s)
    s.objets.forEach((o, i) => {
      if (o.t === 'b') {
        if (ip >= dyn.nbP) return
        const T = Math.floor(o.x / 20) % 3 === 0, sc = o.pris ? 0 : 1
        mtxP.compose(vP.set(o.x, -o.y - Math.sin(t / 14 + o.x * 0.05) * 3, 0), qP.setFromEuler(eP.set(Math.PI / 2, 0, t * 0.06 + o.x)), sP.set(sc, sc, sc))
        dyn.pièces.setMatrixAt(ip, T ? zéro : mtxP); dyn.piècesT.setMatrixAt(ip, T ? mtxP : zéro); ip++; return
      }
      let m = dyn.obj[i]
      if (m === undefined) { construireDynamique(s); m = dyn.obj[i] }
      if (!m) return
      m.visible = !o.pris
      if (o.pris) return
      m.position.set(o.x, -o.y - Math.sin(t / 14 + o.x * 0.05) * 3, 0)
      if (o.t === 'b') m.rotation.set(Math.PI / 2, 0, t * 0.06 + o.x)
      else if (o.t !== 'L' && o.t !== 'c') m.rotation.y = t * 0.04
      else if (o.t === 'c') m.rotation.y = Math.sin(t / 30) * 0.5
    })
    for (; ip < dyn.nbP; ip++) { dyn.pièces.setMatrixAt(ip, zéro); dyn.piècesT.setMatrixAt(ip, zéro) }
    dyn.pièces.instanceMatrix.needsUpdate = true; dyn.piècesT.instanceMatrix.needsUpdate = true
    s.cachettes.forEach((k, i) => { const m = dyn.trous[i]; if (m) { m.material.opacity = k.ouverte ? 1 : 0.55; m.scale.setScalar(k.ouverte ? 1.15 : 1); m.scale.y = k.ouverte ? 0.7 : 0.55 } })
    s.caisses.forEach((c, i) => { if (dyn.cais[i]) dyn.cais[i].visible = c.vivant })
    s.ressorts.forEach((r, i) => { if (dyn.ress[i]) dyn.ress[i].scale.y = r.t > 0 ? 0.15 + 0.15 * (1 - r.t / 14) : 0.3 })
    s.points.forEach((p, i) => { const tt = dyn.tot[i]; if (tt) tt.lueur.material.opacity = p.actif ? 0.45 + 0.2 * Math.sin(t / 8) : 0 })
    s.ressorts.forEach((r, i) => { const m = dyn.ress[i]; if (m && m.userData.tente) m.scale.y = r.t > 0 ? 0.55 + 0.45 * (1 - r.t / 14) : 1 })
    // plates-formes mobiles : troncs qui flottent, Tantor qui marche (et lève la trompe quand il lance le héros)
    s.mobiles.forEach((m, k) => {
      const md = dyn.mobs[k]; if (!md) return
      if (Math.abs(m.dx) > 0.05) md.dir = m.dx > 0 ? 1 : -1
      if (md.type === 'tantor') {
        md.g.position.set(m.x + m.w / 2, -m.y, 0); md.g.rotation.y = md.dir > 0 ? -0.22 : Math.PI + 0.22
        animerÉléphant(md, t, { marche: Math.abs(m.dx) > 0.25, trompe: m.trompe > 0 ? Math.sin(Math.PI * (1 - m.trompe / 28)) : 0 })
      } else { md.g.position.set(m.x + m.w / 2, -(m.y + 11.5) + Math.sin(t / 24 + k * 2) * 0.9, 0); md.g.rotation.z = Math.sin(t / 31 + k) * 0.015 }
    })
    if (monde.userData.rides) { monde.userData.rides.offset.x = (t * 0.0009) % 1; monde.userData.rides.offset.y = (t * 0.0004) % 1 }
    // tyroliennes : la poignée suit le héros pendant la glissade, puis remonte au départ
    s.tyroliennes.forEach((z, k) => {
      const c = dyn.câbles[k]; if (!c) return
      if (s.tyro === k) c.u = s.tyroU; else c.u = Math.max(0, c.u - 10)
      c.poignée.position.set(z.x0 + c.ux * c.u, -z.y0 + c.uy * c.u + 3, 0)
    })
    // cages : barreaux qui tombent et captif qui s'enfuit en sautant de joie
    s.cages.forEach((c, k) => {
      const md = dyn.cages[k]; if (!md) return
      md.g.position.set(c.x + c.w / 2, -(c.y + c.h), 0)
      const a = s.t - c.libéré
      if (c.vivant) { md.cadre.visible = true; md.captif.g.visible = true; animerGorille(md.captif, 'assis', t + k * 17) }
      else {
        if (!md.dir) md.dir = Math.sign(c.x + c.w / 2 - (s.x + P.w / 2)) || 1
        md.cadre.visible = a < 40; md.cadre.position.y = -a * a * 0.05; md.cadre.rotation.z = a * 0.03 * md.dir
        md.captif.g.visible = a < 300; md.captif.g.position.x = Math.max(0, a - 36) * 1.5 * md.dir; md.captif.g.rotation.y = md.dir > 0 ? -0.2 : Math.PI + 0.2
        animerGorille(md.captif, a < 36 ? 'joie' : 'marche', t, { vitesse: 1.7 })
      }
    })
    // personnages du film
    dyn.figs.forEach(F => {
      const f = F.f, px = s.x + P.w / 2, près = Math.abs(px - f.x) < f.rayon * 1.25, face = près ? (px >= f.x ? 1 : -1) : f.face
      const parle = !!s.conseil && s.conseil.qui === (NOMS[f.type] || '') && s.t - s.conseil.t0 < 330
      if (F.H) {
        const st = F.st; st.t = s.t; st.face = face; st.x = f.x; st.état = parle ? 'parle' : près && f.type === 'jane' ? 'salue' : 'debout'
        F.H.parle = parle ? 1 : 0; F.H.racine.position.set(f.x, -f.y, -10); F.H.racine.scale.setScalar(F.H.D.échelle); animerHéros3D(F.H, st, t)
      } else if (F.md) {
        F.md.g.position.set(f.x, -f.y, -10); F.md.g.rotation.y = face > 0 ? -0.35 : Math.PI + 0.35
        animerGorille(F.md, parle ? 'parle' : près ? 'salue' : 'repos', t + f.x * 0.37)
      } else if (F.éléphant) {
        F.éléphant.g.position.set(f.x, -f.y + 66, -10); F.éléphant.g.rotation.y = face > 0 ? -0.3 : Math.PI + 0.3; animerÉléphant(F.éléphant, t, { trompe: parle ? 0.4 : 0 })
      }
    })
    dyn.torches.forEach((m, k) => animerTorche(m, t, k * 3.1))
    // ennemis
    s.ennemis.forEach((e, i) => {
      const md = dyn.enn[i]; if (!md) return
      md.g.visible = e.vivant || e.mortT < 40
      md.g.position.set(e.x + e.w / 2, -(e.y + e.h) + (e.vivant ? 0 : e.mortT * 0.8), e.type === 'croco' || e.type === 'alligator' || e.type === 'oiseau' || e.type === 'aigle' || e.type === 'toucan' ? 0 : 6)
      if (e.type === 'oiseau' || e.type === 'aigle' || e.type === 'croco' || e.type === 'alligator' || e.type === 'toucan') md.g.position.y = -(e.y + e.h / 2) - 10
      md.g.rotation.set(0, e.dir > 0 ? -0.35 : Math.PI + 0.35, e.type === 'aigle' && e.état === 'pique' ? -0.6 : 0)
      md.g.scale.setScalar(e.vivant ? (e.étourdi > 0 && e.type !== 'panthère' ? 0.92 : 1) : Math.max(0.01, 1 - e.mortT / 40))
      animerAnimal(md, e, t)
    })
    // portes de l'arène
    while (dyn.portes.length < s.portes.length) { const p = s.portes[dyn.portes.length], m = new THREE.Mesh(new THREE.BoxGeometry(p.w, 900, 120), new THREE.MeshLambertMaterial({ map: tex.écorce })); m.position.set(p.x + p.w / 2, -450, 0); dyn.g.add(m); dyn.portes.push(m) }
    // cabane ouverte
    const ouverte = !s.boss || !s.boss.vivant
    monde.userData.cabane.userData.porte.material.color.setHex(ouverte ? 0xfff3b0 : 0x3a2410)
    // projectiles
    let il = 0
    projectiles.forEach((m, i) => { const p = s.proj[i]; m.visible = !!p && !p.lance; if (p && !p.lance) { m.position.set(p.x, -p.y, 0); m.material.color.setHex(FRUITS[p.niv || 0]); m.rotation.z += 0.3 } })
    for (const p of s.proj) if (p.lance && il < lancesM.length) { const g = lancesM[il++]; g.visible = true; g.position.set(p.x, -p.y, 0); g.rotation.y = p.vx < 0 ? Math.PI : 0 }
    for (; il < lancesM.length; il++) lancesM[il].visible = false
    projEM.forEach((m, i) => { const p = s.projE[i]; m.visible = !!p; if (p) { m.position.set(p.x, -p.y, 0); const b = p.type === 'balle'; m.material.color.setHex(b ? 0xffe08a : 0x6a4418); m.scale.set(b ? 1.4 : 1.2, b ? 0.4 : 1.2, b ? 0.4 : 1.2) } })
    // troupeau
    if (s.horde) dyn.gnous.forEach((md, k) => {
      const x = s.horde.x - k * 22 - (k % 3) * 8, y = solÀ({ ...s, y: -1e5, h: 0 }, x)
      md.g.position.set(x, -(isFinite(y) ? y : s.y + s.h), ((k % 3) - 1) * 40)
      md.g.rotation.y = 0.2
      md.pattes.forEach((p, j) => poser(p, Math.sin(t * 0.45 + k * 1.3 + j * Math.PI) * 0.7, 0.3))
    })
    // particules
    if (fx) fx.p.forEach((q, i) => {
      const sp = sprites[i]; sp.visible = q.vivant
      if (!q.vivant) return
      sp.material.map = q.star ? tex.étoile : tex.rond
      sp.material.color.set(q.c); sp.material.opacity = 1 - q.l / q.max
      const r = q.r * 2.4 * (1 - 0.4 * q.l / q.max); sp.scale.set(r, r, 1); sp.position.set(q.x, -q.y, 12); sp.material.rotation = q.rot || 0
    })
    // papillons qui voltigent autour de Tarzan, colombe qui traverse de temps en temps
    déco.forEach((g, i) => {
      const u = (t * 0.5 + i * 160) % 760
      g.position.set(cx + 380 - u, cy + 40 + Math.sin(t / 30 + i * 2) * 50 + (i - 2) * 22, 60 + i * 18)
      g.userData.ailes.forEach((a, j) => { a.rotation.y = (j ? 1 : -1) * (0.3 + Math.abs(Math.sin(t / 3 + i)) * 1.1) })
      g.visible = !NIVEAUX[s.niv].nage
    })
    const cyc = t % 900
    colombe.visible = cyc < 260 && !NIVEAUX[s.niv].nage
    if (colombe.visible) { colombe.position.set(cx + 420 - cyc * 3.4, cy + 120 + Math.sin(cyc / 20) * 10, -60); colombe.rotation.y = Math.PI; colombe.userData.ailes.forEach((p, j) => { p.rotation.x = (j ? 1 : -1) * Math.sin(t / 3) * 0.9 }) }
    renderer.render(scène, caméra)
  }

  function taille(l, h) { renderer.setSize(l, h, false); caméra.aspect = l / h; caméra.updateProjectionMatrix() }
  function détruire() {
    if (monde) vider(monde); if (dyn) vider(dyn.g)
    vider(tarzan.racine); for (const t of Object.values(tex)) t.dispose()
    renderer.dispose()
  }
  return { vue, scène, dessiner, taille, détruire, régler: o => { if (o.apparence !== undefined) apparence = o.apparence }, info: () => ({ ...renderer.info.render, géométries: renderer.info.memory.geometries, textures: renderer.info.memory.textures }) }
}
