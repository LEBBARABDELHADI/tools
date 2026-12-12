// Jeu de kart 3D : relie la simulation (partie.js) au rendu (décor, karts, objets, effets), gère la caméra basse de poursuite,
// la musique, les sons et l'état affiché par l'interface. Sans React.
import { THREE } from '../course/geo3d.js'
import { créerScène } from '../course/scene3d.js'
import { suivreCap } from '../course/camera.js'
import { créerCircuit } from './pistes.js'
import { PERSOS, PAS, persoPar, BOSS, FENÊTRE } from './kart.js'
import { créerPartie, avancerPartie, résultats } from './partie.js'
import { construireDécor } from './decor.js'
import { créerKart3D, animerKart3D } from './kart3d.js'
import { créerMusique, créerMusiquePerso } from './musique.js'
import { créerPilotePerso, portraitPerso } from './modele.js'
import { portraitsDe } from './persos3d.js'

export const NOMS_OBJETS = { fusée: 'Fusée', bombe: 'Bombe', tnt: 'Caisse TNT', fiole: 'Fiole', bouclier: 'Bouclier', turbo: 'Turbo', horloge: 'Horloge', masque: 'Masque', comète: 'Comète' }
const COULEUR_ÉTINCELLES = [0xffffff, 0x66ccff, 0xffa030, 0xff4ad0]

// particules (fumée, étincelles, explosions) : un seul nuage de points, taille et transparence par point, mélange normal ou additif
function créerParticules(scène, capacité, additif) {
  const pos = new Float32Array(capacité * 3), col = new Float32Array(capacité * 3), vit = new Float32Array(capacité * 3), âge = new Float32Array(capacité).fill(9), vie = new Float32Array(capacité).fill(1)
  const taille = new Float32Array(capacité), alpha = new Float32Array(capacité), croît = new Float32Array(capacité), grav = new Float32Array(capacité)
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('couleur', new THREE.BufferAttribute(col, 3)); g.setAttribute('taille', new THREE.BufferAttribute(taille, 1)); g.setAttribute('alpha', new THREE.BufferAttribute(alpha, 1))
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: additif ? THREE.AdditiveBlending : THREE.NormalBlending, uniforms: { echelle: { value: 500 } },
    vertexShader: 'attribute float taille; attribute float alpha; attribute vec3 couleur; varying float vA; varying vec3 vC; uniform float echelle; void main(){ vA = alpha; vC = couleur; vec4 mv = modelViewMatrix * vec4(position,1.0); gl_PointSize = taille * echelle / max(1.0, -mv.z); gl_Position = projectionMatrix * mv; }',
    fragmentShader: 'varying float vA; varying vec3 vC; void main(){ float d = length(gl_PointCoord - 0.5) * 2.0; float a = smoothstep(1.0, 0.25, d) * vA; if (a < 0.01) discard; gl_FragColor = vec4(vC, a); }',
  })
  const pts = new THREE.Points(g, m); pts.frustumCulled = false; pts.renderOrder = 5; scène.add(pts)
  let k = 0; const c = new THREE.Color()
  return {
    émettre(x, y, z, vx, vy, vz, hex, { durée = 0.6, t = 1, croissance = 1.5, gravité = 0, a = 0.8 } = {}) {
      const i = k; k = (k + 1) % capacité; pos.set([x, y, z], i * 3); vit.set([vx, vy, vz], i * 3); c.setHex(hex); col.set([c.r, c.g, c.b], i * 3); âge[i] = 0; vie[i] = durée; taille[i] = t; croît[i] = croissance; grav[i] = gravité; alpha[i] = a
    },
    maj(dt, échelle) {
      m.uniforms.echelle.value = échelle
      for (let i = 0; i < capacité; i++) {
        if (âge[i] >= vie[i]) { if (alpha[i] !== 0) alpha[i] = 0; continue }
        âge[i] += dt; const f = âge[i] / vie[i]
        vit[i * 3 + 1] -= grav[i] * dt; pos[i * 3] += vit[i * 3] * dt; pos[i * 3 + 1] += vit[i * 3 + 1] * dt; pos[i * 3 + 2] += vit[i * 3 + 2] * dt
        vit[i * 3] *= 0.96; vit[i * 3 + 2] *= 0.96; taille[i] += croît[i] * dt; alpha[i] = Math.max(0, (1 - f)) * Math.min(1, âge[i] * 12) * (additif ? 1 : 0.75)
      }
      g.attributes.position.needsUpdate = g.attributes.couleur.needsUpdate = g.attributes.taille.needsUpdate = g.attributes.alpha.needsUpdate = true
    },
    détruire() { scène.remove(pts); g.dispose(); m.dispose() },
  }
}

