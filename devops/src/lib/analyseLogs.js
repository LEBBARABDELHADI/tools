// Analyse « intelligente » de logs, entièrement locale (aucune IA externe, rien n'est envoyé) :
// détection du format, regroupement des lignes multi-lignes (piles d'exceptions), extraction date / niveau / message,
// regroupement des messages en motifs, histogramme et pics d'erreurs, cause probable, problèmes connus,
// accès HTTP, identifiants de requête, données sensibles, résumé en français.

import { lireLigneAws, lireCloudTrail, préparerAws, PROBLÈMES_AWS, problèmeAws, statsAws, résuméAws } from './logsAws.js'

const NIVEAUX = { TRACE: 'DEBUG', DEBUG: 'DEBUG', FINE: 'DEBUG', INFO: 'INFO', NOTICE: 'INFO', WARN: 'WARN', WARNING: 'WARN', ERROR: 'ERROR', ERR: 'ERROR', SEVERE: 'ERROR', FATAL: 'FATAL', CRITICAL: 'FATAL', CRIT: 'FATAL', PANIC: 'FATAL', EMERG: 'FATAL', ALERT: 'FATAL' }
export const ORDRE_NIVEAUX = ['FATAL', 'ERROR', 'WARN', 'INFO', 'DEBUG', '?']
const estErreur = n => n === 'ERROR' || n === 'FATAL'
const MOIS = { jan: 0, feb: 1, fév: 1, mar: 2, apr: 3, avr: 3, may: 4, mai: 4, jun: 5, jui: 5, jul: 6, aug: 7, aoû: 7, sep: 8, oct: 9, nov: 10, dec: 11, déc: 11 }

// ---------- dates ----------
function dateIso(s) {
  let t = s.replace(',', '.').replace(' ', 'T')
  if (/T\d\d:\d\d:\d\d(\.\d+)?$/.test(t)) { const v = Date.parse(t); return Number.isNaN(v) ? null : v }      // heure locale
  t = t.replace(/([+-]\d\d)(\d\d)$/, '$1:$2'); const v = Date.parse(t); return Number.isNaN(v) ? null : v
}
const annéeCourante = () => new Date().getFullYear()
function dateNginx(s) { const m = /^(\d\d)\/(\w{3})\/(\d{4}):(\d\d):(\d\d):(\d\d)(?:\s*([+-]\d{4}))?/.exec(s); if (!m) return null; const z = m[7] ? `${m[7].slice(0, 3)}:${m[7].slice(3)}` : ''; return Date.parse(`${m[3]}-${String(MOIS[m[2].toLowerCase()] + 1).padStart(2, '0')}-${m[1]}T${m[4]}:${m[5]}:${m[6]}${z}`) }
function dateSyslog(s) { const m = /^(\w{3})\s+(\d+) (\d\d):(\d\d):(\d\d)/.exec(s); if (!m) return null; const mo = MOIS[m[1].toLowerCase()]; if (mo === undefined) return null; return new Date(annéeCourante(), mo, +m[2], +m[3], +m[4], +m[5]).getTime() }
function dateValeur(v) { if (typeof v === 'number') return v > 1e12 ? v : v > 1e9 ? v * 1000 : null; if (typeof v === 'string') return dateIso(v) ?? dateNginx(v) ?? dateSyslog(v); return null }

// ---------- lecture d'une ligne ----------
const RE_ISO = /^\[?(\d{4}-\d\d-\d\d[T ]\d\d:\d\d:\d\d(?:[.,]\d+)?(?:Z|[+-]\d\d:?\d\d)?)\]?\s*/
const RE_NIVEAU = /\b(TRACE|DEBUG|INFO|NOTICE|WARN(?:ING)?|ERROR|ERR|SEVERE|FATAL|CRIT(?:ICAL)?|PANIC|EMERG|ALERT|FINE)\b/i
const RE_ACCES = /^(\S+) \S+ (\S+) \[([^\]]+)\] "(\S+) (\S+)(?: [^"]*)?" (\d{3}) (\d+|-)(?: "([^"]*)" "([^"]*)")?(?:.*?(?:\s|rt=|request_time=)(\d+\.\d+))?\s*$/
const RE_SYSLOG = /^(\w{3}\s+\d+ \d\d:\d\d:\d\d) (\S+) ([\w./@-]+?)(?:\[(\d+)\])?: (.*)$/
const RE_KLOG = /^([IWEF])(\d\d)(\d\d) (\d\d:\d\d:\d\d\.\d+)\s+\d+ (\S+:\d+)\] (.*)$/
const SUITE = /^(\s+at\s|\s+\.\.\.\s*\d+\s+(more|common)|Caused by:|\s+File "|Traceback \(most recent|\s+\^|\tat |\s{4,}\S|goroutine \d+|\s+[\w$.]+\(.*\)$)/

function lireLigne(l) {
  const t = l.trim()
  if (t.startsWith('{') && t.endsWith('}')) {
    try {
      const o = JSON.parse(t), ct = lireCloudTrail(o)
      if (ct) return ct
      const get = (...ks) => { for (const k of ks) { const v = k.split('.').reduce((a, p) => (a == null ? a : a[p]), o); if (v !== undefined && v !== null && v !== '') return v } return undefined }
      const niv = String(get('level', 'severity', 'lvl', 'log.level', 'loglevel', 'levelname') ?? '').toUpperCase()
      return { format: 'json', t: dateValeur(get('@timestamp', 'timestamp', 'time', 'ts', 'date', 'datetime', 'eventTime')), niveau: NIVEAUX[niv] || (/^[0-9]+$/.test(niv) ? ({ 10: 'DEBUG', 20: 'DEBUG', 30: 'INFO', 40: 'WARN', 50: 'ERROR', 60: 'FATAL' }[niv] || '?') : '?'), source: String(get('service', 'app', 'logger', 'logger_name', 'name', 'kubernetes.container_name', 'component') ?? ''), message: String(get('msg', 'message', 'log', 'event', 'error', 'err') ?? t), champs: o }
    } catch { /* pas du JSON */ }
  }
  let m
  if ((m = RE_ACCES.exec(t))) {
    const statut = +m[6]
    return { format: 'accès', t: dateNginx(m[3]), niveau: statut >= 500 ? 'ERROR' : statut >= 400 ? 'WARN' : 'INFO', source: '', message: `${m[4]} ${m[5]} → ${statut}`, http: { ip: m[1], utilisateur: m[2], méthode: m[4], url: m[5], statut, octets: m[7] === '-' ? 0 : +m[7], référent: m[8] || '', agent: m[9] || '', durée: m[10] ? +m[10] : null } }
  }
  if ((m = RE_KLOG.exec(t))) return { format: 'klog', t: dateIso(`${annéeCourante()}-${m[2]}-${m[3]}T${m[4]}`), niveau: { I: 'INFO', W: 'WARN', E: 'ERROR', F: 'FATAL' }[m[1]], source: m[5].split(':')[0], message: m[6] }
  if ((m = RE_ISO.exec(t))) {
    const reste = t.slice(m[0].length), n = RE_NIVEAU.exec(reste.slice(0, 60))
    let message = reste, source = ''
    if (n) { message = (reste.slice(0, n.index).replace(/[[\]\s|:-]+$/, '') + ' ' + reste.slice(n.index + n[0].length)).replace(/^[\s\]|:-]+/, '').trim() }
    let fil = ''; const f = /^\[([^\]]{1,60})\]\s+(?=\S)/.exec(message); if (f) { fil = f[1]; message = message.slice(f[0].length) }
    const s = /^\[?([\w.$/@-]{2,60})\]?\s*[:|-]\s+(.*)$/.exec(message); if (s && !/\s/.test(s[1]) && /[a-z]/i.test(s[1])) { source = s[1]; message = s[2] }
    return { format: 'horodaté', t: dateIso(m[1]), niveau: n ? NIVEAUX[n[1].toUpperCase()] : '?', source, fil, message }
  }
  if ((m = RE_SYSLOG.exec(t))) { const n = RE_NIVEAU.exec(m[5].slice(0, 40)); return { format: 'syslog', t: dateSyslog(m[1]), niveau: n ? NIVEAUX[n[1].toUpperCase()] : '?', source: m[3], message: m[5] } }
  const n = RE_NIVEAU.exec(t.slice(0, 40))
  return { format: 'texte', t: null, niveau: n ? NIVEAUX[n[1].toUpperCase()] : '?', source: '', message: t }
}

