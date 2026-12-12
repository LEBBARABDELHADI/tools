// Décor 3D d'un circuit de kart, aux couleurs franches des jeux de kart des années 1990 : route (sable, terre ou dalles de pierre),
// murs de roche irréguliers, tunnels avec voûte et stalactites, statues aux yeux de feu, torches, braseros, cristaux lumineux,
// palmiers, cactus, mer ou lave, tremplins, plaques turbo, boîtes « ? », fruits, portique de départ à 4 feux. Tout est dessiné par code.
import { THREE, texture, alea, mergeGeometries } from '../course/geo3d.js'
import { MUR } from './kart.js'

// ---------- lots de géométries fusionnées (un seul appel de dessin par matériau) ----------
function créerLots() {
  const lots = new Map()
  const prép = g => { const q = g.index ? g.toNonIndexed() : g; for (const n of Object.keys(q.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(n)) q.deleteAttribute(n); if (!q.attributes.uv) q.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(q.attributes.position.count * 2), 2)); return q }
  return {
    // ajoute une géométrie (déjà placée, ou placée par la matrice m) au lot du matériau ; couleur : couleur de sommets facultative
    ajouter(mat, g, m = null, couleur = null) {
      let q = prép(g.clone()); if (m) q.applyMatrix4(m)
      if (mat.vertexColors) { const c = new THREE.Color(couleur ?? 0xffffff), n = q.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b } q.setAttribute('color', new THREE.BufferAttribute(a, 3)) }
      else if (q.attributes.color) q.deleteAttribute('color')
      ;(lots.get(mat) || lots.set(mat, []).get(mat)).push(q)
    },
    construire(groupe, { ombres = false } = {}) {
      for (const [mat, géos] of lots) { const g = mergeGeometries(géos, false); if (!g) continue; const m = new THREE.Mesh(g, mat); m.receiveShadow = true; m.castShadow = ombres && !mat.transparent; groupe.add(m) }
    },
  }
}
const mat4 = (x, y, z, ry = 0, s = 1, rx = 0, rz = 0) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), typeof s === 'number' ? new THREE.Vector3(s, s, s) : s)

// ruban le long de la piste : pour chaque échantillon j, une rangée de points (décalage latéral d, hauteur y relative à la route)
function nappe(piste, rangée, { pasV = 12, de = 0, à = null, fermé = true } = {}) {
  const n = piste.n, fin = à ?? n, pos = [], uv = [], idx = []
  let nb = 0
  for (let i = de; i <= fin; i++) {
    const j = ((i % n) + n) % n, pts = rangée(j)
    nb = pts.length
    pts.forEach(([d, y], r) => { pos.push(piste.X[j] + piste.NX[j] * d, piste.Y[j] + y, piste.Z[j] + piste.NZ[j] * d); uv.push(r / (pts.length - 1), (i * piste.pas) / pasV) })
  }
  const lignes = fin - de
  for (let i = 0; i < lignes; i++) for (let r = 0; r < nb - 1; r++) { const a = i * nb + r, b = a + 1, c = a + nb, e = c + 1; idx.push(a, b, c, b, e, c) }
  void fermé
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals()
  return g
}

