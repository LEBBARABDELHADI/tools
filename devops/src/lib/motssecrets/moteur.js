// Moteur de « Mots secrets » : pur (aucun DOM), déterministe, testable sous Node.
// Un espion connaît les mots à trouver et donne un indice d'un seul mot ; son équipier devine.
// Deux façons de jouer :
//   • « duo »      : deux espions qui coopèrent (chacun a sa clé secrète), 15 agents à trouver avant la fin du temps ;
//   • « classique » : deux équipes (Rouge et Bleu), chacune avec un espion qui connaît la clé commune.
// Une partie est un journal d'événements : [début, ['i', mot, n], ['d', case], ['f'], …].
// L'état se déduit du journal (rejouer) : deux appareils qui ont le même journal ont la même partie.
import { MOTS } from './mots.js'

export const TAILLE = 25
export const JETONS = { facile: 11, normal: 9, difficile: 7 }

// ---------- hasard déterministe ----------
// Entier 32 bits tiré d'un texte (code de partie) : mêmes entrées, même grille, sur n'importe quel appareil.
export function graine(texte) {
  let h1 = 0xdeadbeef, h2 = 0x41c6ce57
  for (let i = 0; i < texte.length; i++) { const c = texte.charCodeAt(i); h1 = Math.imul(h1 ^ c, 2654435761); h2 = Math.imul(h2 ^ c, 1597334677) }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909)
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909)
  return (h1 ^ h2) >>> 0
}
export function hasard(g) {   // mulberry32
  let a = g >>> 0
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
}
export function mélanger(tab, rnd) {
  const t = tab.slice()
  for (let i = t.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [t[i], t[j]] = [t[j], t[i]] }
  return t
}
// Code de partie lisible (sans lettres ambiguës) : 5 caractères
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
export function codeAléatoire(rnd = Math.random) { let c = ''; for (let i = 0; i < 5; i++) c += ALPHABET[Math.floor(rnd() * ALPHABET.length)]; return c }
export const codeValide = c => typeof c === 'string' && /^[A-HJ-NP-Z2-9]{5}$/.test(c.toUpperCase())

// ---------- tirage de la grille et des clés ----------
export const tirerMots = (rnd, liste = MOTS) => mélanger(liste, rnd).slice(0, TAILLE)

// Équipes : 9 cibles pour l'équipe qui commence, 8 pour l'autre, 7 passants innocents, 1 piège (X)
export function cléÉquipes(rnd) {
  const début = rnd() < 0.5 ? 'R' : 'B', autre = début === 'R' ? 'B' : 'R'
  return { clé: mélanger([...Array(9).fill(début), ...Array(8).fill(autre), ...Array(7).fill('N'), 'X'], rnd).join(''), début }
}
// Duo : deux clés de 25 lettres (V = agent, N = passant, X = piège), 9 agents et 3 pièges chacune.
// Sur la grille : 3 agents communs, 6 agents propres à chaque joueur, 1 piège commun, des pièges qui sont des agents pour l'autre…
const RÉPARTITION_DUO = [['V', 'V', 3], ['V', 'N', 5], ['V', 'X', 1], ['N', 'V', 5], ['X', 'V', 1], ['N', 'X', 1], ['X', 'N', 1], ['X', 'X', 1], ['N', 'N', 7]]
export function clésDuo(rnd) {
  const m = mélanger(RÉPARTITION_DUO.flatMap(([a, b, n]) => Array(n).fill([a, b])), rnd)
  return { A: m.map(p => p[0]).join(''), B: m.map(p => p[1]).join('') }
}

// Événement de début d'une partie (le premier du journal). Il contient tout : grille, clés, réglages.
export function débutDePartie({ mode = 'duo', code, jetons = JETONS.normal, noms = {}, liste } = {}) {
  const c = (code || codeAléatoire()).toUpperCase(), rnd = hasard(graine(`mots-secrets|${mode}|${c}`))
  const mots = tirerMots(rnd, liste)
  if (mode === 'classique') { const { clé, début } = cléÉquipes(rnd); return { v: 1, mode, code: c, mots, clé, début, noms: { R: noms.R || 'Rouge', B: noms.B || 'Bleu' } } }
  const { A, B } = clésDuo(rnd)
  return { v: 1, mode: 'duo', code: c, mots, A, B, jetons, noms: { A: noms.A || 'Joueur 1', B: noms.B || 'Joueur 2' } }
}

