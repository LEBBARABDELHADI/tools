// Définitions des quatre voitures 3D : profils de carrosserie, habitacle, roues, et fonction qui ajoute les pièces (feux, calandre, rétroviseurs…).
// Repère : x vers l'avant, y vers le haut, z vers la droite, origine à la verticale du centre de gravité (les essieux sont à x = +a et −b).
// Les nombres ci-dessous sont des mètres ; les passages de roues sont des cercles (arche) autour des roues.
const roues = (a, b, R, zv, archeAv, archeAr) => [{ x: a, y: R, arche: archeAv }, { x: -b, y: R, arche: archeAr }].flatMap(r => [{ ...r, z: zv }, { ...r, z: -zv }])

// ---------- pièces communes ----------
function lampeAvant(ctx, côté, { cible, largeur = 0.36, hauteur = 0.1, pente = 0.04 }) {
  const { THREE, M, corps, formeLisse, extruder, poser, surfaceProche, ajouter, caisse } = ctx
  const w = largeur / 2, h = hauteur / 2
  const pts = [[-w, -h * 0.55 + pente], [-w * 0.2, -h], [w * 0.7, -h * 0.7], [w, h * 0.1 - pente * 0.5], [w * 0.7, h], [-w * 0.1, h * 0.9], [-w, h * 0.45 + pente]]
  const s = surfaceProche(corps, [cible[0], cible[1], cible[2] * côté])
  const lentille = poser(extruder(formeLisse(pts), 0.05, 0.004), s, côté, 0.004)
  ajouter(lentille, M.lentille, caisse)
  // projecteur sombre et trait lumineux
  if (ctx.bas) return
  const proj = new THREE.CylinderGeometry(h * 0.5, h * 0.5, 0.02, 24); proj.rotateX(Math.PI / 2); proj.translate(-w * 0.45, -h * 0.1, 0)
  const pr = poser(proj, s, côté, 0.011); ajouter(pr, M.chrome, caisse)
  const led = formeLisse([[-w * 0.95, h * 0.72], [w * 0.6, h * 0.78], [w * 0.92, h * 0.1], [w * 0.55, h * 0.42], [-w * 0.8, h * 0.5]])
  ajouter(poser(extruder(led, 0.012, 0.002), s, côté, 0.013), M.phare, caisse)
}
function feuArrière(ctx, côté, { cible, largeur = 0.5, hauteur = 0.075 }) {
  const { THREE, M, corps, formeLisse, extruder, poser, surfaceProche, ajouter, caisse, feuMat } = ctx
  const w = largeur / 2, h = hauteur / 2
  const s = surfaceProche(corps, [cible[0], cible[1], cible[2] * côté])
  ajouter(poser(extruder(formeLisse([[-w, -h * 0.7], [0, -h], [w, -h * 0.5], [w * 0.95, h * 0.8], [0, h], [-w, h * 0.4]]), 0.04, 0.003), s, côté, 0.004), feuMat, caisse)
  void THREE; void M
}
function rétroviseur(ctx, côté, { x, y, z }) {
  const { THREE, M, corps, ajouter, caisse, peintureHab: peinture } = ctx
  const s = corps.surfaceCôté(x, y - 0.02, côté)
  const g = new THREE.SphereGeometry(0.1, ctx.bas ? 8 : 20, ctx.bas ? 6 : 14); g.scale(1.0, 0.62, 0.55)
  const boîtier = ajouter(g, peinture, caisse); boîtier.position.set(x - 0.02, y + 0.07, côté * (z + 0.1)); boîtier.rotation.y = côté * -0.12
  const tige = new THREE.CylinderGeometry(0.014, 0.02, 0.12, 8); tige.rotateX(Math.PI / 2)
  const t = ajouter(tige, M.noir, caisse); t.position.set(x + 0.02, y + 0.02, côté * (z - 0.02))
  void s
}
function échappement(ctx, côté, { x, y, z, r = 0.05 }) {
  const { THREE, M, ajouter, caisse } = ctx
  const g = new THREE.CylinderGeometry(r, r, 0.22, ctx.bas ? 8 : 28, 1, true); g.rotateZ(Math.PI / 2)
  const m = ajouter(g, M.chrome, caisse); m.position.set(x, y, côté * z)
  const f = new THREE.CircleGeometry(r * 0.96, ctx.bas ? 8 : 24); f.rotateY(-Math.PI / 2)
  const fond = ajouter(f, M.habitacle, caisse); fond.position.set(x + 0.08, y, côté * z)
}
// contour d'une porte : filet sombre posé sur le flanc (projection du dessin vu de côté sur la surface)
function porte(ctx, côté, { x0, x1, y0, y1, incl = 0.05 }) {
  if (ctx.bas) return
  const { corps, ajouter, caisse, M, tube } = ctx
  const chemin = [[x0, y0], [x0 + incl, (y0 + y1) / 2], [x0 + incl * 1.8, y1 - 0.06], [x0 + incl * 2.4 + 0.03, y1], [x1 - 0.18, y1], [x1 - 0.04, y1 - 0.06], [x1, y1 - 0.2], [x1 - 0.01, (y0 + y1) / 2], [x1 - 0.03, y0 + 0.05], [x1 - 0.08, y0], [(x0 + x1) / 2, y0 - 0.005], [x0 + 0.1, y0 - 0.005], [x0, y0]]
  const pts = chemin.map(([x, y]) => { const s = corps.surfaceCôté(x, y, côté); return [s.pos[0] + s.nor[0] * 0.002, s.pos[1] + s.nor[1] * 0.002, s.pos[2] + s.nor[2] * 0.002] })
  ajouter(tube(pts, 0.0032, 4), M.noir, caisse)
}
// bouche d'air sombre (maillage) sur un flanc ou sur la face avant
function bouche(ctx, côté, { cible, largeur, hauteur, forme = 'rect', saillie = 0.004, profondeur = 0.04 }) {
  const { THREE, M, corps, formeLisse, extruder, poser, surfaceProche, ajouter, caisse } = ctx
  const w = largeur / 2, h = hauteur / 2
  const pts = forme === 'fente' ? [[-w, -h * 0.9], [w * 0.9, -h], [w, h * 0.7], [-w * 0.9, h]] : forme === 'bouche' ? [[-w, -h * 0.2], [-w * 0.6, -h], [w * 0.6, -h], [w, -h * 0.2], [w * 0.8, h], [-w * 0.8, h]] : [[-w, -h], [w, -h], [w, h], [-w, h]]
  const s = surfaceProche(corps, [cible[0], cible[1], cible[2] * côté])
  const g = poser(extruder(formeLisse(pts, 36), profondeur, 0.003), s, côté, saillie)
  ajouter(g, M.grille, caisse)
  void THREE
}
function splitter(ctx, { x, y, longueur, largeur }) {
  const { M, ajouter, caisse, RoundedBoxGeometry } = ctx
  const m = ajouter(new RoundedBoxGeometry(longueur, 0.028, largeur, 2, 0.012), M.carbone, caisse); m.position.set(x, y, 0)
}
function aileronCanard(ctx, { x, y, largeur, corde = 0.22, épaisseur = 0.03, relevé = 0.04, peintureHab }) {
  const { THREE, ajouter, caisse } = ctx
  const s = new THREE.Shape(); s.moveTo(0, 0); s.quadraticCurveTo(corde * 0.3, épaisseur * 1.4, corde, relevé); s.lineTo(corde, relevé - 0.008); s.quadraticCurveTo(corde * 0.4, -0.004, 0, -0.006); s.lineTo(0, 0)
  const g = new THREE.ExtrudeGeometry(s, { depth: largeur, bevelEnabled: false }); g.translate(-corde, 0, -largeur / 2)
  const m = ajouter(g, peintureHab, caisse); m.position.set(x, y, 0)
}
function poignée(ctx, côté, { x, y }) {
  if (ctx.bas) return
  const { THREE, corps, ajouter, caisse, M } = ctx
  const s = corps.surfaceCôté(x, y, côté)
  const g = new THREE.BoxGeometry(0.15, 0.022, 0.012); const m = ajouter(g, M.carbone, caisse); m.position.set(s.pos[0], s.pos[1], s.pos[2] + côté * 0.003)
}

