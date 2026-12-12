// Niveaux de « Tarzan » : données pures (aucune dépendance). Repère : x vers la droite, y vers le bas, en pixels logiques (vue 640×360).
// solides  [x, y, l, h]       blocs pleins (sol, troncs)
// branches [x, y, l]          plates-formes qu'on traverse par en dessous et dont on peut redescendre (bas)
// pentes   [x0, y0, x1, y1]   troncs inclinés : on y glisse (« surf d'arbre »)
// lianes   { x, y, l }        point d'accroche et longueur
// ressorts [x, y]             feuilles élastiques (y = dessus)
// caisses  [x, y, contenu]    caisses à casser (coup de poing au sol / fruit lancé)
// points   [x, piedsY]        totems de reprise
// ennemis  [type, x, piedsY, x0, x1]
// tyroliennes [x0,y0,x1,y1]   câble incliné : on s'y suspend en sautant dessus et on glisse du haut vers le bas (saut pour lâcher)
// mobiles  [x0,y0,x1,y1,l,période,phase,type]   plate-forme qui fait des allers-retours (type : 'tronc' | 'radeau' | 'tantor' ; Tantor lance le héros en l'air si on plonge sur son dos)
// eau      y    surface d'eau mortelle (marais) ; alligators à fleur d'eau
// cages    [x,piedsY,qui]   cages de captifs à briser (plongeon, trois fruits, lance) : la sortie reste fermée tant qu'il en reste
// figurants [type,x,piedsY,face,texte,rayon]   personnages du film (kala, terk, tantor, jane, porter) qui parlent quand on approche
// objets   ['b'|'f'|'g'|'k'|'L'|'c', x, y, indice]   pièce (100 = 1 vie), fruit (indice = puissance 0-3), banane (soin), couteau, lettre (T-A-R-Z-A-N), morceau de croquis (0-3)

const arc = (x0, x1, y, h, n) => Array.from({ length: n }, (_, k) => { const u = n === 1 ? 0.5 : k / (n - 1); return ['b', Math.round(x0 + (x1 - x0) * u), Math.round(y - Math.sin(u * Math.PI) * h)] })
const ligne = (x0, y, n, dx = 28) => Array.from({ length: n }, (_, k) => ['b', x0 + k * dx, y])
// Tronc courbe : spline de Catmull-Rom échantillonnée en petits segments [x0,y0,x1,y1,chaîne] (la physique suit la courbe).
let chaînes = 0
const tronc = (pts, pas = 26) => {
  const id = ++chaînes, out = [], P = i => pts[Math.max(0, Math.min(pts.length - 1, i))]
  let prev = null
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = P(i - 1), p1 = P(i), p2 = P(i + 1), p3 = P(i + 2), m = Math.max(2, Math.ceil((p2[0] - p1[0]) / pas))
    for (let k = (i === 0 ? 0 : 1); k <= m; k++) {
      const t = k / m, t2 = t * t, t3 = t2 * t
      const f = (a, b, c, d) => 0.5 * ((2 * b) + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3)
      const q = [Math.round(f(p0[0], p1[0], p2[0], p3[0])), Math.round(f(p0[1], p1[1], p2[1], p3[1]))]
      if (prev && q[0] > prev[0]) out.push([prev[0], prev[1], q[0], q[1], id])
      if (!prev || q[0] > prev[0]) prev = q
    }
  }
  return out
}
// pièces le long d'une tyrolienne (légèrement sous le câble, à hauteur du corps du héros qui s'y suspend)
const surCâble = (x0, y0, x1, y1, n, dy = 16) => Array.from({ length: n }, (_, k) => { const u = (k + 1) / (n + 1); return ['b', Math.round(x0 + (x1 - x0) * u), Math.round(y0 + (y1 - y0) * u + dy)] })
const lettres = (...pos) => pos.map(([x, y], i) => ['L', x, y, i])
const croquis = (...pos) => pos.map(([x, y, i]) => ['c', x, y, i])