// ---------- état d'une partie ----------
const vide = () => Array(TAILLE).fill(false)
// Un début de partie peut venir d'un autre téléphone ou d'une sauvegarde abîmée : tout est vérifié (types, longueurs, alphabets) avant d'être utilisé.
const cléOk = (k, alphabet) => typeof k === 'string' && k.length === TAILLE && [...k].every(c => alphabet.includes(c))
const nomOk = (n, défaut) => (typeof n === 'string' && n.trim() ? n.trim().slice(0, 14) : défaut)
export function nouvelÉtat(d) {
  if (!d || (d.mode !== 'duo' && d.mode !== 'classique') || typeof d.code !== 'string' || d.code.length > 12) throw new Error('début de partie invalide')
  if (!Array.isArray(d.mots) || d.mots.length !== TAILLE || !d.mots.every(m => typeof m === 'string' && m.length > 0 && m.length <= 30)) throw new Error('mots invalides')
  if (d.mode === 'duo') {
    if (!cléOk(d.A, 'VNX') || !cléOk(d.B, 'VNX')) throw new Error('clés invalides')
    if (!Number.isInteger(d.jetons) || d.jetons < 1 || d.jetons > 30) throw new Error('jetons invalides')
    const agentsTotal = [...d.A].filter((c, i) => c === 'V' || d.B[i] === 'V').length
    return { mode: 'duo', code: d.code, mots: d.mots, clés: { A: d.A, B: d.B }, noms: { A: nomOk(d.noms?.A, 'Joueur 1'), B: nomOk(d.noms?.B, 'Joueur 2') }, donneur: 'A', phase: 'indice', indice: null, essais: 0, vertes: vide(), passants: { A: vide(), B: vide() },
      jetons: d.jetons, jetonsMax: d.jetons, tour: 1, agentsTotal, historique: [], dernier: null, fin: null }
  }
  if (!cléOk(d.clé, 'RBNX') || (d.début !== 'R' && d.début !== 'B')) throw new Error('clé invalide')
  const reste = { R: [...d.clé].filter(c => c === 'R').length, B: [...d.clé].filter(c => c === 'B').length }
  return { mode: 'classique', code: d.code, mots: d.mots, clé: d.clé, noms: { R: nomOk(d.noms?.R, 'Rouge'), B: nomOk(d.noms?.B, 'Bleu') }, équipe: d.début, début: d.début, phase: 'indice', indice: null, essais: 0, révélées: vide(), reste, tour: 1, historique: [], dernier: null, fin: null }
}

const autreJoueur = j => (j === 'A' ? 'B' : 'A')    // duo : Joueur 1 (A) / Joueur 2 (B)
const autreÉquipe = é => (é === 'R' ? 'B' : 'R')    // équipes : Rouge (R) / Bleu (B)

// Applique un événement : renvoie le nouvel état, ou null si l'événement n'est pas permis à ce moment-là.
export function appliquer(s, e) {
  if (!s || s.fin || !Array.isArray(e)) return null
  return s.mode === 'duo' ? appliquerDuo(s, e) : appliquerClassique(s, e)
}

function indiceValide(e) { return typeof e[1] === 'string' && e[1].length > 0 && e[1].length <= 30 && Number.isInteger(e[2]) && e[2] >= 0 && e[2] <= 9 }