// ---------- textures ----------
function textureRoute(type, couleur) {
  return texture(256, 256, (g, l, h) => {
    const R = alea(2); g.fillStyle = couleur; g.fillRect(0, 0, l, h)
    if (type === 'dalles') {
      // dalles de pierre irrégulières, joints sombres, fissures
      const lignes = 6; let y = 0
      for (let r = 0; r < lignes; r++) {
        const hh = h / lignes; let x = -R() * 40
        while (x < l) { const w = 50 + R() * 60, v = 0.82 + R() * 0.3; g.fillStyle = `rgba(${v > 1 ? 255 : 0},${v > 1 ? 255 : 0},${v > 1 ? 255 : 0},${Math.abs(v - 1) * 0.5})`; g.fillRect(x + 2, y + 2, w - 4, hh - 4); g.strokeStyle = 'rgba(20,14,10,.55)'; g.lineWidth = 3; g.strokeRect(x + 1, y + 1, w - 2, hh - 2); x += w }
        y += hh
      }
      g.strokeStyle = 'rgba(20,14,10,.4)'; g.lineWidth = 1.5
      for (let i = 0; i < 14; i++) { g.beginPath(); let x = R() * l, yy = R() * h; g.moveTo(x, yy); for (let k = 0; k < 4; k++) { x += (R() - 0.5) * 30; yy += (R() - 0.5) * 30; g.lineTo(x, yy) } g.stroke() }
    } else {
      for (let i = 0; i < 2200; i++) { g.fillStyle = R() < 0.5 ? 'rgba(255,255,255,.08)' : 'rgba(0,0,0,.09)'; g.beginPath(); g.arc(R() * l, R() * h, 0.8 + R() * 2.4, 0, 6.3); g.fill() }
      if (type === 'sable') { g.strokeStyle = 'rgba(120,80,30,.12)'; g.lineWidth = 3; for (let y = 10; y < h; y += 22) { g.beginPath(); g.moveTo(0, y); for (let x = 0; x <= l; x += 16) g.lineTo(x, y + Math.sin(x * 0.05 + y) * 4); g.stroke() } }
      else { for (let i = 0; i < 90; i++) { g.fillStyle = R() < 0.5 ? 'rgba(70,40,20,.35)' : 'rgba(255,230,190,.25)'; g.beginPath(); g.ellipse(R() * l, R() * h, 2 + R() * 4, 1.5 + R() * 3, R() * 3, 0, 6.3); g.fill() } }
    }
    // traces de pneus sombres
    g.fillStyle = 'rgba(0,0,0,.07)'; for (const x of [0.3, 0.38, 0.62, 0.7]) g.fillRect(l * x, 0, l * 0.035, h)
  }, { répéter: true })
}
function textureRoche(couleurs, { blocs = false, braises = false } = {}) {
  return texture(128, 256, (g, l, h) => {
    const R = alea(8)
    if (blocs) {
      for (let y = 0, r = 0; y < h; y += 32, r++) for (let x = (r % 2) * -24; x < l; x += 48) { g.fillStyle = couleurs[(x / 48 + r) % 2 === 0 ? 0 : 1]; g.fillRect(x, y, 48, 32); g.strokeStyle = 'rgba(0,0,0,.45)'; g.lineWidth = 3; g.strokeRect(x + 1, y + 1, 46, 30) }
      for (let i = 0; i < 40; i++) { g.fillStyle = 'rgba(60,120,50,.35)'; g.beginPath(); g.ellipse(R() * l, R() * h, 6 + R() * 12, 3 + R() * 6, 0, 0, 6.3); g.fill() }
    } else {
      for (let y = 0, k = 0; y < h; k++) { const hh = 10 + R() * 26; g.fillStyle = couleurs[k % couleurs.length]; g.fillRect(0, y, l, hh + 1); y += hh }
      for (let i = 0; i < 260; i++) { g.fillStyle = R() < 0.5 ? 'rgba(0,0,0,.13)' : 'rgba(255,255,255,.08)'; g.fillRect(R() * l, R() * h, 4 + R() * 18, 1 + R() * 3) }
    }
    if (braises) { g.strokeStyle = 'rgba(255,120,20,.9)'; g.lineWidth = 2; for (let i = 0; i < 10; i++) { g.beginPath(); let x = R() * l, y = R() * h; g.moveTo(x, y); for (let k = 0; k < 5; k++) { x += (R() - 0.5) * 24; y += R() * 20; g.lineTo(x, y) } g.stroke() } }
  }, { répéter: true })
}

// halos lumineux (torches, cristaux, yeux de statues, boîtes) : un seul nuage de points additif qui scintille
function créerHalos(liste) {
  const n = liste.length, pos = new Float32Array(n * 3), col = new Float32Array(n * 3), taille = new Float32Array(n), phase = new Float32Array(n)
  liste.forEach((h, i) => { pos.set([h.x, h.y, h.z], i * 3); const c = new THREE.Color(h.couleur); col.set([c.r, c.g, c.b], i * 3); taille[i] = h.taille; phase[i] = h.scintille ? Math.random() * 6 : -1 })
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('couleur', new THREE.BufferAttribute(col, 3)); g.setAttribute('taille', new THREE.BufferAttribute(taille, 1)); g.setAttribute('phase', new THREE.BufferAttribute(phase, 1))
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { echelle: { value: 500 }, temps: { value: 0 } },
    vertexShader: 'attribute float taille; attribute float phase; attribute vec3 couleur; varying vec3 vC; uniform float echelle; uniform float temps; void main(){ float f = phase < 0.0 ? 1.0 : 0.85 + 0.15 * sin(temps * 9.0 + phase) + 0.08 * sin(temps * 23.0 + phase * 3.0); vC = couleur * f; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_PointSize = taille * f * echelle / max(1.0, -mv.z); gl_Position = projectionMatrix * mv; }',
    fragmentShader: 'varying vec3 vC; void main(){ float d = length(gl_PointCoord - 0.5) * 2.0; float a = pow(max(0.0, 1.0 - d), 2.2); if (a < 0.01) discard; gl_FragColor = vec4(vC * a, a); }',
  })
  const pts = new THREE.Points(g, m); pts.frustumCulled = false; pts.renderOrder = 4
  return { pts, m }
}

