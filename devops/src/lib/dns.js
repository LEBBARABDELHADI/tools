// Analyseur de la sortie de `dig` : en-tête, sections, enregistrements expliqués, chaînes CNAME, alertes.
// Formats lus : sortie complète, +noall +answer, +short (une valeur par ligne). Rien n'est envoyé.

export const STATUTS = {
  NOERROR: 'Réponse normale : le serveur a répondu sans erreur.',
  NXDOMAIN: 'Le nom n\'existe pas (aucun enregistrement, quel que soit le type).',
  SERVFAIL: 'Le serveur n\'a pas pu répondre (panne du serveur autoritaire, erreur DNSSEC, délai dépassé).',
  REFUSED: 'Le serveur refuse de répondre (récursion interdite pour toi, ou zone qu\'il ne gère pas).',
  FORMERR: 'Le serveur n\'a pas compris la requête (format).',
  NOTIMP: 'Type de requête non pris en charge par ce serveur.',
}
export const DRAPEAUX = {
  qr: 'réponse (et non question)', aa: 'réponse autoritaire : elle vient d\'un serveur qui gère la zone', tc: 'réponse tronquée : relancer en TCP (dig +tcp)',
  rd: 'récursion demandée par le client', ra: 'récursion disponible sur ce serveur (résolveur)', ad: 'données authentifiées par DNSSEC', cd: 'vérification DNSSEC désactivée',
}
export const TYPES = {
  A: 'Adresse IPv4 du nom.', AAAA: 'Adresse IPv6 du nom.', CNAME: 'Alias : ce nom est un autre nom ; la recherche continue vers la cible.',
  MX: 'Serveur de messagerie qui reçoit les e-mails du domaine ; le plus petit chiffre est prioritaire.', NS: 'Serveur DNS qui fait autorité pour la zone (délégation).',
  TXT: 'Texte libre : vérifications de domaine, SPF, DKIM, DMARC…', SOA: 'Fiche d\'identité de la zone : serveur principal, contact, numéro de version, délais.',
  PTR: 'Résolution inverse : nom associé à une adresse IP.', SRV: 'Emplacement d\'un service (priorité, poids, port, cible).', CAA: 'Autorités de certification autorisées à émettre des certificats pour ce domaine.',
  DS: 'Empreinte de la clé DNSSEC de la zone enfant, publiée chez le parent.', DNSKEY: 'Clé publique DNSSEC de la zone.', RRSIG: 'Signature DNSSEC d\'un ensemble d\'enregistrements.', HTTPS: 'Paramètres de connexion HTTPS (protocoles, ports, IP).',
}

export function durée(s) {
  s = Number(s); if (!Number.isFinite(s)) return ''
  if (s < 60) return `${s} s`
  const u = [[86400, 'j'], [3600, 'h'], [60, 'min']]; const out = []
  for (const [n, l] of u) { if (s >= n) { out.push(`${Math.floor(s / n)} ${l}`); s %= n } }
  if (s) out.push(`${s} s`)
  return out.slice(0, 2).join(' ')
}
const sansPoint = n => n.replace(/\.$/, '')
const ipv4 = s => /^(\d{1,3})(\.\d{1,3}){3}$/.test(s) && s.split('.').every(x => +x <= 255)
function plagePrivée(ip) {
  const [a, b] = ip.split('.').map(Number)
  if (a === 10 || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168)) return 'adresse privée (RFC 1918) : joignable seulement depuis le réseau interne'
  if (a === 127) return 'adresse de bouclage (la machine elle-même)'
  if (a === 169 && b === 254) return 'adresse lien-local (souvent le service de métadonnées d\'un cloud)'
  if (a === 100 && b >= 64 && b <= 127) return 'plage partagée (NAT d\'opérateur)'
  return null
}