function appliquerDuo(s, e) {
  const [t] = e
  if (t === 'i') {
    if (s.phase !== 'indice' || !indiceValide(e)) return null
    return { ...s, phase: 'devine', indice: { mot: e[1], n: e[2] }, essais: 0, dernier: null, historique: [...s.historique, { t: 'i', qui: s.donneur, mot: e[1], n: e[2], tour: s.tour }] }
  }
  if (s.phase !== 'devine') return null
  const donneur = s.donneur
  if (t === 'd') {
    const i = e[1]
    if (!Number.isInteger(i) || i < 0 || i >= TAILLE || s.vertes[i] || s.passants[donneur][i]) return null
    const clé = s.clés[donneur][i], vertes = s.vertes.slice(), passants = { A: s.passants.A.slice(), B: s.passants.B.slice() }
    let suivant = { ...s, vertes, passants, essais: s.essais + 1 }, res
    if (clé === 'V') {
      vertes[i] = true; res = 'ok'
      if (vertes.filter(Boolean).length === s.agentsTotal) { suivant.fin = { victoire: true, raison: 'agents' }; res = 'gagné' }
    } else if (clé === 'N') {
      passants[donneur][i] = true; res = 'passant'; suivant = finDeTourDuo(suivant)
    } else { res = 'piège'; suivant.fin = { victoire: false, raison: 'piège' } }
    suivant.dernier = { i, res, qui: donneur }
    suivant.historique = [...s.historique, { t: 'd', qui: donneur, i, res, tour: s.tour }]
    return suivant
  }
  if (t === 'f') {
    if (s.essais < 1) return null
    const suivant = finDeTourDuo({ ...s })
    suivant.dernier = { res: 'fin', qui: donneur }
    suivant.historique = [...s.historique, { t: 'f', qui: donneur, tour: s.tour }]
    return suivant
  }
  return null
}
// Fin de tour : un jeton de temps est utilisé, les rôles s'échangent ; sans jeton restant, c'est perdu.
function finDeTourDuo(s) {
  const jetons = s.jetons - 1
  return { ...s, jetons, donneur: autreJoueur(s.donneur), phase: 'indice', indice: null, essais: 0, tour: s.tour + 1, fin: jetons <= 0 ? { victoire: false, raison: 'temps' } : s.fin }
}

function appliquerClassique(s, e) {
  const [t] = e
  if (t === 'i') {
    if (s.phase !== 'indice' || !indiceValide(e)) return null
    return { ...s, phase: 'devine', indice: { mot: e[1], n: e[2] }, essais: 0, dernier: null, historique: [...s.historique, { t: 'i', qui: s.équipe, mot: e[1], n: e[2], tour: s.tour }] }
  }
  if (s.phase !== 'devine') return null
  const équipe = s.équipe
  if (t === 'd') {
    const i = e[1]
    if (!Number.isInteger(i) || i < 0 || i >= TAILLE || s.révélées[i]) return null
    const couleur = s.clé[i], révélées = s.révélées.slice(), reste = { ...s.reste }
    révélées[i] = true
    let suivant = { ...s, révélées, reste }, res
    if (couleur === 'X') { res = 'piège'; suivant.fin = { gagnant: autreÉquipe(équipe), raison: 'piège' } }
    else if (couleur === 'N') { res = 'passant'; suivant = finDeTourClassique(suivant) }
    else {
      reste[couleur]--
      if (reste[couleur] === 0) { res = couleur === équipe ? 'gagné' : 'autre'; suivant.fin = { gagnant: couleur, raison: 'cibles' } }
      else if (couleur === équipe) {
        res = 'ok'; suivant.essais = s.essais + 1
        if (s.indice.n > 0 && suivant.essais >= s.indice.n + 1) suivant = finDeTourClassique(suivant)   // n + 1 essais au plus (« 0 » : sans limite)
      } else { res = 'autre'; suivant = finDeTourClassique(suivant) }
    }
    suivant.dernier = { i, res, qui: équipe }
    suivant.historique = [...s.historique, { t: 'd', qui: équipe, i, res, tour: s.tour }]
    return suivant
  }
  if (t === 'f') {
    if (s.essais < 1) return null
    const suivant = finDeTourClassique({ ...s })
    suivant.dernier = { res: 'fin', qui: équipe }
    suivant.historique = [...s.historique, { t: 'f', qui: équipe, tour: s.tour }]
    return suivant
  }
  return null
}
const finDeTourClassique = s => ({ ...s, équipe: autreÉquipe(s.équipe), phase: 'indice', indice: null, essais: 0, tour: s.tour + 1 })