export function construireDécor(circuit, { qualité = 'moyenne', graine = 5 } = {}) {
  const { piste, def, boîtes, turbos, fruits, tremplins, tunnels } = circuit, D = def.déco, R = alea(graine), groupe = new THREE.Group(), jetables = []
  const mur = piste.mur ?? MUR, n = piste.n, lots = créerLots(), halos = [], animés = []
  const mat = o => { const m = new THREE.MeshStandardMaterial(o); jetables.push(m); return m }
  const tex = t => { jetables.push(t); return t }
  const caverne = D.type === 'temple' || D.type === 'lave', densité = qualité === 'basse' ? 0.55 : 1
  const hw = j => piste.LARG[((j % n) + n) % n]
  const point = (j, d, y = 0) => new THREE.Vector3(piste.X[j] + piste.NX[j] * d, piste.Y[j] + y, piste.Z[j] + piste.NZ[j] * d)
  const capVers = (j, sens) => Math.atan2(piste.NZ[j] * sens, -piste.NX[j] * sens)          // orientation (rotation y) d'un objet qui regarde la route depuis le côté « sens »
  const dansTunnel = j => tunnels.some(([a, b]) => j * piste.pas >= a && j * piste.pas <= b)

  // ---------- route, bordures, bas-côtés ----------
  const tRoute = tex(textureRoute(D.route, D.couleurRoute))
  const mRoute = mat({ map: tRoute, roughness: 0.92 })
  const route = new THREE.Mesh(nappe(piste, j => [[hw(j), 0.02], [0, 0.02], [-hw(j), 0.02]], { pasV: 14 }), mRoute); route.receiveShadow = true; groupe.add(route)
  const tBas = tex(texture(128, 128, (g, l, h) => {
    const R2 = alea(4), c = D.type === 'plage' ? '#e7cc93' : D.type === 'canyon' ? '#a8683a' : D.type === 'temple' ? '#3f6a32' : '#2a1610'; g.fillStyle = c; g.fillRect(0, 0, l, h)
    for (let i = 0; i < 700; i++) { g.fillStyle = R2() < 0.5 ? 'rgba(255,255,255,.08)' : 'rgba(0,0,0,.14)'; g.fillRect(R2() * l, R2() * h, 2 + R2() * 3, 2 + R2() * 4) }
    if (D.type === 'lave') { g.strokeStyle = 'rgba(255,110,20,.8)'; g.lineWidth = 2; for (let i = 0; i < 8; i++) { g.beginPath(); let x = R2() * l, y = R2() * h; g.moveTo(x, y); for (let k = 0; k < 4; k++) { x += (R2() - 0.5) * 30; y += (R2() - 0.5) * 30; g.lineTo(x, y) } g.stroke() } }
  }, { répéter: true }))
  const mBas = mat({ map: tBas, roughness: 1, emissive: D.type === 'lave' ? 0xff5a10 : 0x000000, emissiveMap: D.type === 'lave' ? tBas : null, emissiveIntensity: D.type === 'lave' ? 0.6 : 0 })
  for (const sens of [1, -1]) { const m = new THREE.Mesh(nappe(piste, j => [[sens * hw(j), 0.01], [sens * (hw(j) + mur + 0.4), 0.01]].sort((a, b) => b[0] - a[0]), { pasV: 10 }), mBas); m.receiveShadow = true; groupe.add(m) }
  // bordure de pierre ou planches au bord de la route
  const mBord = mat({ color: D.type === 'plage' ? 0xfff0d0 : D.type === 'canyon' ? 0xe8c8a0 : D.type === 'temple' ? 0x9fa890 : 0x6a4030, roughness: 0.8, side: THREE.DoubleSide })
  for (const sens of [1, -1]) groupe.add(new THREE.Mesh(nappe(piste, j => [[sens * (hw(j) + 0.55), 0.03], [sens * (hw(j) + 0.55), 0.16], [sens * hw(j), 0.16], [sens * hw(j), 0.03]], { pasV: 6 }), mBord))

  // ---------- murs de roche irréguliers ----------
  const hMur = D.hauteurMur ?? 6
  const tMur = tex(textureRoche(D.mur, { blocs: D.type === 'temple', braises: D.type === 'lave' }))
  const mMur = mat({ map: tMur, roughness: 0.95, side: THREE.DoubleSide, emissive: D.type === 'lave' ? 0xff4a0a : 0x000000, emissiveMap: D.type === 'lave' ? tMur : null, emissiveIntensity: D.type === 'lave' ? 0.5 : 0 })
  const bruit = (j, r, sens) => { const a = Math.sin(j * 0.37 + r * 1.7 + sens) * 0.6 + Math.sin(j * 0.11 + r * 0.6) * 0.8 + Math.sin(j * 1.3 + r) * 0.25; return a }
  for (const sens of [1, -1]) {
    const rangs = [-3, 0, hMur * 0.35, hMur * 0.7, hMur, hMur + 0.6]
    const g = nappe(piste, j => rangs.map((y, r) => [sens * (hw(j) + mur + (r === 0 ? 0 : Math.max(0, bruit(j, r, sens)) * (D.type === 'temple' ? 0.15 : 1.1)) + (r === rangs.length - 1 ? 1.2 : 0)), y]), { pasV: 16 })
    const m = new THREE.Mesh(g, mMur); m.receiveShadow = true; m.castShadow = true; groupe.add(m)
    // dessus du mur : végétation (plage, canyon, temple) ou roche
    if (D.type !== 'lave') { const g2 = nappe(piste, j => [[sens * (hw(j) + mur + 1.2), hMur + 0.6], [sens * (hw(j) + mur + (D.type === 'plage' ? 30 : 16)), hMur + (D.type === 'plage' ? -2.5 : 0.8)]].sort((a, b) => b[0] - a[0]), { pasV: 10 }); groupe.add(new THREE.Mesh(g2, mat({ color: D.type === 'plage' ? 0xf0d9a0 : D.sol, roughness: 1, side: THREE.DoubleSide }))) }
  }

  // ---------- tunnels : voûte, stalactites, entrées ----------
  if (tunnels.length) {
    const mVoûte = mat({ map: tMur, roughness: 1, side: THREE.DoubleSide, color: 0xbbbbbb, emissive: D.type === 'lave' ? 0xff4a0a : 0x000000, emissiveMap: D.type === 'lave' ? tMur : null, emissiveIntensity: D.type === 'lave' ? 0.35 : 0 })
    for (const [a, b] of tunnels) {
      const i0 = Math.floor(a / piste.pas), i1 = Math.ceil(b / piste.pas), arc = 9
      const g = nappe(piste, j => Array.from({ length: arc + 1 }, (_, r) => { const θ = (r / arc) * Math.PI, W = hw(j) + mur + 0.8; return [Math.cos(θ) * W, hMur + 0.3 + Math.sin(θ) * (4 + Math.sin(j * 0.5) * 0.6)] }), { de: i0, à: i1, pasV: 14 })
      const v = new THREE.Mesh(g, mVoûte); v.castShadow = true; v.receiveShadow = true; groupe.add(v)
      // stalactites et cristaux sous la voûte
      const mStal = mat({ color: D.mur[0] ? new THREE.Color(D.mur[0]).getHex() : 0x555555, roughness: 1 })
      for (let i = i0; i < i1; i += 2) {
        if (R() < 0.55) { const d = (R() - 0.5) * 2 * (hw(i) + mur - 1), haut = hMur + 3.6 - Math.abs(d) * 0.15, long = 1.2 + R() * 2.6; lots.ajouter(mStal, new THREE.ConeGeometry(0.35 + R() * 0.4, long, 6), mat4(point(i, d).x, point(i, d, haut - long / 2).y, point(i, d).z, R() * 6, 1, Math.PI)) }
      }
      // cadre de pierre aux deux entrées
      for (const j of [i0, i1 % n]) {
        const W = hw(j) + mur + 1.6, forme = new THREE.Shape(); forme.moveTo(-W - 2, -0.5); forme.lineTo(W + 2, -0.5); forme.lineTo(W + 2, hMur + 6.5); forme.lineTo(-W - 2, hMur + 6.5); forme.lineTo(-W - 2, -0.5)
        const trou = new THREE.Path(); trou.moveTo(-W + 0.8, 0); trou.lineTo(W - 0.8, 0); trou.lineTo(W - 0.8, hMur + 0.3); trou.absarc(0, hMur + 0.3, W - 0.8, 0, Math.PI, false); trou.lineTo(-W + 0.8, 0); forme.holes.push(trou)
        const cadre = new THREE.ExtrudeGeometry(forme, { depth: 2.2, bevelEnabled: false }); cadre.translate(0, 0, -1.1)
        { const uv = cadre.attributes.uv; for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) * 0.08, uv.getY(k) * 0.08) }
        const p = point(j, 0), m = mat4(p.x, p.y, p.z, piste.CAP[j] + Math.PI / 2); lots.ajouter(mMur, cadre, m)
      }
    }
  }

  // ---------- eau ou lave tout autour ----------
  let ymin = Infinity; for (let i = 0; i < n; i++) ymin = Math.min(ymin, piste.Y[i])
  if (D.lave) {
    const tLave = tex(texture(256, 256, (g, l, h) => { const R2 = alea(12); g.fillStyle = '#6a1000'; g.fillRect(0, 0, l, h); for (let i = 0; i < 160; i++) { const r = 6 + R2() * 26, x = R2() * l, y = R2() * h, gr = g.createRadialGradient(x, y, 1, x, y, r); gr.addColorStop(0, 'rgba(255,220,80,.95)'); gr.addColorStop(0.4, 'rgba(255,110,20,.8)'); gr.addColorStop(1, 'rgba(160,20,0,0)'); g.fillStyle = gr; for (const dx of [-l, 0, l]) for (const dy of [-h, 0, h]) { g.beginPath(); g.arc(x + dx, y + dy, r, 0, 6.3); g.fill() } } }, { répéter: true }))
    tLave.repeat.set(60, 60)
    const mLave = mat({ map: tLave, emissive: 0xffffff, emissiveMap: tLave, emissiveIntensity: 1.25, roughness: 0.6 })
    const lave = new THREE.Mesh(new THREE.PlaneGeometry(4000, 4000), mLave); lave.rotation.x = -Math.PI / 2; lave.position.y = ymin - 2.2; groupe.add(lave)
    animés.push(t => { tLave.offset.set(t * 0.004, t * 0.006) })
  } else {
    const eau = new THREE.Mesh(new THREE.CircleGeometry(4000, 48), mat({ color: D.eau, roughness: 0.15, metalness: 0.2 })); eau.rotation.x = -Math.PI / 2; eau.position.y = ymin - (D.type === 'plage' ? 3.2 : 14); groupe.add(eau)
  }
  // grottes : grande paroi lointaine qui ferme le paysage
  if (caverne) {
    let cx = 0, cz = 0; for (let i = 0; i < n; i++) { cx += piste.X[i]; cz += piste.Z[i] } cx /= n; cz /= n
    let r = 0; for (let i = 0; i < n; i++) r = Math.max(r, Math.hypot(piste.X[i] - cx, piste.Z[i] - cz))
    const tParoi = tex(tMur.clone()); tParoi.needsUpdate = true; tParoi.repeat.set(36, 3)
    const paroi = new THREE.Mesh(new THREE.CylinderGeometry(r + 120, r + 160, 200, 40, 4, true), mat({ map: tParoi, side: THREE.BackSide, roughness: 1, color: 0x777777, emissive: D.type === 'lave' ? 0xff3a00 : 0x0a3a30, emissiveMap: tParoi, emissiveIntensity: D.type === 'lave' ? 0.35 : 0.25 }))
    paroi.position.set(cx, ymin + 60, cz); groupe.add(paroi)
  }

  // ---------- décor le long de la piste ----------
  const mPierre = mat({ color: D.type === 'temple' ? 0x7f8a74 : 0x6a3a2a, roughness: 0.9, vertexColors: true })
  const mFeu = new THREE.MeshBasicMaterial({ color: 0xff9a2a, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false }); jetables.push(mFeu)
  const mCristal = mat({ color: D.type === 'lave' ? 0xff6a20 : 0x40ffa0, emissive: D.type === 'lave' ? 0xff4a10 : 0x20e080, emissiveIntensity: 1.4, roughness: 0.25, metalness: 0.1 })
  const mBois = mat({ color: 0x8a5a2e, roughness: 0.9, vertexColors: true }), mFeuille = mat({ color: 0xffffff, roughness: 0.8, side: THREE.DoubleSide, vertexColors: true })
  const torche = (p, cap, haut = 3.2) => {
    lots.ajouter(mBois, new THREE.CylinderGeometry(0.12, 0.16, haut, 6), mat4(p.x, p.y + haut / 2, p.z), 0x6a4020)
    lots.ajouter(mBois, new THREE.CylinderGeometry(0.32, 0.22, 0.45, 8), mat4(p.x, p.y + haut + 0.1, p.z), 0x4a3020)
    lots.ajouter(mFeu, new THREE.ConeGeometry(0.28, 0.9, 7), mat4(p.x, p.y + haut + 0.7, p.z))
    halos.push({ x: p.x, y: p.y + haut + 0.7, z: p.z, couleur: 0xff8a20, taille: 5.5, scintille: true })
    void cap
  }
  const brasero = p => {
    lots.ajouter(mPierre, new THREE.CylinderGeometry(1.1, 0.7, 1.0, 10), mat4(p.x, p.y + 1.4, p.z), 0x5a5048)
    lots.ajouter(mPierre, new THREE.CylinderGeometry(0.35, 0.45, 1.0, 8), mat4(p.x, p.y + 0.5, p.z), 0x4a4038)
    lots.ajouter(mFeu, new THREE.ConeGeometry(0.85, 2.0, 8), mat4(p.x, p.y + 2.8, p.z)); lots.ajouter(mFeu, new THREE.ConeGeometry(0.45, 1.3, 8), mat4(p.x, p.y + 2.5, p.z, 0.4))
    halos.push({ x: p.x, y: p.y + 2.6, z: p.z, couleur: 0xff7a1a, taille: 9, scintille: true })
  }
  const cristaux = (p, éch = 1) => {
    for (let i = 0; i < 4; i++) { const h = (1.5 + R() * 3) * éch; lots.ajouter(mCristal, new THREE.ConeGeometry((0.35 + R() * 0.3) * éch, h, 5), mat4(p.x + (R() - 0.5) * 1.6 * éch, p.y + h / 2, p.z + (R() - 0.5) * 1.6 * éch, R() * 6, 1, (R() - 0.5) * 0.6, (R() - 0.5) * 0.6)) }
    halos.push({ x: p.x, y: p.y + 1.6 * éch, z: p.z, couleur: D.type === 'lave' ? 0xff6a20 : 0x30ff90, taille: 7 * éch, scintille: false })
  }
  const statue = (p, rotY, éch) => {
    // grande tête de pierre aux yeux de feu (modèle original)
    const T = (g, x, y, z, c = 0x7a8270) => lots.ajouter(mPierre, g, new THREE.Matrix4().makeRotationY(rotY).multiply(new THREE.Matrix4().compose(new THREE.Vector3(x * éch, y * éch, z * éch), new THREE.Quaternion(), new THREE.Vector3(éch, éch, éch))).premultiply(new THREE.Matrix4().makeTranslation(p.x, p.y, p.z)), c)
    T(new THREE.BoxGeometry(2.8, 4.2, 3), 0, 2.1, 0); T(new THREE.BoxGeometry(3.2, 0.6, 3.3), 0, 3.0, 0, 0x6a7262); T(new THREE.BoxGeometry(0.9, 1.2, 0.8), 1.6, 2.0, 0, 0x6f7866)
    T(new THREE.BoxGeometry(0.4, 0.6, 2.2), 1.45, 0.9, 0, 0x2a2a24); T(new THREE.BoxGeometry(3.4, 0.5, 3.4), 0, 4.45, 0, 0x5a6250)
    for (const z of [-0.7, 0.7]) { lots.ajouter(mFeu, new THREE.BoxGeometry(0.2, 0.42, 0.6), new THREE.Matrix4().makeRotationY(rotY).multiply(new THREE.Matrix4().compose(new THREE.Vector3(1.42 * éch, 2.75 * éch, z * éch), new THREE.Quaternion(), new THREE.Vector3(éch, éch, éch))).premultiply(new THREE.Matrix4().makeTranslation(p.x, p.y, p.z))); const v = new THREE.Vector3(1.5 * éch, 2.75 * éch, z * éch).applyAxisAngle(new THREE.Vector3(0, 1, 0), rotY); halos.push({ x: p.x + v.x, y: p.y + v.y, z: p.z + v.z, couleur: 0xff6a10, taille: 3.5 * éch, scintille: true }) }
  }
  const palmier = (p, éch) => {
    const h = 7 * éch, pench = (R() - 0.5) * 0.4
    for (let k = 0; k < 6; k++) lots.ajouter(mBois, new THREE.CylinderGeometry(0.32 * éch, 0.42 * éch, h / 6, 7), mat4(p.x + Math.sin(pench) * k * h / 6, p.y + (k + 0.5) * h / 6, p.z, 0, 1, 0, -pench), k % 2 ? 0x9a6a3a : 0x7a502a)
    for (let i = 0; i < 7; i++) { const a = (i / 7) * Math.PI * 2 + R(), f = new THREE.PlaneGeometry(4.2 * éch, 1.0 * éch); f.translate(2.1 * éch, 0, 0); const m = new THREE.Matrix4().makeTranslation(p.x + Math.sin(pench) * h, p.y + h, p.z).multiply(new THREE.Matrix4().makeRotationY(a)).multiply(new THREE.Matrix4().makeRotationZ(-0.45)).multiply(new THREE.Matrix4().makeRotationX(Math.PI / 2)); lots.ajouter(mFeuille, f, m, i % 2 ? 0x3aa83a : 0x2a8a30) }
  }
  const cactus = (p, éch) => {
    lots.ajouter(mFeuille, new THREE.CylinderGeometry(0.6 * éch, 0.7 * éch, 6 * éch, 8), mat4(p.x, p.y + 3 * éch, p.z), 0x3f8a4a)
    for (const s of [-1, 1]) { lots.ajouter(mFeuille, new THREE.CylinderGeometry(0.38 * éch, 0.38 * éch, 1.3 * éch, 6), mat4(p.x + s * 0.9 * éch, p.y + 2.6 * éch, p.z, 0, 1, 0, Math.PI / 2), 0x3f8a4a); lots.ajouter(mFeuille, new THREE.CylinderGeometry(0.35 * éch, 0.38 * éch, 2.4 * éch, 6), mat4(p.x + s * 1.5 * éch, p.y + 3.6 * éch, p.z), 0x3f8a4a) }
  }
  const pilier = (p, éch, c) => { for (let k = 0; k < 3; k++) lots.ajouter(mPierre, new THREE.DodecahedronGeometry((2.2 - k * 0.5) * éch, 0), mat4(p.x, p.y + (1.6 + k * 2.6) * éch, p.z, R() * 6, new THREE.Vector3(1, 0.8, 1)), c) }
  const stalagmite = (p, éch) => lots.ajouter(mPierre, new THREE.ConeGeometry(1.2 * éch, 6 * éch, 7), mat4(p.x, p.y + 3 * éch, p.z, R() * 6), 0x4a2a20)
  const hutte = (p, rot) => { lots.ajouter(mBois, new THREE.BoxGeometry(4, 3, 4), mat4(p.x, p.y + 1.5, p.z, rot), 0xa8784a); lots.ajouter(mFeuille, new THREE.ConeGeometry(3.6, 2.6, 4), mat4(p.x, p.y + 4.3, p.z, rot + Math.PI / 4), 0xd8b060) }

  const pas = Math.round((qualité === 'basse' ? 26 : 16) / piste.pas)
  for (let j = 0; j < n; j += pas) {
    for (const sens of [1, -1]) {
      if (R() > 0.75 * densité + 0.15) continue
      const tun = dansTunnel(j), bord = point(j, sens * (hw(j) + mur - 0.35)), loin = point(j, sens * (hw(j) + mur + 4 + R() * 8), hMur + 0.6)
      if (D.type === 'temple') {
        if (tun || R() < 0.45) torche(bord, piste.CAP[j]); else if (R() < 0.55) cristaux(bord, 0.8)
        if (!tun && R() < 0.22) statue(point(j, sens * (hw(j) + mur + 4.5), hMur - 3), capVers(j, sens), 2.2)
      } else if (D.type === 'lave') {
        const tirage = R(); if (tirage < 0.5) brasero(bord); else if (tirage < 0.75) cristaux(bord, 0.9)
        if (R() < 0.6) stalagmite(point(j, sens * (hw(j) + mur + 3 + R() * 10), -2), 0.8 + R() * 1.4)
      } else if (D.type === 'plage') {
        if (R() < 0.7) palmier(loin, 0.9 + R() * 0.5); else if (R() < 0.3) hutte(loin, R() * 6)
        if (tun && R() < 0.6) torche(bord, 0)
      } else if (D.type === 'canyon') {
        if (R() < 0.45) cactus(loin, 0.8 + R() * 0.5); else if (R() < 0.6) pilier(loin, 0.9 + R() * 0.6, 0xb0603a)
        if (tun) torche(bord, 0)
      }
    }
  }

  // ---------- portique de départ (4 feux) et ligne de départ ----------
  const dam = tex(texture(128, 32, (g, l, h) => { for (let x = 0; x < l; x += 16) for (let y = 0; y < h; y += 16) { g.fillStyle = (x / 16 + y / 16) % 2 ? '#fff' : '#111'; g.fillRect(x, y, 16, 16) } }, { répéter: true }))
  const p0 = point(0, 0), hw0 = hw(0)
  const ligne = new THREE.Mesh(new THREE.PlaneGeometry(hw0 * 2, 3), mat({ map: dam })); ligne.rotation.x = -Math.PI / 2; ligne.rotation.z = piste.CAP[0]; ligne.position.set(p0.x, p0.y + 0.05, p0.z); groupe.add(ligne)
  const portique = new THREE.Group(), mPortique = mat({ color: D.type === 'lave' ? 0x5a2a1a : D.type === 'temple' ? 0x6a6a5a : 0x8a5a2e, roughness: 0.8 })
  for (const s of [1, -1]) { const m = new THREE.Mesh(new THREE.BoxGeometry(1.6, 10, 1.6), mPortique); m.position.set(0, 5, s * (hw0 + 2.2)); portique.add(m) }
  const poutre = new THREE.Mesh(new THREE.BoxGeometry(2.2, 2.6, (hw0 + 3) * 2), mPortique); poutre.position.y = 10.6; portique.add(poutre)
  const bandeau = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.7, (hw0 + 3) * 2), mat({ map: dam })); bandeau.position.y = 12.2; portique.add(bandeau)
  const feux = [0, 1, 2, 3].map(i => { const m = mat({ color: 0x2a0606, emissive: 0x000000, roughness: 0.3 }); const l = new THREE.Mesh(new THREE.SphereGeometry(1.0, 18, 14), m); l.position.set(-1.3, 10.6, (i - 1.5) * 2.6); portique.add(l); return m })
  portique.position.set(p0.x, p0.y, p0.z); portique.rotation.y = piste.CAP[0]; groupe.add(portique)

  // ---------- plaques turbo (chevrons verts animés) ----------
  const tChevron = tex(texture(64, 128, (g, l, h) => { g.fillStyle = '#0a2a10'; g.fillRect(0, 0, l, h); g.strokeStyle = '#4aff3a'; g.lineWidth = 12; g.lineCap = 'round'; for (const y of [20, 64, 108]) { g.beginPath(); g.moveTo(8, y + 18); g.lineTo(32, y - 6); g.lineTo(56, y + 18); g.stroke() } }, { répéter: true }))
  tChevron.repeat.set(1, 2)
  const mPlaque = mat({ map: tChevron, emissive: 0xffffff, emissiveMap: tChevron, emissiveIntensity: 0.65, roughness: 0.5 })
  for (const t of turbos) { const m = new THREE.Mesh(new THREE.PlaneGeometry(7.5, 5), mPlaque); m.rotation.x = -Math.PI / 2; m.rotation.z = t.cap - Math.PI / 2; m.position.set(t.x, t.y + 0.07, t.z); groupe.add(m); halos.push({ x: t.x, y: t.y + 0.6, z: t.z, couleur: 0x30ff40, taille: 7, scintille: false }) }
  animés.push(t => { tChevron.offset.y = -t * 1.6 })

  // ---------- tremplins ----------
  const tRampe = tex(texture(64, 64, (g, l, h) => { for (let y = -h; y < h * 2; y += 16) { g.fillStyle = (y / 16) % 2 ? '#ffd21a' : '#2a2a2a'; g.beginPath(); g.moveTo(0, y); g.lineTo(l, y + 24); g.lineTo(l, y + 40); g.lineTo(0, y + 16); g.fill() } }, { répéter: true }))
  const mRampe = mat({ map: tRampe, roughness: 0.6 })
  for (const r of tremplins) {
    const larg = r.larg, g = new THREE.BufferGeometry(), long = 7, hRampe = 1.3
    // coin : de s − 7 m (au niveau de la route) jusqu'au bord à s (1,3 m)
    const P = [[-long, 0, -larg / 2], [-long, 0, larg / 2], [0, hRampe, -larg / 2], [0, hRampe, larg / 2], [0, 0, -larg / 2], [0, 0, larg / 2]]
    g.setAttribute('position', new THREE.Float32BufferAttribute(P.flat(), 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, larg / 4, 0, 0, 2, larg / 4, 2, 0, 2, larg / 4, 2], 2)); g.setIndex([0, 2, 1, 1, 2, 3, 2, 4, 3, 3, 4, 5, 0, 4, 2, 1, 3, 5]); g.computeVertexNormals()
    const m = new THREE.Mesh(g, mRampe); m.position.set(r.x, r.y + 0.03, r.z); m.rotation.y = r.cap; m.castShadow = true; m.receiveShadow = true; groupe.add(m)
  }

  // ---------- boîtes « ? » et fruits (instanciés : un seul appel de dessin chacun) ----------
  const tBoîte = tex(texture(128, 128, (g, l, h) => { g.fillStyle = '#ff8a1f'; g.fillRect(0, 0, l, h); g.strokeStyle = '#8a3a00'; g.lineWidth = 10; g.strokeRect(5, 5, l - 10, h - 10); g.strokeStyle = 'rgba(255,220,150,.6)'; g.lineWidth = 4; g.strokeRect(14, 14, l - 28, h - 28); g.fillStyle = '#fff'; g.font = 'bold 86px "Arial Black", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 8; g.strokeStyle = '#8a3a00'; g.strokeText('?', l / 2, h / 2 + 6); g.fillText('?', l / 2, h / 2 + 6) }))
  const objBoîtes = new THREE.InstancedMesh(new THREE.BoxGeometry(2.4, 2.4, 2.4), mat({ map: tBoîte, emissive: 0xff7a10, emissiveMap: tBoîte, emissiveIntensity: 0.35, roughness: 0.5 }), boîtes.length); objBoîtes.castShadow = true; groupe.add(objBoîtes)
  for (const b of boîtes) halos.push({ x: b.x, y: b.y + 2.2, z: b.z, couleur: 0xff8a20, taille: 4.5, scintille: false })
  const gFruit = new THREE.SphereGeometry(0.55, 14, 10); gFruit.scale(1, 1.15, 0.9)
  { const c = new Float32Array(gFruit.attributes.position.count * 3), p = gFruit.attributes.position; for (let i = 0; i < p.count; i++) { const t = (p.getY(i) + 0.63) / 1.26, col = new THREE.Color(0xff3a1a).lerp(new THREE.Color(0xffd21a), 1 - t); c.set([col.r, col.g, col.b], i * 3) } gFruit.setAttribute('color', new THREE.BufferAttribute(c, 3)) }
  const objFruits = new THREE.InstancedMesh(gFruit, mat({ vertexColors: true, emissive: 0xff7a10, emissiveIntensity: 0.25, roughness: 0.35 }), fruits.length); groupe.add(objFruits)

  lots.construire(groupe, { ombres: qualité !== 'basse' })
  const h = créerHalos(halos); groupe.add(h.pts); jetables.push(h.m)
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), un = new THREE.Vector3(1, 1, 1), zéro = new THREE.Vector3(0, 0, 0)
  return {
    groupe,
    allumerFeux(nb, vert) { feux.forEach((m, i) => { const allumé = i < 3 ? i < nb && !vert : vert; m.color.setHex(i === 3 ? (allumé ? 0x30ff50 : 0x062a0a) : allumé ? 0xff2a1a : 0x2a0606); m.emissive.setHex(allumé ? (i === 3 ? 0x10cc30 : 0xff1a0a) : 0x000000) }) },
    animer(t, P, échelleHalos) {
      h.m.uniforms.temps.value = t; if (échelleHalos) h.m.uniforms.echelle.value = échelleHalos
      boîtes.forEach((b, i) => { const vis = P.boîtes[i].retour <= 0; e.set(0.3, t * 1.4 + i, 0.2); q.setFromEuler(e); v.set(b.x, b.y + 2.1 + Math.sin(t * 2.4 + i) * 0.25, b.z); m4.compose(v, q, vis ? un : zéro); objBoîtes.setMatrixAt(i, m4) }); objBoîtes.instanceMatrix.needsUpdate = true
      fruits.forEach((f, i) => { const vis = P.fruits[i].retour <= 0; e.set(0, t * 3 + i, 0); q.setFromEuler(e); v.set(f.x, f.y + 1.0 + Math.sin(t * 3 + i * 0.7) * 0.15, f.z); m4.compose(v, q, vis ? un : zéro); objFruits.setMatrixAt(i, m4) }); objFruits.instanceMatrix.needsUpdate = true
      for (const a of animés) a(t)
    },
    détruire() { groupe.traverse(o => { if (o.geometry) o.geometry.dispose() }); for (const m of jetables) m.dispose() },
  }
}
