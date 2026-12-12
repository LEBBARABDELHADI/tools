// Exemples de logs générés de façon déterministe (toujours les mêmes) pour l'outil 🧠 Analyse de logs.
// Aucune donnée réelle : noms d'hôtes, adresses et identifiants sont inventés.

function aléa(graine) { let s = graine >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296) }
const z = (n, l = 2) => String(n).padStart(l, '0')
const iso = t => { const d = new Date(t); return `${d.getUTCFullYear()}-${z(d.getUTCMonth() + 1)}-${z(d.getUTCDate())}T${z(d.getUTCHours())}:${z(d.getUTCMinutes())}:${z(d.getUTCSeconds())}.${z(d.getUTCMilliseconds(), 3)}Z` }
const hexa = (r, n) => Array.from({ length: n }, () => '0123456789abcdef'[Math.floor(r() * 16)]).join('')

// 1. Application Java : la base de données tombe à 10:14, pic d'erreurs, reprise à 10:21.
function exempleJava() {
  const r = aléa(42), L = [], t0 = Date.UTC(2026, 11, 5, 10, 0, 0)
  const pousse = (t, niv, src, msg) => L.push(`${iso(t)} ${niv.padEnd(5)} [${['http-nio-8080-exec-' + (1 + Math.floor(r() * 9)), 'scheduler-1', 'main'][src === 'Planificateur' ? 1 : 0]}] ${src} - ${msg}`)
  L.push(`${iso(t0 - 4000)} INFO  [main] c.e.commandes.Application - Démarrage de commandes-api v2.7.1 (profil prod)`)
  L.push(`${iso(t0 - 2000)} INFO  [main] c.e.commandes.Application - Application démarrée en 8.4 secondes`)
  for (let t = t0; t < t0 + 30 * 60000; t += 1500 + Math.floor(r() * 3000)) {
    const panne = t >= t0 + 14 * 60000 && t < t0 + 21 * 60000, id = hexa(r, 16)
    if (!panne) {
      const x = r()
      if (x < 0.55) pousse(t, 'INFO', 'c.e.commandes.web.CommandeController', `GET /api/commandes/${1000 + Math.floor(r() * 9000)} terminé en ${20 + Math.floor(r() * 80)} ms requestId=${id}`)
      else if (x < 0.85) pousse(t, 'INFO', 'c.e.commandes.web.CommandeController', `POST /api/commandes créée id=${50000 + Math.floor(r() * 9999)} en ${60 + Math.floor(r() * 140)} ms requestId=${id}`)
      else if (x < 0.95) pousse(t, 'DEBUG', 'c.e.commandes.cache.CacheProduits', `Cache produits : ${Math.floor(r() * 100)} % de succès, ${3000 + Math.floor(r() * 500)} entrées`)
      else pousse(t, 'WARN', 'c.e.commandes.paiement.ClientPaiement', `Réponse lente du service paiement : ${900 + Math.floor(r() * 600)} ms (seuil 800 ms) requestId=${id}`)
    } else {
      const x = r()
      if (x < 0.55) {
        pousse(t - 40, 'INFO', 'c.e.commandes.web.CommandeController', `POST /api/commandes reçue (${1 + Math.floor(r() * 5)} articles) requestId=${id}`)
        pousse(t, 'ERROR', 'c.e.commandes.web.CommandeController', `Échec du traitement de la commande requestId=${id}`)
        L.push('org.springframework.jdbc.CannotGetJdbcConnectionException: Failed to obtain JDBC Connection; nested exception is java.sql.SQLTransientConnectionException: HikariPool-1 - Connection is not available, request timed out after 30000ms.',
          '\tat org.springframework.jdbc.datasource.DataSourceUtils.getConnection(DataSourceUtils.java:83)',
          '\tat c.e.commandes.depot.DepotCommandes.enregistrer(DepotCommandes.java:57)',
          '\tat c.e.commandes.web.CommandeController.creer(CommandeController.java:41)',
          '\t... 87 common frames omitted')
        if (r() < 0.5) pousse(t + 30, 'WARN', 'c.e.commandes.web.CommandeController', `Commande annulée, le client recevra une erreur 503 requestId=${id}`)
      } else if (x < 0.8) pousse(t, 'WARN', 'com.zaxxer.hikari.pool.PoolBase', `HikariPool-1 - Failed to validate connection org.postgresql.jdbc.PgConnection@${hexa(r, 8)} (This connection has been closed.)`)
      else pousse(t, 'INFO', 'c.e.commandes.web.CommandeController', `GET /api/sante terminé en ${2 + Math.floor(r() * 5)} ms requestId=${id}`)
    }
    if (t >= t0 + 13 * 60000 + 50000 && !L.some(l => l.includes('Connection refused'))) {
      pousse(t + 200, 'ERROR', 'com.zaxxer.hikari.pool.HikariPool', 'HikariPool-1 - Exception during pool initialization: Connection to db-commandes.interne:5432 refused.')
      L.push('org.postgresql.util.PSQLException: Connection to db-commandes.interne:5432 refused. Check that the hostname and port are correct and that the postmaster is accepting TCP/IP connections.',
        '\tat org.postgresql.core.v3.ConnectionFactoryImpl.openConnectionImpl(ConnectionFactoryImpl.java:319)',
        'Caused by: java.net.ConnectException: Connection refused',
        '\tat java.base/sun.nio.ch.Net.pollConnect(Native Method)')
    }
    if (t >= t0 + 21 * 60000 && !L.some(l => l.includes('rétablie'))) pousse(t, 'INFO', 'com.zaxxer.hikari.pool.HikariPool', 'HikariPool-1 - Connexion à la base rétablie (10 connexions actives)')
  }
  pousse(t0 + 25 * 60000, 'INFO', 'c.e.commandes.web.AuthFiltre', 'Connexion de l\'utilisateur marie.dupont@exemple.fr password=Ete2026!')
  return L.join('\n')
}