const niveau1 = {
  id: 'jungle',
  récit: 'Recueilli par une famille de gorilles, le petit Tarzan découvre la jungle : il doit apprendre à courir sur les troncs géants et à se balancer aux lianes.', nom: 'Bienvenue dans la jungle', sous: 'Gravis les grands troncs, glisse, balance-toi', thème: 0, jeune: true, largeur: 5700, hauteur: 820, début: [110, 720], par: 120,
  solides: [[0, 720, 560, 300], [1420, 470, 260, 400], [2300, 720, 900, 300], [2560, 684, 50, 36], [3440, 640, 300, 300], [4350, 420, 300, 500], [5040, 420, 660, 500]],
  branches: [[1000, 420, 150], [3560, 520, 140], [4800, 300, 120]],
  pentes: [...tronc([[560, 720], [820, 700], [1050, 630], [1250, 530], [1420, 470]]), ...tronc([[1680, 470], [1850, 482], [2000, 540], [2150, 640], [2300, 720]]), ...tronc([[3740, 640], [3900, 622], [4050, 545], [4200, 455], [4350, 420]])],
  lianes: [{ x: 3320, y: 400, l: 300 }],
  cordes: [[4670, 5010, 382]],
  ressorts: [],
  caisses: [[3000, 688, 'c0'], [2800, 688, 'f']],
  cachettes: [[380, 720, 'g'], [1560, 470, 'b'], [2450, 720, 'b'], [5200, 420, 'f']],
  points: [[1450, 470], [2330, 720], [3470, 640], [4380, 420]],
  ennemis: [['lémurien', 1550, 470, 1450, 1660], ['grenouille', 2420, 720, 2330, 2540], ['sanglier', 2900, 720, 2700, 3150], ['singe', 5250, 420, 5080, 5450]],
  arrivée: { x: 5450, y: 320, l: 70, h: 100 },
  objets: [
    ...ligne(200, 680, 6), ['b', 760, 660], ['b', 880, 640], ['b', 1000, 590], ['b', 1130, 530], ['b', 1250, 480], ['b', 1360, 430], ...ligne(1470, 430, 4), ...ligne(1700, 430, 3),
    ['b', 1860, 440], ['b', 1990, 500], ['b', 2100, 590], ['b', 2200, 660], ...ligne(2360, 680, 5), ...arc(2500, 2640, 640, 60, 4), ...arc(3220, 3430, 500, 90, 7), ...ligne(3480, 600, 5),
    ['b', 3830, 580], ['b', 3980, 550], ['b', 4100, 480], ['b', 4230, 400], ...ligne(4400, 380, 8), ...ligne(4690, 345, 9, 30), ...ligne(5090, 380, 5),
    ['g', 1550, 430], ['g', 3600, 480], ['f', 400, 680, 0], ['f', 1500, 430, 1], ['f', 2650, 640, 1], ['f', 5100, 380, 2],
    ...lettres([1040, 560], [1560, 410], [2000, 480], [2800, 620], [3320, 430], [4500, 340]),
    ...croquis([1700, 330, 1], [3600, 420, 2], [4800, 250, 3]),
  ],
}

const niveau2 = {
  id: 'singe',
  récit: 'Pour être accepté par les siens, Tarzan veut prouver qu\'il se déplace dans les arbres aussi bien qu\'un singe.', nom: 'Être un singe', sous: 'Troncs géants, lianes et cordes', thème: 1, jeune: true, largeur: 6200, hauteur: 900, début: [110, 760], par: 150,
  solides: [[0, 760, 500, 300], [1600, 380, 240, 540], [2200, 420, 260, 500], [2840, 400, 200, 520], [3600, 760, 800, 300], [4700, 700, 300, 300], [5400, 500, 800, 500], [4100, 724, 50, 36]],
  branches: [[1100, 380, 150], [2520, 250, 120], [3300, 560, 120], [5100, 560, 130]],
  pentes: [...tronc([[500, 760], [800, 740], [1050, 660], [1250, 545], [1400, 450], [1600, 380]]), ...tronc([[3040, 400], [3200, 422], [3350, 500], [3480, 625], [3600, 760]]), ...tronc([[5000, 700], [5150, 690], [5260, 620], [5360, 530], [5400, 500]])],
  lianes: [{ x: 2020, y: 110, l: 380 }, { x: 4540, y: 400, l: 340 }],
  cordes: [[2480, 2790, 340]],
  ressorts: [[3900, 746]],
  caisses: [[3800, 728, 'c1']],
  cachettes: [[300, 760, 'b'], [1700, 380, 'g'], [3700, 760, 'f'], [5600, 500, 'b']],
  points: [[1630, 380], [2230, 420], [2860, 400], [3640, 760], [4730, 700]],
  ennemis: [['singe', 1700, 380, 1610, 1830], ['aigle', 2350, 300, 2200, 2460], ['sanglier', 3900, 760, 3650, 4200], ['toucan', 4000, 560, 3650, 4350], ['singe', 5600, 500, 5420, 6100], ['lémurien', 6000, 500, 5800, 6150]],
  arrivée: { x: 6050, y: 400, l: 70, h: 100 },
  objets: [
    ...ligne(200, 720, 6), ['b', 760, 700], ['b', 900, 670], ['b', 1050, 610], ['b', 1200, 520], ['b', 1330, 440], ['b', 1480, 390], ...ligne(1640, 340, 5), ...arc(1850, 2200, 280, 110, 9),
    ...ligne(2240, 380, 5), ...ligne(2500, 304, 10, 30), ...ligne(2870, 360, 4), ['b', 3090, 370], ['b', 3230, 410], ['b', 3370, 480], ['b', 3500, 580], ...ligne(3680, 720, 6), ...arc(4420, 4700, 520, 100, 8), ...ligne(4740, 660, 5),
    ['b', 5050, 650], ['b', 5190, 640], ['b', 5300, 570], ['b', 5400, 450], ...ligne(5440, 460, 8), ['g', 1680, 340], ['g', 3300, 520], ['g', 4250, 720], ['f', 450, 720, 1], ['f', 2250, 380, 2], ['f', 3700, 720, 2], ['f', 5500, 460, 3], ['k', 1150, 340],
    ...lettres([1150, 600], [1720, 330], [2020, 300], [2640, 290], [3200, 380], [4560, 520]),
    ...croquis([1100, 330, 0], [2560, 200, 2], [5150, 510, 3]),
  ],
}

