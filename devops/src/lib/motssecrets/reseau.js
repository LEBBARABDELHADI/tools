// Liaison en ligne de « Mots secrets » : chacun joue sur son téléphone.
//
// Les deux téléphones se transmettent le journal de la partie (voir moteur.js) par des relais MQTT publics (MQTT sur WebSocket) :
//   • aucun serveur à entretenir : plusieurs relais gratuits sont utilisés en parallèle, il suffit qu'un seul réponde ;
//   • tout est chiffré (AES-GCM, clé tirée du code de la partie) : le relais ne voit ni les mots, ni les cartes secrètes ;
//   • le journal complet est renvoyé à chaque coup et régulièrement (anti-entropie) : un message perdu ou un téléphone qui se
//     reconnecte n'est jamais un problème, et deux téléphones qui ont le même journal ont exactement la même partie ;
//   • un téléphone n'adopte un journal reçu que s'il est valide et prolonge le sien.
// Ce fichier n'a aucune dépendance : le petit client MQTT 3.1.1 (CONNECT, SUBSCRIBE, PUBLISH QoS 0, PING) est écrit ici.
import { codeValide, prolonge, rejouer } from './moteur.js'

// Relais publics (MQTT sur WebSocket sécurisé). Chaque téléphone se connecte à tous ceux qui répondent.
export const RELAIS = ['wss://broker.hivemq.com:8884/mqtt', 'wss://broker.emqx.io:8084/mqtt', 'wss://test.mosquitto.org:8081']

// ---------- octets ----------
const enc = new TextEncoder(), dec = new TextDecoder()
const hex = octets => [...new Uint8Array(octets)].map(b => b.toString(16).padStart(2, '0')).join('')
const enBase64 = octets => { let s = ''; for (const b of octets) s += String.fromCharCode(b); return btoa(s) }
const deBase64 = texte => Uint8Array.from(atob(texte), c => c.charCodeAt(0))
function concat(...parties) {
  const r = new Uint8Array(parties.reduce((n, p) => n + p.length, 0)); let o = 0
  for (const p of parties) { r.set(p, o); o += p.length }
  return r
}
const aléa = n => hex(globalThis.crypto.getRandomValues(new Uint8Array(n)))

