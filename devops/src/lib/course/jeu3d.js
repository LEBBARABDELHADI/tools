// Jeu de course 3D : relie la simulation (course.js) au rendu (scène, circuit, voitures), gère les caméras, la fumée des pneus, le son et l'état affiché.
// Aucune dépendance à React : le composant fournit un canvas, des réglages et des commandes, et lit `état()` pour afficher son interface.
import { THREE } from './geo3d.js'
import { créerPiste, ligneDeCourse } from './piste.js'
import { VOITURES, voiturePar, PAS_PHYSIQUE } from './voiture.js'
import { créerCourse, avancerCourse, résultats } from './course.js'
import { créerPilote, NIVEAUX_IA } from './ia.js'
import { créerScène } from './scene3d.js'
import { suivreCap } from './camera.js'
import { construireCircuit } from './circuit3d.js'
import { créerVoiture3D, animerVoiture3D, COULEURS } from './voitures3d.js'

const NOMS = ['Léa', 'Marco', 'Inès', 'Hugo', 'Sofia', 'Noah', 'Camille', 'Yanis', 'Jade', 'Théo']
export const CAMÉRAS = ['Poursuite', 'Lointaine', 'Capot', 'Pare-chocs']
const borner = (x, a, b) => (x < a ? a : x > b ? b : x)

// Fumée et poussière des pneus : un seul nuage de points avec un shader léger (taille et transparence par point)
function créerFumée(scène, capacité = 220) {
  const pos = new Float32Array(capacité * 3), taille = new Float32Array(capacité), alpha = new Float32Array(capacité), col = new Float32Array(capacité * 3)
  const vit = new Float32Array(capacité * 3), âge = new Float32Array(capacité).fill(99), vie = new Float32Array(capacité).fill(1)
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('taille', new THREE.BufferAttribute(taille, 1)); g.setAttribute('alpha', new THREE.BufferAttribute(alpha, 1)); g.setAttribute('couleur', new THREE.BufferAttribute(col, 3))
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { echelle: { value: 600 } },
    vertexShader: 'attribute float taille; attribute float alpha; attribute vec3 couleur; varying float vA; varying vec3 vC; uniform float echelle; void main(){ vA = alpha; vC = couleur; vec4 mv = modelViewMatrix * vec4(position,1.0); gl_PointSize = taille * echelle / max(1.0, -mv.z); gl_Position = projectionMatrix * mv; }',
    fragmentShader: 'varying float vA; varying vec3 vC; void main(){ float d = length(gl_PointCoord - 0.5) * 2.0; float a = smoothstep(1.0, 0.2, d) * vA; if (a < 0.01) discard; gl_FragColor = vec4(vC, a); }',
  })
  const points = new THREE.Points(g, m); points.frustumCulled = false; points.renderOrder = 3; scène.add(points)
  let k = 0
  return {
    émettre(x, y, z, vx, vy, vz, couleur, tailleInit, durée = 1.1) {
      const i = k; k = (k + 1) % capacité
      pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z; vit[i * 3] = vx; vit[i * 3 + 1] = vy; vit[i * 3 + 2] = vz
      col[i * 3] = couleur[0]; col[i * 3 + 1] = couleur[1]; col[i * 3 + 2] = couleur[2]; taille[i] = tailleInit; âge[i] = 0; vie[i] = durée
    },
    maj(dt) {
      for (let i = 0; i < capacité; i++) {
        if (âge[i] >= vie[i]) { alpha[i] = 0; continue }
        âge[i] += dt; const f = âge[i] / vie[i]
        pos[i * 3] += vit[i * 3] * dt; pos[i * 3 + 1] += vit[i * 3 + 1] * dt; pos[i * 3 + 2] += vit[i * 3 + 2] * dt
        vit[i * 3] *= 0.97; vit[i * 3 + 2] *= 0.97; alpha[i] = 0.5 * (1 - f) * Math.min(1, âge[i] * 8); taille[i] += dt * 3.2
      }
      g.attributes.position.needsUpdate = g.attributes.alpha.needsUpdate = g.attributes.taille.needsUpdate = g.attributes.couleur.needsUpdate = true
    },
    échelle(v) { m.uniforms.echelle.value = v },
    détruire() { scène.remove(points); g.dispose(); m.dispose() },
  }
}