const niveau3 = {
  id: 'gorge',
  récit: 'Une panthère rôde près de la famille. Devenu grand, Tarzan descend dans la gorge pour l\'affronter.', nom: 'La gorge de la panthère', sous: 'Dernier défi', thème: 2, largeur: 5000, hauteur: 640, début: [100, 480], par: 190,
  solides: [[0, 480, 620, 200], [740, 480, 380, 200], [1520, 620, 520, 200], [2420, 520, 300, 200], [2860, 440, 150, 300], [3330, 330, 140, 400], [3900, 540, 1100, 200]],
  branches: [[2000, 500, 100], [2740, 400, 100], [350, 380, 120], [900, 360, 120]],
  pentes: [[1120, 480, 1520, 620], [3470, 330, 3900, 540]],
  lianes: [{ x: 2160, y: 230, l: 300 }, { x: 3120, y: 100, l: 300 }],
  ressorts: [[2600, 506]],
  caisses: [[300, 448, 'b'], [1640, 588, 'f'], [1790, 588, 'g']],
  points: [[780, 480], [1560, 620], [2460, 520], [3940, 540]],
  ennemis: [['singe', 300, 480, 150, 560], ['serpent', 900, 480, 780, 1060], ['aigle', 1250, 420, 1130, 1400], ['sanglier', 1800, 620, 1580, 2000], ['aigle', 2200, 340, 2060, 2400], ['serpent', 2500, 520, 2440, 2700], ['oiseau', 3650, 300, 3480, 3850]],
  boss: { x: 4600, y: 540, x0: 3960, x1: 4900 },
  arène: { x: 3990, porte: 3930 },
  arrivée: { x: 4880, y: 440, l: 70, h: 100 },
  objets: [
    ...ligne(160, 440, 4), ...ligne(780, 440, 4), ...arc(1130, 1500, 420, 70, 8), ...ligne(1560, 580, 4), ...arc(2040, 2430, 400, 100, 10),
    ...ligne(2440, 480, 4), ...ligne(2880, 400, 3), ...arc(3020, 3320, 330, 80, 7), ...ligne(3350, 290, 3), ...arc(3480, 3880, 330, 30, 8), ...ligne(4020, 500, 4),
    ['g', 1000, 320], ['g', 3860, 480], ['f', 400, 440, 1], ['f', 1600, 580, 2], ['f', 2500, 480, 2], ['f', 3880, 500, 3], ['f', 4100, 500, 3], ['k', 780, 440],
    ...lettres([960, 330], [1330, 380], [2130, 470], [2790, 370], [3200, 330], [3560, 330]),
    ...croquis([420, 350, 0], [2940, 340, 1], [2050, 420, 2], [3560, 280, 3]),
  ],
}


const niveauRuée = {
  id: 'ruée',
  récit: 'Un troupeau d\'éléphants affolés dévale la piste : Tarzan doit courir plus vite que lui.', nom: 'La ruée', sous: 'Cours : le troupeau te poursuit !', thème: 1, largeur: 4600, hauteur: 640, début: [150, 480], par: 80,
  poursuite: { x0: -380, v: 3.1 },
  solides: [[0, 480, 900, 200], [1010, 480, 500, 200], [1750, 420, 500, 260], [2500, 480, 700, 200], [3320, 480, 500, 200], [3820, 440, 780, 240], [520, 444, 40, 36], [790, 432, 50, 48], [2800, 440, 40, 40], [3020, 430, 50, 50], [4060, 400, 40, 40]],
  branches: [[920, 400, 80], [3220, 410, 90]],
  pentes: [[1510, 480, 1738, 420], [2250, 420, 2500, 480]],
  lianes: [], ressorts: [], caisses: [[1300, 448, 'f']],
  points: [[1030, 480], [1780, 420], [2540, 480], [3340, 480]],
  ennemis: [],
  arrivée: { x: 4480, y: 340, l: 70, h: 100 },
  objets: [
    ...ligne(250, 440, 5), ...arc(480, 580, 380, 60, 4), ...arc(760, 880, 370, 60, 4), ...arc(900, 1020, 400, 50, 4), ...ligne(1060, 440, 6), ...ligne(1540, 430, 5, 36), ...ligne(1800, 380, 6),
    ...ligne(2300, 380, 5, 36), ...ligne(2560, 440, 5), ...arc(2780, 2900, 380, 60, 4), ...arc(2990, 3100, 370, 60, 4), ...arc(3180, 3340, 390, 70, 5), ...ligne(3380, 440, 6), ...ligne(3860, 400, 8),
    ['g', 1300, 400], ['g', 3500, 440], ['f', 400, 440, 1], ['f', 2600, 440, 2],
    ...lettres([620, 380], [1100, 420], [1630, 380], [2100, 350], [2900, 360], [3600, 400]),
    ...croquis([800, 340, 0], [2000, 300, 1], [3100, 330, 2], [4100, 340, 3]),
  ],
}