// 2. Journal d'accès nginx : 502 sur /api/paiement à 14:05, un scanner, une URL lente.
function exempleNginx() {
  const r = aléa(7), L = [], t0 = Date.UTC(2026, 11, 5, 14, 0, 0)
  const mois = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
  const date = t => { const d = new Date(t); return `${z(d.getUTCDate())}/${mois[d.getUTCMonth()]}/${d.getUTCFullYear()}:${z(d.getUTCHours())}:${z(d.getUTCMinutes())}:${z(d.getUTCSeconds())} +0000` }
  const ips = ['203.0.113.10', '203.0.113.24', '198.51.100.7', '198.51.100.42', '192.0.2.15', '192.0.2.88']
  const navig = 'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/131.0 Mobile Safari/537.36'
  const ligne = (t, ip, m, u, s, o, ag, rt) => L.push(`${ip} - - [${date(t)}] "${m} ${u} HTTP/1.1" ${s} ${o} "-" "${ag}" rt=${rt.toFixed(3)}`)
  for (let t = t0; t < t0 + 20 * 60000; t += 800 + Math.floor(r() * 2500)) {
    const ip = ips[Math.floor(r() * ips.length)], x = r(), panne = t >= t0 + 5 * 60000 && t < t0 + 9 * 60000
    if (x < 0.35) ligne(t, ip, 'GET', '/', 200, 5120 + Math.floor(r() * 300), navig, 0.004 + r() * 0.01)
    else if (x < 0.55) ligne(t, ip, 'GET', `/produits/${100 + Math.floor(r() * 50)}`, 200, 8000 + Math.floor(r() * 2000), navig, 0.03 + r() * 0.05)
    else if (x < 0.65) ligne(t, ip, 'GET', `/images/p${Math.floor(r() * 40)}.webp`, r() < 0.1 ? 404 : 200, 40000, navig, 0.002)
    else if (x < 0.85) ligne(t, ip, 'POST', '/api/paiement', panne ? (r() < 0.8 ? 502 : 504) : 200, panne ? 157 : 312, navig, panne ? 30 + r() * 0.01 : 0.2 + r() * 0.3)
    else if (x < 0.95) ligne(t, ip, 'GET', '/api/recherche?q=chaussures', 200, 2300, navig, 1.5 + r() * 2.5)
    else ligne(t, ip, 'GET', '/api/panier', 200, 410, navig, 0.05)
  }
  const tScan = t0 + 12 * 60000
  for (const [k, u] of ['/.env', '/wp-login.php', '/.git/config', '/phpmyadmin/', '/index.php?id=1%20UNION%20SELECT%20password', '/../../etc/passwd'].entries()) ligne(tScan + k * 400, '45.0.2.99', 'GET', u, 404, 162, 'sqlmap/1.8', 0.001)
  for (let k = 0; k < 4; k++) ligne(t0 + k * 240000 + 1000, '66.249.66.1', 'GET', '/produits/101', 200, 8100, 'Mozilla/5.0 (compatible; Googlebot/2.1)', 0.03)
  return L.sort((a, b) => a.slice(a.indexOf('[')).localeCompare(b.slice(b.indexOf('[')))).join('\n')
}

