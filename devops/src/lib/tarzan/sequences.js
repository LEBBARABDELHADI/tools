// Séquences animées de « Tarzan » : de courts films originaux (personnages et décors 3D du jeu, aucun extrait du film).
// Elles introduisent chaque niveau, se rejouent depuis le menu une fois les 6 lettres T-A-R-Z-A-N du niveau trouvées,
// et deux séquences finales (la fin de l'histoire, puis la séquence secrète du 100 %).
//
// Format : données pures.
//   décor     { thème, eau?, sol?: [x0, x1], props?: [{ type: 'cage'|'tente'|'torche'|'tronc'|'câble', ... }] }   (le sol s'étend de x0 à x1 ; le reste est de l'eau si eau)
//   acteurs   { identifiant: { type: 'tarzan'|'jane'|'porter'|'clayton'|'kala'|'terk'|'tantor'|'animal'|'troupeau', ... } }
//   plans     [{ d: durée en s, cam: [x0, y0, dist0, x1, y1, dist1, angle?], a: { identifiant: { x, y?, face?, anim } }, t: texte, q: qui parle }]
//             x et y peuvent être un nombre ou [début, fin] (déplacement linéaire pendant le plan) ; seuls les acteurs cités sont visibles dans le plan.
// Animations — humains : repos (accroupi, Tarzan seulement), debout, salue, parle, marche, court, saute, victoire ;
//              gorilles : repos, assis, marche, salue, poitrine, joie, parle ; Tantor : repos, marche, trompe ; animaux : rôde, charge.

const tarzan = (o = {}) => ({ type: 'tarzan', ...o })
const enfant = tarzan({ enfant: true })