const niveauNage = {
  id: 'nage',
  récit: 'Pour rejoindre l\'autre rive, Tarzan plonge dans la rivière où guettent les crocodiles.', nom: 'À la nage', sous: 'Nage entre les rochers, méfie-toi des crocodiles', thème: 3, nage: true, largeur: 3400, hauteur: 640, début: [120, 300], par: 90,
  solides: [[0, 560, 3400, 200], [0, 0, 3400, 50], [620, 400, 90, 160], [930, 50, 80, 210], [1250, 330, 100, 230], [1600, 50, 90, 250], [1900, 420, 110, 140], [2250, 50, 100, 200], [2560, 300, 100, 260], [2900, 50, 90, 230]],
  branches: [], pentes: [], lianes: [], ressorts: [], caisses: [[1100, 528, 'f'], [2400, 528, 'g']],
  points: [[1180, 480], [2200, 480]],
  ennemis: [['croco', 800, 330, 700, 1100], ['croco', 1500, 470, 1380, 1850], ['croco', 2100, 240, 1950, 2400], ['croco', 2800, 440, 2680, 3050]],
  arrivée: { x: 3290, y: 60, l: 70, h: 500 },
  objets: [
    ...ligne(200, 300, 6), ...ligne(540, 360, 4), ...arc(700, 900, 200, 60, 6), ...ligne(1020, 360, 5), ...arc(1380, 1560, 220, 70, 6), ...ligne(1720, 380, 5),
    ...ligne(2030, 260, 6), ...ligne(2370, 400, 5), ...arc(2700, 2880, 240, 60, 6), ...ligne(3000, 330, 6), ['g', 900, 480], ['g', 2500, 470], ['f', 450, 440, 1], ['f', 1800, 480, 2],
    ...lettres([520, 440], [800, 250], [1300, 270], [1850, 330], [2450, 440], [3100, 260]),
    ...croquis([760, 500, 0], [1650, 340, 1], [2200, 150, 2], [3000, 500, 3]),
  ],
}

const niveauCamp = {
  id: 'chasseurs',
  récit: 'Des chasseurs ont installé leur camp au cœur de la jungle. Tarzan s\'y faufile, une lance à la main.',
  nom: 'Le camp des chasseurs', sous: 'Chasseurs, rhinocéros et toucans', thème: 4, largeur: 4900, hauteur: 800, début: [120, 700], par: 140,
  solides: [[0, 700, 900, 300], [1000, 700, 700, 300], [1800, 700, 900, 300], [3050, 700, 800, 300], [4180, 700, 720, 300], [2450, 664, 46, 36]],
  branches: [[1500, 420, 380], [3300, 560, 120]],
  grimpes: [[1550, 420, 700]],
  pentes: [], ressorts: [],
  lianes: [{ x: 2860, y: 380, l: 300 }],
  cordes: [[3870, 4140, 600]],
  caisses: [[420, 668, 'f'], [2300, 668, 'c0'], [3600, 668, 'g']],
  cachettes: [[1250, 700, 'j'], [2000, 700, 'b'], [3200, 700, 'g']],
  points: [[1020, 700], [1820, 700], [3070, 700], [4200, 700]],
  ennemis: [['chasseur', 700, 700, 560, 890], ['grenouille', 1200, 700, 1060, 1420], ['toucan', 1300, 480, 1050, 1650], ['rhino', 2200, 700, 1860, 2420], ['chasseur', 3450, 700, 3250, 3820], ['toucan', 3300, 500, 3080, 3750], ['chasseur', 4500, 700, 4350, 4640]],
  arrivée: { x: 4760, y: 600, l: 70, h: 100 },
  objets: [
    ...ligne(200, 660, 6), ...arc(880, 1020, 600, 60, 5), ...ligne(1060, 660, 5), ...ligne(1520, 380, 10, 34), ...arc(1690, 1810, 600, 60, 4), ...ligne(1860, 660, 6), ...arc(2700, 3050, 520, 110, 9),
    ...ligne(3090, 660, 5), ...ligne(3890, 560, 8, 32), ...ligne(4220, 660, 6), ['j', 1700, 380], ['j', 3320, 520], ['g', 1300, 660], ['f', 900, 620, 1], ['f', 2600, 660, 2], ['f', 3500, 660, 3], ['k', 600, 660],
    ...lettres([760, 600], [1580, 340], [2150, 600], [2860, 480], [3360, 520], [4400, 600]),
    ...croquis([1840, 330, 1], [3000, 420, 2], [4060, 480, 3]),
  ],
}

const niveauClayton = {
  id: 'clayton',
  récit: 'Clayton veut capturer la famille de gorilles. Tarzan doit l\'arrêter, une bonne fois pour toutes.',
  nom: 'Face à Clayton', sous: 'Le combat final', thème: 4, largeur: 3000, hauteur: 760, début: [120, 660], par: 120,
  solides: [[0, 660, 1000, 300], [1100, 660, 1900, 300]],
  branches: [[400, 540, 120], [1900, 520, 140], [2400, 520, 140]],
  grimpes: [[760, 420, 660]], pentes: [], ressorts: [], lianes: [], cordes: [],
  caisses: [[300, 628, 'f'], [1300, 628, 'g']],
  points: [[1120, 660]],
  ennemis: [['chasseur', 700, 660, 560, 980], ['grenouille', 1250, 660, 1130, 1450]],
  boss: { type: 'clayton', x: 2500, y: 660, x0: 1560, x1: 2960 },
  arène: { x: 1560, porte: 1500 },
  arrivée: { x: 2880, y: 560, l: 70, h: 100 },
  objets: [
    ...ligne(180, 620, 5), ...ligne(420, 500, 4), ...arc(980, 1120, 580, 60, 5), ...ligne(1150, 620, 6), ...ligne(1920, 480, 4), ...ligne(2420, 480, 4), ...ligne(1600, 620, 4), ...ligne(2600, 620, 4),
    ['j', 1350, 620], ['j', 1450, 620], ['g', 1980, 480], ['g', 2480, 480], ['f', 500, 620, 2], ['f', 1200, 620, 3], ['f', 2100, 620, 3], ['k', 900, 620],
    ...lettres([460, 500], [760, 380], [1060, 560], [1700, 600], [2000, 470], [2500, 470]),
    ...croquis([780, 330, 0], [1400, 560, 1], [2200, 560, 2], [2700, 600, 3]),
  ],
}