// 3. Kubernetes, logs JSON d'un service Node.js : mémoire qui monte, puis OOMKilled et redémarrage.
function exempleK8s() {
  const r = aléa(2026), L = [], t0 = Date.UTC(2026, 11, 5, 8, 0, 0)
  const j = (t, level, msg, extra = {}) => L.push(JSON.stringify({ time: iso(t), level, service: 'catalogue', pod: 'catalogue-7c9f4b6d8-x2kqp', msg, ...extra }))
  j(t0, 'info', 'Serveur démarré sur le port 3000', { version: '1.12.0' })
  let mém = 180
  for (let t = t0 + 2000; t < t0 + 40 * 60000; t += 3000 + Math.floor(r() * 4000)) {
    const id = `${hexa(r, 8)}-${hexa(r, 4)}-4${hexa(r, 3)}-a${hexa(r, 3)}-${hexa(r, 12)}`
    mém += r() * 1.6
    const x = r()
    if (t > t0 + 31 * 60000 && t < t0 + 32 * 60000 && !L.some(l => l.includes('OOMKilled'))) {
      j(t, 'fatal', 'FATAL ERROR: Reached heap limit Allocation failed - JavaScript heap out of memory', { heapMo: Math.round(mém) })
      j(t + 500, 'error', 'Container catalogue terminated: OOMKilled (exit code 137), restarting', { restarts: 3 })
      j(t + 9000, 'info', 'Serveur démarré sur le port 3000', { version: '1.12.0' }); mém = 180; t += 9000; continue
    }
    if (mém > 330 && x < 0.12) j(t, 'warn', `Mémoire élevée : tas à ${Math.round(mém)} Mo sur 512 Mo`, { heapMo: Math.round(mém) })
    else if (x < 0.75) j(t, 'info', 'requête traitée', { method: 'GET', path: `/catalogue/${Math.floor(r() * 500)}`, status: 200, durationMs: 15 + Math.floor(r() * 60), request_id: id })
    else if (x < 0.88) j(t, 'debug', 'cache miss', { key: `produit:${Math.floor(r() * 500)}` })
    else if (x < 0.95) j(t, 'warn', 'Appel au service stock lent, nouvelle tentative 1/3', { request_id: id, durationMs: 2000 + Math.floor(r() * 900) })
    else j(t, 'error', 'getaddrinfo ENOTFOUND stock.boutique.svc.cluster.local', { request_id: id, err: { code: 'ENOTFOUND' } })
  }
  j(t0 + 33 * 60000, 'warn', 'Readiness probe failed: HTTP probe failed with statuscode: 503')
  return L.join('\n')
}

// ---------- exemples AWS (compte 123456789012 fictif, adresses de documentation) ----------
const COMPTE = '123456789012'
const isoMicro = t => iso(t).replace(/\.(\d{3})Z$/, '.$1000Z')