// Traces de pneus : bandes noires posées sur la route derrière les roues arrière qui dérapent, qui patinent ou qui se bloquent (anneau de 900 morceaux)
function créerTraces(scène, capacité = 900) {
  const pos = new Float32Array(capacité * 12), idx = new Uint16Array(capacité * 6)
  for (let i = 0; i < capacité; i++) { const v = i * 4; idx.set([v, v + 1, v + 2, v + 1, v + 3, v + 2], i * 6) }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setIndex(new THREE.BufferAttribute(idx, 1)); g.setDrawRange(0, 0)
  const m = new THREE.MeshBasicMaterial({ color: 0x050506, transparent: true, opacity: 0.5, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 })
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 2; scène.add(mesh)
  let k = 0, plein = false; const dernier = new Map()
  return {
    // p : point de la roue au sol {x,y,z} ; actif : la roue laisse une trace
    ajouter(id, p, actif, demi = 0.12) {
      const d = dernier.get(id)
      if (!actif) { dernier.delete(id); return }
      if (d) {
        const dx = p.x - d.x, dz = p.z - d.z, l = Math.hypot(dx, dz)
        if (l < 0.35) return
        if (l < 4) {
          const nx = -dz / l * demi, nz = dx / l * demi, o = k * 12
          pos.set([d.x - d.nx, d.y, d.z - d.nz, d.x + d.nx, d.y, d.z + d.nz, p.x - nx, p.y, p.z - nz, p.x + nx, p.y, p.z + nz], o)
          k = (k + 1) % capacité; if (k === 0) plein = true
          g.setDrawRange(0, (plein ? capacité : k) * 6); g.attributes.position.needsUpdate = true
          dernier.set(id, { x: p.x, y: p.y, z: p.z, nx, nz }); return
        }
      }
      const l = d ? Math.hypot(p.x - d.x, p.z - d.z) || 1 : 1
      dernier.set(id, { x: p.x, y: p.y, z: p.z, nx: d ? -(p.z - d.z) / l * demi : 0, nz: d ? (p.x - d.x) / l * demi : 0 })
    },
    détruire() { scène.remove(mesh); g.dispose(); m.dispose() },
  }
}

