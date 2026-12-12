// Personnages et accessoires 3D de « Tarzan » (tous originaux, construits par programme) :
// gorilles (Kala, Terk, captifs), éléphanteau Tantor, cages, câbles de tyrolienne, tentes, torches.
// Repère de chaque modèle : il regarde vers +x, le haut est +y, les pieds touchent y = 0 (sauf Tantor : y = 0 est le dessus de son dos).
import * as THREE from 'three'

const lambert = (c, o = {}) => new THREE.MeshLambertMaterial({ color: c, ...o })
const boule = (r, mat, sx = 1, sy = 1, sz = 1, seg = 10) => { const m = new THREE.Mesh(new THREE.SphereGeometry(r, seg + 2, seg), mat); m.scale.set(sx, sy, sz); return m }
const cyl = (r1, r2, h, mat, seg = 8) => new THREE.Mesh(new THREE.CylinderGeometry(r1, r2, h, seg), mat)
const placer = (o, x, y, z = 0) => { o.position.set(x, y, z); return o }
// membre articulé : pivot en haut, segment haut puis segment bas (vers −Y) ; rotation.z positive = vers l'avant
function membre(l1, l2, r, mat, bout = 1) {
  const haut = new THREE.Group(), s1 = cyl(r, r * 0.82, l1, mat); s1.position.y = -l1 / 2; haut.add(s1)
  const bas = new THREE.Group(); bas.position.y = -l1; haut.add(bas)
  const s2 = cyl(r * 0.82, r * 0.7, l2, mat); s2.position.y = -l2 / 2; bas.add(s2)
  const b = boule(r * bout, mat); b.position.y = -l2; bas.add(b)
  haut.add(boule(r * 1.05, mat))
  return { haut, bas }
}

// ---------- gorille ----------
export function modèleGorille({ pelage = 0x35302d, visage = 0x2e2522, ventre = 0x453d38, échelle = 1 } = {}) {
  const fur = lambert(pelage), peau = lambert(visage), clair = lambert(ventre), noir = lambert(0x120e0c)
  const g = new THREE.Group(), corps = new THREE.Group(); corps.position.y = 24; g.add(corps)
  const buste = new THREE.Group(); buste.position.set(0, 3, 0); corps.add(buste)
  buste.add(placer(boule(14, fur, 0.95, 1.2, 0.95), 0, 14))                      // torse
  buste.add(placer(boule(13, fur, 0.8, 0.7, 1.4), 2, 26))                        // épaules et bosse du dos
  buste.add(placer(boule(10, clair, 0.7, 1, 0.85), 5, 12))                      // ventre
  // tête : crâne, arcade sourcilière, museau clair, yeux enfoncés, oreilles
  const cou = new THREE.Group(); cou.position.set(5, 31, 0); buste.add(cou)
  cou.add(placer(boule(9.6, fur, 1, 1, 0.98), 3, 3))
  cou.add(placer(boule(6.2, fur, 0.75, 0.5, 1.35), 9.4, 6.6))                    // arcade sourcilière marquée
  cou.add(placer(boule(7, peau, 0.9, 0.9, 1.02), 10.5, 0.6))                     // face nue, sombre
  cou.add(placer(boule(3.6, peau, 0.7, 0.7, 1.3), 15.2, -0.2))                   // nez large et plat
  for (const z of [-1, 1]) {
    cou.add(placer(boule(1.15, noir), 12.2, 3.6, z * 3.7))
    cou.add(placer(boule(0.75, noir), 16.3, 0.9, z * 1.6))
    cou.add(placer(boule(2.4, peau, 0.4, 1, 0.8), 0.8, 2.6, z * 8.6))
  }
  cou.add(placer(boule(4, fur, 1, 0.8, 0.9), -3, 9.2))                          // crête
  const bouche = placer(new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.9, 6.2), noir), 14.9, -2.6); cou.add(bouche)
  // bras longs (appui sur les poings) et jambes courtes
  const bras = [1, -1].map(s => { const m = membre(16, 16, 4.6, fur, 1.4); m.haut.position.set(2, 26, s * 13.2); buste.add(m.haut); return m })
  const jambes = [1, -1].map(s => { const m = membre(11, 11, 5.4, fur, 1.2); m.haut.position.set(-1, -2, s * 8); corps.add(m.haut); return m })
  g.scale.setScalar(échelle)
  return { g, corps, buste, cou, bouche, bras, jambes, échelle, tailleDebout: 62 * échelle }
}