// 4. ALB : la cible 10.0.2.17 plante à 14:18 (502), plus aucune cible saine de 14:22 à 14:25 (503), recherche lente (504).
function exempleAlb() {
  const r = aléa(11), L = [], t0 = Date.UTC(2026, 11, 5, 14, 0, 0)
  const alb = 'app/boutique-alb/50dc6c495c0c9188', tg = `arn:aws:elasticloadbalancing:eu-west-3:${COMPTE}:targetgroup/tg-boutique/73e2d6bc24d8a067`
  const cert = `arn:aws:acm:eu-west-3:${COMPTE}:certificate/1b2c3d4e-0000-4000-8000-000000000001`
  const clients = ['203.0.113.10', '203.0.113.24', '198.51.100.7', '198.51.100.42', '192.0.2.15', '192.0.2.88']
  const ua = 'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/131.0 Mobile Safari/537.36'
  const ligne = (t, m, chemin, cible, tc, elb, cst, raison = '-') => L.push(`https ${isoMicro(t)} ${alb} ${clients[Math.floor(r() * clients.length)]}:${40000 + Math.floor(r() * 20000)} ${cible} 0.000 ${tc} 0.000 ${elb} ${cst} ${200 + Math.floor(r() * 400)} ${elb < 400 ? 1000 + Math.floor(r() * 9000) : 162} "${m} https://boutique.exemple.fr:443${chemin} HTTP/1.1" "${ua}" ECDHE-RSA-AES128-GCM-SHA256 TLSv1.2 ${tg} "Root=1-${Math.floor(t / 1000).toString(16)}-${hexa(r, 24)}" "boutique.exemple.fr" "${cert}" 0 ${isoMicro(t - 50)} "forward" "-" "${raison}" "${cible}" "${cst}" "-" "-"`)
  for (let t = t0; t < t0 + 40 * 60000; t += 800 + Math.floor(r() * 2400)) {
    const min = (t - t0) / 60000, x = r(), cible = r() < 0.5 ? '10.0.2.17:8080' : '10.0.2.41:8080'
    const chemin = x < 0.4 ? `/api/produits/${100 + Math.floor(r() * 80)}` : x < 0.6 ? '/api/panier' : x < 0.75 ? '/api/recherche' : x < 0.9 ? '/' : '/api/paiement'
    const m = chemin === '/api/panier' && r() < 0.5 ? 'POST' : chemin === '/api/paiement' ? 'POST' : 'GET'
    if (min >= 22 && min < 25) { ligne(t, m, chemin, '-', '-1', 503, '-'); continue }
    if (min >= 18 && min < 22 && cible.startsWith('10.0.2.17')) { ligne(t, m, chemin, cible, '-1', 502, '-', 'TargetConnectionErrorCodes'); continue }
    if (chemin === '/api/recherche' && r() < 0.12) { ligne(t, m, chemin, cible, '-1', 504, '-'); continue }
    if (chemin === '/api/panier' && r() < 0.06) { ligne(t, m, chemin, cible, (0.02 + r() * 0.05).toFixed(3), 500, 500); continue }
    if (r() < 0.01) { ligne(t, m, chemin, cible, '-1', 460, '-'); continue }
    const tc = chemin === '/api/recherche' ? 0.8 + r() * 2.5 : 0.01 + r() * 0.09
    ligne(t, m, chemin, cible, tc.toFixed(3), 200, 200)
  }
  return L.join('\n')
}