const niveau4 = {
  id: 'bonus',
  récit: 'Les dessins de Jane ont tous été retrouvés : la clairière secrète s\'ouvre, pleine de pièces et de fruits.', nom: 'Clairière des croquis', sous: 'Niveau bonus : pièces et fruits à volonté', thème: 1, bonus: true, largeur: 3000, hauteur: 640, début: [100, 480], par: 70,
  solides: [[0, 480, 700, 200], [840, 480, 400, 200], [1480, 440, 360, 240], [2080, 480, 920, 200]],
  branches: [[300, 380, 120], [900, 360, 120], [1520, 330, 120], [2300, 360, 140]],
  pentes: [],
  lianes: [{ x: 780, y: 120, l: 340 }, { x: 1360, y: 110, l: 340 }, { x: 1960, y: 130, l: 340 }],
  ressorts: [[2500, 466]],
  caisses: [[500, 448, 'f'], [1000, 448, 'g'], [2200, 448, 'f']],
  points: [[880, 480], [1520, 440], [2120, 480]],
  ennemis: [],
  arrivée: { x: 2880, y: 380, l: 70, h: 100 },
  objets: [
    ...ligne(160, 440, 5), ...arc(700, 840, 400, 70, 5), ...ligne(900, 440, 6), ...arc(1230, 1480, 380, 90, 8), ...ligne(1540, 400, 6), ...arc(1840, 2080, 380, 90, 7),
    ...ligne(2120, 440, 8), ...arc(2420, 2700, 300, 100, 9), ...ligne(2740, 440, 4), ['g', 420, 340], ['g', 1230, 380], ['f', 600, 440, 3], ['f', 1700, 400, 3],
    ...lettres([330, 340], [930, 320], [1570, 290], [2330, 320], [2520, 250], [2800, 440]),
    ...croquis([1000, 400, 0], [1700, 260, 1], [2250, 400, 2], [2900, 330, 3]),
  ],
}


// Tantor : l'éléphanteau traverse les rivières profondes, le héros voyage sur son dos (plates-formes mobiles).
const niveauTantor = {
  id: 'tantor', récit: 'Tarzan et Terk retrouvent Tantor, un éléphanteau timide. Les rivières profondes ne lui font pas peur : grimpe sur son dos pour traverser !',
  nom: 'Sur le dos de Tantor', sous: 'Traverse les rivières à dos d\'éléphant', thème: 0, jeune: true, largeur: 5400, hauteur: 760, début: [110, 560], par: 130, eau: 612,
  solides: [[0, 560, 640, 300], [1260, 560, 500, 300], [2380, 560, 520, 300], [3520, 560, 700, 300], [4840, 560, 560, 300]],
  branches: [[300, 470, 140], [1420, 460, 160], [1950, 300, 130], [2500, 330, 150], [3040, 260, 140], [3590, 330, 260], [4560, 400, 160]],
  grimpes: [[3640, 330, 560]],
  pentes: [], lianes: [],
  mobiles: [[650, 548, 1160, 548, 90, 400, 0.72, 'tantor'], [1770, 548, 2280, 548, 90, 400, 0.45, 'tantor'], [2910, 548, 3420, 548, 90, 400, 0.2, 'tantor'], [4230, 548, 4740, 548, 90, 400, 0.6, 'tantor']],
  ressorts: [[2560, 546]],
  caisses: [[500, 528, 'f'], [1500, 528, 'c1'], [3800, 528, 'g'], [5050, 528, 'f']],
  cachettes: [[1620, 560, 'b'], [2750, 560, 'g'], [4000, 560, 'f'], [5200, 560, 'c0']],
  points: [[1280, 560], [2400, 560], [3540, 560], [4860, 560]],
  ennemis: [['lémurien', 450, 560, 300, 620], ['singe', 1560, 560, 1290, 1740], ['grenouille', 1400, 560, 1280, 1500], ['lémurien', 2700, 560, 2400, 2880], ['toucan', 3170, 430, 2950, 3400],
    ['singe', 3900, 560, 3560, 4200], ['sanglier', 5100, 560, 4880, 5380]],
  figurants: [['terk', 430, 560, 1, 'Saute sur le dos de Tantor : il va te faire traverser !', 200], ['terk', 2410, 560, 1, 'Plonge (↓) sur son dos : sa trompe te lance très haut !', 220], ['kala', 5120, 560, -1, 'Tu deviens fort, mon Tarzan. Va jusqu\'à la cabane !', 190]],
  arrivée: { x: 5280, y: 460, l: 70, h: 100 },
  objets: [
    ...ligne(180, 520, 5), ...ligne(320, 430, 4, 32), ...ligne(700, 508, 12, 40), ...ligne(1290, 520, 5), ...ligne(1440, 420, 4, 34), ...ligne(1800, 508, 12, 40), ...ligne(2410, 520, 4),
    ...ligne(2520, 290, 4, 36), ...ligne(2940, 508, 12, 40), ...ligne(3550, 520, 4), ...arc(3620, 3860, 290, 40, 6), ...ligne(4260, 508, 12, 40), ...ligne(4600, 360, 4, 34), ...ligne(4880, 520, 6),
    ['g', 1500, 420], ['g', 3700, 290], ['f', 400, 520, 1], ['f', 1450, 420, 1], ['f', 2550, 290, 2], ['f', 3100, 220, 3], ['f', 4620, 360, 3],
    ...lettres([900, 470], [1500, 390], [2010, 260], [3110, 220], [3720, 290], [4640, 360]),
    ...croquis([2050, 260, 0], [2570, 290, 1], [3150, 220, 2], [3640, 290, 3]),
  ],
}