export function créerJeuKart(canvas, opts = {}) {
  const { circuitId = 'plage', persoId = 'zephyr', adversaires = 5, tours = 3, difficulté = 'normal', qualité = 'moyenne', graine = 1, son = null, auto = false, boss = false, objets = true, musique: avecMusique = true, musiquePerso = null, pilotePerso = null } = opts
  const circuit = créerCircuit(circuitId), D = circuit.def.déco
  const participants = [{ id: 'joueur', nom: 'Toi', humain: true, perso: persoId }]
  if (boss) participants.push({ id: 'boss', nom: BOSS.nom, perso: BOSS.id, boss: true })
  else { const autres = PERSOS.filter(p => p.id !== persoId); for (let i = 0; i < adversaires; i++) { const p = autres[i % autres.length]; participants.push({ id: 'ia' + i, nom: p.nom + (i >= autres.length ? ' II' : ''), perso: p.id }) } }
  const P = créerPartie({ circuit, participants, tours, difficulté, graine, objets, rangJoueur: boss ? 1 : Math.min(adversaires, Math.max(1, Math.floor(adversaires * 0.7))) })
  const joueur = P.joueur
  if (auto) { joueur.auto = true; joueur.ia = { off: 0, phase: 1, délai: 0, vitesse: 1, adresse: 0.8, prochainSaut: 0, piège: 99 } }
  const caverne = D.type === 'temple' || D.type === 'lave'
  const sc = créerScène(canvas, { qualité, soleil: D.ciel, ciel: !caverne, exposition: caverne ? 0.95 : 0.72 })
  sc.couleurHorizon.setHex(D.brume); sc.scène.fog.color.setHex(D.brume); sc.scène.fog.near = D.fog[0]; sc.scène.fog.far = D.fog[1]
  sc.hémi.color.setHex(D.lumière.hémi[0]); sc.hémi.groundColor.setHex(D.lumière.hémi[1]); sc.hémi.intensity = D.lumière.hémi[2]
  sc.soleil.color.setHex(D.lumière.soleil[0]); sc.soleil.intensity = D.lumière.soleil[1]; sc.scène.environmentIntensity = caverne ? 0.35 : 0.8
  const décor = construireDécor(circuit, { qualité }); sc.scène.add(décor.groupe)
  const karts3D = P.karts.map(k => { let pilote = null; if (k.humain && pilotePerso) { try { pilote = créerPilotePerso(pilotePerso.modèle, pilotePerso.réglages) } catch { pilote = null } } const o = créerKart3D(persoPar(k.perso.id), { pilote }); sc.scène.add(o.groupe); return { o, k } })
  const fumée = créerParticules(sc.scène, 420, false), feu = créerParticules(sc.scène, 520, true)
  const musique = son && avecMusique ? (musiquePerso ? créerMusiquePerso(son, musiquePerso) : créerMusique(son, { thème: boss ? 'boss' : circuitId })) : null
  const portraits = portraitsDe([...new Set(P.karts.map(k => k.perso.id))].map(persoPar))
  if (pilotePerso) { const image = portraitPerso(pilotePerso.modèle, pilotePerso.réglages); if (image) portraits[persoId] = image }     // les adversaires n'ont jamais le personnage du joueur
  const etat = { capVue: joueur.cap, posCam: new THREE.Vector3(), init: false, acc: 0, t: 0, messages: [], pause: false, ratio: sc.qualité.ratio, moyenne: 16.7, images: 0, orbite: 0, secousse: 0, fov: 72, dernierTour: false }
  const message = (texte, ton = 'info', durée = 1.6) => { etat.messages = etat.messages.filter(m => m.texte !== texte); etat.messages.push({ texte, ton, jusqu: etat.t + durée }) }
  const projMesh = new Map(), sphère = new THREE.SphereGeometry(1, 16, 12), boules = []
  const mats = { blanc: new THREE.MeshStandardMaterial({ color: 0xf2f2f2, roughness: 0.4 }), rouge: new THREE.MeshStandardMaterial({ color: 0xe02a2a, roughness: 0.4 }), noir: new THREE.MeshStandardMaterial({ color: 0x15151c, roughness: 0.3, metalness: 0.4 }), verre: new THREE.MeshStandardMaterial({ color: 0xe03a3a, roughness: 0.1, transparent: true, opacity: 0.85, emissive: 0x801010, emissiveIntensity: 0.6 }), verreVert: new THREE.MeshStandardMaterial({ color: 0x3ae04a, roughness: 0.1, transparent: true, opacity: 0.85, emissive: 0x108020, emissiveIntensity: 0.6 }), mèche: new THREE.MeshBasicMaterial({ color: 0xffc040 }), comète: new THREE.MeshBasicMaterial({ color: 0xfff2c0 }), halo: new THREE.MeshBasicMaterial({ color: 0xff8a20, transparent: true, opacity: 0.4, blending: THREE.AdditiveBlending, depthWrite: false }) }
  const caisseMats = { tnt: null, nitro: null }
  const mkProj = p => {
    const g = new THREE.Group()
    if (p.type === 'fusée') { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 2.2, 12), mats.blanc); c.rotation.z = Math.PI / 2; const n = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.8, 12), mats.rouge); n.rotation.z = -Math.PI / 2; n.position.x = 1.5; g.add(c, n); for (const s of [-1, 1]) { const a = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.05, 0.5), mats.rouge); a.position.set(-0.9, 0, s * 0.3); g.add(a) } }
    else if (p.type === 'comète') { const c = new THREE.Mesh(new THREE.SphereGeometry(0.8, 16, 12), mats.comète); const h = new THREE.Mesh(new THREE.SphereGeometry(1.5, 16, 12), mats.halo); g.add(c, h) }
    else if (p.type === 'bombe') { g.add(new THREE.Mesh(new THREE.SphereGeometry(0.9, 16, 12), mats.noir)); const m = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 6), mats.mèche); m.position.y = 1.0; g.add(m) }
    else if (p.type === 'fiole' || p.type === 'fiole-verte' || p.type === 'fiole-lancée') { const v = (p.type === 'fiole-verte' || p.vert) ? mats.verreVert : mats.verre; const b = new THREE.Mesh(new THREE.SphereGeometry(0.6, 14, 10), v); const col = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.25, 0.6, 10), v); col.position.y = 0.65; const bouchon = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.2, 8), mats.blanc); bouchon.position.y = 1.0; g.add(b, col, bouchon) }
    else { const o = karts3D[0].o; caisseMats.tnt = caisseMats.tnt || o.caisseTnt.material; const mat = p.type === 'nitro' ? (caisseMats.nitro || (caisseMats.nitro = new THREE.MeshStandardMaterial({ color: 0x2ab83a, emissive: 0x1a8a20, emissiveIntensity: 0.5, roughness: 0.6 }))) : caisseMats.tnt; g.add(new THREE.Mesh(new THREE.BoxGeometry(1.7, 1.7, 1.7), mat)) }
    sc.scène.add(g); return g
  }
  function boom(x, y, z, grosse) {
    const m = new THREE.Mesh(sphère, new THREE.MeshBasicMaterial({ color: 0xffb02a, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false })); m.position.set(x, y + 1, z); sc.scène.add(m); boules.push({ m, t: 0, rayon: grosse ? 7 : 4.5 })
    for (let i = 0; i < (grosse ? 40 : 26); i++) { const a = Math.random() * 6.3, v = 5 + Math.random() * 12; feu.émettre(x, y + 1, z, Math.cos(a) * v, 4 + Math.random() * 10, Math.sin(a) * v, i % 3 ? 0xffb02a : 0xff4a10, { durée: 0.8, t: 1.6, croissance: 2, gravité: 14 }) }
    for (let i = 0; i < 10; i++) fumée.émettre(x + (Math.random() - 0.5) * 3, y + 1, z + (Math.random() - 0.5) * 3, (Math.random() - 0.5) * 3, 2 + Math.random() * 2, (Math.random() - 0.5) * 3, 0x3a3a3a, { durée: 1.4, t: 3, croissance: 4 })
  }
  function traiter() {
    for (const e of P.événements.splice(0)) {
      const moi = e.id === 'joueur'
      if (e.type === 'feu') son?.bip(false)
      else if (e.type === 'départ') { son?.bip(true); décor.allumerFeux(0, true); musique?.démarrer() }
      else if (e.type === 'départ-parfait') message('DÉPART TURBO !', 'bien', 1.4)
      else if (e.type === 'moteur-noyé') message('MOTEUR NOYÉ…', 'mal', 1.4)
      else if (e.type === 'boîte' && moi) son?.passage()
      else if (/^turbo[123]$/.test(e.type) && moi) { son?.passage(); etat.secousse = 0.3 }
      else if (e.type === 'raté' && moi) son?.choc(0.15)
      else if (e.type === 'atterrissage-turbo' && moi) { son?.passage(); message('TURBO !', 'bien', 0.9) }
      else if (e.type === 'plaque' && moi) son?.passage()
      else if (e.type === 'fruit') son?.bip(true)
      else if (e.type === 'explosion') { const q = circuit.piste.projeter(e.x, e.z); boom(e.x, q.y, e.z, e.grosse); const d = Math.hypot(e.x - joueur.x, e.z - joueur.z); if (d < 70) { son?.choc(Math.max(0.3, 1 - d / 70)); etat.secousse = Math.max(etat.secousse, d < 15 ? 1 : 0.4) } }
      else if (e.type === 'éclaboussure') for (let i = 0; i < 14; i++) feu.émettre(e.x, joueur.y + 0.5, e.z, (Math.random() - 0.5) * 8, 3 + Math.random() * 5, (Math.random() - 0.5) * 8, e.vert ? 0x40ff60 : 0xff4040, { durée: 0.6, t: 1, gravité: 14 })
      else if (e.type === 'touché' && moi) { message('AÏE !', 'mal', 1); try { if (navigator.userActivation?.hasBeenActive !== false) navigator.vibrate?.(140) } catch { /* ignoré */ } }
      else if (e.type === 'tnt-posée' && moi) message('SAUTE POUR LA FAIRE TOMBER !', 'mal', 2.4)
      else if (e.type === 'tnt-éjectée') { const k = P.karts.find(q => q.id === e.id); if (k) { boom(k.x, k.y + 2, k.z, false) } if (moi) message('OUF !', 'bien', 1) }
      else if (e.type === 'horloge') { message(e.id === 'joueur' ? 'TOUT LE MONDE RALENTIT !' : 'HORLOGE : TU RALENTIS !', e.id === 'joueur' ? 'bien' : 'mal', 1.8); son?.bip(false) }
      else if (e.type === 'comète') { if (e.cible === 'joueur') message('COMÈTE EN APPROCHE !', 'mal', 2.2); else if (moi) message('COMÈTE LANCÉE SUR LE PREMIER !', 'bien', 1.8); son?.bip(false) }
      else if (e.type === 'bouclier' && moi) message('BOUCLIER BRISÉ', 'info', 1)
      else if (e.type === 'tour' && moi) { if (e.tour === tours) { message('DERNIER TOUR !', 'dernier', 2.6); etat.dernierTour = true; musique?.accélérer(1.12) } else message(`TOUR ${e.tour}`, 'bien', 1.4) }
      else if (e.type === 'arrivée' && moi) { message(joueur.position === 1 ? 'VICTOIRE !' : `${joueur.position}${joueur.position === 1 ? 'er' : 'e'} !`, 'dernier', 6); if (musique) musique.jingle(joueur.position <= 3 ? 'victoire' : 'défaite') }
      else if (e.type === 'replacé' && moi) message('REMIS EN PISTE', 'info', 1.4)
      else if (e.type === 'choc') son?.choc(e.force)
      else if (e.type === 'mur' && moi) son?.choc(0.25)
      else if (e.type === 'saut' && moi) son?.passage()
    }
  }
  function sync(dt) {
    for (const { o, k } of karts3D) animerKart3D(o, k, etat.t, { pente: Math.atan(circuit.piste.PENTE[k.p.i]) })
    const vus = new Set()
    for (const p of [...P.projectiles, ...P.pièges]) {
      vus.add(p); let m = projMesh.get(p); if (!m) { m = mkProj(p); projMesh.set(p, m) }
      m.position.set(p.x, p.y + (p.type === 'bombe' ? 0.9 : p.type === 'fusée' ? 1.0 : p.type === 'comète' ? 1.3 : p.type === 'tnt' || p.type === 'nitro' ? 0.85 : 0.6), p.z)
      if (p.type === 'fusée') { m.rotation.y = p.cap; feu.émettre(p.x - Math.cos(p.cap) * 1.4, p.y + 1, p.z + Math.sin(p.cap) * 1.4, 0, 1, 0, 0xffa040, { durée: 0.3, t: 1.2, croissance: 2 }); fumée.émettre(p.x, p.y + 1, p.z, 0, 0.6, 0, 0xcccccc, { durée: 0.8, t: 1.2, croissance: 3 }) }
      else if (p.type === 'comète') { m.scale.setScalar(1 + 0.12 * Math.sin(etat.t * 25)); for (let i = 0; i < 3; i++) feu.émettre(p.x + (Math.random() - 0.5), p.y + 1.3 + (Math.random() - 0.5), p.z + (Math.random() - 0.5), (Math.random() - 0.5) * 3, 1 + Math.random() * 2, (Math.random() - 0.5) * 3, i % 2 ? 0xfff2c0 : 0xff8a20, { durée: 0.5, t: 1.4, croissance: 1.5 }) }
      else if (p.type === 'bombe') { m.rotation.x += dt * 8; m.scale.setScalar(1 + 0.08 * Math.sin(etat.t * 20)) }
      else if (p.type === 'fiole-lancée') m.rotation.z += dt * 10
      else if (p.type === 'tnt' || p.type === 'nitro') m.rotation.y = Math.sin(etat.t * 2) * 0.2
    }
    for (const [p, m] of projMesh) if (!vus.has(p)) { sc.scène.remove(m); projMesh.delete(p) }
    for (let i = boules.length - 1; i >= 0; i--) { const b = boules[i]; b.t += dt; const f = b.t / 0.55; b.m.scale.setScalar(1 + f * b.rayon); b.m.material.opacity = Math.max(0, 0.9 * (1 - f)); if (f >= 1) { sc.scène.remove(b.m); b.m.material.dispose(); boules.splice(i, 1) } }
    // fumée de glissade (noire quand il faut taper le turbo), étincelles, flammes, poussière
    for (const { k } of karts3D) {
      if (Math.hypot(k.x - joueur.x, k.z - joueur.z) > 80) continue
      const co = Math.cos(k.cap), si = Math.sin(k.cap), arr = (lat, d = 1.3) => [k.x - co * d - si * lat, k.y - k.h + 0.3, k.z + si * d - co * lat]
      if (k.dérive && !k.enLair) {
        const fenêtre = k.jauge >= FENÊTRE[0] && k.jauge <= FENÊTRE[1], niv = Math.min(3, k.turbosGlissade)
        for (const lat of [-0.95, 0.95]) {
          const [x, y, z] = arr(lat); fumée.émettre(x, y, z, (Math.random() - 0.5) * 2 - co * 2, 1 + Math.random(), (Math.random() - 0.5) * 2 + si * 2, fenêtre ? 0x141414 : 0xf0f0f0, { durée: 0.6, t: 1.2, croissance: 3.5, a: fenêtre ? 0.9 : 0.6 })
          feu.émettre(x, y, z, (Math.random() - 0.5) * 6, 2 + Math.random() * 4, (Math.random() - 0.5) * 6, COULEUR_ÉTINCELLES[niv], { durée: 0.25, t: 0.5, croissance: 0, gravité: 20 })
        }
      }
      if (k.raté > 0) { const [x, y, z] = arr(0, 1.8); fumée.émettre(x, y + 0.7, z, -co * 2, 2, si * 2, 0x202020, { durée: 0.7, t: 1.5, croissance: 3 }) }
      if ((k.réserve > 0 || k.masque > 0) && Math.random() < 0.6) for (const lat of [-0.3, 0.3]) { const [x, y, z] = arr(lat, 2.0); feu.émettre(x, y + 0.9, z, -co * 9 + (Math.random() - 0.5) * 2, 0.5, si * 9 + (Math.random() - 0.5) * 2, k.puissance > 1.3 ? 0xff5a1a : 0xffa02a, { durée: 0.18, t: 0.7, croissance: 1.5, a: 0.7 }) }
      if (k.surface === 'bas-côté' && Math.abs(k.u) > 6 && !k.enLair) { const [x, y, z] = arr(0); fumée.émettre(x, y, z, (Math.random() - 0.5) * 3, 1.5, (Math.random() - 0.5) * 3, D.type === 'plage' ? 0xe8d0a0 : D.type === 'canyon' ? 0xb07040 : 0x5a5a50, { durée: 0.7, t: 1.4, croissance: 3 }) }
    }
    // braises qui montent de la lave
    if (D.lave && Math.random() < 0.6) feu.émettre(joueur.x + (Math.random() - 0.5) * 60, joueur.y - 2, joueur.z + (Math.random() - 0.5) * 60, 0, 3 + Math.random() * 3, 0, 0xff6a1a, { durée: 2.5, t: 0.5, croissance: 0 })
    const échelle = sc.surface.hauteur * sc.surface.ratio * 0.9
    fumée.maj(dt, échelle); feu.maj(dt, échelle); décor.animer(etat.t, P, échelle)
  }
  const dir = new THREE.Vector3(), cible = new THREE.Vector3()
  function caméra(dt) {
    const k = joueur, cam = sc.caméra, vit = Math.abs(k.u)
    const visée = vit > 4 ? Math.atan2(-k.vz, k.vx) : k.cap
    etat.capVue = suivreCap(etat.capVue, k.cap, visée, dt * (k.dérive ? 3.2 : 4.5))
    if (P.fini) { etat.orbite += dt * 0.4; const a = etat.orbite + 0.5; cam.position.set(k.x + Math.cos(a) * 8, k.y + 3, k.z + Math.sin(a) * 8); cam.lookAt(k.x, k.y + 1.2, k.z); cam.fov = 60; cam.updateProjectionMatrix(); return }
    // caméra basse et proche, derrière le kart (le kart occupe le bas de l'écran)
    const boost = k.réserve > 0 || k.masque > 0
    const dx = Math.cos(etat.capVue), dz = -Math.sin(etat.capVue), dist = 5.9 + Math.min(1.2, vit * 0.025) + (boost ? 0.6 : 0)
    const yRoute = k.y - k.h
    dir.set(k.x - dx * dist, yRoute + 2.45 + k.h * 0.6, k.z - dz * dist)
    if (!etat.init) { etat.posCam.copy(dir); etat.init = true } else etat.posCam.lerp(dir, 1 - Math.exp(-dt * 12))
    cam.position.copy(etat.posCam)
    if (etat.secousse > 0) { cam.position.x += (Math.random() - 0.5) * etat.secousse * 0.5; cam.position.y += (Math.random() - 0.5) * etat.secousse * 0.35; etat.secousse = Math.max(0, etat.secousse - dt * 2.2) }
    if (vit > 25) { const s = Math.min(1, (vit - 25) / 30) * 0.04 * (boost ? 2.5 : 1); cam.position.x += (Math.random() - 0.5) * s; cam.position.y += (Math.random() - 0.5) * s }
    cible.set(k.x + dx * 7, yRoute + 1.05 + k.h * 0.5, k.z + dz * 7); cam.lookAt(cible)
    const portrait = cam.aspect < 1, base = portrait ? 84 : 70
    const fov = base + Math.min(12, vit * 0.25) + (boost ? 9 : 0); etat.fov += (fov - etat.fov) * Math.min(1, dt * 5); cam.fov = etat.fov; cam.updateProjectionMatrix()
  }
  function sonMoteur() {
    const k = joueur, rap = Math.min(1, Math.abs(k.u) / Math.max(10, k.vitesseMaxEff)), boost = k.réserve > 0
    son?.maj({ rpm: 2600 + 6200 * rap + (boost ? 900 : 0) + (k.dérive ? 300 : 0), gaz: Math.abs(k.u) > 1 || P.phase === 'grille' ? 0.85 : 0.3, vitesse: Math.abs(k.u), dérapage: k.dérive ? 0.75 : 0, rugueux: k.surface === 'bas-côté' ? 0.8 : 0, cylindres: 2, actif: !etat.pause })
  }
  let dernierFeu = -1
  const jeu = {
    P, circuit, joueur, scène: sc, décor, état: etat, musique, portraits,
    image(dtMs, entrée) {
      const dt = Math.min(0.1, dtMs / 1000)
      if (!etat.pause) { etat.acc += dt; let n = 0, ent = entrée; while (etat.acc >= PAS && n < 6) { avancerPartie(P, ent, PAS); ent = { ...ent, objet: false, turbo: false }; etat.acc -= PAS; etat.t += PAS; n++ } if (n === 6) etat.acc = 0 }
      traiter(); if (P.phase === 'grille' && P.feux !== dernierFeu) { dernierFeu = P.feux; décor.allumerFeux(P.feux, false) }
      sync(dt); caméra(dt); sonMoteur(); sc.suivreOmbres(joueur.x, joueur.y, joueur.z)
      etat.messages = etat.messages.filter(m => m.jusqu > etat.t)
      etat.moyenne = etat.moyenne * 0.94 + Math.min(100, dtMs) * 0.06
      if (++etat.images % 40 === 0 && !etat.pause) { const max = sc.qualité.ratio; if (etat.moyenne > 22 && etat.ratio > 0.55) { etat.ratio = Math.max(0.55, etat.ratio * 0.85); sc.taille(sc.surface.largeur, sc.surface.hauteur, etat.ratio) } else if (etat.moyenne < 16.5 && etat.ratio < max) { etat.ratio = Math.min(max, etat.ratio * 1.1); sc.taille(sc.surface.largeur, sc.surface.hauteur, etat.ratio) } }
      sc.dessiner()
    },
    avancerSecondes(s, entrée = {}) { const n = Math.round(s / PAS); for (let i = 0; i < n; i++) { avancerPartie(P, entrée, PAS); etat.t += PAS } traiter(); etat.init = false; etat.capVue = joueur.cap },
    taille(l, h) { sc.taille(l, h, etat.ratio) },
    pause(v) { etat.pause = v; if (v) { son?.silence() } },
    automatique(v = true) { joueur.auto = !!v; joueur.ia = v ? { off: 0, phase: 1, délai: 0, vitesse: 1, adresse: 0.8, prochainSaut: 0, piège: 99 } : null },
    instantané() {
      const k = joueur, cl = P.classement, tour = Math.max(1, Math.min(tours, Math.floor(k.dist / P.L) + 1))
      return {
        phase: P.phase, feux: P.feux, position: k.position, total: cl.length, tour, tours, vitesse: Math.abs(k.u) * 3.6 * 1.25, vitesseMax: k.vitesseMaxEff * 3.6 * 1.25, objet: k.objet, roulette: k.roulette > 0, boosté: k.fruits >= 10, fruits: k.fruits,
        temps: P.phase === 'grille' ? 0 : P.tCourse, chrono: P.phase === 'grille' ? 0 : Math.max(0, P.tCourse - (k.débutTour ?? 0)), meilleur: Number.isFinite(k.meilleur) ? k.meilleur : null,
        jauge: k.dérive ? k.jauge : 0, glissade: k.dérive !== 0, turbosGlissade: k.turbosGlissade, réserve: k.réserve, puissance: k.puissance, tnt: k.tnt, secousses: k.secousses, masque: k.masque > 0, bouclier: k.bouclier > 0, ralenti: k.ralenti > 0, enLair: k.enLair,
        fini: P.fini, arrivé: k.arrivé, dernierTour: etat.dernierTour,
        classement: cl.map(q => ({ id: q.id, nom: q.nom, position: q.position, humain: q.humain, boss: q.boss, couleur: q.perso.kart, emoji: persoPar(q.perso.id).emoji, perso: q.perso.id })),
        messages: etat.messages.map(m => ({ texte: m.texte, ton: m.ton })),
        position2D: P.karts.map(q => ({ id: q.id, humain: q.humain, x: q.x, z: q.z, couleur: q.perso.kart, emoji: persoPar(q.perso.id).emoji })),
      }
    },
    résultats: () => résultats(P),
    détruire() { musique?.arrêter(); fumée.détruire(); feu.détruire(); décor.détruire(); for (const m of projMesh.values()) sc.scène.remove(m); for (const { o } of karts3D) o.groupe.traverse(x => { if (x.geometry) x.geometry.dispose() }); sc.détruire() },
  }
  décor.allumerFeux(0, false)
  jeu.taille(canvas.clientWidth || 800, canvas.clientHeight || 450); sync(0.016); caméra(0.016)
  return jeu
}