// ---------- chiffrement ----------
// Le sujet MQTT et la clé AES se déduisent du code de la partie : sans le code, impossible de retrouver la conversation ni de la lire.
export async function dériver(code) {
  const C = String(code).toUpperCase(), { subtle } = globalThis.crypto
  const sujet = 'ms1/' + hex(await subtle.digest('SHA-256', enc.encode('sujet|' + C))).slice(0, 32)
  const base = await subtle.importKey('raw', enc.encode('clé|' + C), 'PBKDF2', false, ['deriveKey'])
  const clé = await subtle.deriveKey({ name: 'PBKDF2', salt: enc.encode('mots-secrets|v1'), iterations: 60000, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt'])
  return { sujet, clé }
}
export async function chiffrer(clé, objet) {
  const iv = globalThis.crypto.getRandomValues(new Uint8Array(12))
  const chiffré = new Uint8Array(await globalThis.crypto.subtle.encrypt({ name: 'AES-GCM', iv }, clé, enc.encode(JSON.stringify(objet))))
  return enc.encode(`1.${enBase64(iv)}.${enBase64(chiffré)}`)
}
export async function déchiffrer(clé, octets) {
  try {
    const [version, iv, chiffré] = dec.decode(octets).split('.')
    if (version !== '1') return null
    return JSON.parse(dec.decode(await globalThis.crypto.subtle.decrypt({ name: 'AES-GCM', iv: deBase64(iv) }, clé, deBase64(chiffré))))
  } catch { return null }       // mauvaise clé, message altéré ou étranger : ignoré
}

// ---------- MQTT 3.1.1 minimal ----------
const longueurMQTT = n => { const o = []; do { let b = n % 128; n = Math.floor(n / 128); if (n > 0) b |= 128; o.push(b) } while (n > 0); return Uint8Array.from(o) }
const chaîneMQTT = s => { const b = enc.encode(s); return concat(Uint8Array.from([b.length >> 8, b.length & 255]), b) }
export const paquet = (premier, corps) => concat(Uint8Array.from([premier]), longueurMQTT(corps.length), corps)
const PING = Uint8Array.from([0xc0, 0]), DÉCONNEXION = Uint8Array.from([0xe0, 0])
const paquetConnexion = (idClient, garde) => paquet(0x10, concat(chaîneMQTT('MQTT'), Uint8Array.from([4, 0x02, garde >> 8, garde & 255]), chaîneMQTT(idClient)))
const paquetAbonnement = sujet => paquet(0x82, concat(Uint8Array.from([0, 1]), chaîneMQTT(sujet), Uint8Array.from([0])))
export const paquetPublication = (sujet, charge, retenu) => paquet(0x30 | (retenu ? 1 : 0), concat(chaîneMQTT(sujet), charge))

// Accumule les octets reçus et en sort les paquets complets (un paquet peut être coupé, ou plusieurs peuvent arriver ensemble)
export class Flux {
  constructor() { this.tampon = new Uint8Array(0) }
  ajouter(octets) {
    this.tampon = concat(this.tampon, octets)
    const sortie = []
    for (;;) {
      const t = this.tampon
      if (t.length < 2) break
      let longueur = 0, multiplicateur = 1, i = 1, fini = false
      while (i < t.length && i <= 4) { const b = t[i++]; longueur += (b & 127) * multiplicateur; multiplicateur *= 128; if (!(b & 128)) { fini = true; break } }
      if (!fini) { if (i > 4) throw new Error('longueur MQTT invalide'); break }
      if (t.length < i + longueur) break
      sortie.push({ type: t[0] >> 4, drapeaux: t[0] & 15, corps: t.slice(i, i + longueur) })
      this.tampon = t.slice(i + longueur)
    }
    return sortie
  }
}
// Contenu d'un paquet PUBLISH reçu : { sujet, charge }
export function lirePublication({ drapeaux, corps }) {
  const lt = (corps[0] << 8) | corps[1], qos = (drapeaux >> 1) & 3
  return { sujet: dec.decode(corps.slice(2, 2 + lt)), charge: corps.slice(2 + lt + (qos > 0 ? 2 : 0)) }
}

// Connexion à un relais : ouvre le WebSocket, s'abonne au sujet, publie, surveille la liaison et se reconnecte toute seule.
export class ClientMQTT {
  constructor({ url, sujet, WS = globalThis.WebSocket, surMessage, surÉtat, garde = 30, délaiOuverture = 8000, attenteMax = 30000 }) {
    Object.assign(this, { url, sujet, WS, surMessage, surÉtat, garde, délaiOuverture, attenteMax })
    this.idClient = 'ms-' + aléa(6); this.état = 'fermé'; this.échecs = 0; this.ws = null; this.arrêté = false; this.dernierReçu = 0
  }
  changer(état) { if (this.état !== état) { this.état = état; this.surÉtat?.(état, this) } }
  ouvrir() {
    if (this.arrêté || this.ws) return
    this.changer('connexion')
    let ws
    try { ws = new this.WS(this.url, ['mqtt']) } catch { this.échec(null); return }
    ws.binaryType = 'arraybuffer'
    this.ws = ws; this.dernierReçu = Date.now()
    const flux = new Flux()
    this.minuteurOuverture = setTimeout(() => { if (this.ws === ws && this.état !== 'prêt') this.échec(ws) }, this.délaiOuverture)
    ws.onopen = () => { if (this.ws === ws) { try { ws.send(paquetConnexion(this.idClient, this.garde)) } catch { this.échec(ws) } } }
    ws.onmessage = e => {
      if (this.ws !== ws || typeof e.data === 'string') return
      this.dernierReçu = Date.now()
      let paquets
      try { paquets = flux.ajouter(new Uint8Array(e.data)) } catch { this.échec(ws); return }
      for (const p of paquets) { if (this.ws !== ws) break; this.traiter(ws, p) }
    }
    ws.onclose = () => this.échec(ws)
    ws.onerror = () => {}          // « close » suit toujours
  }
  traiter(ws, p) {
    if (p.type === 2) {                                   // CONNACK
      if (p.corps[1] !== 0) this.échec(ws); else ws.send(paquetAbonnement(this.sujet))
    } else if (p.type === 9) {                            // SUBACK
      if (p.corps[p.corps.length - 1] === 0x80) { this.échec(ws); return }
      clearTimeout(this.minuteurOuverture); this.échecs = 0; this.changer('prêt'); this.surveiller(ws)
    } else if (p.type === 3) {                            // PUBLISH
      this.surMessage?.(lirePublication(p).charge)
    }                                                     // PINGRESP (13) : dernierReçu est déjà à jour
  }
  // Silence trop long : la liaison est morte même si le WebSocket ne le dit pas (réseau mobile) → on se reconnecte
  surveiller(ws) {
    clearInterval(this.minuteurGarde)
    this.minuteurGarde = setInterval(() => {
      if (this.ws !== ws) return
      if (Date.now() - this.dernierReçu > this.garde * 1500) { this.échec(ws); return }
      try { ws.send(PING) } catch { this.échec(ws) }
    }, this.garde * 500)
  }
  // Liaison perdue ou refusée : on ferme proprement et on réessaie avec une attente croissante
  échec(ws) {
    if (ws && this.ws !== ws) return
    clearTimeout(this.minuteurOuverture); clearInterval(this.minuteurGarde); clearTimeout(this.reprise)
    const vieux = this.ws; this.ws = null
    if (vieux) { vieux.onopen = vieux.onmessage = vieux.onclose = vieux.onerror = null; try { vieux.close() } catch { /* déjà fermé */ } }
    if (this.arrêté) { this.changer('fermé'); return }
    this.changer('perdu')
    this.échecs++
    this.reprise = setTimeout(() => this.ouvrir(), Math.min(this.attenteMax, 800 * 1.8 ** (this.échecs - 1)) + Math.random() * 400)
  }
  // Retour au premier plan, réseau revenu… : on vérifie la liaison ou on se reconnecte tout de suite
  réveiller() {
    if (this.arrêté) return
    if (this.état === 'prêt') { try { this.ws.send(PING) } catch { this.échec(this.ws) }; const t0 = Date.now(), ws = this.ws; setTimeout(() => { if (this.ws === ws && this.dernierReçu < t0) this.échec(ws) }, 4000) }
    else { clearTimeout(this.reprise); this.échecs = 0; this.ouvrir() }      // une tentative déjà en cours est laissée tranquille (elle expire seule)
  }
  publier(charge, retenu = false) {
    if (this.état !== 'prêt' || !this.ws) return false
    try { this.ws.send(paquetPublication(this.sujet, charge, retenu)); return true } catch { return false }
  }
  arrêter() {
    this.arrêté = true
    if (this.ws && this.état === 'prêt') { try { this.ws.send(DÉCONNEXION) } catch { /* ignoré */ } }
    this.échec(this.ws)
  }
}

// ---------- salon : la partie en ligne de deux téléphones ----------
// code : code de la partie ; moi : 'A' (celui qui a créé la partie) ou 'B' ; journal : journal local (null pour un invité qui attend).
// optionsClient : réglages de connexion (délais), surtout utiles aux tests ; onJournal(journal) : un journal plus long a été reçu ; onÉtat({ relaisPrêts, relaisTotal, partenaire, erreur }) ; onSuite(code) : le partenaire lance une nouvelle partie.
export function ouvrirSalon({ code, moi, journal = null, onJournal, onÉtat, onSuite, relais = RELAIS, WS = globalThis.WebSocket, période = 5000, délaiPartenaire = 20000, optionsClient = {} }) {
  const C = String(code).toUpperCase(), id = aléa(4), clients = []
  let local = journal, fermé = false, clé = null, vuPartenaire = 0, suite = null, dernierRapport = '', dernierJournal = 0, minuteur = null, envoisEnCours = new Set()

  const rapport = erreur => {
    if (fermé) return
    const r = { relaisPrêts: clients.filter(c => c.état === 'prêt').length, relaisTotal: relais.length, partenaire: vuPartenaire > 0 && Date.now() - vuPartenaire < délaiPartenaire }
    if (erreur) r.erreur = erreur
    const s = JSON.stringify(r); if (s === dernierRapport) return
    dernierRapport = s; onÉtat?.(r)
  }
  // Un envoi commencé avant la fermeture du salon va jusqu'au bout (fermer() l'attend) : l'annonce d'une nouvelle partie ne se perd pas
  const envoyer = (msg, retenu = false) => {
    if (!clé || fermé) return Promise.resolve()
    const p = chiffrer(clé, { ...msg, de: id, moi, ...(suite ? { suite } : null) }).then(charge => { for (const c of clients) c.publier(charge, retenu) }).catch(() => {})
    envoisEnCours.add(p); p.finally(() => envoisEnCours.delete(p))
    return p
  }
  const publierJournal = () => { if (local) { dernierJournal = Date.now(); envoyer({ t: 'état', n: local.length, j: local }, true) } }
  const publierSync = () => envoyer({ t: 'sync', n: local ? local.length : 0 })
  // Un journal reçu n'est adopté que s'il est de cette partie, de taille raisonnable et entièrement rejouable (une partie compte moins de 400 événements)
  const valide = j => { try { return Array.isArray(j) && j.length <= 400 && j[0]?.code === C && j[0]?.mode === 'duo' && rejouer(j).complet } catch { return false } }

  const surMessage = async charge => {
    if (charge.length > 80000) return                                 // message anormalement gros : ignoré avant même d'être déchiffré
    const m = await déchiffrer(clé, charge)
    if (!m || fermé || m.de === id || typeof m.t !== 'string' || (m.moi !== 'A' && m.moi !== 'B') || m.moi === moi) return
    vuPartenaire = Date.now()
    if (m.suite && codeValide(m.suite)) onSuite?.(String(m.suite).toUpperCase())
    if (m.t === 'état' && Array.isArray(m.j) && (!local || m.j.length > local.length) && valide(m.j) && (!local || prolonge(local, m.j))) { local = m.j; onJournal?.(m.j) }
    // le partenaire a du retard : on lui renvoie le journal (au plus tous les 0,4 s, même si plusieurs relais nous le signalent)
    if (typeof m.n === 'number' && local && m.n < local.length && Date.now() - dernierJournal > 400) publierJournal()
    rapport()
  }

  ;(async () => {
    let sujet
    try { ({ sujet, clé } = await dériver(C)) } catch { rapport('Le chiffrement n\'est pas disponible dans ce navigateur.'); return }
    if (fermé) return
    for (const url of relais) {
      const c = new ClientMQTT({ ...optionsClient, url, sujet, WS, surMessage, surÉtat: état => { if (état === 'prêt') { publierJournal(); publierSync() } rapport() } })
      clients.push(c); c.ouvrir()
    }
    minuteur = setInterval(() => { publierSync(); rapport() }, période)
  })()

  // Retour au premier plan / réseau de retour : reconnexion immédiate
  const réveil = () => { if (typeof document !== 'undefined' && document.hidden) return; clients.forEach(c => c.réveiller()); publierSync() }
  if (typeof document !== 'undefined') document.addEventListener('visibilitychange', réveil)
  if (typeof window !== 'undefined') window.addEventListener('online', réveil)

  return {
    // Le journal local a changé (un coup a été joué ici) : on le publie tout de suite
    mettreÀJour(j) { local = j; publierJournal() },
    // Annonce au partenaire qu'une nouvelle partie l'attend (code de la nouvelle partie), dans le journal conservé par le relais
    annoncerSuite(codeSuite) { suite = String(codeSuite).toUpperCase(); publierJournal(); publierSync() },
    état: () => ({ relaisPrêts: clients.filter(c => c.état === 'prêt').length, relaisTotal: relais.length }),
    // effacer : supprime du relais le dernier journal conservé (utile quand la partie est finie et que le partenaire l'a reçue)
    fermer({ effacer = false } = {}) {
      if (fermé) return
      fermé = true; clearInterval(minuteur)
      if (typeof document !== 'undefined') document.removeEventListener('visibilitychange', réveil)
      if (typeof window !== 'undefined') window.removeEventListener('online', réveil)
      Promise.allSettled([...envoisEnCours]).then(() => {
        if (effacer) for (const c of clients) c.publier(new Uint8Array(0), true)      // charge vide + « retenu » = le relais oublie le message
        setTimeout(() => clients.forEach(c => c.arrêter()), effacer ? 400 : 150)
      })
    },
  }
}