// Le marais : troncs flottants, alligators à fleur d'eau, corde et liane au-dessus de l'eau.
const niveauMarais = {
  id: 'marais', récit: 'La rivière se perd dans un marais brumeux. Les alligators guettent : saute de tronc en tronc sans tomber à l\'eau !',
  nom: 'Le marais', sous: 'Troncs flottants, alligators, corde et liane', thème: 5, largeur: 5400, hauteur: 760, début: [110, 540], par: 150, eau: 575,
  solides: [[0, 540, 700, 300], [1010, 540, 480, 300], [2090, 540, 420, 300], [2950, 540, 380, 300], [4010, 540, 520, 300], [4830, 540, 570, 300]],
  branches: [[330, 440, 140], [1200, 430, 150], [2250, 430, 150], [3050, 400, 140], [4150, 440, 150], [5050, 430, 160]],
  pentes: [], ressorts: [], grimpes: [],
  lianes: [{ x: 4680, y: 250, l: 300 }],
  cordes: [[2500, 2960, 390]],
  mobiles: [[710, 548, 920, 548, 100, 300, 0, 'tronc'], [1500, 548, 1690, 548, 90, 320, 0, 'tronc'], [1770, 548, 1960, 548, 90, 320, 0.5, 'tronc'],
    [3340, 548, 3480, 548, 100, 300, 0, 'tronc'], [3520, 548, 3660, 548, 100, 300, 0.5, 'tronc'], [3700, 548, 3840, 548, 100, 300, 0, 'tronc']],
  caisses: [[500, 508, 'f'], [1300, 508, 'c0'], [4300, 508, 'g']],
  cachettes: [[620, 540, 'b'], [2400, 540, 'g'], [3200, 540, 'f'], [5200, 540, 'c3']],
  points: [[1030, 540], [2110, 540], [2970, 540], [4030, 540], [4850, 540]],
  ennemis: [['serpent', 450, 540, 330, 650], ['grenouille', 1250, 540, 1030, 1470], ['alligator', 860, 587, 720, 1000], ['alligator', 1700, 587, 1500, 2070], ['singe', 2330, 540, 2110, 2490], ['alligator', 2720, 587, 2520, 2940],
    ['toucan', 3150, 400, 2970, 3320], ['alligator', 3500, 587, 3340, 3990], ['aigle', 3700, 380, 3400, 3950], ['serpent', 4300, 540, 4030, 4520], ['alligator', 4680, 587, 4540, 4820], ['sanglier', 5100, 540, 4850, 5380]],
  figurants: [['terk', 430, 540, 1, 'Les troncs flottent : attends qu\'ils arrivent au bord, puis saute !', 200], ['terk', 2500, 540, 1, 'Saute vers la corde, puis avance à la force des bras. Les alligators ne l\'atteignent pas.', 230]],
  arrivée: { x: 5280, y: 440, l: 70, h: 100 },
  objets: [
    ...ligne(160, 500, 5), ...ligne(350, 400, 4, 32), ...ligne(730, 508, 6, 34), ...ligne(1040, 500, 6), ...ligne(1220, 390, 4, 34), ...ligne(1520, 508, 5, 36), ...ligne(1790, 508, 5, 36), ...ligne(2120, 500, 5),
    ...ligne(2270, 390, 4, 34), ...ligne(2520, 350, 12, 36), ...ligne(2980, 500, 4), ...ligne(3070, 360, 4, 32), ...ligne(3360, 508, 4, 36), ...ligne(3540, 508, 4, 36), ...ligne(3720, 508, 4, 36), ...ligne(4040, 500, 6),
    ...ligne(4170, 400, 4, 34), ...arc(4560, 4800, 330, 60, 7), ...ligne(4860, 500, 5), ...ligne(5070, 390, 4, 34), ['g', 1230, 390], ['g', 4200, 400], ['f', 380, 400, 1], ['f', 2300, 390, 2], ['f', 3100, 360, 2], ['f', 5100, 390, 3], ['j', 2000, 500], ['k', 4250, 500],
    ...lettres([740, 450], [1240, 380], [2000, 470], [2800, 330], [3600, 470], [5080, 380]),
    ...croquis([1700, 480, 0], [3070, 350, 1], [4170, 390, 2], [4700, 320, 3]),
  ],
}