// modes : 'repos', 'marche', 'salue', 'poitrine', 'assis', 'joie', 'parle' ; t en images (60 par seconde)
export function animerGorille(m, mode, t, o = {}) {
  const { bras, jambes, buste, cou, corps } = m, r = Math.sin(t / 30), inc = 0.5
  const pose = { y: 24, lean: inc, tête: 0, bras: [[0, 0.25], [0, 0.25]], jambes: [[0.15, 0.2], [0.15, 0.2]], bouche: 0 }
  if (mode === 'marche') {
    const ph = t * 0.17 * (o.vitesse || 1), s = Math.sin(ph)
    pose.y = 24 + Math.abs(Math.cos(ph)) * 1.6; pose.lean = 0.6
    pose.bras = [[s * 0.7, 0.2], [-s * 0.7, 0.2]]; pose.jambes = [[-s * 0.55 + 0.1, 0.45 + Math.max(0, -s) * 0.4], [s * 0.55 + 0.1, 0.45 + Math.max(0, s) * 0.4]]
  } else if (mode === 'salue') {
    pose.lean = 0.3; pose.bras = [[0, 0.25], [2.6 + Math.sin(t / 5) * 0.3, 0.7 + Math.sin(t / 5) * 0.25]]
  } else if (mode === 'poitrine') {
    const k = Math.sin(t * 0.55)
    pose.lean = 0.2; pose.y = 25; pose.bras = [[1.15 + 0.3 * Math.max(0, k), 1.9], [1.15 + 0.3 * Math.max(0, -k), 1.9]]; pose.jambes = [[0.4, 0.8], [0.4, 0.8]]
  } else if (mode === 'assis') {
    pose.y = 12; pose.lean = 0.25; pose.bras = [[0.5 + r * 0.05, 0.9], [0.45 - r * 0.05, 0.9]]; pose.jambes = [[1.5, 1.35], [1.45, 1.3]]
  } else if (mode === 'joie') {
    const k = Math.abs(Math.sin(t * 0.2)); pose.y = 24 + k * 5; pose.lean = 0.15; pose.bras = [[2.7, 0.3], [2.5, 0.35]]
  } else { pose.bras = [[Math.sin(t / 40) * 0.06, 0.25], [-Math.sin(t / 40) * 0.06, 0.25]] }
  if (mode === 'parle' || o.parle) { pose.bouche = 0.5 + 0.5 * Math.sin(t * 0.5); pose.tête = Math.sin(t * 0.22) * 0.12 }
  corps.position.y = pose.y + r * 0.35
  buste.rotation.z = -pose.lean
  cou.rotation.z = pose.lean * 0.55 + pose.tête; cou.rotation.y = o.regard || 0
  bras.forEach((b, i) => { b.haut.rotation.z = pose.bras[i][0] + pose.lean; b.bas.rotation.z = pose.bras[i][1] })
  jambes.forEach((b, i) => { b.haut.rotation.z = pose.jambes[i][0]; b.bas.rotation.z = -pose.jambes[i][1] })
  m.bouche.scale.y = 1 + pose.bouche * 3
}