// 5. VPC Flow Logs : trafic normal, tentatives SSH/RDP refusées, un scanner, et MySQL accepté depuis Internet (erreur de groupe de sécurité).
function exempleVpc() {
  const r = aléa(5), L = ['version account-id interface-id srcaddr dstaddr srcport dstport protocol packets bytes start end action log-status'], t0 = Math.floor(Date.UTC(2026, 11, 5, 9, 0, 0) / 1000)
  const flux = (t, eni, src, dst, sp, dp, proto, action, paquets = 1 + Math.floor(r() * 20)) => L.push(`2 ${COMPTE} ${eni} ${src} ${dst} ${sp} ${dp} ${proto} ${paquets} ${paquets * (40 + Math.floor(r() * 1400))} ${t} ${t + 60} ${action} OK`)
  const eph = () => 32768 + Math.floor(r() * 28000)
  const internet = () => `${[45, 89, 103, 185, 193][Math.floor(r() * 5)]}.${Math.floor(r() * 255)}.${Math.floor(r() * 255)}.${1 + Math.floor(r() * 250)}`
  for (let t = t0; t < t0 + 1800; t += 3 + Math.floor(r() * 6)) {
    const x = r()
    if (x < 0.3) flux(t, 'eni-0alb1a2b3c', internet(), '10.0.1.20', eph(), 443, 6, 'ACCEPT')
    else if (x < 0.5) flux(t, 'eni-0app4d5e6f', '10.0.1.20', '10.0.2.17', eph(), 8080, 6, 'ACCEPT')
    else if (x < 0.65) flux(t, 'eni-0db7a8b9c0', '10.0.2.17', '10.0.3.12', eph(), 5432, 6, 'ACCEPT')
    else if (x < 0.72) flux(t, 'eni-0app4d5e6f', '10.0.2.17', '52.95.155.10', eph(), 443, 6, 'ACCEPT')
    else if (x < 0.85) flux(t, 'eni-0alb1a2b3c', internet(), '10.0.1.20', eph(), 22, 6, 'REJECT', 1)
    else if (x < 0.92) flux(t, 'eni-0alb1a2b3c', internet(), '10.0.1.20', eph(), 3389, 6, 'REJECT', 1)
    else flux(t, 'eni-0alb1a2b3c', internet(), '10.0.1.20', eph(), [23, 445, 5900, 8443][Math.floor(r() * 4)], 6, 'REJECT', 1)
  }
  const ports = [21, 22, 23, 25, 53, 80, 110, 135, 139, 143, 445, 1433, 1521, 2375, 3000, 3306, 3389, 5000, 5432, 5900, 6379, 8000, 8080, 8081, 8443, 8888, 9000, 9200, 11211, 27017]
  ports.forEach((p, k) => flux(t0 + 700 + k, 'eni-0alb1a2b3c', '198.51.100.77', '10.0.1.20', 61000 + k, p, 6, 'REJECT', 1))
  for (let k = 0; k < 6; k++) flux(t0 + 1200 + k * 40, 'eni-0db7a8b9c0', '203.0.113.50', '10.0.3.12', eph(), 3306, 6, 'ACCEPT', 8)
  L.push(`2 ${COMPTE} eni-0old0000000 - - - - - - - ${t0 + 900} ${t0 + 960} - NODATA`)
  return L.join('\n')
}