// La descente : de la falaise à la vallée par des tyroliennes (câbles inclinés), avec des plates-formes entre les descentes.
const niveauDescente = {
  id: 'descente', récit: 'Du haut de la falaise, des lianes tendues plongent vers la vallée. Cours jusqu\'au bord, accroche-toi et laisse-toi glisser !',
  nom: 'La descente', sous: 'Tyroliennes et descentes vertigineuses', thème: 1, largeur: 6000, hauteur: 1100, début: [110, 260], par: 140,
  solides: [[0, 260, 540, 900], [1300, 560, 520, 700], [2650, 760, 560, 500], [4050, 860, 560, 400], [5400, 940, 600, 300]],
  branches: [[200, 150, 140], [1400, 400, 160], [2800, 600, 150], [4200, 700, 150]],
  tyroliennes: [[500, 215, 1290, 520], [1800, 520, 2660, 720], [3180, 720, 4040, 815], [4600, 820, 5390, 900]],
  pentes: [], lianes: [], grimpes: [], cordes: [],
  ressorts: [[1450, 546], [2750, 746], [4150, 846]],
  caisses: [[450, 228, 'f'], [1700, 528, 'g'], [3000, 728, 'f'], [4500, 828, 'g']],
  cachettes: [[400, 260, 'b'], [1650, 560, 'g'], [2900, 760, 'b'], [4500, 860, 'f'], [5700, 940, 'b']],
  points: [[1320, 560], [2670, 760], [4070, 860], [5420, 940]],
  ennemis: [['singe', 420, 260, 300, 520], ['grenouille', 1600, 560, 1320, 1790], ['lémurien', 1700, 560, 1500, 1800], ['sanglier', 2950, 760, 2680, 3190], ['serpent', 2800, 760, 2670, 2900],
    ['singe', 4400, 860, 4070, 4590], ['toucan', 4300, 760, 4070, 4590], ['singe', 5600, 940, 5420, 5980], ['rhino', 5800, 940, 5500, 5990]],
  figurants: [['terk', 300, 260, 1, 'Cours jusqu\'au bord : tu t\'accroches tout seul au câble ! ← → freine ou accélère, Espace lâche.', 240]],
  arrivée: { x: 5890, y: 840, l: 70, h: 100 },
  objets: [
    ...ligne(130, 220, 4), ...ligne(210, 110, 4, 32), ...surCâble(500, 215, 1290, 520, 10), ...ligne(1330, 520, 5), ...ligne(1420, 360, 4, 34), ...surCâble(1800, 520, 2660, 720, 10), ...ligne(2680, 720, 5),
    ...ligne(2820, 560, 4, 34), ...surCâble(3180, 720, 4040, 815, 10), ...ligne(4080, 820, 5), ...ligne(4220, 660, 4, 34), ...surCâble(4600, 820, 5390, 900, 10), ...ligne(5430, 900, 6),
    ['g', 1500, 360], ['g', 4330, 660], ['f', 350, 220, 1], ['f', 1460, 360, 2], ['f', 2850, 560, 2], ['f', 4250, 660, 3], ['f', 5500, 900, 3], ['k', 600, 190],
    ...lettres([400, 215], [1480, 360], [2250, 641], [2940, 560], [3600, 792], [5000, 876]),
    ...croquis([270, 110, 0], [1530, 360, 1], [2860, 560, 2], [4270, 660, 3]),
  ],
}

// Le camp de Jane : les babouins saccagent le camp des explorateurs. Tentes élastiques, tables, caisses ; Jane et son père regardent.
const niveauJane = {
  id: 'jane', récit: 'Des explorateurs ont installé leur camp dans la jungle. Les babouins en profitent pour tout saccager ! Tarzan y découvre Jane et son père.',
  nom: 'Le camp de Jane', sous: 'Babouins, tentes élastiques et croquis éparpillés', thème: 4, largeur: 5200, hauteur: 780, début: [110, 640], par: 150,
  solides: [[0, 640, 1500, 300], [1620, 640, 1000, 300], [2740, 640, 2460, 300], [520, 592, 48, 48], [568, 544, 48, 96], [1100, 592, 56, 48], [2000, 592, 48, 48], [2048, 544, 48, 96], [3300, 592, 56, 48], [4000, 560, 60, 80]],
  branches: [[300, 540, 150], [900, 540, 160], [2300, 540, 150], [3000, 540, 170], [3600, 540, 160], [4400, 540, 170], [650, 420, 170], [1800, 420, 170], [3100, 420, 170], [4150, 420, 170]],
  pentes: [], lianes: [], grimpes: [], cordes: [],
  ressorts: [[700, 626, 'tente'], [1850, 626, 'tente'], [3150, 626, 'tente'], [4200, 626, 'tente']],
  caisses: [[800, 608, 'f'], [1400, 608, 'g'], [2500, 608, 'f'], [3700, 608, 'g'], [4800, 608, 'f']],
  cachettes: [[620, 640, 'b'], [1300, 640, 'g'], [2600, 640, 'b'], [3900, 640, 'f'], [4900, 640, 'b']],
  points: [[1010, 640], [1640, 640], [2760, 640], [3980, 640]],
  ennemis: [['singe', 400, 640, 200, 500], ['singe', 950, 640, 700, 1090], ['lémurien', 1300, 640, 1160, 1480], ['singe', 1900, 640, 1700, 1990], ['singe', 2300, 640, 2110, 2600], ['serpent', 2900, 640, 2760, 3290],
    ['singe', 3450, 640, 3360, 3990], ['lémurien', 3700, 640, 3360, 3990], ['aigle', 4300, 480, 4100, 4500], ['singe', 4600, 640, 4220, 4980], ['grenouille', 4850, 640, 4700, 5100]],
  figurants: [['terk', 250, 640, 1, 'Les tentes sont élastiques : rebondis dessus pour atteindre les croquis de Jane !', 230], ['porter', 1350, 640, -1, 'Mes notes ! Mes instruments ! Ces singes ont tout bouleversé…', 230], ['jane', 3420, 640, -1, 'Tu nous as sauvés des babouins ! Comment fais-tu pour grimper ainsi ?', 240]],
  arrivée: { x: 5080, y: 540, l: 70, h: 100 },
  objets: [
    ...ligne(160, 600, 5), ...ligne(320, 500, 4, 32), ...ligne(660, 380, 4, 36), ...ligne(930, 500, 4, 36), ...ligne(1150, 600, 6), ...ligne(1660, 600, 6), ...ligne(1820, 380, 4, 36), ...ligne(2120, 600, 6),
    ...ligne(2320, 500, 4, 32), ...ligne(2780, 600, 6), ...ligne(3020, 500, 4, 36), ...ligne(3120, 380, 4, 36), ...ligne(3620, 500, 4, 36), ...ligne(4000, 520, 2), ...ligne(4170, 380, 4, 36), ...ligne(4420, 500, 4, 36), ...ligne(4600, 600, 6),
    ['g', 700, 380], ['g', 3150, 380], ['f', 340, 500, 1], ['f', 1850, 380, 2], ['f', 3650, 500, 2], ['f', 4250, 380, 3], ['j', 1280, 600], ['k', 2200, 600],
    ...lettres([360, 500], [960, 500], [2360, 500], [3060, 500], [3650, 500], [4450, 500]),
    ...croquis([720, 380, 0], [1870, 380, 1], [3190, 380, 2], [4240, 380, 3]),
  ],
}