// ---------- éléphanteau (Tantor) ----------
export function modèleÉléphant({ peau = 0x8d9fb3, échelle = 1 } = {}) {
  const gris = lambert(peau), clair = lambert(0xb4c1cf), rose = lambert(0xd9a3a3), sombre = lambert(0x66758a), ivoire = lambert(0xf2ecd8), noir = lambert(0x14181e)
  const g = new THREE.Group(), corps = new THREE.Group(); g.add(corps)
  corps.add(placer(boule(24, gris, 1.6, 1, 1), 0, -24))                          // corps : le dessus du dos est à y = 0
  corps.add(placer(boule(17, gris, 1.1, 1, 1), -24, -23))                        // croupe
  corps.add(placer(boule(16, clair, 1.5, 0.6, 0.9), 2, -36))                     // ventre clair
  const tête = new THREE.Group(); tête.position.set(40, -24, 0); corps.add(tête)
  tête.add(placer(boule(19, gris, 1, 1.05, 0.95), 4, 3))
  tête.add(placer(boule(9, gris, 0.9, 1, 1), 18, 3))                             // front bombé
  const oreilles = [1, -1].map(s => {
    const o = new THREE.Group(); o.position.set(-2, 6, s * 14); tête.add(o)
    const ext = boule(17, gris, 0.22, 1.1, 1); ext.position.set(-5, -6, s * 7); o.add(ext)
    const int = boule(12.5, rose, 0.2, 1, 0.9); int.position.set(-4.5, -6, s * 8.6); o.add(int)
    return { o, s }
  })
  for (const z of [-1, 1]) {
    tête.add(placer(boule(2.1, noir), 19, 7, z * 11.5))                           // yeux
    tête.add(placer(boule(0.8, ivoire), 19.9, 7.7, z * 11.5))
    const d = new THREE.Mesh(new THREE.ConeGeometry(1.7, 8, 6), ivoire); d.position.set(23, -9, z * 8); d.rotation.z = -2.1; tête.add(d)   // petites défenses
  }
  // trompe : cinq segments articulés qui s'enroulent
  const trompe = []; let parent = tête
  for (let k = 0; k < 5; k++) {
    const seg = new THREE.Group(); seg.position.set(k === 0 ? 22 : 0, k === 0 ? -2 : -10, 0); parent.add(seg)
    const r = 6.2 - k * 0.85, tube = cyl(r, r - 0.8, 11, k % 2 ? gris : sombre, 8); tube.position.y = -5.5; seg.add(tube)
    const j = boule(r - 0.2, gris); seg.add(j)
    trompe.push(seg); parent = seg
  }
  // pattes (en partie sous l'eau) et queue
  const pattes = [[26, 13], [26, -13], [-26, 13], [-26, -13]].map(([x, z]) => { const m = membre(18, 16, 7.6, gris, 0.9); m.haut.position.set(x, -40, z); corps.add(m.haut); return m })
  const queue = new THREE.Group(); queue.position.set(-40, -18, 0); corps.add(queue)
  const q = cyl(1.4, 0.8, 18, sombre, 5); q.position.y = -9; queue.add(q)
  g.scale.setScalar(échelle)
  return { g, corps, tête, oreilles, trompe, pattes, queue }
}

// marche : jambes qui alternent ; trompe : 0 (au repos) → 1 (dressée, geste de catapulte) ; ph : phase de marche
export function animerÉléphant(m, t, { marche = false, trompe = 0 } = {}) {
  const ph = t * 0.12, s = Math.sin(ph), k = trompe
  m.corps.position.y = marche ? Math.abs(s) * 1.2 : Math.sin(t / 40) * 0.4
  m.pattes.forEach((p, i) => { const a = marche ? Math.sin(ph + (i === 0 || i === 3 ? 0 : Math.PI)) * 0.35 : 0; p.haut.rotation.z = a; p.bas.rotation.z = Math.max(0, -a) * 0.7 })
  m.tête.rotation.z = marche ? s * 0.04 - k * 0.5 : Math.sin(t / 55) * 0.03 - k * 0.5
  m.trompe.forEach((seg, i) => {
    const bas = 0.12 + i * 0.1 + Math.sin(t / 28 + i * 0.7) * 0.07        // enroulement discret au repos
    const haut = -0.35 - i * 0.62                                         // dressée vers le haut
    seg.rotation.z = (bas + (haut - bas) * k) * (i === 0 ? 0.6 : 1)
  })
  m.oreilles.forEach(({ o, s: sens }) => { o.rotation.y = sens * (0.25 + Math.sin(t / 14 + (sens > 0 ? 0 : 1.2)) * 0.22 + k * 0.7) })
  m.queue.rotation.z = Math.sin(t / 18) * 0.4
}

// ---------- cage de captif ----------
export function modèleCage(options = {}) {
  const g = new THREE.Group(), fer = lambert(0x3d3b38), bois = lambert(0x6b4a2a), cadre = new THREE.Group(); g.add(cadre)
  cadre.add(placer(new THREE.Mesh(new THREE.BoxGeometry(48, 5, 36), bois), 0, 2.5))
  cadre.add(placer(new THREE.Mesh(new THREE.BoxGeometry(48, 4, 36), bois), 0, 48))
  const barre = (x, z, h = 44) => cadre.add(placer(cyl(1.2, 1.2, h, fer, 6), x, 25, z))
  for (let k = 0; k < 8; k++) { const x = -21 + k * 6; barre(x, 17); barre(x, -17) }
  for (let k = 1; k < 4; k++) { const z = -17 + k * 8.5; barre(-23, z); barre(23, z) }
  for (const y of [14, 38]) for (const z of [17, -17]) cadre.add(placer(new THREE.Mesh(new THREE.BoxGeometry(48, 1.8, 1.8), fer), 0, y, z))
  const captif = modèleGorille({ échelle: 0.55, ...options }); captif.g.position.set(0, 5, 0); g.add(captif.g)
  return { g, cadre, captif }
}