// 6. CloudTrail (fichier tel que livré dans S3 : { "Records": [ … ] }, sur plusieurs lignes).
function exempleCloudTrail() {
  const r = aléa(9), R = [], t0 = Date.UTC(2026, 11, 5, 8, 0, 0)
  const sso = (nom, rôle = 'AWSReservedSSO_AdministratorAccess_3f2a1b0c9d8e7f6a') => ({ type: 'AssumedRole', principalId: `AROA${hexa(r, 16).toUpperCase()}:${nom}`, arn: `arn:aws:sts::${COMPTE}:assumed-role/${rôle}/${nom}`, accountId: COMPTE, sessionContext: { sessionIssuer: { type: 'Role', arn: `arn:aws:iam::${COMPTE}:role/aws-reserved/sso.amazonaws.com/${rôle}`, userName: rôle } } })
  const gitlab = { type: 'AssumedRole', principalId: 'AROAEXEMPLEGITLAB01:GitLabRunner-4521', arn: `arn:aws:sts::${COMPTE}:assumed-role/gitlab-deploy/GitLabRunner-4521`, accountId: COMPTE, sessionContext: { sessionIssuer: { type: 'Role', arn: `arn:aws:iam::${COMPTE}:role/gitlab-deploy`, userName: 'gitlab-deploy' } } }
  const bob = { type: 'IAMUser', principalId: 'AIDAEXEMPLEBOB00001', arn: `arn:aws:iam::${COMPTE}:user/bob`, accountId: COMPTE, userName: 'bob' }
  const root = { type: 'Root', principalId: COMPTE, arn: `arn:aws:iam::${COMPTE}:root`, accountId: COMPTE }
  const ev = (t, qui, source, nom, params = null, extra = {}) => R.push({ eventVersion: '1.10', userIdentity: qui, eventTime: new Date(t).toISOString().replace(/\.\d{3}Z$/, 'Z'), eventSource: `${source}.amazonaws.com`, eventName: nom, awsRegion: 'eu-west-3', sourceIPAddress: extra.ip || '203.0.113.24', userAgent: extra.agent || 'aws-cli/2.22.4 Python/3.12.6 Linux/6.8', requestParameters: params, responseElements: extra.réponse ?? null, requestID: `${hexa(r, 8)}-${hexa(r, 4)}-${hexa(r, 4)}-${hexa(r, 4)}-${hexa(r, 12)}`, eventID: `${hexa(r, 8)}-${hexa(r, 4)}-${hexa(r, 4)}-${hexa(r, 4)}-${hexa(r, 12)}`, readOnly: /^(Describe|Get|List|Lookup)/.test(nom), eventType: 'AwsApiCall', managementEvent: true, recipientAccountId: COMPTE, ...(extra.erreur ? { errorCode: extra.erreur, errorMessage: extra.message } : {}), ...(extra.add ? { additionalEventData: extra.add } : {}) })
  for (let t = t0; t < t0 + 3 * 3600000; t += 60000 + Math.floor(r() * 120000)) {
    const x = r()
    if (x < 0.35) ev(t, sso('alice@exemple.fr'), 'ec2', ['DescribeInstances', 'DescribeSecurityGroups', 'DescribeVpcs'][Math.floor(r() * 3)], { filterSet: {} }, { agent: 'console.amazonaws.com', ip: '203.0.113.24' })
    else if (x < 0.55) ev(t, gitlab, 'ecs', 'UpdateService', { cluster: 'boutique', service: 'api', forceNewDeployment: true }, { ip: '34.250.12.8', agent: 'aws-cli/2.22.4' })
    else if (x < 0.7) ev(t, gitlab, 'ecr', 'GetAuthorizationToken', {}, { ip: '34.250.12.8' })
    else if (x < 0.85) ev(t, sso('alice@exemple.fr'), 's3', 'ListBuckets', null, { agent: 'console.amazonaws.com' })
    else ev(t, { type: 'AWSService', invokedBy: 'autoscaling.amazonaws.com' }, 'ec2', 'RunInstances', { instancesSet: { items: [{ imageId: 'ami-0abc1234', minCount: 1 }] } }, { ip: 'autoscaling.amazonaws.com', agent: 'autoscaling.amazonaws.com' })
  }
  const t1 = t0 + 70 * 60000
  for (let k = 0; k < 8; k++) ev(t1 + k * 45000, gitlab, 'ec2', 'RunInstances', { instancesSet: { items: [{ imageId: 'ami-0abc1234', minCount: 1, maxCount: 1 }] }, instanceType: 't3.medium' }, { ip: '34.250.12.8', erreur: 'Client.UnauthorizedOperation', message: 'You are not authorized to perform this operation. User: arn:aws:sts::123456789012:assumed-role/gitlab-deploy/GitLabRunner-4521 is not authorized to perform: ec2:RunInstances' })
  ev(t1 + 6 * 60000, gitlab, 'iam', 'PassRole', { roleName: 'ecsTaskExecutionRole' }, { ip: '34.250.12.8', erreur: 'AccessDenied', message: 'User is not authorized to perform: iam:PassRole' })
  const t2 = t0 + 100 * 60000
  for (let k = 0; k < 3; k++) ev(t2 + k * 20000, { type: 'IAMUser', principalId: 'AIDAEXEMPLEBOB00001', accountId: COMPTE, userName: 'bob' }, 'signin', 'ConsoleLogin', null, { ip: '198.51.100.200', agent: 'Mozilla/5.0', réponse: { ConsoleLogin: 'Failure' }, erreur: 'Failed authentication', message: 'Failed authentication', add: { LoginTo: 'https://console.aws.amazon.com/console/home', MobileVersion: 'No', MFAUsed: 'No' } })
  ev(t2 + 80000, bob, 'signin', 'ConsoleLogin', null, { ip: '198.51.100.200', agent: 'Mozilla/5.0', réponse: { ConsoleLogin: 'Success' }, add: { LoginTo: 'https://console.aws.amazon.com/console/home', MobileVersion: 'No', MFAUsed: 'No' } })
  ev(t2 + 5 * 60000, bob, 'ec2', 'AuthorizeSecurityGroupIngress', { groupId: 'sg-0app4d5e6f7a8b9c0', ipPermissions: { items: [{ ipProtocol: 'tcp', fromPort: 22, toPort: 22, ipRanges: { items: [{ cidrIp: '0.0.0.0/0' }] } }] } }, { ip: '198.51.100.200', agent: 'console.amazonaws.com' })
  ev(t2 + 9 * 60000, bob, 'cloudtrail', 'StopLogging', { name: `arn:aws:cloudtrail:eu-west-3:${COMPTE}:trail/audit-principal` }, { ip: '198.51.100.200', agent: 'console.amazonaws.com' })
  const t3 = t0 + 140 * 60000
  ev(t3, root, 'signin', 'ConsoleLogin', null, { ip: '192.0.2.55', agent: 'Mozilla/5.0', réponse: { ConsoleLogin: 'Success' }, add: { LoginTo: 'https://console.aws.amazon.com/billing/home', MobileVersion: 'No', MFAUsed: 'No' } })
  ev(t3 + 120000, root, 'iam', 'CreateAccessKey', { userName: 'root' }, { ip: '192.0.2.55', agent: 'console.amazonaws.com' })
  ev(t3 + 20 * 60000, sso('alice@exemple.fr'), 's3', 'DeleteBucket', { bucketName: 'logs-anciens-2023' }, { agent: 'console.amazonaws.com' })
  ev(t3 + 22 * 60000, sso('alice@exemple.fr'), 'ec2', 'TerminateInstances', { instancesSet: { items: [{ instanceId: 'i-0a1b2c3d4e5f60009' }] } }, { agent: 'console.amazonaws.com' })
  R.sort((a, b) => a.eventTime.localeCompare(b.eventTime))
  return JSON.stringify({ Records: R }, null, 2)
}