export const DÉFS3D = {
  // ===== Aster GT : coupé grand tourisme, long capot, fastback =====
  aster: {
    carrosserie: {
      nez: 2.295, queue: -2.285, arrondiNez: 0.3, arrondiQueue: 0.34,
      bas: [[-2.285, 0.4], [-2.0, 0.24], [-1.6, 0.15], [-1.3, 0.12], [1.3, 0.12], [1.85, 0.13], [2.1, 0.13], [2.295, 0.17]],
      haut: [[-2.285, 0.9], [-2.0, 0.97], [-1.5, 0.97], [-0.9, 0.93], [0.4, 0.92], [0.9, 0.95], [1.3, 0.94], [1.8, 0.78], [2.1, 0.62], [2.295, 0.5]],
      bombé: [[-2.285, 0], [-1.8, 0.02], [-1, 0], [0.4, 0], [0.9, -0.04], [1.3, -0.08], [1.9, -0.07], [2.295, -0.02]],
      larg: [[-2.285, 0.82], [-2.0, 0.93], [-1.4, 0.965], [-0.6, 0.945], [0.3, 0.935], [1.0, 0.955], [1.4, 0.965], [1.9, 0.93], [2.295, 0.8]],
      forme: [[-2.285, 2.3], [-1.9, 2.8], [-1.4, 3.4], [0, 3.2], [1.3, 3.6], [1.9, 3.0], [2.295, 2.4]],
      crêtes: [[-2.285, 0], [-1.4, 0.05], [-0.9, 0], [1, 0], [1.4, 0.03], [2.295, 0]],
      roues: roues(1.315, 1.425, 0.34, 0.81, 0.405, 0.405), jupe: { y: 0.22 }, bandes: [{ x0: -2.4, x1: -1.85, y: 0.36 }, { x0: 1.95, x1: 2.4, y: 0.26 }],
      cabine: { xA: 0.5, xB: -0.05, xC: -0.85, xD: -1.65, ceinture: 0.92, exposant: 3.0, latérales: [0.22, -1.35],
        toit: [[0.5, 0], [0.25, 0.19], [-0.05, 0.37], [-0.45, 0.385], [-0.85, 0.35], [-1.3, 0.2], [-1.65, 0]],
        larg: [[0.5, 0.6], [0.2, 0.75], [-0.5, 0.78], [-1.2, 0.74], [-1.65, 0.58]] },
    },
    interieur: { x: -0.35, longueur: 1.5, tableau: 0.28, siège: -0.15 },
    roues: { z: 0.81, rayonJante: 0.24, branches: 5, couleurJante: 0x9ea3ab, couleurÉtrier: 0xc7141a, avant: { x: 1.315, rayon: 0.34, largeur: 0.255 }, arrière: { x: -1.425, rayon: 0.345, largeur: 0.295 } },
    pièces(ctx) {
      for (const c of [1, -1]) {
        lampeAvant(ctx, c, { cible: [2.12, 0.66, 0.62], largeur: 0.38, hauteur: 0.1 })
        feuArrière(ctx, c, { cible: [-2.22, 0.8, 0.55], largeur: 0.5, hauteur: 0.08 })
        rétroviseur(ctx, c, { x: 0.45, y: 0.99, z: 0.93 })
        échappement(ctx, c, { x: -2.27, y: 0.26, z: 0.48 })
        poignée(ctx, c, { x: -0.25, y: 0.8 })
        porte(ctx, c, { x0: 0.38, x1: -1.0, y0: 0.27, y1: 0.915 })
        bouche(ctx, c, { cible: [2.27, 0.3, 0.42], largeur: 0.5, hauteur: 0.13, forme: 'bouche' })
        bouche(ctx, c, { cible: [0.85, 0.58, 0.9], largeur: 0.34, hauteur: 0.06, forme: 'fente' })
      }
      bouche(ctx, 1, { cible: [2.29, 0.26, 0.0], largeur: 0.55, hauteur: 0.12, forme: 'bouche' })
      splitter(ctx, { x: 2.17, y: 0.13, longueur: 0.2, largeur: 1.5 })
      aileronCanard(ctx, { x: -1.97, y: 0.975, largeur: 1.42, corde: 0.2, épaisseur: 0.03, relevé: 0.05, peintureHab: ctx.peintureHab })
    },
  },

  // ===== Vega RS : compacte sportive 5 portes, hayon, traction intégrale =====
  vega: {
    carrosserie: {
      nez: 1.902, queue: -2.298, arrondiNez: 0.28, arrondiQueue: 0.2,
      bas: [[-2.298, 0.42], [-2.0, 0.28], [-1.6, 0.17], [-1, 0.15], [1, 0.15], [1.6, 0.16], [1.902, 0.2]],
      haut: [[-2.298, 0.94], [-2.1, 0.97], [-1, 0.97], [0.3, 0.96], [0.9, 0.94], [1.3, 0.89], [1.65, 0.79], [1.902, 0.67]],
      bombé: [[-2.298, 0], [-1.9, 0], [0, 0], [0.9, -0.02], [1.4, -0.04], [1.902, -0.02]],
      larg: [[-2.298, 0.8], [-2, 0.88], [-1.4, 0.91], [0, 0.905], [0.9, 0.91], [1.3, 0.905], [1.7, 0.86], [1.902, 0.74]],
      forme: [[-2.298, 2.4], [-2, 3], [-1.4, 3.5], [0, 3.4], [1, 3.5], [1.6, 3], [1.902, 2.4]],
      crêtes: [[-2.298, 0], [-1.5, 0.03], [1, 0], [1.3, 0.02], [1.902, 0]],
      roues: roues(1.052, 1.578, 0.33, 0.775, 0.385, 0.385), jupe: { y: 0.24 }, bandes: [{ x0: -2.4, x1: -1.9, y: 0.4 }, { x0: 1.65, x1: 2, y: 0.3 }],
      cabine: { xA: 0.75, xB: 0.05, xC: -1.55, xD: -2.15, ceinture: 0.96, exposant: 3.0, latérales: [0.45, -1.85], piliers: [[-0.35, 0.1]],
        toit: [[0.75, 0], [0.5, 0.22], [0.05, 0.47], [-0.5, 0.48], [-1.55, 0.46], [-1.9, 0.3], [-2.15, 0.05]],
        larg: [[0.75, 0.62], [0.5, 0.76], [0, 0.8], [-1, 0.8], [-1.8, 0.74], [-2.15, 0.66]] },
    },
    interieur: { x: -0.55, longueur: 1.9, tableau: 0.45, siège: -0.2 },
    roues: { z: 0.775, rayonJante: 0.225, branches: 6, couleurJante: 0x34373c, couleurÉtrier: 0xe08a14, avant: { x: 1.052, rayon: 0.33, largeur: 0.225 }, arrière: { x: -1.578, rayon: 0.335, largeur: 0.225 } },
    pièces(ctx) {
      for (const c of [1, -1]) {
        lampeAvant(ctx, c, { cible: [1.76, 0.78, 0.6], largeur: 0.4, hauteur: 0.11 })
        feuArrière(ctx, c, { cible: [-2.29, 0.98, 0.58], largeur: 0.17, hauteur: 0.21 })
        rétroviseur(ctx, c, { x: 0.7, y: 1.0, z: 0.88 })
        échappement(ctx, c, { x: -2.26, y: 0.4, z: 0.45, r: 0.04 })
        poignée(ctx, c, { x: 0.05, y: 0.84 }); poignée(ctx, c, { x: -0.95, y: 0.84 })
        porte(ctx, c, { x0: 0.55, x1: -0.3, y0: 0.3, y1: 0.955, incl: 0.04 }); porte(ctx, c, { x0: -0.3, x1: -1.2, y0: 0.3, y1: 0.955, incl: 0 })
        bouche(ctx, c, { cible: [1.84, 0.3, 0.55], largeur: 0.28, hauteur: 0.11, forme: 'bouche' })
      }
      bouche(ctx, 1, { cible: [1.9, 0.62, 0], largeur: 0.8, hauteur: 0.1, forme: 'rect' })
      splitter(ctx, { x: 1.82, y: 0.15, longueur: 0.16, largeur: 1.4 })
      aileronCanard(ctx, { x: -1.6, y: 1.4, largeur: 1.25, corde: 0.26, épaisseur: 0.035, relevé: 0.07, peintureHab: ctx.peintureHab })
    },
  },

  // ===== Orion S : supercar à moteur central =====
  orion: {
    carrosserie: {
      nez: 2.428, queue: -2.072, arrondiNez: 0.32, arrondiQueue: 0.3,
      bas: [[-2.072, 0.34], [-1.8, 0.22], [-1.2, 0.13], [1.5, 0.11], [2, 0.1], [2.428, 0.14]],
      haut: [[-2.072, 0.86], [-1.7, 0.93], [-1.2, 0.95], [-0.5, 0.82], [0.3, 0.74], [0.9, 0.78], [1.4, 0.9], [1.9, 0.7], [2.15, 0.52], [2.428, 0.38]],
      bombé: [[-2.072, 0], [-1.3, 0.02], [-0.5, 0], [1, -0.04], [1.5, -0.17], [2, -0.12], [2.428, -0.03]],
      larg: [[-2.072, 0.84], [-1.8, 0.96], [-1.2, 0.99], [-0.5, 0.95], [0.3, 0.9], [0.9, 0.93], [1.5, 0.985], [2, 0.95], [2.428, 0.8]],
      forme: [[-2.072, 2.4], [-1.5, 3.2], [-0.5, 3], [0.3, 2.8], [1.4, 3.6], [2, 3.2], [2.428, 2.3]],
      crêtes: [[-2.072, 0], [-1.4, 0.08], [-0.8, 0.04], [0.5, 0], [1.5, 0.07], [2.1, 0.02], [2.428, 0]],
      roues: roues(1.528, 1.152, 0.34, 0.84, 0.4, 0.42), jupe: { y: 0.2 }, bandes: [{ x0: -2.2, x1: -1.7, y: 0.34 }, { x0: 2.0, x1: 2.5, y: 0.24 }],
      cabine: { xA: 1.05, xB: 0.1, xC: -0.05, xD: -0.4, ceinture: 0.74, exposant: 3.0, latérales: [0.7, -0.2],
        toit: [[1.05, 0], [0.8, 0.15], [0.1, 0.4], [-0.05, 0.4], [-0.25, 0.22], [-0.4, 0]],
        larg: [[1.05, 0.64], [0.6, 0.78], [0, 0.8], [-0.4, 0.7]] },
    },
    interieur: { x: 0.3, longueur: 1.4, tableau: 0.78, siège: 0.2 },
    roues: { z: 0.84, rayonJante: 0.245, branches: 10, couleurJante: 0x1d1f23, couleurÉtrier: 0xf2c21a, avant: { x: 1.528, rayon: 0.335, largeur: 0.265 }, arrière: { x: -1.152, rayon: 0.35, largeur: 0.325 } },
    pièces(ctx) {
      for (const c of [1, -1]) {
        lampeAvant(ctx, c, { cible: [2.25, 0.5, 0.62], largeur: 0.42, hauteur: 0.07, pente: 0.03 })
        feuArrière(ctx, c, { cible: [-1.98, 0.86, 0.5], largeur: 0.46, hauteur: 0.07 })
        rétroviseur(ctx, c, { x: 0.8, y: 0.78, z: 0.9 })
        échappement(ctx, c, { x: -2.07, y: 0.44, z: 0.2, r: 0.05 })
        porte(ctx, c, { x0: 0.95, x1: -0.1, y0: 0.26, y1: 0.73, incl: 0.1 })
        bouche(ctx, c, { cible: [-0.55, 0.62, 0.95], largeur: 0.62, hauteur: 0.17, forme: 'fente' })
        poignée(ctx, c, { x: 0.2, y: 0.62 })
      }
      bouche(ctx, 1, { cible: [2.4, 0.24, 0], largeur: 0.5, hauteur: 0.1, forme: 'rect' })
      bouche(ctx, 1, { cible: [-1.3, 0.96, 0], largeur: 0.8, hauteur: 0.04, forme: 'rect', saillie: 0.01 })
      splitter(ctx, { x: 2.3, y: 0.115, longueur: 0.3, largeur: 1.8 })
      // grand aileron arrière : profil aérodynamique sur deux montants, avec deux flasques
      const { THREE, ajouter, caisse, M, peintureHab } = ctx
      const corde = 0.32, sp = 1.72, forme = new THREE.Shape(); forme.moveTo(0, 0); forme.quadraticCurveTo(corde * 0.3, 0.045, corde, 0.02); forme.lineTo(corde, 0.008); forme.quadraticCurveTo(corde * 0.4, -0.01, 0, -0.004); forme.lineTo(0, 0)
      const g = new THREE.ExtrudeGeometry(forme, { depth: sp, bevelEnabled: false }); g.translate(-corde, 0, -sp / 2)
      const aile = ajouter(g, M.carbone, caisse); aile.position.set(-2.0, 1.1, 0); aile.rotation.z = -0.1
      for (const c of [1, -1]) {
        const flasque = ajouter(new THREE.BoxGeometry(0.42, 0.13, 0.012), M.carbone, caisse); flasque.position.set(-2.12, 1.1, c * sp / 2)
        const montant = ajouter(new THREE.BoxGeometry(0.06, 0.2, 0.04), M.carbone, caisse); montant.position.set(-1.95, 0.99, c * 0.45); montant.rotation.z = -0.25
      }
      void peintureHab
    },
  },

  // ===== Taurus V8 : muscle car =====
  taurus: {
    carrosserie: {
      nez: 2.368, queue: -2.412, arrondiNez: 0.26, arrondiQueue: 0.3,
      bas: [[-2.412, 0.4], [-2.1, 0.27], [-1.5, 0.18], [-1, 0.16], [1.4, 0.16], [2, 0.2], [2.368, 0.27]],
      haut: [[-2.412, 0.98], [-2.1, 1.04], [-1.5, 1.03], [-0.9, 1], [0.4, 1], [1, 1.04], [1.5, 1.08], [2, 1.08], [2.368, 0.95]],
      bombé: [[-2.412, 0], [-1, 0.02], [0.5, 0.03], [1.3, 0.05], [2, 0.05], [2.368, 0.02]],
      larg: [[-2.412, 0.88], [-2.1, 0.955], [-1.5, 0.975], [-0.5, 0.96], [0.5, 0.965], [1.2, 0.975], [1.8, 0.975], [2.368, 0.9]],
      forme: [[-2.412, 2.6], [-1.5, 3.6], [0, 3.4], [1.3, 3.8], [2.368, 2.8]],
      crêtes: [[-2.412, 0], [-1.7, 0.06], [-1.2, 0.08], [-0.5, 0.02], [1, 0.02], [2.368, 0]],
      roues: roues(1.288, 1.512, 0.345, 0.82, 0.41, 0.41), jupe: { y: 0.25 }, bandes: [{ x0: -2.5, x1: -2, y: 0.38 }, { x0: 2.0, x1: 2.5, y: 0.34 }],
      cabine: { xA: 0.65, xB: 0.1, xC: -0.85, xD: -1.45, ceinture: 1, exposant: 3.0, latérales: [0.35, -1.15],
        toit: [[0.65, 0], [0.4, 0.15], [0.1, 0.32], [-0.4, 0.335], [-0.85, 0.31], [-1.15, 0.17], [-1.45, 0]],
        larg: [[0.65, 0.64], [0.3, 0.78], [-0.6, 0.8], [-1.2, 0.74], [-1.45, 0.62]] },
    },
    interieur: { x: -0.3, longueur: 1.5, tableau: 0.35, siège: -0.1 },
    roues: { z: 0.82, rayonJante: 0.245, branches: 5, couleurJante: 0xc9ccd1, couleurÉtrier: 0x1a1d22, avant: { x: 1.288, rayon: 0.34, largeur: 0.265 }, arrière: { x: -1.512, rayon: 0.35, largeur: 0.3 } },
    pièces(ctx) {
      for (const c of [1, -1]) {
        lampeAvant(ctx, c, { cible: [2.3, 0.8, 0.68], largeur: 0.34, hauteur: 0.12, pente: 0.0 })
        feuArrière(ctx, c, { cible: [-2.37, 0.9, 0.55], largeur: 0.55, hauteur: 0.1 })
        rétroviseur(ctx, c, { x: 0.5, y: 1.04, z: 0.95 })
        échappement(ctx, c, { x: -2.42, y: 0.3, z: 0.62, r: 0.055 })
        poignée(ctx, c, { x: -0.3, y: 0.88 })
        porte(ctx, c, { x0: 0.5, x1: -1.25, y0: 0.32, y1: 0.995, incl: 0.04 })
        bouche(ctx, c, { cible: [2.3, 0.4, 0.55], largeur: 0.4, hauteur: 0.1, forme: 'rect' })
      }
      bouche(ctx, 1, { cible: [2.36, 0.62, 0], largeur: 0.62, hauteur: 0.13, forme: 'rect', profondeur: 0.05 })
      splitter(ctx, { x: 2.3, y: 0.18, longueur: 0.14, largeur: 1.74 })
      // prise d'air sur le capot (bossage sombre) et becquet
      const { THREE, ajouter, caisse, M, formeLisse, extruder, poser, surfaceProche, corps } = ctx
      const s = surfaceProche(corps, [1.45, 1.2, 0])
      const g = poser(extruder(formeLisse([[-0.27, -0.2], [0.27, -0.2], [0.24, 0.2], [-0.24, 0.2]], 32), 0.04, 0.006), s, 1, 0.012); g.rotateY(0); ajouter(g, M.grille, caisse)
      aileronCanard(ctx, { x: -2.18, y: 1.05, largeur: 1.5, corde: 0.22, épaisseur: 0.04, relevé: 0.09, peintureHab: ctx.peintureHab })
      void THREE
    },
  },
}