// Rejoue un journal entier. Renvoie l'état et le nombre d'événements acceptés (un événement refusé arrête la lecture).
export function rejouer(journal) {
  let état = nouvelÉtat(journal[0]), n = 1
  for (; n < journal.length; n++) { const s = appliquer(état, journal[n]); if (!s) break; état = s }
  return { état, acceptés: n, complet: n === journal.length }
}
// Ajoute un événement à un journal s'il est permis : renvoie { journal, état } ou null.
export function ajouter(journal, e) {
  const { état, complet } = rejouer(journal)
  if (!complet) return null
  const s = appliquer(état, e)
  return s ? { journal: [...journal, e], état: s } : null
}
// Le journal b prolonge-t-il le journal a ? (synchronisation entre deux appareils)
export function prolonge(a, b) { return b.length >= a.length && a.every((e, i) => JSON.stringify(e) === JSON.stringify(b[i])) }

// ---------- aides pour l'interface ----------
export const normaliser = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/œ/g, 'oe').replace(/æ/g, 'ae').replace(/[^a-z0-9]/g, '')

// Un indice doit être un seul mot, absent de la grille (ni identique, ni contenu dans un mot visible, ni qui en contient un).
export function vérifierIndice(état, texte) {
  const brut = String(texte ?? '').trim()
  if (!brut) return { ok: false, erreur: 'Écris ton indice.' }
  if (/\s/.test(brut)) return { ok: false, erreur: 'L\'indice doit être un seul mot.' }
  if (!/^[\p{L}'’-]+$/u.test(brut)) return { ok: false, erreur: 'Utilise seulement des lettres.' }
  if (brut.length > 24) return { ok: false, erreur: 'Indice trop long.' }
  const n = normaliser(brut)
  if (n.length < 2) return { ok: false, erreur: 'Indice trop court.' }
  const visibles = état.mots.filter((_, i) => (état.mode === 'duo' ? !état.vertes[i] : !état.révélées[i]))
  for (const m of visibles) {
    const w = normaliser(m)
    if (w === n || (w.length >= 4 && n.length >= 4 && (n.includes(w) || w.includes(n)))) return { ok: false, erreur: `L'indice ne peut pas être ou contenir un mot de la grille (${m.toUpperCase()}).` }
  }
  return { ok: true, mot: brut.toUpperCase() }
}

// Description de chaque carte pour l'affichage. voir : 'A' | 'B' (duo : clé de ce joueur), 'équipes' (classique : clé commune), 'tout' (fin de partie).
export function vueCartes(s, voir = null) {
  return s.mots.map((mot, i) => {
    const c = { i, mot, état: 'cachée', indice: null, marques: [] }
    if (s.mode === 'duo') {
      if (s.vertes[i]) c.état = 'verte'
      else { if (s.passants.A[i]) c.marques.push('A'); if (s.passants.B[i]) c.marques.push('B') }
      if (voir === 'A' || voir === 'B') { if (!s.vertes[i] && !s.passants[voir][i]) c.indice = s.clés[voir][i] }
      else if (voir === 'tout' && !s.vertes[i]) c.indice = `${s.clés.A[i]}${s.clés.B[i]}`
    } else {
      if (s.révélées[i]) c.état = s.clé[i]
      else if (voir === 'équipes' || voir === 'tout') c.indice = s.clé[i]
    }
    return c
  })
}

// Compteurs pour l'en-tête
export function compteurs(s) {
  if (s.mode === 'duo') return { trouvés: s.vertes.filter(Boolean).length, total: s.agentsTotal, jetons: s.jetons, jetonsMax: s.jetonsMax }
  return { reste: s.reste }
}