// ---------- tyrolienne : câble, poteaux, poignée à galets ----------
export function modèleCâble(z, rond) {
  const g = new THREE.Group(), corde = lambert(0x3f4a22), bois = lambert(0x6b4a2a), métal = lambert(0xbfc4c8)
  const dx = z.x1 - z.x0, dy = -(z.y1 - z.y0), L = Math.hypot(dx, dy)
  const c = cyl(1.5, 1.5, L, corde, 6); c.position.set((z.x0 + z.x1) / 2, -(z.y0 + z.y1) / 2, -1); c.rotation.z = Math.atan2(-dx / L, dy / L); g.add(c)
  for (const [x, y, sens] of [[z.x0 - 6, z.y0, -1], [z.x1 + 6, z.y1, 1]]) {
    const p = cyl(4.2, 5.4, 96, bois, 8); p.position.set(x, -y - 22, -2); g.add(p)
    const t = placer(new THREE.Sprite(new THREE.SpriteMaterial({ map: rond, color: 0x5fae48, transparent: true, depthWrite: false })), x + sens * 4, -y + 30, -1); t.scale.set(46, 34, 1); g.add(t)
  }
  const poignée = new THREE.Group(); g.add(poignée)
  poignée.add(placer(new THREE.Mesh(new THREE.BoxGeometry(2, 9, 2), métal), 0, -2))
  poignée.add(placer(new THREE.Mesh(new THREE.BoxGeometry(2.4, 2.4, 14), lambert(0x8a5a2c)), 0, -7))
  for (const s of [-1, 1]) { const w = cyl(3, 3, 1.6, métal, 10); w.rotation.x = Math.PI / 2; w.position.set(s * 3.4, 3, 0); poignée.add(w) }
  return { g, poignée, z, ux: dx / L, uy: dy / L }
}

// ---------- tente élastique du camp de Jane ----------
export function modèleTente() {
  const g = new THREE.Group(), toile = lambert(0xf0e4c0), toile2 = lambert(0xd8c690), sombre = lambert(0x3a2a1a), corde = lambert(0x7a5a30)
  const toit = new THREE.Mesh(new THREE.ConeGeometry(25, 17, 4), toile); toit.rotation.y = Math.PI / 4; toit.position.y = 12; toit.scale.set(1, 1, 0.9); g.add(toit)
  const bas = new THREE.Mesh(new THREE.CylinderGeometry(25, 25, 6, 4), toile2); bas.rotation.y = Math.PI / 4; bas.position.y = 3; bas.scale.set(1, 1, 0.9); g.add(bas)
  const porte = new THREE.Mesh(new THREE.PlaneGeometry(10, 12), sombre); porte.position.set(0, 7, 16.6); g.add(porte)
  for (const x of [-26, 26]) { const p = cyl(0.8, 0.8, 16, corde, 5); p.position.set(x, 8, 4); p.rotation.z = x < 0 ? 0.6 : -0.6; g.add(p) }
  return g
}

// ---------- torche (nuit) ----------
export function modèleTorche(rond) {
  const g = new THREE.Group(), bois = lambert(0x5a3a1c)
  g.add(placer(cyl(1.6, 2.2, 52, bois, 6), 0, 26))
  g.add(placer(boule(3, lambert(0x2a1a0c)), 0, 53))
  const flamme = new THREE.Sprite(new THREE.SpriteMaterial({ map: rond, color: 0xffa030, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }))
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: rond, color: 0xff7a20, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }))
  flamme.position.y = 60; flamme.scale.set(16, 24, 1); halo.position.y = 60; halo.scale.set(110, 110, 1); g.add(halo); g.add(flamme)
  return { g, flamme, halo }
}
export function animerTorche(m, t, graine = 0) {
  const f = 0.85 + Math.sin(t * 0.31 + graine) * 0.1 + Math.sin(t * 0.77 + graine * 2) * 0.05
  m.flamme.scale.set(15 * f, 25 * f * (0.9 + Math.sin(t * 0.5 + graine) * 0.12), 1); m.flamme.position.x = Math.sin(t * 0.21 + graine) * 0.8
  m.halo.material.opacity = 0.28 + 0.12 * f; m.halo.scale.setScalar(100 + 18 * f)
}