// explication d'un enregistrement en clair
export function expliquer(r) {
  const d = r.données, p = d.split(/\s+/)
  switch (r.type) {
    case 'A': { const priv = plagePrivée(d); return `${sansPoint(r.nom)} pointe vers l'adresse IPv4 ${d}${priv ? ` (${priv})` : ''}.` }
    case 'AAAA': return `${sansPoint(r.nom)} pointe vers l'adresse IPv6 ${d}.`
    case 'CNAME': return `${sansPoint(r.nom)} est un alias de ${sansPoint(d)} : c'est la cible qui donne l'adresse finale.`
    case 'MX': return `Les e-mails pour ${sansPoint(r.nom)} sont livrés à ${sansPoint(p[1] || '')} (priorité ${p[0]} : plus petit = essayé en premier).`
    case 'NS': return `${sansPoint(d)} fait autorité pour la zone ${sansPoint(r.nom)}.`
    case 'PTR': return `L'adresse correspondant à ${sansPoint(r.nom)} a pour nom ${sansPoint(d)}.`
    case 'SRV': return `Service ${sansPoint(r.nom)} : serveur ${sansPoint(p[3] || '')}, port ${p[2]}, priorité ${p[0]}, poids ${p[1]}.`
    case 'CAA': return `Seule l'autorité « ${(p[2] || '').replace(/"/g, '')} » peut émettre des certificats (${p[1]}) pour ${sansPoint(r.nom)}.`
    case 'SOA': return `Serveur principal ${sansPoint(p[0] || '')}, contact ${sansPoint(p[1] || '').replace('.', '@')}, version ${p[2]} ; actualisation des secondaires toutes les ${durée(p[3])}, nouvel essai après ${durée(p[4])}, expiration après ${durée(p[5])}, réponses négatives (NXDOMAIN) gardées ${durée(p[6])}.`
    case 'TXT': {
      const t = d.replace(/"\s*"/g, '').replace(/^"|"$/g, '')
      if (/^v=spf1/i.test(t)) return `Règle SPF : serveurs autorisés à envoyer des e-mails pour ${sansPoint(r.nom)}. ${expliquerSpf(t)}`
      if (/^v=DMARC1/i.test(t)) { const pol = /p=(\w+)/i.exec(t)?.[1]; return `Politique DMARC : que faire des e-mails qui échouent aux contrôles SPF/DKIM : ${pol === 'reject' ? 'les rejeter' : pol === 'quarantine' ? 'les mettre en indésirables' : 'ne rien faire, seulement surveiller (p=none)'}.` }
      if (/^v=DKIM1/i.test(t)) return 'Clé publique DKIM : sert à vérifier la signature des e-mails envoyés.'
      if (/verification|verify|site-verification/i.test(t)) return 'Jeton de vérification : prouve à un service (Google, Microsoft…) que tu contrôles le domaine.'
      return 'Texte libre associé au nom.'
    }
    default: return TYPES[r.type] || 'Type d\'enregistrement peu courant.'
  }
}
function expliquerSpf(t) {
  const parts = t.split(/\s+/).slice(1), out = []
  for (const x of parts) {
    if (/^include:/.test(x)) out.push(`inclut les serveurs de ${x.slice(8)}`)
    else if (/^ip4:|^ip6:/.test(x)) out.push(`autorise ${x.slice(4)}`)
    else if (x === 'mx') out.push('autorise les serveurs MX')
    else if (x === 'a') out.push('autorise l\'adresse du domaine')
    else if (/^[-~?+]all$/.test(x)) out.push({ '-all': 'refuse tout le reste', '~all': 'marque le reste comme suspect', '?all': 'neutre pour le reste', '+all': 'autorise TOUT le monde (dangereux)' }[x])
  }
  return out.length ? out.join(', ') + '.' : ''
}