// ---------- motifs ----------
export function motif(msg) {
  return String(msg).slice(0, 400)
    .replace(/\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/gi, '<uuid>')
    .replace(/\b\d{4}-\d\d-\d\d[T ]\d\d:\d\d:\d\d(?:[.,]\d+)?(?:Z|[+-]\d\d:?\d\d)?/g, '<date>')
    .replace(/\b\d\d:\d\d:\d\d(?:[.,]\d+)?\b/g, '<heure>')
    .replace(/[\w.+-]+@[\w-]+\.[\w.-]+/g, '<email>')
    .replace(/\b(?:\d{1,3}\.){3}\d{1,3}(?::\d+)?\b/g, '<ip>')
    .replace(/\beyJ[\w-]+\.[\w-]+\.[\w-]+/g, '<jeton>')
    .replace(/\b0x[0-9a-f]+\b/gi, '<hex>').replace(/\b[0-9a-f]{12,}\b/gi, '<hex>').replace(/@[0-9a-f]{6,}\b/gi, '@<hex>')
    .replace(/\b(?=[0-9a-f]*\d)(?=[0-9a-f]*[a-f])[0-9a-f]{8,}\b/gi, '<hex>')
    .replace(/(["'])(?:(?!\1).){1,80}\1/g, '<texte>')
    .replace(/([=:]\s?)[\w./-]*\d[\w./-]*/g, '$1<v>')
    .replace(/\b\d+(?:\.\d+)?(ms|s|µs|ns|m|h|%|ko|mo|go|kb|mb|gb|b)?\b/gi, (x, u) => `<n>${u || ''}`)
    .replace(/(<n>[\s,]*){2,}/g, '<n> ')
    .replace(/\s+/g, ' ').trim()
}

// ---------- base de problèmes connus ----------
export const PROBLÈMES = [
  { id: 'oom', motif: /OutOfMemoryError|OOMKilled|out of memory|Cannot allocate memory|Killed process \d+|memory limit exceeded|heap out of memory/i, titre: 'Mémoire épuisée', gravité: 'critique', explication: 'Le processus a manqué de mémoire (tas Java plein, limite du conteneur atteinte, ou noyau qui tue le processus).', actions: ['Vérifie la limite mémoire du conteneur (kubectl describe pod : « OOMKilled », Last State).', 'Compare la mémoire utilisée à la limite (kubectl top pod) ; pour Java, ajuste -Xmx ou -XX:MaxRAMPercentage pour rester sous la limite.', 'Cherche une fuite : la mémoire monte-t-elle sans redescendre ? Fais un heap dump avant le prochain arrêt.'] },
  { id: 'disque', motif: /No space left on device|disk (?:is )?full|ENOSPC|DiskPressure/i, titre: 'Disque plein', gravité: 'critique', explication: 'Plus de place sur le disque : écritures, logs et bases de données échouent.', actions: ['df -h pour voir le système de fichiers plein, puis du -sh /var/log/* | sort -h pour trouver les gros dossiers.', 'Supprime ou compresse les vieux logs, configure logrotate ; docker system prune si ce sont des images.', 'Vérifie aussi les inodes : df -i.'] },
  { id: 'connexion', motif: /Connection refused|ECONNREFUSED|connect: connection refused/i, titre: 'Connexion refusée', gravité: 'élevée', explication: 'Le service appelé ne répond pas sur ce port : il est arrêté, pas encore démarré, ou le port / l\'hôte est faux.', actions: ['Vérifie que le service cible tourne et écoute (ss -ltnp, kubectl get endpoints <service>).', 'Contrôle l\'hôte et le port dans la configuration.', 'Au démarrage, ajoute des tentatives avec délai (retry/backoff) ou une sonde readiness sur la dépendance.'] },
  { id: 'délai', motif: /timed? ?out|timeout|deadline exceeded|ETIMEDOUT|Read timed out|context deadline/i, titre: 'Délai dépassé', gravité: 'élevée', explication: 'Un appel n\'a pas répondu à temps : service lent, surchargé, réseau ou pare-feu qui bloque silencieusement.', actions: ['Repère quel appel expire (hôte, URL) et mesure sa latence normale.', 'Vérifie les groupes de sécurité / NetworkPolicy : un paquet bloqué donne un délai, pas un refus.', 'Ajuste les délais et ajoute un disjoncteur (circuit breaker) pour ne pas bloquer tout le service.'] },
  { id: 'dns', motif: /UnknownHostException|could not resolve host|getaddrinfo (?:ENOTFOUND|EAI_AGAIN)|Name or service not known|no such host|NXDOMAIN|Temporary failure in name resolution/i, titre: 'Résolution DNS en échec', gravité: 'élevée', explication: 'Le nom d\'hôte n\'a pas pu être traduit en adresse IP.', actions: ['Teste le nom avec dig (et l\'outil 🌍 DNS) depuis la même machine / le même pod.', 'Vérifie l\'orthographe et le namespace (service.namespace.svc.cluster.local).', 'EAI_AGAIN / Temporary failure : problème du résolveur (CoreDNS, /etc/resolv.conf), souvent passager.'] },
  { id: 'tls', motif: /certificate (?:has )?expired|x509:|SSLHandshakeException|PKIX path|unable to verify the first certificate|self[- ]signed certificate|CERT_HAS_EXPIRED|SSL routines/i, titre: 'Problème de certificat TLS', gravité: 'élevée', explication: 'La connexion chiffrée échoue : certificat expiré, autorité inconnue, chaîne incomplète ou nom qui ne correspond pas.', actions: ['openssl s_client -connect hôte:443 -servername hôte pour voir la chaîne et la date d\'expiration.', 'Renouvelle le certificat ou ajoute l\'autorité interne au magasin de confiance.', 'Vérifie que le nom appelé figure dans le certificat (SAN).'] },
  { id: 'droits', motif: /Permission denied|EACCES|AccessDenied|Access denied|403 Forbidden|is not authorized to perform|Forbidden:/i, titre: 'Accès refusé', gravité: 'moyenne', explication: 'Droits insuffisants : fichier, compte de service, politique IAM ou RBAC.', actions: ['Pour un fichier : ls -l et le compte qui exécute le processus (id).', 'Pour AWS : colle le message AccessDenied dans l\'outil 🔑 Règle IAM pour obtenir la règle manquante.', 'Pour Kubernetes : kubectl auth can-i <verbe> <ressource> --as=system:serviceaccount:<ns>:<sa>.'] },
  { id: 'auth', motif: /authentication failed|invalid credentials|401 Unauthorized|Unauthorized|password authentication failed|invalid token|token (?:is )?expired|ExpiredToken/i, titre: 'Authentification refusée', gravité: 'moyenne', explication: 'Identifiants faux ou expirés (mot de passe, jeton, clé).', actions: ['Vérifie le secret réellement monté (kubectl get secret … -o yaml, variable d\'environnement).', 'Pour un jeton : décode-le avec l\'outil 🎫 JWT et regarde exp.', 'Un mot de passe a-t-il été changé récemment sans redémarrer l\'application ?'] },
  { id: 'trop', motif: /Too many requests|(?:status|HTTP|code)[ =:]*429\b|\b429 Too|rate limit|Throttling|ThrottlingException|SlowDown/i, titre: 'Limitation de débit', gravité: 'moyenne', explication: 'Le service appelé limite le nombre de requêtes.', actions: ['Ajoute des nouvelles tentatives avec attente croissante (exponential backoff + jitter).', 'Regroupe ou met en cache les appels.', 'Demande une hausse de quota si l\'usage est légitime.'] },
  { id: 'amont', motif: /\b50[234]\b.*(?:upstream|gateway|bad gateway)|upstream (?:prematurely closed|timed out|connect error)|Bad Gateway|Gateway Time-?out|no healthy upstream|Service Unavailable/i, titre: 'Service amont indisponible (502/503/504)', gravité: 'élevée', explication: 'Le proxy (nginx, load balancer, ingress) n\'a pas obtenu de réponse correcte de l\'application derrière lui.', actions: ['Regarde les logs de l\'application cible au même moment : plantage, redémarrage, lenteur ?', 'Vérifie que des pods sont prêts (kubectl get endpoints) et les sondes de santé.', 'Compare les délais du proxy (proxy_read_timeout) au temps de réponse réel.'] },
  { id: 'pool', motif: /Connection pool|pool exhausted|too many connections|Too many connections|remaining connection slots|HikariPool.*(?:timeout|timed out)|Connection is not available|Cannot get a connection|Failed to obtain JDBC Connection/i, titre: 'Connexions à la base épuisées', gravité: 'élevée', explication: 'Toutes les connexions du pool (ou de la base) sont occupées.', actions: ['Cherche des requêtes lentes ou des connexions non rendues (fuite).', 'Compare la taille du pool × nombre de réplicas au max_connections de la base.', 'Ajoute un PgBouncer / RDS Proxy si beaucoup de réplicas.'] },
  { id: 'verrou', motif: /deadlock|Lock wait timeout|could not obtain lock|lock timeout/i, titre: 'Interblocage en base', gravité: 'moyenne', explication: 'Deux transactions s\'attendent mutuellement ; la base en annule une.', actions: ['Accède aux tables toujours dans le même ordre.', 'Raccourcis les transactions ; ajoute des index pour réduire les verrous.', 'Réessaie automatiquement la transaction annulée.'] },
  { id: 'fichiers', motif: /Too many open files|EMFILE|ENFILE/i, titre: 'Trop de fichiers ouverts', gravité: 'élevée', explication: 'Le processus a atteint sa limite de descripteurs (fichiers, sockets).', actions: ['ls /proc/<pid>/fd | wc -l pour compter, ulimit -n pour la limite.', 'Cherche des connexions ou fichiers jamais fermés.', 'Augmente LimitNOFILE (systemd) si l\'usage est normal.'] },
  { id: 'crash', motif: /CrashLoopBackOff|Back-off restarting failed container|exited with code [1-9]|segfault|Segmentation fault|core dumped|panic:/i, titre: 'Plantage / redémarrages en boucle', gravité: 'critique', explication: 'Le processus s\'arrête brutalement et redémarre.', actions: ['kubectl logs <pod> --previous pour voir la sortie juste avant le plantage.', 'Vérifie le code de sortie (137 = tué par manque de mémoire, 1 = erreur de l\'application).', 'Pour panic Go / segfault : la pile qui suit indique la ligne en cause.'] },
  { id: 'image', motif: /ImagePullBackOff|ErrImagePull|manifest unknown|pull access denied|failed to pull image/i, titre: 'Image impossible à télécharger', gravité: 'élevée', explication: 'Le nœud ne peut pas récupérer l\'image du conteneur.', actions: ['Vérifie le nom et le tag exacts de l\'image (faute de frappe, tag supprimé).', 'Vérifie le secret d\'accès au registre (imagePullSecrets) et les droits du nœud.', 'Teste : docker pull <image> avec les mêmes identifiants.'] },
  { id: 'npe', motif: /NullPointerException|TypeError: Cannot read propert(?:y|ies) of (?:undefined|null)|AttributeError: 'NoneType'|nil pointer dereference|undefined is not a function|KeyError/i, titre: 'Valeur absente dans le code', gravité: 'moyenne', explication: 'Le code utilise une valeur nulle ou une clé absente : bug, ou donnée inattendue en entrée.', actions: ['La première ligne de la pile qui appartient à ton code indique l\'endroit exact.', 'Cherche quelle donnée était vide (identifiant de la requête dans la même ligne).', 'Ajoute une vérification et un message d\'erreur clair.'] },
  { id: 'kafka', motif: /rebalanc|CommitFailedException|Offset commit failed|NOT_LEADER|LEADER_NOT_AVAILABLE|consumer group/i, titre: 'Consommateur Kafka instable', gravité: 'moyenne', explication: 'Le groupe de consommateurs se rééquilibre souvent ou n\'arrive pas à valider ses offsets.', actions: ['Vérifie que le traitement d\'un lot dure moins que max.poll.interval.ms.', 'Évite les redémarrages fréquents des consommateurs.', 'Regarde l\'état du cluster (leaders, partitions sous-répliquées).'] },
  { id: 'santé', motif: /Liveness probe failed|Readiness probe failed|health ?check failed|unhealthy/i, titre: 'Sonde de santé en échec', gravité: 'moyenne', explication: 'Le contrôle de santé échoue : le pod est retiré du trafic (readiness) ou redémarré (liveness).', actions: ['Teste l\'URL de santé depuis le pod (kubectl exec … curl localhost:port/health).', 'Augmente initialDelaySeconds si l\'application démarre lentement.', 'Une liveness ne doit pas dépendre de la base de données.'] },
]

// ordre de reconnaissance : du plus précis au plus général (un événement ne compte que pour un problème)
const PRÉCISION = ['oom', 'disque', 'fichiers', 'crash', 'image', 'pool', 'verrou', 'dns', 'tls', 'amont', 'connexion', 'délai', 'auth', 'droits', 'trop', 'npe', 'kafka', 'santé']

// ---------- outils ----------
const PAS = [1, 5, 10, 30, 60, 300, 600, 1800, 3600, 10800, 21600, 43200, 86400].map(s => s * 1000)
export function durée(ms) { if (ms < 1000) return `${ms} ms`; const s = Math.round(ms / 1000); if (s < 60) return `${s} s`; const m = Math.round(s / 60); if (m < 60) return `${m} min`; const h = Math.floor(m / 60); if (h < 48) return `${h} h ${m % 60 ? (m % 60) + ' min' : ''}`.trim(); return `${Math.round(h / 24)} j` }
export const heure = t => (t == null ? '?' : new Date(t).toLocaleTimeString('fr-FR'))
export const dateHeure = t => (t == null ? '?' : new Date(t).toLocaleString('fr-FR'))
const titreCourt = t => t.replace(/\s*\(.*\)$/, '').replace(/^.(?![A-Z0-9])/, c => c.toLowerCase()).replace(/\bdns\b/i, 'DNS').replace(/\btls\b/i, 'TLS')
const luhn = x => { const d = x.replace(/\D/g, ''); if (d.length < 13 || /^(\d)\1+$/.test(d)) return false; let s = 0; for (let i = 0; i < d.length; i++) { let v = +d[d.length - 1 - i]; if (i % 2) { v *= 2; if (v > 9) v -= 9 } s += v } return s % 10 === 0 }
const médiane = a => { if (!a.length) return 0; const s = [...a].sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2 }
const RE_ATTAQUE = /(\.\.\/|\/etc\/passwd|wp-admin|wp-login|\.env\b|phpmyadmin|union\s+select|<script|\/\.git\/)/i
const RE_ID = /(?:request[_-]?id|req[_-]?id|trace[_-]?id|traceId|correlation[_-]?id|x-request-id|requestId|span[_-]?id)["']?\s*[:=]\s*["']?([\w-]{6,64})/i
const SENSIBLES = [
  ['adresse e-mail', /[\w.+-]+@[\w-]+\.[\w.-]{2,}/g], ['clé AWS', /\bAKIA[0-9A-Z]{16}\b/g], ['jeton JWT', /\beyJ[\w-]{8,}\.[\w-]{8,}\.[\w-]+/g],
  ['jeton Bearer', /Bearer\s+[\w.~+/-]{16,}/gi], ['mot de passe', /(?:password|passwd|pwd|mot_de_passe|secret)["']?\s*[:=]\s*["']?(?!\*{3})[^\s"',}]{3,}/gi], ['numéro de carte', /\b[3-6]\d{3}([ -]?)\d{4}\1\d{4}\1\d{1,4}\b/g],
]

// ---------- analyse ----------
export function analyserLogs(texte, { maxLignes = 300000 } = {}) {
  const préparé = préparerAws(texte)   // CloudTrail : un document JSON → un événement par ligne
  const brutes = String(préparé ?? texte).replace(/\r/g, '').split('\n')
  const tronqué = brutes.length > maxLignes
  const lignes = tronqué ? brutes.slice(0, maxLignes) : brutes
  // 1. événements (avec regroupement des lignes de suite : piles d'exceptions)
  const évts = [], formats = {}, ctx = {}
  for (let i = 0; i < lignes.length; i++) {
    const l = lignes[i]; if (!l.trim()) continue
    const précédent = évts[évts.length - 1]
    if (précédent && (SUITE.test(l) || (précédent.format !== 'texte' && précédent.format !== 'accès' && lireLigne(l).format === 'texte' && /^\s|^[\w$.]+(Exception|Error)\b|^Caused by/.test(l)))) { précédent.suite.push(l); continue }
    const aws = lireLigneAws(l, ctx); if (aws?.ignorer) continue
    const e = aws || lireLigne(l); e.ligne = i + 1; e.brut = l; e.suite = []
    formats[e.format] = (formats[e.format] || 0) + 1
    évts.push(e)
  }
  // niveau déduit quand absent
  for (const e of évts) {
    if (e.niveau === '?') { const t = e.message + ' ' + e.suite.join(' '); e.niveau = /\b(exception|error|erreur|fatal|panic|failed|échec|traceback)\b/i.test(t) ? 'ERROR' : /\b(warn|attention|deprecated|retry|retrying)\b/i.test(t) ? 'WARN' : '?'; e.déduit = e.niveau !== '?' }
    if (e.suite.length && e.niveau !== 'FATAL' && /Exception|Error|Traceback|panic/.test(e.suite.join('\n') + e.message) && !estErreur(e.niveau)) { e.niveau = 'ERROR'; e.déduit = true }
  }
  const format = Object.entries(formats).sort((a, b) => b[1] - a[1])[0]?.[0] || 'vide'
  // horodatage manquant : on reprend le précédent (lignes sans date au milieu)
  let dernier = null; for (const e of évts) { if (e.t == null) e.t = dernier; else dernier = e.t }
  const datés = évts.filter(e => e.t != null)
  let début = null, fin = null; for (const e of datés) { if (début == null || e.t < début) début = e.t; if (fin == null || e.t > fin) fin = e.t }
  // 2. niveaux, sources
  const niveaux = {}; for (const e of évts) niveaux[e.niveau] = (niveaux[e.niveau] || 0) + 1
  const sources = {}; for (const e of évts) if (e.source) sources[e.source] = (sources[e.source] || 0) + 1
  const nbErreurs = évts.filter(e => estErreur(e.niveau)).length
  // 3. problèmes connus (un seul par événement : le plus précis)
  const parProblème = new Map([...PROBLÈMES, ...PROBLÈMES_AWS].map(p => [p.id, p]))
  for (const e of évts) {
    const t = e.suite.length ? `${e.message}\n${e.suite.slice(0, 6).join('\n')}` : e.message
    let id = null
    if (e.aws) id = problèmeAws(e)
    else if (e.http) id = [502, 503, 504].includes(e.http.statut) ? 'amont' : e.http.statut === 429 ? 'trop' : null
    else for (const k of PRÉCISION) if (parProblème.get(k).motif.test(t)) { id = k; break }
    e.problème = id
  }
  const aws = statsAws(évts)   // statistiques propres aux formats AWS (peut marquer les balayages de ports)
  // 4. motifs
  const parMotif = new Map()
  évts.forEach((e, i) => {
    const m = e.motifFixe ? e.motifFixe : e.format === 'accès' ? `${e.http.méthode} ${motif(e.http.url.split('?')[0].replace(/\d+/g, '0'))} → ${e.http.statut}` : motif(e.message)
    e.motif = m
    let g = parMotif.get(m); if (!g) { g = { id: parMotif.size, modèle: m, nb: 0, niveaux: {}, premier: e.t, dernier: e.t, exemple: i, indices: [], problème: e.problème }; parMotif.set(m, g) }
    g.nb++; g.niveaux[e.niveau] = (g.niveaux[e.niveau] || 0) + 1; if (e.t != null) { if (g.premier == null || e.t < g.premier) g.premier = e.t; if (g.dernier == null || e.t > g.dernier) g.dernier = e.t } if (g.indices.length < 5000) g.indices.push(i)
    e.idMotif = g.id
  })
  const motifs = [...parMotif.values()].map(g => ({ ...g, niveau: ORDRE_NIVEAUX.find(n => g.niveaux[n]) || '?' }))
  const durTotale = début != null && fin != null ? fin - début : 0
  for (const g of motifs) g.nouveau = durTotale > 0 && estErreur(g.niveau) && g.premier != null && g.premier - début > durTotale * 0.25
  motifs.sort((a, b) => ORDRE_NIVEAUX.indexOf(a.niveau) - ORDRE_NIVEAUX.indexOf(b.niveau) || b.nb - a.nb)
  // 5. histogramme et pics
  let histogramme = [], pics = [], pas = null
  if (durTotale > 0) {
    pas = PAS.find(p => durTotale / p <= 60) || 86400000 * Math.ceil(durTotale / 86400000 / 60)
    const t0 = Math.floor(début / pas) * pas, n = Math.floor((fin - t0) / pas) + 1
    histogramme = Array.from({ length: n }, (_, k) => ({ t: t0 + k * pas, total: 0, erreurs: 0, avert: 0 }))
    for (const e of datés) { const b = histogramme[Math.floor((e.t - t0) / pas)]; b.total++; if (estErreur(e.niveau)) b.erreurs++; else if (e.niveau === 'WARN') b.avert++ }
    const err = histogramme.map(b => b.erreurs), méd = médiane(err), mad = médiane(err.map(x => Math.abs(x - méd))) * 1.4826
    const seuil = Math.max(3, méd + 4 * mad, méd * 3), voisin = Math.max(1, méd + mad, seuil / 3)
    // un incident = un ou plusieurs paquets au-dessus du seuil, élargi aux paquets voisins encore anormaux, fusionné si l'écart est ≤ 2 paquets
    const incidents = []
    histogramme.forEach((b, k) => {
      if (b.erreurs < seuil) return
      let d = k, f = k
      while (d > 0 && histogramme[d - 1].erreurs >= voisin) d--
      while (f < n - 1 && histogramme[f + 1].erreurs >= voisin) f++
      const der = incidents[incidents.length - 1]
      if (der && d - der.fin <= 3) der.fin = Math.max(der.fin, f); else incidents.push({ début: d, fin: f })
    })
    pics = incidents.map(inc => {
      let erreurs = 0, max = 0; for (let k = inc.début; k <= inc.fin; k++) { histogramme[k].pic = true; erreurs += histogramme[k].erreurs; max = Math.max(max, histogramme[k].erreurs) }
      const tDébut = histogramme[inc.début].t, tFin = histogramme[inc.fin].t + pas
      const dedans = i => évts[i].t != null && évts[i].t >= tDébut - 2 * pas && évts[i].t < tFin
      // cause probable : un message d'erreur (puis d'avertissement) qui n'existait pas avant le pic, apparu juste avant ou à son début,
      // et dont la plupart des occurrences tombent dans le pic
      const candidats = motifs.filter(g => (estErreur(g.niveau) || g.niveau === 'WARN') && g.premier != null && g.premier >= tDébut - 2 * pas && g.premier < tFin && g.indices.filter(dedans).length >= g.indices.length * 0.6)
        .sort((a, b) => (estErreur(b.niveau) - estErreur(a.niveau)) || a.premier - b.premier)
      const dansPic = motifs.filter(g => estErreur(g.niveau)).map(g => ({ g, n: g.indices.filter(i => évts[i].t >= tDébut && évts[i].t < tFin).length })).filter(x => x.n).sort((a, b) => b.n - a.n)
      const c = candidats[0], pb = c?.problème ? parProblème.get(c.problème) : null
      return { t: tDébut, tFin, erreurs, max, normale: Math.round(méd * 10) / 10, facteur: méd ? Math.round((max / méd) * 10) / 10 : null,
        cause: c ? { id: c.id, modèle: c.modèle, premier: c.premier, problème: pb ? pb.titre : null, même: dansPic[0]?.g.id === c.id } : null,
        principal: dansPic[0] ? { id: dansPic[0].g.id, modèle: dansPic[0].g.modèle, n: dansPic[0].n } : null }
    })
  }
  // 6. problèmes reconnus : regroupement
  const problèmes = []
  for (const p of [...PROBLÈMES, ...PROBLÈMES_AWS]) {
    let nb = 0, ex = -1, premier = null
    évts.forEach((e, i) => { if (e.problème !== p.id) return; nb++; if (ex < 0) ex = i; if (e.t != null && (premier == null || e.t < premier)) premier = e.t })
    if (nb) problèmes.push({ id: p.id, titre: p.titre, gravité: p.gravité, explication: p.explication, actions: p.actions, nb, exemple: ex, premier })
  }
  const ordreG = ['critique', 'élevée', 'moyenne']
  problèmes.sort((a, b) => ordreG.indexOf(a.gravité) - ordreG.indexOf(b.gravité) || b.nb - a.nb)
  // 6 bis. tendances : une valeur numérique d'un même message qui monte (ou descend) régulièrement, signe avant-coureur
  const tendances = []
  for (const g of motifs) {
    if (g.nb < 5 || !/<n>|<v>/.test(g.modèle)) continue
    const séries = []
    for (const i of g.indices) {
      const e = évts[i]; if (e.t == null) continue
      const nums = (e.message.match(/-?\d+(?:[.,]\d+)?/g) || []).map(x => +x.replace(',', '.'))
      nums.forEach((v, k) => { (séries[k] ||= []).push([e.t, v]) })
    }
    for (const [k, sr] of séries.entries()) {
      if (!sr || sr.length < 5 || sr.length < g.nb * 0.8) continue
      const n = sr.length, mt = sr.reduce((a, x) => a + x[0], 0) / n, mv = sr.reduce((a, x) => a + x[1], 0) / n
      let cov = 0, vt = 0, vv = 0; for (const [t, v] of sr) { cov += (t - mt) * (v - mv); vt += (t - mt) ** 2; vv += (v - mv) ** 2 }
      if (!vt || !vv) continue
      const r = cov / Math.sqrt(vt * vv), premier = sr[0][1], dernier = sr[n - 1][1]
      if (Math.abs(r) >= 0.8 && premier !== 0 && Math.abs(dernier / premier - 1) >= 0.2 && new Set(sr.map(x => x[1])).size > 3) { tendances.push({ id: g.id, modèle: g.modèle, position: k, de: premier, à: dernier, r: Math.round(r * 100) / 100, sens: r > 0 ? 'hausse' : 'baisse', nb: n, premier: sr[0][0], dernier: sr[n - 1][0] }); break }
    }
  }
  tendances.sort((a, b) => Math.abs(b.r) - Math.abs(a.r))
  // 7. exceptions (type de la pile)
  const exc = new Map()
  évts.forEach((e, i) => {
    const t = [e.message, ...e.suite].join('\n'), m = /\b((?:[a-z_$][\w$]*\.)+[A-Z][\w$]*(?:Exception|Error))\b|\b([A-Z]\w*(?:Exception|Error))(?=:|\s|$)|^(panic):/m.exec(t)
    if (!m) return; const type = m[1] || m[2] || m[3]
    const ex = exc.get(type) || { type, nb: 0, exemple: i, premier: e.t }; ex.nb++; exc.set(type, ex)
  })
  const exceptions = [...exc.values()].sort((a, b) => b.nb - a.nb)
  // 8. HTTP
  let http = null
  const acc = évts.filter(e => e.http)
  if (acc.length) {
    const statuts = {}, codes = {}, urls = new Map(), ips = new Map(), agents = new Map()
    for (const e of acc) {
      const h = e.http, cl = `${String(h.statut)[0]}xx`; statuts[cl] = (statuts[cl] || 0) + 1; codes[h.statut] = (codes[h.statut] || 0) + 1
      const u = h.url.split('?')[0], x = urls.get(u) || { url: u, nb: 0, erreurs5: 0, erreurs4: 0, durées: [] }; x.nb++; if (h.statut >= 500) x.erreurs5++; else if (h.statut >= 400) x.erreurs4++; if (h.durée != null) x.durées.push(h.durée); urls.set(u, x)
      ips.set(h.ip, (ips.get(h.ip) || 0) + 1)
      if (h.agent) { const a = /\w*bot\b|\w*crawler|spider|curl|wget|python-requests|python|go-http-client|nikto|sqlmap|masscan|zgrab|nmap/i.exec(h.agent)?.[0] || null; if (a) agents.set(a, (agents.get(a) || 0) + 1) }
    }
    const liste = [...urls.values()].map(x => ({ url: x.url, nb: x.nb, erreurs5: x.erreurs5, erreurs4: x.erreurs4, moyenne: x.durées.length ? x.durées.reduce((s, d) => s + d, 0) / x.durées.length : null, max: x.durées.length ? x.durées.reduce((m, d) => (d > m ? d : m), -Infinity) : null }))
    const décode = u => { try { return decodeURIComponent(u) } catch { return u } }
    const suspects = acc.filter(e => RE_ATTAQUE.test(décode(e.http.url))).length
    http = { total: acc.length, statuts, codes, urlsErreurs: liste.filter(x => x.erreurs5 + x.erreurs4).sort((a, b) => b.erreurs5 - a.erreurs5 || b.erreurs4 - a.erreurs4).slice(0, 10), plusLentes: liste.filter(x => x.max != null).sort((a, b) => b.max - a.max).slice(0, 5), topIps: [...ips].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([ip, nb]) => ({ ip, nb })), robots: [...agents].map(([a, nb]) => ({ a, nb })), suspects }
  }
  // 9. identifiants de requête
  const ids = new Map()
  évts.forEach((e, i) => {
    const v = e.champs ? (e.champs.request_id || e.champs.requestId || e.champs.trace_id || e.champs.traceId || e.champs['x-request-id'] || e.champs.correlation_id) : null
    const id = v ? String(v) : RE_ID.exec(e.message + ' ' + (e.suite[0] || ''))?.[1]
    if (!id) return; e.idRequête = id
    const x = ids.get(id) || { id, nb: 0, erreurs: 0, indices: [] }; x.nb++; if (estErreur(e.niveau)) x.erreurs++; x.indices.push(i); ids.set(id, x)
  })
  const requêtes = [...ids.values()].filter(x => x.erreurs).sort((a, b) => b.nb - a.nb || b.erreurs - a.erreurs).slice(0, 15)
  // 10. données sensibles
  const sensibles = []
  const échantillon = lignes.length > 50000 ? lignes.slice(0, 50000).join('\n') : lignes.join('\n')
  for (const [nom, re] of SENSIBLES) { let t = échantillon.match(re) || []; if (nom === 'numéro de carte') t = t.filter(luhn); if (t.length) sensibles.push({ nom, nb: t.length }) }
  // 11. résumé
  const résumé = []
  const pct = évts.length ? Math.round((nbErreurs / évts.length) * 1000) / 10 : 0
  const NOMS_FORMAT = { json: 'JSON (une ligne par événement)', accès: 'journal d\'accès HTTP (nginx / Apache)', klog: 'journal Kubernetes (klog)', horodaté: 'texte horodaté (application)', syslog: 'syslog', texte: 'texte libre', vide: 'vide', alb: 'journal d\'accès ALB (AWS)', vpc: 'VPC Flow Logs (AWS)', cloudtrail: 'CloudTrail (AWS)', s3: 'journal d\'accès S3 (AWS)', cloudfront: 'journal CloudFront (AWS)' }
  if (préparé != null) résumé.push(`Document CloudTrail (${String(texte).split('\n').length.toLocaleString('fr-FR')} lignes de JSON) converti en ${évts.length.toLocaleString('fr-FR')} événements, triés par date.`)
  if (évts.length) résumé.push(`${lignes.filter(l => l.trim()).length.toLocaleString('fr-FR')} lignes, ${évts.length.toLocaleString('fr-FR')} événements${début != null ? ` du ${dateHeure(début)} au ${dateHeure(fin)} (${durée(fin - début)})` : ''} ; format : ${NOMS_FORMAT[format]}.`)
  if (nbErreurs) résumé.push(`${nbErreurs.toLocaleString('fr-FR')} erreur(s) (${pct} %)${niveaux.WARN ? ` et ${niveaux.WARN.toLocaleString('fr-FR')} avertissement(s)` : ''}, réparties en ${motifs.filter(g => estErreur(g.niveau)).length} sorte(s) de messages.`)
  else if (évts.length) résumé.push(problèmes.some(p => p.gravité !== 'moyenne') ? `Aucune ligne de niveau erreur${niveaux.WARN ? ` (${niveaux.WARN.toLocaleString('fr-FR')} avertissement(s))` : ''}, mais des problèmes ont été reconnus : voir ci-dessous.` : `Aucune erreur${niveaux.WARN ? ` ; ${niveaux.WARN} avertissement(s)` : ''} : rien d'anormal à première vue.`)
  for (const p of pics.slice(0, 3)) {
    const court = (x, n) => (x.length > n ? x.slice(0, n - 1) + '…' : x)
    résumé.push(`Pic d'erreurs de ${heure(p.t)} à ${heure(p.tFin)} (${durée(p.tFin - p.t)}) : ${p.erreurs} erreur(s), jusqu'à ${p.max} par ${durée(pas)}${p.facteur ? ` (${p.facteur} fois la normale)` : p.normale === 0 ? ' alors qu\'il n\'y en a habituellement aucune' : ''}.${p.principal && !p.cause?.même ? ` Message le plus fréquent : « ${court(p.principal.modèle, 100)} ».` : ''}`)
    if (p.cause) résumé.push(`Cause probable${p.cause.problème ? ` (${titreCourt(p.cause.problème)})` : ''} : « ${court(p.cause.modèle, 120)} », message absent avant ${heure(p.cause.premier)}${p.cause.même ? ', qui est aussi le plus fréquent pendant le pic' : ', juste au début du pic'}.`)
    else if (p.principal) résumé.push(`Aucun message nouveau juste avant le pic : la cause est peut-être hors de ces logs (service appelé, base de données, réseau).`)
  }
  if (problèmes.length) résumé.push(`Problème${problèmes.length > 1 ? 's' : ''} reconnu${problèmes.length > 1 ? 's' : ''} : ${problèmes.slice(0, 4).map(p => `${titreCourt(p.titre)} (${p.nb})`).join(', ')}.`)
  for (const t of tendances.slice(0, 2)) résumé.push(`Tendance : dans « ${t.modèle.slice(0, 70)} », la valeur passe de ${t.de.toLocaleString('fr-FR')} à ${t.à.toLocaleString('fr-FR')} entre ${heure(t.premier)} et ${heure(t.dernier)} (${t.sens} régulière) : à surveiller, c'est souvent un signe avant-coureur.`)
  résumé.push(...résuméAws(aws))
  if (http && !aws.alb && !aws.cloudfront && !aws.s3) { const p5 = Math.round(((http.statuts['5xx'] || 0) / http.total) * 1000) / 10; if (p5) résumé.push(`${p5} % de réponses 5xx${http.urlsErreurs[0]?.erreurs5 ? `, surtout sur ${http.urlsErreurs[0].url}` : ''}.`); if (http.suspects) résumé.push(`${http.suspects} requête(s) ressemblent à des tentatives d'attaque (scan de fichiers sensibles, injection).`) }
  const nouveaux = motifs.filter(g => g.nouveau)
  if (nouveaux.length && !pics.length) résumé.push(`${nouveaux.length} erreur(s) nouvelle(s) apparues en cours de période, dont « ${nouveaux[0].modèle.slice(0, 80)} » à ${heure(nouveaux[0].premier)}.`)
  if (sensibles.length) résumé.push(`Attention : données sensibles présentes (${sensibles.map(s => s.nom).join(', ')}) ; masque-les avant de partager ces logs.`)
  if (tronqué) résumé.push(`Seules les ${maxLignes.toLocaleString('fr-FR')} premières lignes ont été analysées.`)
  return {
    format, formats, tronqué, nbLignes: lignes.length, début, fin, pas, niveaux, sources: Object.entries(sources).sort((a, b) => b[1] - a[1]).slice(0, 10), nbErreurs, pct,
    aws, histogramme, pics, motifs, problèmes, tendances, exceptions, http, requêtes, sensibles, résumé,
    évts: évts.map(e => ({ l: e.ligne, t: e.t, n: e.niveau, d: !!e.déduit, s: e.source, m: e.message, x: e.suite, p: e.idMotif, r: e.idRequête || null, q: e.problème, b: e.brut })),
  }
}

// Masque les données sensibles dans le texte (avant de partager les logs)
export function masquerSensibles(texte) {
  return String(texte)
    .replace(/((?:password|passwd|pwd|mot_de_passe|secret)["']?\s*[:=]\s*["']?)(?!\*{3})[^\s"',}]{3,}/gi, '$1***')
    .replace(/(Bearer\s+)[\w.~+/-]{16,}/gi, '$1***')
    .replace(/\beyJ[\w-]{8,}\.[\w-]{8,}\.[\w-]+/g, '<jeton masqué>')
    .replace(/\bAKIA[0-9A-Z]{16}\b/g, 'AKIA****************')
    .replace(/[\w.+-]+@([\w-]+\.[\w.-]{2,})/g, '***@$1')
    .replace(/\b[3-6]\d{3}([ -]?)\d{4}\1\d{4}\1\d{1,4}\b/g, x => (luhn(x) ? '**** **** **** ' + x.replace(/\D/g, '').slice(-4) : x))
}

// Rapport Markdown (à copier dans un ticket ou un post-mortem)
export function rapportMarkdown(r) {
  const L = ['# Analyse de logs', '', '## Résumé', ...r.résumé.map(x => `- ${x}`), '']
  if (r.pics.length) L.push('## Pics d\'erreurs', ...r.pics.map(p => `- ${dateHeure(p.t)} → ${heure(p.tFin)} : ${p.erreurs} erreurs${p.cause ? ` ; cause probable : \`${p.cause.modèle}\`` : ''}`), '')
  if (r.problèmes.length) L.push('## Problèmes reconnus', ...r.problèmes.flatMap(p => [`### ${p.titre} (${p.nb})`, p.explication, ...p.actions.map(a => `- ${a}`), '']))
  L.push('## Messages les plus fréquents', '| Nb | Niveau | Motif |', '|---:|---|---|', ...r.motifs.slice(0, 15).map(g => `| ${g.nb} | ${g.niveau} | \`${g.modèle.replace(/\|/g, '\\|').slice(0, 140)}\` |`))
  return L.join('\n') + '\n'
}