// 7. Journaux d'accès S3 d'un site statique : lectures anonymes (site public), refus du rôle de l'appli, objets absents.
function exempleS3() {
  const r = aléa(21), L = [], t0 = Date.UTC(2026, 11, 5, 10, 0, 0), owner = hexa(r, 64)
  const mois = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
  const d = t => { const x = new Date(t); return `${z(x.getUTCDate())}/${mois[x.getUTCMonth()]}/${x.getUTCFullYear()}:${z(x.getUTCHours())}:${z(x.getUTCMinutes())}:${z(x.getUTCSeconds())} +0000` }
  const ligne = (t, ip, qui, op, clé, req, st, err, oct, ms, ua) => L.push(`${owner} site-statique-exemple [${d(t)}] ${ip} ${qui} ${hexa(r, 16).toUpperCase()} ${op} ${clé} "${req}" ${st} ${err} ${oct} ${oct === '-' ? '-' : oct} ${ms} ${Math.max(1, ms - 3)} "-" "${ua}" - ${hexa(r, 40)}= SigV4 ECDHE-RSA-AES128-GCM-SHA256 ${qui === '-' ? '-' : 'AuthHeader'} site-statique-exemple.s3.eu-west-3.amazonaws.com TLSv1.3 - -`)
  const app = `arn:aws:sts::${COMPTE}:assumed-role/app-boutique/i-0a1b2c3d4e5f60001`, deploy = `arn:aws:sts::${COMPTE}:assumed-role/gitlab-deploy/GitLabRunner-4521`
  for (let t = t0; t < t0 + 30 * 60000; t += 2000 + Math.floor(r() * 5000)) {
    const x = r(), ip = `198.51.100.${1 + Math.floor(r() * 200)}`
    if (x < 0.6) { const k = ['index.html', 'css/site.css', 'js/app.js', `images/p${Math.floor(r() * 30)}.webp`][Math.floor(r() * 4)]; ligne(t, ip, '-', 'REST.GET.OBJECT', k, `GET /${k} HTTP/1.1`, 200, '-', 2000 + Math.floor(r() * 50000), 10 + Math.floor(r() * 40), 'Mozilla/5.0') }
    else if (x < 0.7) ligne(t, ip, '-', 'REST.GET.OBJECT', 'ancienne-page.html', 'GET /ancienne-page.html HTTP/1.1', 404, 'NoSuchKey', 243, 5, 'Mozilla/5.0')
    else if (x < 0.82) ligne(t, '10.0.2.17', app, 'REST.GET.OBJECT', 'prive/factures/2026-11.pdf', 'GET /prive/factures/2026-11.pdf HTTP/1.1', 403, 'AccessDenied', 243, 8, 'aws-sdk-java/2.29.0')
    else ligne(t, '34.250.12.8', deploy, 'REST.PUT.OBJECT', 'js/app.js', 'PUT /js/app.js HTTP/1.1', 200, '-', '-', 40, 'aws-cli/2.22.4')
  }
  return L.join('\n')
}

