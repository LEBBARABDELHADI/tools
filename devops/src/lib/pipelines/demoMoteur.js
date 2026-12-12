// Moteur des démos « vidéo » de la formation Pipelines CI/CD : un scénario est une suite d'événements
// (changement d'écran, stage qui démarre, lignes de log, commande tapée, popup, clic…). compiler() calcule
// le début et la durée de chaque événement ; étatÀ(t) reconstruit l'écran à l'instant t (fonction pure :
// on peut avancer, reculer, sauter à un chapitre).
//
// Champs d'un événement (un ou plusieurs) :
//   scène: { outil: 'jenkins'|'gitlab', titre, stages: [...] }   nouvel écran de pipeline
//   terminal: { titre }                                          nouvel écran de terminal
//   fichier: { nom, code }                                       écran d'éditeur (le fichier apparaît)
//   tableau: { titre, menu, lignes: [{ statut, météo, nom, dernier }], file, exécuteurs }   tableau de bord Jenkins
//   surligne: index de ligne, ou 'm<k>' pour une entrée du menu
//   stage: 'Build', état: 'attente'|'cours'|'ok'|'ko'|'ignoré'|'pause'
//   job: 'Build'                                                 GitLab : le log affiché est celui de ce job (il repart de zéro)
//   log: [lignes]           sortie: [lignes]        tape: 'commande'
//   popup: { type, titre, lignes, boutons, clic }    fermer: true
//   artefact: 'demo.jar'    statut: 'SUCCESS'|'FAILURE'|'UNSTABLE'|'ABORTED'|'EN COURS'|'BLOQUÉ'
//   dit: 'sous-titre / voix off'     d: durée imposée (ms)
export const VITESSE = { car: 30, ligne: 130, mot: 330 }
const durDit = t => (t ? Math.max(2400, t.split(/\s+/).length * VITESSE.mot + 600) : 0)

function animation(ev) {
  if (ev.tape) return ev.tape.length * VITESSE.car + 250
  if (ev.log) return ev.log.length * VITESSE.ligne
  if (ev.sortie) return ev.sortie.length * 90
  if (ev.fichier) return ev.fichier.code.split('\n').length * 70
  if (ev.popup) return ev.popup.clic !== undefined ? 2600 : 1800
  if (ev.scène || ev.terminal || ev.tableau) return 500
  if (ev.stage) return ev.état === 'cours' ? 500 : 350
  return 300
}

export function compiler(scénario) {
  // Les actions s'animent pendant la voix off ; une nouvelle phrase attend que la précédente soit finie.
  let t = 0, finVoix = 0
  const pistes = [], chapitres = []
  for (const ev of scénario) {
    if (ev.dit && t < finVoix) t = finVoix
    const anim = animation(ev)
    const d = ev.d ?? anim
    if (ev.scène || ev.terminal || ev.fichier || ev.tableau) chapitres.push({ t, titre: (ev.scène || ev.terminal || ev.fichier || ev.tableau).titre || ev.fichier?.nom })
    pistes.push({ t, d, anim, ev })
    if (ev.dit) finVoix = t + durDit(ev.dit)
    t += d
  }
  return { pistes, durée: Math.max(t, finVoix) + 800, chapitres }
}

export function étatÀ(compilé, t) {
  const s = { surligne: null, scène: null, stages: {}, ordre: [], log: [], term: [], popup: null, sousTitre: '', idDit: -1, artefacts: [], statut: null, job: null }
  compilé.pistes.forEach((p, i) => {
    if (p.t > t) return
    const f = Math.min(1, (t - p.t) / Math.max(1, p.anim))
    const ev = p.ev
    if (ev.dit !== undefined) { s.sousTitre = ev.dit; s.idDit = i }
    if (ev.scène) { s.scène = { type: 'pipeline', ...ev.scène }; s.ordre = ev.scène.stages; s.stages = Object.fromEntries(ev.scène.stages.map(x => [x, 'attente'])); s.log = []; s.popup = null; s.artefacts = []; s.statut = 'EN COURS'; s.job = null }
    if (ev.tableau) { s.scène = { type: 'tableau', ...ev.tableau }; s.popup = null; s.surligne = null }
    if (ev.surligne !== undefined) s.surligne = ev.surligne
    if (ev.terminal) { s.scène = { type: 'terminal', ...ev.terminal }; s.term = []; s.popup = null }
    if (ev.fichier) { s.scène = { type: 'fichier', nom: ev.fichier.nom, code: ev.fichier.code.split('\n').slice(0, Math.ceil(ev.fichier.code.split('\n').length * f)).join('\n') }; s.popup = null }
    if (ev.job) { s.job = ev.job; s.log = [] }
    if (ev.stage) s.stages = { ...s.stages, [ev.stage]: ev.état }
    if (ev.log) s.log = [...s.log, ...ev.log.slice(0, Math.ceil(ev.log.length * f))]
    if (ev.tape) s.term = [...s.term, { type: 'cmd', texte: ev.tape.slice(0, Math.floor(ev.tape.length * f)), enCours: f < 1 }]
    if (ev.sortie) s.term = [...s.term, ...ev.sortie.slice(0, Math.ceil(ev.sortie.length * f)).map(texte => ({ type: 'sortie', texte }))]
    if (ev.popup) s.popup = { ...ev.popup, survol: ev.popup.clic !== undefined && f >= 0.55 ? ev.popup.clic : null, cliqué: ev.popup.clic !== undefined && f >= 0.85 ? ev.popup.clic : null }
    if (ev.fermer) s.popup = null
    if (ev.artefact) s.artefacts = [...s.artefacts, ev.artefact]
    if (ev.statut) s.statut = ev.statut
  })
  return s
}

export const minSec = ms => { const s = Math.max(0, Math.floor(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` }