// Les captifs : de nuit, dans le camp de Clayton. Brise les quatre cages pour que la cabane s'ouvre.
const niveauCaptifs = {
  id: 'captifs', récit: 'Clayton a capturé des gorilles pour les emmener loin de la jungle. À la faveur de la nuit, Tarzan se glisse dans son camp pour briser les cages.',
  nom: 'Les captifs', sous: 'Brise les 4 cages avant l\'aube', thème: 6, largeur: 5200, hauteur: 820, début: [110, 700], par: 170,
  solides: [[0, 700, 1000, 300], [1100, 700, 900, 300], [2100, 700, 1100, 300], [3300, 700, 900, 300], [4300, 700, 900, 300], [2320, 520, 460, 40], [1560, 664, 44, 36], [3000, 664, 44, 36]],
  branches: [[450, 590, 150], [2040, 580, 120], [2200, 520, 125], [3000, 520, 150], [3600, 560, 160], [4500, 580, 150]],
  grimpes: [[2260, 520, 700]],
  pentes: [], lianes: [], cordes: [], ressorts: [[800, 686], [3850, 686]],
  cages: [[1500, 700, 'kala'], [2550, 520, 'terk'], [3560, 700, 'gorille'], [4680, 700, 'gorille']],
  caisses: [[300, 668, 'f'], [1250, 668, 'g'], [3400, 668, 'f'], [4400, 668, 'f']],
  cachettes: [[700, 700, 'b'], [1900, 700, 'g'], [2900, 700, 'f'], [4100, 700, 'b']],
  points: [[1120, 700], [2120, 700], [3320, 700], [4320, 700]],
  ennemis: [['chasseur', 700, 700, 560, 960], ['chasseur', 1250, 700, 1120, 1420], ['toucan', 1800, 560, 1550, 2000], ['chasseur', 2500, 700, 2400, 2760], ['rhino', 2900, 700, 2800, 3150], ['chasseur', 3400, 700, 3330, 3500],
    ['chasseur', 3900, 700, 3700, 4150], ['grenouille', 4000, 700, 3850, 4180], ['chasseur', 4500, 700, 4380, 4640], ['rhino', 4900, 700, 4800, 5150]],
  figurants: [['terk', 300, 700, 1, 'Les gardes dorment mal : lance des fruits, ou plonge (↓) à côté d\'une cage pour la briser !', 230], ['kala', 1620, 700, -1, 'Merci, mon Tarzan ! Libère aussi les autres.', 210]],
  arrivée: { x: 5090, y: 600, l: 70, h: 100 },
  objets: [
    ...ligne(160, 660, 5), ...ligne(470, 550, 4, 34), ...ligne(1130, 660, 5), ...ligne(1650, 660, 6), ...ligne(2050, 540, 3, 34), ...arc(2200, 2330, 480, 50, 4), ...ligne(2340, 480, 8, 36), ...ligne(2130, 660, 5), ...ligne(2830, 660, 4),
    ...ligne(3020, 480, 4, 34), ...ligne(3340, 660, 5), ...ligne(3620, 520, 4, 36), ...ligne(4330, 660, 5), ...ligne(4520, 540, 4, 34), ...ligne(4800, 660, 5),
    ['j', 600, 660], ['j', 2100, 660], ['j', 3320, 660], ['g', 2500, 480], ['g', 3650, 520], ['f', 350, 660, 1], ['f', 2400, 480, 2], ['f', 3050, 480, 3], ['f', 4550, 540, 3], ['k', 1000, 660],
    ...lettres([480, 550], [1180, 640], [2060, 540], [2600, 480], [3050, 480], [4550, 540]),
    ...croquis([2330, 470, 0], [2990, 620, 1], [3650, 510, 2], [4900, 620, 3]),
  ],
}

export const NIVEAUX = [niveau1, niveau2, niveauTantor, niveauRuée, niveau3, niveauNage, niveauMarais, niveauDescente, niveauJane, niveauCamp, niveauCaptifs, niveauClayton, niveau4]
export const COMPTE_NIVEAUX = NIVEAUX.length
export const ID = id => NIVEAUX.findIndex(n => n.id === id)   // numéro d'un niveau d'après son identifiant (la sauvegarde et les tests ne dépendent pas de l'ordre)
export const LETTRES = ['T', 'A', 'R', 'Z', 'A', 'N']