// 8. CloudFront : cache peu efficace sur /api, erreurs 502 de l'origine pendant 4 minutes.
function exempleCloudFront() {
  const r = aléa(33), t0 = Date.UTC(2026, 11, 5, 16, 0, 0)
  const L = ['#Version: 1.0', '#Fields: date time x-edge-location sc-bytes c-ip cs-method cs(Host) cs-uri-stem sc-status cs(Referer) cs(User-Agent) cs-uri-query cs(Cookie) x-edge-result-type x-edge-request-id x-host-header cs-protocol cs-bytes time-taken x-forwarded-for ssl-protocol ssl-cipher x-edge-response-result-type cs-protocol-version fle-status fle-encrypted-fields c-port time-to-first-byte x-edge-detailed-result-type sc-content-type sc-content-len sc-range-start sc-range-end']
  const pops = ['CDG50-C1', 'CDG52-P2', 'MRS52-P1', 'FRA56-P5']
  for (let t = t0; t < t0 + 30 * 60000; t += 700 + Math.floor(r() * 2000)) {
    const x = new Date(t), min = (t - t0) / 60000, statique = r() < 0.55
    const url = statique ? ['/', '/css/site.css', '/js/app.js', `/images/p${Math.floor(r() * 30)}.webp`][Math.floor(r() * 4)] : `/api/produits/${100 + Math.floor(r() * 60)}`
    let st = 200, rés = statique ? (r() < 0.9 ? 'Hit' : 'Miss') : (r() < 0.08 ? 'Hit' : 'Miss'), détail = rés, tt = rés === 'Hit' ? 0.002 + r() * 0.01 : 0.08 + r() * 0.3
    if (!statique && min >= 12 && min < 16) { st = 502; rés = 'Error'; détail = 'OriginConnectError'; tt = 0.5 + r() * 2 }
    const ip = `203.0.113.${1 + Math.floor(r() * 250)}`
    L.push([`${x.getUTCFullYear()}-${z(x.getUTCMonth() + 1)}-${z(x.getUTCDate())}`, `${z(x.getUTCHours())}:${z(x.getUTCMinutes())}:${z(x.getUTCSeconds())}`, pops[Math.floor(r() * pops.length)], st === 200 ? 3000 + Math.floor(r() * 40000) : 520, ip, 'GET', 'd111111abcdef8.cloudfront.net', url, st, '-', 'Mozilla/5.0%20(Linux;%20Android%2014)', '-', '-', rés, `${hexa(r, 20)}==`, 'boutique.exemple.fr', 'https', 380, tt.toFixed(3), '-', 'TLSv1.3', 'TLS_AES_128_GCM_SHA256', rés, 'HTTP/2.0', '-', '-', 50000 + Math.floor(r() * 9000), tt.toFixed(3), détail, statique ? 'text/html' : 'application/json', '-', '-', '-'].join('\t'))
  }
  return L.join('\n')
}

export const EXEMPLES_ANALYSE = [
  { id: 'java', nom: '☕ Incident application Java', texte: exempleJava() },
  { id: 'nginx', nom: '🌐 Accès nginx', texte: exempleNginx() },
  { id: 'k8s', nom: '☸️ Pod Kubernetes (JSON)', texte: exempleK8s() },
  { id: 'alb', nom: '🟧 ALB', aws: true, texte: exempleAlb() },
  { id: 'vpc', nom: '🛰️ VPC Flow Logs', aws: true, texte: exempleVpc() },
  { id: 'cloudtrail', nom: '🕵️ CloudTrail', aws: true, texte: exempleCloudTrail() },
  { id: 's3', nom: '🪣 Accès S3', aws: true, texte: exempleS3() },
  { id: 'cloudfront', nom: '🌍 CloudFront', aws: true, texte: exempleCloudFront() },
]
export const EXEMPLE_ANALYSE = EXEMPLES_ANALYSE[0].texte