export const SÉQUENCES = {
  jungle: {
    titre: 'Bienvenue dans la jungle', décor: { thème: 0 },
    acteurs: { tarzan: enfant, kala: { type: 'kala' } },
    plans: [
      { d: 3.8, cam: [0, 34, 330, 0, 34, 230], a: { kala: { x: 26, face: -1, anim: 'assis' }, tarzan: { x: -22, face: 1, anim: 'repos' } }, t: 'Au cœur de la jungle, une maman gorille a recueilli un tout petit d\'homme.', q: '' },
      { d: 3.4, cam: [4, 34, 150, 4, 38, 118], a: { kala: { x: 26, face: -1, anim: 'parle' }, tarzan: { x: -22, face: 1, anim: 'debout' } }, t: 'Tu n\'es pas comme nous, mon petit… mais tu es ma famille.', q: 'Kala' },
      { d: 3.6, cam: [-40, 34, 290, 170, 34, 290], a: { tarzan: { x: [-60, 150], face: 1, anim: 'court' }, kala: { x: 26, face: 1, anim: 'salue' } }, t: 'Tarzan rêve de courir sur les troncs géants…', q: '' },
      { d: 3.2, cam: [150, 60, 240, 230, 70, 200], a: { tarzan: { x: [150, 230], y: [0, 34], face: 1, anim: 'saute' } }, t: '…et de se balancer de liane en liane !', q: '' },
    ],
  },
  singe: {
    titre: 'Être un singe', décor: { thème: 1 },
    acteurs: { tarzan: enfant, terk: { type: 'terk' } },
    plans: [
      { d: 3.6, cam: [0, 30, 300, 0, 30, 210], a: { terk: { x: 42, face: -1, anim: 'poitrine' }, tarzan: { x: -30, face: 1, anim: 'debout' } }, t: 'Terk, la jeune gorille, se moque gentiment de Tarzan : il ne sait pas se déplacer comme les singes.', q: '' },
      { d: 3.2, cam: [6, 30, 140, 6, 34, 112], a: { terk: { x: 42, face: -1, anim: 'parle' }, tarzan: { x: -26, face: 1, anim: 'parle' } }, t: 'Pour être un vrai singe, il faut voler d\'arbre en arbre !', q: 'Terk' },
      { d: 3.6, cam: [-30, 40, 300, 200, 60, 260], a: { terk: { x: [42, 200], face: 1, anim: 'marche' }, tarzan: { x: [-30, 120], face: 1, anim: 'court' } }, t: 'Le défi est lancé : en route par les troncs, les lianes et les cordes !', q: '' },
    ],
  },
  tantor: {
    titre: 'Sur le dos de Tantor', décor: { thème: 0, eau: true, sol: [-700, 10] },
    acteurs: { tarzan: enfant, terk: { type: 'terk' }, tantor: { type: 'tantor' } },
    plans: [
      { d: 3.8, cam: [60, 44, 360, 60, 44, 260], a: { terk: { x: -80, face: 1, anim: 'salue' }, tarzan: { x: -36, face: 1, anim: 'debout' }, tantor: { x: 170, face: -1, anim: 'repos' } }, t: 'Sur la rive, Terk présente Tarzan à son ami Tantor, un éléphanteau un peu peureux.', q: '' },
      { d: 3.2, cam: [150, 62, 200, 150, 64, 160], a: { tantor: { x: 170, face: -1, anim: 'trompe' } }, t: 'L\'eau est profonde, mais moi, j\'ai pied !', q: 'Tantor' },
      { d: 3.8, cam: [90, 64, 280, 260, 64, 250], a: { tantor: { x: [160, 280], face: 1, anim: 'marche' }, tarzan: { x: [160, 280], y: 62, face: 1, anim: 'debout' }, terk: { x: [150, 270], y: 62, face: 1, anim: 'salue', échelle: 1 } }, t: 'Grimpe sur mon dos : je vous fais traverser !', q: 'Tantor' },
    ],
  },
  ruée: {
    titre: 'La ruée', décor: { thème: 1 },
    acteurs: { tarzan: tarzan(), troupeau: { type: 'troupeau' } },
    plans: [
      { d: 3.4, cam: [0, 40, 330, 0, 40, 260], a: { tarzan: { x: 20, face: 1, anim: 'debout' } }, t: 'Tarzan a grandi. Mais la jungle tremble : un troupeau d\'éléphants affolés dévale la piste !', q: '' },
      { d: 3.8, cam: [-40, 40, 310, 120, 40, 310], a: { troupeau: { x: [-250, 40], face: 1 }, tarzan: { x: [0, 230], face: 1, anim: 'court' } }, t: 'Cours, Tarzan ! Ne t\'arrête surtout pas !', q: '' },
    ],
  },
  gorge: {
    titre: 'La gorge de la panthère', décor: { thème: 2 },
    acteurs: { tarzan: tarzan(), kala: { type: 'kala' }, sabor: { type: 'animal', nom: 'panthère' } },
    plans: [
      { d: 3.6, cam: [-30, 40, 330, -20, 40, 250], a: { kala: { x: -130, face: 1, anim: 'repos' }, tarzan: { x: -50, face: 1, anim: 'debout' } }, t: 'Devenu grand, Tarzan veille sur sa famille de gorilles.', q: '' },
      { d: 3.6, cam: [200, 40, 280, 190, 40, 210], a: { sabor: { x: [300, 200], face: -1, anim: 'rôde' } }, t: 'Mais Sabor, la panthère, rôde dans la gorge…', q: '' },
      { d: 3.4, cam: [40, 44, 190, 20, 46, 150], a: { tarzan: { x: -10, face: 1, anim: 'parle' } }, t: 'Je vais l\'affronter. Restez derrière moi !', q: 'Tarzan' },
    ],
  },
  nage: {
    titre: 'À la nage', décor: { thème: 3, eau: true, sol: [-700, 20] },
    acteurs: { tarzan: tarzan(), croco1: { type: 'animal', nom: 'croco' }, croco2: { type: 'animal', nom: 'croco' } },
    plans: [
      { d: 3.6, cam: [60, 30, 340, 60, 30, 250], a: { tarzan: { x: -20, face: 1, anim: 'debout' }, croco1: { x: 190, y: -4, face: -1, anim: 'rôde' } }, t: 'Pour rejoindre l\'autre rive, il faut traverser la rivière…', q: '' },
      { d: 3.4, cam: [220, 20, 220, 220, 20, 170], a: { croco1: { x: 190, y: -4, face: -1, anim: 'rôde' }, croco2: { x: 290, y: -4, face: -1, anim: 'rôde' } }, t: '…là où guettent les crocodiles.', q: '' },
      { d: 3.0, cam: [0, 30, 220, 140, 30, 240], a: { tarzan: { x: [-20, 60], y: [0, 6], face: 1, anim: 'saute' } }, t: 'Tarzan prend une grande inspiration et plonge !', q: '' },
    ],
  },
  marais: {
    titre: 'Le marais', décor: { thème: 5, eau: true, sol: [-700, 20], props: [{ type: 'tronc', x: 120, w: 110 }, { type: 'tronc', x: 260, w: 110 }] },
    acteurs: { tarzan: tarzan(), alli: { type: 'animal', nom: 'alligator' }, terk: { type: 'terk' } },
    plans: [
      { d: 3.6, cam: [90, 40, 340, 90, 40, 260], a: { tarzan: { x: -20, face: 1, anim: 'debout' }, terk: { x: -90, face: 1, anim: 'parle' } }, t: 'Un marais brumeux barre la route. Des troncs flottent sur l\'eau noire…', q: '' },
      { d: 3.6, cam: [200, 20, 240, 200, 20, 180], a: { alli: { x: [320, 200], y: -4, face: -1, anim: 'rôde' } }, t: '…mais des alligators y font la sieste, un œil ouvert.', q: '' },
      { d: 3.2, cam: [20, 40, 220, 250, 44, 230], a: { tarzan: { x: [-20, 120], y: [0, 14], face: 1, anim: 'saute' } }, t: 'Saute de tronc en tronc sans tomber à l\'eau !', q: '' },
    ],
  },
  descente: {
    titre: 'La descente', décor: { thème: 1, props: [{ type: 'câble', de: [30, 70], vers: [480, -60] }] },
    acteurs: { tarzan: tarzan(), terk: { type: 'terk' } },
    plans: [
      { d: 3.6, cam: [100, 50, 360, 100, 40, 280], a: { tarzan: { x: -10, face: 1, anim: 'debout' }, terk: { x: -70, face: 1, anim: 'poitrine' } }, t: 'Du haut de la falaise, des lianes tendues plongent vers la vallée.', q: '' },
      { d: 3.6, cam: [60, 50, 300, 360, -10, 300], a: { tarzan: { x: [40, 400], y: [64, -50], face: 1, anim: 'saute' } }, t: 'Accroche-toi et laisse-toi glisser !', q: '' },
    ],
  },
  jane: {
    titre: 'Le camp de Jane', décor: { thème: 4, props: [{ type: 'tente', x: 60 }, { type: 'tente', x: 250 }] },
    acteurs: { tarzan: tarzan(), jane: { type: 'jane' }, porter: { type: 'porter' }, b1: { type: 'animal', nom: 'singe' }, b2: { type: 'animal', nom: 'singe' } },
    plans: [
      { d: 3.6, cam: [100, 40, 360, 100, 40, 270], a: { porter: { x: 20, face: -1, anim: 'parle' }, b1: { x: [260, 150], face: -1, anim: 'rôde' }, b2: { x: [320, 200], face: -1, anim: 'rôde' } }, t: 'Des explorateurs ont planté leur camp. Les babouins en profitent pour tout saccager !', q: '' },
      { d: 3.4, cam: [20, 42, 170, 20, 44, 140], a: { porter: { x: 20, face: -1, anim: 'parle' }, jane: { x: -30, face: 1, anim: 'parle' } }, t: 'Mes notes ! Mes instruments ! Ces singes ont tout bouleversé !', q: 'Professeur Porter' },
      { d: 3.4, cam: [0, 46, 180, 40, 48, 150], a: { jane: { x: -20, face: 1, anim: 'salue' }, tarzan: { x: 70, face: -1, anim: 'debout' } }, t: 'Là-haut… quelqu\'un nous observe. Tarzan rencontre Jane.', q: '' },
    ],
  },
  chasseurs: {
    titre: 'Le camp des chasseurs', décor: { thème: 4, props: [{ type: 'tente', x: -40 }, { type: 'tente', x: 200 }] },
    acteurs: { clayton: { type: 'clayton' }, h1: { type: 'animal', nom: 'chasseur' }, tarzan: tarzan() },
    plans: [
      { d: 3.6, cam: [60, 44, 330, 60, 44, 250], a: { clayton: { x: 60, face: -1, anim: 'parle' }, h1: { x: 140, face: -1, anim: 'rôde' } }, t: 'Clayton, le chasseur, a installé son camp au cœur de la jungle.', q: '' },
      { d: 3.4, cam: [60, 50, 170, 60, 52, 140], a: { clayton: { x: 60, face: -1, anim: 'parle' } }, t: 'Ces gorilles valent une fortune. Montrez-moi leur piste !', q: 'Clayton' },
      { d: 3.2, cam: [-120, 44, 280, -40, 44, 220], a: { tarzan: { x: [-210, -90], face: 1, anim: 'marche' } }, t: 'Tarzan s\'y faufile, une lance à la main.', q: '' },
    ],
  },
  captifs: {
    titre: 'Les captifs', décor: { thème: 6, props: [{ type: 'torche', x: -60 }, { type: 'torche', x: 220 }, { type: 'cage', x: 70, qui: 'kala' }, { type: 'cage', x: 150, qui: 'terk' }] },
    acteurs: { tarzan: tarzan() },
    plans: [
      { d: 3.8, cam: [100, 44, 340, 100, 44, 250], a: { tarzan: { x: [-160, -60], face: 1, anim: 'marche' } }, t: 'La nuit est tombée. Clayton a enfermé des gorilles dans des cages.', q: '' },
      { d: 3.6, cam: [100, 40, 220, 100, 40, 160], a: { tarzan: { x: 10, face: 1, anim: 'parle' } }, t: 'Il faut les libérer avant l\'aube.', q: 'Tarzan' },
    ],
  },
  clayton: {
    titre: 'Face à Clayton', décor: { thème: 4, props: [{ type: 'torche', x: 230 }, { type: 'torche', x: -120 }] },
    acteurs: { tarzan: tarzan(), clayton: { type: 'clayton' } },
    plans: [
      { d: 3.6, cam: [60, 46, 320, 60, 46, 240], a: { clayton: { x: 150, face: -1, anim: 'debout' }, tarzan: { x: -30, face: 1, anim: 'debout' } }, t: 'Le moment est venu : Tarzan affronte Clayton.', q: '' },
      { d: 3.4, cam: [150, 52, 170, 150, 54, 140], a: { clayton: { x: 150, face: -1, anim: 'parle' } }, t: 'Cette jungle sera à moi, petit sauvage !', q: 'Clayton' },
      { d: 3.4, cam: [-30, 46, 170, -30, 48, 140], a: { tarzan: { x: -30, face: 1, anim: 'parle' } }, t: 'Laisse ma famille tranquille !', q: 'Tarzan' },
    ],
  },
  bonus: {
    titre: 'Clairière des croquis', décor: { thème: 1 },
    acteurs: { tarzan: tarzan(), jane: { type: 'jane' }, terk: { type: 'terk' } },
    plans: [
      { d: 3.6, cam: [10, 40, 320, 10, 40, 240], a: { jane: { x: -40, face: 1, anim: 'salue' }, tarzan: { x: 30, face: -1, anim: 'debout' }, terk: { x: 100, face: -1, anim: 'joie' } }, t: 'Les croquis de Jane ont tous été retrouvés : la clairière secrète s\'ouvre !', q: '' },
      { d: 3.4, cam: [-5, 44, 170, -5, 46, 140], a: { jane: { x: -40, face: 1, anim: 'parle' }, tarzan: { x: 30, face: -1, anim: 'parle' } }, t: 'Mes dessins ! Tu les as tous rapportés. Merci, Tarzan.', q: 'Jane' },
    ],
  },
  fin: {
    titre: 'La jungle est à toi !', décor: { thème: 0 },
    acteurs: { tarzan: tarzan(), kala: { type: 'kala' }, terk: { type: 'terk' }, tantor: { type: 'tantor' }, jane: { type: 'jane' }, porter: { type: 'porter' } },
    plans: [
      { d: 3.8, cam: [0, 40, 360, 0, 40, 280], a: { tarzan: { x: 0, face: 1, anim: 'victoire' }, kala: { x: -70, face: 1, anim: 'salue' }, terk: { x: 70, face: -1, anim: 'joie' } }, t: 'Clayton est vaincu. La jungle a retrouvé la paix.', q: '' },
      { d: 3.8, cam: [30, 44, 400, 30, 44, 330], a: { jane: { x: -120, face: 1, anim: 'salue' }, porter: { x: -70, face: 1, anim: 'parle' }, tarzan: { x: 20, face: 1, anim: 'debout' }, kala: { x: 90, face: -1, anim: 'poitrine' }, tantor: { x: 190, y: 0, face: -1, anim: 'trompe' } }, t: 'Tarzan est enfin chez lui, entre ses deux mondes, avec tous ses amis.', q: '' },
    ],
  },
  secret: {
    titre: 'Roi de la jungle', décor: { thème: 1 },
    acteurs: { tarzan: tarzan({ variante: 'doré' }), kala: { type: 'kala' }, terk: { type: 'terk' }, jane: { type: 'jane' }, porter: { type: 'porter' }, tantor: { type: 'tantor' } },
    plans: [
      { d: 4.0, cam: [0, 44, 380, 0, 48, 270], a: { tarzan: { x: 0, face: 1, anim: 'victoire' }, kala: { x: -80, face: 1, anim: 'joie' }, terk: { x: 70, face: -1, anim: 'joie' }, jane: { x: -150, face: 1, anim: 'salue' }, porter: { x: 130, face: -1, anim: 'salue' }, tantor: { x: 210, face: -1, anim: 'trompe' } }, t: 'Tu as tout trouvé : chaque lettre, chaque croquis, chaque cachette !', q: '' },
      { d: 3.6, cam: [0, 50, 200, 0, 54, 150], a: { tarzan: { x: 0, face: 1, anim: 'victoire' } }, t: 'Tarzan, roi de la jungle à 100 % !', q: '' },
    ],
  },
}

// Ordre d'affichage dans le menu « Cinéma » : les séquences des niveaux (dans l'ordre du jeu), puis la fin et le secret
export const ORDRE_CINÉMA = ['jungle', 'singe', 'tantor', 'ruée', 'gorge', 'nage', 'marais', 'descente', 'jane', 'chasseurs', 'captifs', 'clayton', 'bonus', 'fin', 'secret']
export const duréeSéquence = id => (SÉQUENCES[id]?.plans || []).reduce((a, p) => a + p.d, 0)