const RR = /^(\S+)\s+(\d+)\s+(IN|CH|HS)\s+([A-Z0-9]+)\s+(.*)$/
export function analyserDig(texte) {
  const lignes = String(texte).replace(/\r/g, '').split('\n')
  const r = { commande: null, statut: null, drapeaux: [], compteurs: {}, question: null, sections: { ANSWER: [], AUTHORITY: [], ADDITIONAL: [] }, serveur: null, temps: null, quand: null, taille: null, court: [], alertes: [], format: 'complet' }
  let section = null
  for (const brut of lignes) {
    const l = brut.trim(); if (!l) continue
    let m
    if ((m = /^;\s*<<>>\s*DiG\s+\S+\s*<<>>\s*(.*)$/.exec(l))) { r.commande = m[1].trim(); continue }
    if ((m = /status:\s*([A-Z]+)/.exec(l))) { r.statut = m[1]; continue }
    if ((m = /^;;\s*flags:\s*([a-z ]*);(.*)$/.exec(l))) { r.drapeaux = m[1].trim().split(/\s+/).filter(Boolean); for (const [, k, v] of m[2].matchAll(/(QUERY|ANSWER|AUTHORITY|ADDITIONAL):\s*(\d+)/g)) r.compteurs[k] = +v; continue }
    if ((m = /^;;\s*(QUESTION|ANSWER|AUTHORITY|ADDITIONAL) SECTION:/.exec(l))) { section = m[1]; continue }
    if ((m = /^;;\s*Query time:\s*(\d+)\s*msec/.exec(l))) { r.temps = +m[1]; continue }
    if ((m = /^;;\s*SERVER:\s*(.+)$/.exec(l))) { r.serveur = m[1].trim(); continue }
    if ((m = /^;;\s*WHEN:\s*(.+)$/.exec(l))) { r.quand = m[1].trim(); continue }
    if ((m = /^;;\s*MSG SIZE\s+rcvd:\s*(\d+)/.exec(l))) { r.taille = +m[1]; continue }
    if (section === 'QUESTION' && (m = /^;(\S+)\s+(IN)\s+(\S+)/.exec(l))) { r.question = { nom: m[1], type: m[3] }; continue }
    if (l.startsWith(';')) continue
    if ((m = RR.exec(l))) { r.sections[section && section !== 'QUESTION' ? section : 'ANSWER'].push({ nom: m[1], ttl: +m[2], classe: m[3], type: m[4], données: m[5].trim() }); continue }
    r.court.push(l)
  }
  const tous = Object.values(r.sections).flat()
  if (!r.statut && !tous.length && r.court.length) r.format = 'court'
  else if (!r.statut && tous.length) r.format = 'réponse seule'
  for (const s of Object.values(r.sections)) for (const x of s) x.explication = expliquer(x)
  // court : deviner le type des valeurs
  r.courtExpliqué = r.court.map(v => ({ valeur: v, sens: ipv4(v) ? `adresse IPv4${plagePrivée(v) ? ` (${plagePrivée(v)})` : ''}` : /:/.test(v) && /^[0-9a-f:]+$/i.test(v) ? 'adresse IPv6' : /^"/.test(v) ? 'texte (TXT)' : /^\d+\s+\S+\.$/.test(v) ? 'serveur de messagerie (MX : priorité puis nom)' : /\.$/.test(v) ? 'nom (alias CNAME ou serveur NS)' : 'valeur' }))
  // chaîne de résolution (CNAME → … → adresses)
  const rép = r.sections.ANSWER
  const départ = r.question?.nom || rép[0]?.nom
  if (départ) {
    const chaîne = [départ]; let cur = départ, garde = 0
    while (garde++ < 10) { const c = rép.find(x => x.type === 'CNAME' && x.nom.toLowerCase() === cur.toLowerCase()); if (!c) break; cur = c.données; chaîne.push(cur) }
    const finales = rép.filter(x => (x.type === 'A' || x.type === 'AAAA') && x.nom.toLowerCase() === cur.toLowerCase()).map(x => x.données)
    if (chaîne.length > 1 || finales.length) r.chaîne = { étapes: chaîne, finales }
  }
  // alertes
  const A = (niveau, texte) => r.alertes.push({ niveau, texte })
  if (r.statut === 'NXDOMAIN') A('erreur', `NXDOMAIN : le nom ${sansPoint(r.question?.nom || '')} n'existe pas. Vérifie l'orthographe, la zone (interne ou publique) et que l'enregistrement est bien créé.`)
  if (r.statut === 'SERVFAIL') A('erreur', 'SERVFAIL : le résolveur n\'a pas obtenu de réponse. Causes fréquentes : serveurs NS injoignables, signature DNSSEC invalide, délégation cassée. Essaie dig @8.8.8.8 et dig +trace.')
  if (r.statut === 'REFUSED') A('erreur', 'REFUSED : interroge un résolveur qui t\'accepte, ou un serveur autoritaire de la zone (dig @ns1… nom).')
  if (r.statut === 'NOERROR' && r.question && !rép.length) A('alerte', `Le nom existe mais n'a pas d'enregistrement ${r.question.type} (réponse vide, « NODATA »). ${r.sections.AUTHORITY.some(x => x.type === 'SOA') ? 'Le SOA en section AUTHORITY indique combien de temps cette absence est gardée en cache.' : ''}`)
  if (r.drapeaux.includes('tc')) A('alerte', 'Réponse tronquée (tc) : elle ne tient pas en UDP. Relance avec dig +tcp pour l\'avoir en entier.')
  if (r.drapeaux.length && !r.drapeaux.includes('aa') && rép.length) A('info', 'Réponse non autoritaire : elle vient du cache d\'un résolveur. Après une modification, le TTL indique le temps restant avant qu\'elle soit relue. Pour la valeur de référence : dig @<serveur NS de la zone> nom.')
  if (r.drapeaux.includes('aa')) A('info', 'Réponse autoritaire (aa) : c\'est la valeur actuellement publiée par la zone.')
  if (r.drapeaux.includes('rd') && !r.drapeaux.includes('ra') && r.drapeaux.length) A('info', 'Ce serveur ne fait pas de récursion (pas de ra) : il ne répond que pour ses propres zones.')
  if (rép.some(x => x.ttl > 0 && x.ttl < 60)) A('info', `TTL très court (${Math.min(...rép.map(x => x.ttl))} s) : la valeur change souvent (répartition de charge, bascule) ou une migration est en cours. Plus de requêtes DNS.`)
  if (rép.some(x => x.ttl >= 86400 && ['A', 'AAAA', 'CNAME'].includes(x.type))) A('info', 'TTL d\'un jour ou plus : un changement d\'adresse mettra longtemps à se propager. Baisse le TTL quelques jours avant une migration.')
  const cn = rép.filter(x => x.type === 'CNAME')
  if (cn.length >= 3) A('alerte', `Chaîne de ${cn.length} alias CNAME : chaque étape ajoute une résolution et un point de panne.`)
  const nomsCname = new Set(cn.map(x => x.nom.toLowerCase()))
  if (rép.some(x => x.type !== 'CNAME' && x.type !== 'RRSIG' && nomsCname.has(x.nom.toLowerCase()))) A('erreur', 'Un nom porte à la fois un CNAME et un autre enregistrement : c\'est interdit par la norme DNS (le CNAME doit être seul).')
  for (const mx of rép.filter(x => x.type === 'MX')) { const cible = mx.données.split(/\s+/)[1]; if (cible && nomsCname.has(cible.toLowerCase())) A('alerte', `Le MX pointe vers ${sansPoint(cible)}, qui est un CNAME : interdit par la norme (RFC 2181), certains serveurs refuseront.`) }
  const spf = rép.filter(x => x.type === 'TXT' && /^"?v=spf1/i.test(x.données))
  if (spf.length > 1) A('erreur', `${spf.length} enregistrements SPF pour le même nom : il n'en faut qu'un seul, sinon SPF échoue (permerror). Fusionne-les.`)
  if (spf.some(x => /\+all/.test(x.données))) A('erreur', 'SPF avec +all : n\'importe qui peut envoyer des e-mails en ton nom.')
  for (const a of rép.filter(x => x.type === 'A')) if (plagePrivée(a.données) && /\.(com|fr|net|org|io)\.?$/i.test(a.nom)) A('info', `${sansPoint(a.nom)} renvoie une adresse privée (${a.données}) : normal pour un DNS interne (split-horizon), mais injoignable depuis Internet.`)
  if (r.drapeaux.length && !r.drapeaux.includes('ad') && rép.length) A('info', 'Pas de drapeau ad : la réponse n\'est pas validée par DNSSEC (zone non signée, ou résolveur qui ne vérifie pas).')
  if (r.temps !== null && r.temps > 300) A('alerte', `Réponse lente (${r.temps} ms) : serveur éloigné, surchargé, ou cache vide. Relance la commande : la deuxième fois, la réponse vient du cache et doit être bien plus rapide.`)
  return r
}