export function créerJeu(canvas, opts = {}) {
  const { voitureId = 'aster', couleur = COULEURS[0].hex, adversaires = 5, tours = 3, difficulté = 'normal', qualité = 'moyenne', aides = { abs: true, antipatinage: true, stabilité: true }, graine = 1, auto = false, son = null, rangJoueur = null, caméra: caméraInit = 0 } = opts
  const piste = créerPiste(), ligne = ligneDeCourse(piste)
  const specJoueur = voiturePar(voitureId)
  // participants : le joueur et des adversaires aux voitures et couleurs variées
  const participants = [{ id: 'joueur', nom: 'Toi', humain: true, spec: specJoueur, couleur }]
  const couleursLibres = COULEURS.filter(c => c.hex !== couleur)
  for (let i = 0; i < adversaires; i++) participants.push({ id: `ia${i}`, nom: NOMS[i % NOMS.length], spec: VOITURES[(VOITURES.indexOf(specJoueur) + 1 + i) % VOITURES.length], couleur: couleursLibres[i % couleursLibres.length].hex })
  const course = créerCourse({ piste, ligne, participants, tours, difficulté, aides, graine, rangJoueur: rangJoueur ?? Math.min(adversaires, Math.max(1, Math.floor(adversaires * 0.75))) })
  const joueur = course.joueur
  if (auto) { joueur.auto = true; joueur.pilote = créerPilote(piste, ligne, joueur.spec, { niveau: NIVEAUX_IA.difficile, graine: 5 }) }

  const sc = créerScène(canvas, { qualité }), circuit = construireCircuit(piste, { qualité, graine: 7 })
  sc.scène.add(circuit.groupe)
  const voitures3D = course.pilotes.map(q => { const v = créerVoiture3D(q.spec, { couleur: q.couleur, détail: q.humain ? 'haut' : 'bas', plaqueTexte: q.humain ? 'TOI-024' : 'IA-' + (10 + q.rang0) }); sc.scène.add(v.groupe); return { v, q, pitch: 0, roll: 0 } })
  const fumée = créerFumée(sc.scène), traces = créerTraces(sc.scène)

  const état = {
    caméra: borner(caméraInit, 0, CAMÉRAS.length - 1), messages: [], capVue: joueur.voiture.cap, posCam: new THREE.Vector3(), initCam: false, orbite: 0, rapportPrécédent: 1,
    acc: 0, temps: 0, impactCaméra: 0, tFumée: 0, ratio: sc.qualité.ratio, moyenne: 16.7, images: 0, pause: false,
  }
  const message = (texte, ton = 'info', durée = 2.4) => { état.messages = état.messages.filter(m => m.texte !== texte); état.messages.push({ texte, ton, jusqu: état.temps + durée }) }
  const j3 = voitures3D.find(x => x.q === joueur)

  // ---------- synchronisation de la 3D avec la simulation ----------
  function synchroniser(dt) {
    for (const o of voitures3D) {
      const c = o.q.voiture, ctx = o.q.ctx
      const tp = Math.atan(ctx.penteAvant), tr = Math.atan(ctx.penteGauche), k = Math.min(1, 12 * dt)
      o.pitch += (tp - o.pitch) * k; o.roll += (tr - o.roll) * k
      animerVoiture3D(o.v, { x: c.x, y: c.y, z: c.z, cap: c.cap, pentePitch: o.pitch, penteRoll: o.roll, tangage: c.tangage, roulis: c.roulis, braquage: c.braquage, rotAV: c.rotAV, rotAR: c.rotAR, frein: c.frein })
    }
  }
  function laisserTraces() {
    for (const o of voitures3D) {
      const c = o.q.voiture, s = c.spec, ctx = o.q.ctx
      if (Math.abs(c.u) < 5 || c.surface === 'herbe' || c.surface === 'gravier') { traces.ajouter(o.q.id + 'g', null, false); traces.ajouter(o.q.id + 'd', null, false); continue }
      if (o.q !== joueur && Math.hypot(c.x - joueur.voiture.x, c.z - joueur.voiture.z) > 120) continue
      const actif = c.dérapage > 0.45 || c.patinage || c.blocage, b = s.empattement * s.répAvant, co = Math.cos(c.cap), si = Math.sin(c.cap)
      for (const lat of [-1, 1]) {
        const x = c.x - co * b + (-si) * lat * s.voie / 2, z = c.z + si * b + (-co) * lat * s.voie / 2
        const y = c.y - ctx.penteAvant * b + ctx.penteGauche * lat * s.voie / 2 + 0.045
        traces.ajouter(o.q.id + (lat < 0 ? 'g' : 'd'), { x, y, z }, actif)
      }
    }
  }
  function émettreFumée(dt) {
    état.tFumée += dt; if (état.tFumée < 0.045) return; état.tFumée = 0
    for (const o of voitures3D) {
      const c = o.q.voiture, s = c.spec; if (Math.abs(c.u) < 4) continue
      const poussière = c.surface === 'herbe' || c.surface === 'gravier'
      if (!(c.dérapage > 0.4 || c.patinage || c.blocage || (poussière && Math.abs(c.u) > 6))) continue
      if (o.q !== joueur && Math.hypot(c.x - joueur.voiture.x, c.z - joueur.voiture.z) > 90) continue
      const b = s.empattement * s.répAvant, co = Math.cos(c.cap), si = Math.sin(c.cap)
      for (const lat of [-1, 1]) {
        const x = c.x - co * b + (-si) * lat * s.voie / 2, z = c.z + si * b + (-co) * lat * s.voie / 2
        const col = poussière ? [0.58, 0.5, 0.36] : [0.86, 0.86, 0.88]
        fumée.émettre(x, c.y + 0.15, z, (Math.random() - 0.5) * 1.2 - co * c.u * 0.05, 0.7 + Math.random() * 0.8, (Math.random() - 0.5) * 1.2 + si * c.u * 0.05, col, poussière ? 1.6 : 1.3, poussière ? 1.3 : 1.0)
      }
    }
  }

  // ---------- caméras ----------
  const v3 = new THREE.Vector3(), cible = new THREE.Vector3(), haut = new THREE.Vector3(0, 1, 0)
  function placerCaméra(dt) {
    const c = joueur.voiture, cam = sc.caméra, vit = Math.abs(c.u)
    const wx = c.u * Math.cos(c.cap) - c.v * Math.sin(c.cap), wz = -c.u * Math.sin(c.cap) - c.v * Math.cos(c.cap)
    const capVitesse = vit > 6 ? Math.atan2(-wz, wx) : c.cap
    const visée = c.u >= -1 ? capVitesse : c.cap
    état.capVue = suivreCap(état.capVue, c.cap, visée, dt * 5.5)
    if (course.fini) { état.orbite += dt * 0.35; const a = état.orbite + 0.6, d = 8.5; cam.position.set(c.x + Math.cos(a) * d, c.y + 2.8, c.z + Math.sin(a) * d); cam.lookAt(c.x, c.y + 0.8, c.z); cam.fov = 55; cam.updateProjectionMatrix(); return }
    const mode = état.caméra
    if (mode >= 2) {                                                                   // vues embarquées : fixées à la voiture
      const g = j3.v.groupe; g.updateMatrixWorld(true)
      const local = mode === 2 ? new THREE.Vector3(c.spec.empattement * (1 - c.spec.répAvant) - 0.1, c.spec.hauteur * 0.86, -0.0) : new THREE.Vector3(c.spec.empattement * (1 - c.spec.répAvant) + c.spec.longueur * 0.5 - 0.8, 0.42, 0)
      cam.position.copy(g.localToWorld(local.clone())); cam.lookAt(g.localToWorld(new THREE.Vector3(local.x + 12, local.y - (mode === 2 ? 0.2 : 0.1), 0)))
      cam.fov = 72 + Math.min(10, vit * 0.08); cam.updateProjectionMatrix(); return
    }
    const loin = mode === 1, dist = (loin ? 9.5 : 5.9) + Math.min(1.6, vit * 0.012), hauteur = loin ? 3.8 : 2.0
    const dx = Math.cos(état.capVue), dz = -Math.sin(état.capVue)
    v3.set(c.x - dx * dist, c.y + hauteur, c.z - dz * dist)
    if (!état.initCam) { état.posCam.copy(v3); état.initCam = true } else état.posCam.lerp(v3, 1 - Math.exp(-dt * (vit > 3 ? 9 : 14)))
    cam.position.copy(état.posCam)
    if (état.impactCaméra > 0) { cam.position.x += (Math.random() - 0.5) * état.impactCaméra * 0.25; cam.position.y += (Math.random() - 0.5) * état.impactCaméra * 0.18; état.impactCaméra = Math.max(0, état.impactCaméra - dt * 2.5) }
    const tremble = (c.surface === 'herbe' || c.surface === 'gravier') ? Math.min(1, vit / 30) * 0.05 : 0
    if (tremble) { cam.position.y += (Math.random() - 0.5) * tremble; cam.position.x += (Math.random() - 0.5) * tremble }
    if (vit > 25) { const v = Math.min(1, (vit - 25) / 60) * 0.035; cam.position.x += (Math.random() - 0.5) * v; cam.position.y += (Math.random() - 0.5) * v }
    cible.set(c.x + dx * (loin ? 8 : 5.5 + vit * 0.04), c.y + (loin ? 1.2 : 1.0), c.z + dz * (loin ? 8 : 5.5 + vit * 0.04)); cam.lookAt(cible)
    cam.fov = (loin ? 56 : 62) + Math.min(16, vit * 0.14); cam.updateProjectionMatrix()
    void haut
  }

  // ---------- événements de course : sons et messages ----------
  function traiterÉvénements() {
    for (const e of course.événements.splice(0)) {
      if (e.type === 'feu') son?.bip(false)
      else if (e.type === 'départ') { son?.bip(true); message('PARTEZ !', 'bien', 1.6) }
      else if (e.type === 'impact' && (e.id === joueur.id || e.avec === joueur.id)) { son?.choc(e.force); if (e.force > 0.25) état.impactCaméra = Math.min(1.5, e.force * 2.2); try { if (navigator.userActivation?.hasBeenActive !== false) navigator.vibrate?.(Math.round(20 + e.force * 80)) } catch { /* ignoré */ } }
      else if (e.type === 'tour' && e.id === joueur.id) { message(e.meilleur && e.tour > 1 ? 'MEILLEUR TOUR !' : `Tour ${e.tour} terminé`, e.meilleur ? 'bien' : 'info', 2.6) }
      else if (e.type === 'arrivée' && e.id === joueur.id) message(joueur.position === 1 ? 'VICTOIRE !' : `${joueur.position}ᵉ place`, 'bien', 6)
      else if (e.type === 'replacé' && e.id === joueur.id) message(e.motif === 'contresens' ? 'Remis dans le bon sens' : 'Remis en piste', 'info', 2)
    }
  }
  const sonMoteur = () => {
    const c = joueur.voiture
    son?.maj({ rpm: c.rpm, gaz: c.gaz, vitesse: Math.abs(c.u), dérapage: c.dérapage * 0.6 + (c.patinage || c.blocage ? 0.5 : 0), rugueux: c.surface === 'herbe' ? 0.7 : c.surface === 'gravier' ? 1 : c.surface === 'vibreur' ? 0.5 : 0, cylindres: c.spec.moteur.cylindres, actif: !état.pause })
    if (c.rapport !== état.rapportPrécédent && c.rapport > 0 && état.rapportPrécédent > 0) son?.passage()
    état.rapportPrécédent = c.rapport
  }

  // ---------- pas et image ----------
  function pas(entrée) { avancerCourse(course, entrée, PAS_PHYSIQUE); état.temps += PAS_PHYSIQUE }
  const jeu = {
    course, piste, ligne, joueur, scène: sc, circuit, voitures3D, caméras: CAMÉRAS, état,
    // dtMs : durée écoulée depuis la dernière image ; entrée : commandes du joueur
    image(dtMs, entrée) {
      const dt = Math.min(0.1, dtMs / 1000)
      if (!état.pause) {
        état.acc += dt; let n = 0, ent = entrée
        while (état.acc >= PAS_PHYSIQUE && n < 10) { pas(ent); ent = { ...ent, replacer: false }; état.acc -= PAS_PHYSIQUE; n++ }
        if (n === 10) état.acc = 0
      }
      traiterÉvénements(); circuit.allumerFeux(course.phase === 'grille' ? course.feux : 0)
      synchroniser(dt); laisserTraces(); émettreFumée(dt); fumée.maj(dt); placerCaméra(dt); sonMoteur()
      const c = joueur.voiture; sc.suivreOmbres(c.x, c.y, c.z)
      état.messages = état.messages.filter(m => m.jusqu > état.temps)
      // résolution dynamique : on baisse la définition du rendu si l'appareil peine, on la remonte s'il est à l'aise
      état.moyenne = état.moyenne * 0.94 + Math.min(100, dtMs) * 0.06
      if (++état.images % 40 === 0 && !état.pause) {
        const max = sc.qualité.ratio
        if (état.moyenne > 22 && état.ratio > 0.55) { état.ratio = Math.max(0.55, état.ratio * 0.85); sc.taille(sc.surface.largeur, sc.surface.hauteur, état.ratio) }
        else if (état.moyenne < 16.5 && état.ratio < max) { état.ratio = Math.min(max, état.ratio * 1.1); sc.taille(sc.surface.largeur, sc.surface.hauteur, état.ratio) }
      }
      fumée.échelle(sc.surface.hauteur * sc.surface.ratio * 0.9)
      sc.dessiner()
    },
    // simule sans dessiner (tests, accélération des essais)
    avancerSecondes(secondes, entrée = {}) { const n = Math.round(secondes / PAS_PHYSIQUE); for (let i = 0; i < n; i++) pas(entrée); traiterÉvénements(); synchroniser(0.016); état.initCam = false; état.capVue = joueur.voiture.cap },
    taille(l, h) { sc.taille(l, h, état.ratio) },
    // pilotage automatique de la voiture du joueur (essais et démonstration) : le joueur suit la ligne de course comme un adversaire
    automatique(v = true, niveau = NIVEAUX_IA.difficile) { joueur.auto = !!v; joueur.pilote = v ? créerPilote(piste, ligne, joueur.spec, { niveau, graine: 5 }) : null },
    basculerCaméra() { état.caméra = (état.caméra + 1) % CAMÉRAS.length; état.initCam = false; return état.caméra },
    réglerCaméra(i) { état.caméra = borner(i, 0, CAMÉRAS.length - 1); état.initCam = false },
    pause(v) { état.pause = v; if (v) son?.silence() },
    // données pour l'interface (appelée quelques fois par seconde)
    instantané() {
      const c = joueur.voiture, cl = course.classement, i = cl.indexOf(joueur)
      const devant = i > 0 ? cl[i - 1] : null, derrière = i < cl.length - 1 ? cl[i + 1] : null
      const écart = q => (q ? Math.abs(q.dist - joueur.dist) : null)
      const tourCourant = Math.max(1, Math.min(course.tours, Math.floor(joueur.dist / course.L) + 1))
      return {
        phase: course.phase, feux: course.feux, tour: tourCourant, tours: course.tours, position: joueur.position, total: cl.length,
        vitesse: Math.abs(c.u) * 3.6, rapport: c.arrière ? 'R' : c.rapport, rpm: c.rpm, rpmMax: c.spec.moteur.rouge, gaz: c.gaz, frein: c.frein,
        chrono: joueur.débutTour === null ? 0 : Math.max(0, course.tCourse - joueur.débutTour), temps: course.tCourse, dernier: joueur.dernierTour, meilleur: Number.isFinite(joueur.meilleur) ? joueur.meilleur : null,
        arrivé: joueur.arrivé, fini: course.fini, contreSens: joueur.contreSens > 1.2, surface: c.surface,
        devant: devant ? { nom: devant.nom, écart: écart(devant) } : null, derrière: derrière ? { nom: derrière.nom, écart: écart(derrière) } : null,
        classement: cl.map(q => ({ id: q.id, nom: q.nom, position: q.position, humain: q.humain, couleur: q.couleur, arrivé: q.arrivé })),
        messages: état.messages.map(m => ({ texte: m.texte, ton: m.ton })), caméra: CAMÉRAS[état.caméra], ratio: état.ratio, moyenneMs: état.moyenne,
        position2D: course.pilotes.map(q => ({ id: q.id, humain: q.humain, x: q.voiture.x, z: q.voiture.z, couleur: q.couleur })),
      }
    },
    résultats: () => résultats(course),
    détruire() { traces.détruire(); fumée.détruire(); circuit.détruire(); for (const o of voitures3D) o.v.détruire(); sc.détruire() },
  }
  jeu.taille(canvas.clientWidth || 800, canvas.clientHeight || 450)
  synchroniser(0.016); placerCaméra(0.016)
  return jeu
}
