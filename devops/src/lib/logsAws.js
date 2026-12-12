// Formats de logs AWS reconnus par l'outil 🧠 Analyse de logs : journaux d'accès ALB, VPC Flow Logs,
// CloudTrail (fichier { Records: […] }, sortie de lookup-events ou un événement JSON par ligne),
// journaux d'accès S3 et journaux standard CloudFront. Tout est calculé localement.
import { NOMS_PORTS, PORTS_CRITIQUES, ipPublique } from './portsConnus.js'

const MOIS = { Jan: 0, Feb: 1, Mar: 2, Apr: 3, May: 4, Jun: 5, Jul: 6, Aug: 7, Sep: 8, Oct: 9, Nov: 10, Dec: 11 }
const z2 = n => String(n).padStart(2, '0')
function dateCrochets(s) { // 06/Feb/2019:00:00:38 +0000
  const m = /^(\d\d)\/(\w{3})\/(\d{4}):(\d\d):(\d\d):(\d\d)\s*([+-]\d\d)(\d\d)/.exec(s); if (!m || MOIS[m[2]] === undefined) return null
  return Date.parse(`${m[3]}-${z2(MOIS[m[2]] + 1)}-${m[1]}T${m[4]}:${m[5]}:${m[6]}${m[7]}:${m[8]}`)
}
const SENSIBLES_PORTS = PORTS_CRITIQUES
const PROTOCOLES = { 1: 'ICMP', 6: 'TCP', 17: 'UDP', 58: 'ICMPv6' }

// Découpe une ligne en jetons séparés par des espaces, en respectant "…" et […].
export function jetons(l) {
  const r = []; let i = 0
  while (i < l.length) {
    if (l[i] === ' ') { i++; continue }
    if (l[i] === '"') { let j = i + 1, v = ''; while (j < l.length && l[j] !== '"') { if (l[j] === '\\' && j + 1 < l.length) { v += l[j + 1]; j += 2 } else v += l[j++] } r.push(v); i = j + 1 }
    else if (l[i] === '[') { const j = l.indexOf(']', i); const f = j < 0 ? l.length : j; r.push(l.slice(i + 1, f)); i = f + 1 }
    else { let j = i; while (j < l.length && l[j] !== ' ') j++; r.push(l.slice(i, j)); i = j }
  }
  return r
}
const chemin = u => { try { return new URL(u).pathname } catch { return (u || '').split('?')[0] } }
const numéroté = p => p.replace(/\/[0-9a-f-]{8,}(?=\/|$)/gi, '/<id>').replace(/\d+/g, '<n>')
const nombre = v => (v === '-' || v === undefined || v === '' ? null : +v)

// ---------- ALB ----------
const TYPES_ALB = new Set(['http', 'https', 'h2', 'grpcs', 'ws', 'wss'])
function lireAlb(l) {
  if (!/^(https?|h2|grpcs|wss?) \d{4}-\d\d-\d\dT/.test(l)) return null
  const j = jetons(l); if (j.length < 17 || !TYPES_ALB.has(j[0])) return null
  const [, time, alb, client, cible, , tCible, , statutAlb, statutCible, , octets, requête, agent] = j
  const [méthode = '-', url = '-'] = requête.split(' ')
  const elb = +statutAlb || 0, tc = nombre(tCible), sc = statutCible === '-' ? null : +statutCible
  const p = chemin(url), parAlb = elb >= 400 && sc == null
  const niveau = elb >= 500 ? 'ERROR' : elb >= 400 ? 'WARN' : 'INFO'
  return {
    format: 'alb', t: Date.parse(time), niveau, source: alb.split('/')[1] || alb, motifFixe: `${méthode} ${numéroté(p)} → ${elb}${elb >= 400 ? (parAlb ? ' (généré par l\'ALB)' : ` (renvoyé par la cible${sc != null && sc !== elb ? ` ${sc}` : ''})`) : ''}`,
    message: `${méthode} ${p} → ${elb}${sc != null && sc !== elb ? ` (cible : ${sc})` : ''}${parAlb ? ' [réponse de l\'ALB]' : ''}${tc != null && tc >= 0 ? ` en ${Math.round(tc * 1000)} ms` : ''}${cible !== '-' ? ` · cible ${cible}` : ''}${j[24] && j[24] !== '-' ? ` · ${j[24]}` : ''}`,
    http: { ip: client.split(':')[0], utilisateur: '-', méthode, url: p, statut: elb, octets: +octets || 0, référent: '', agent, durée: tc != null && tc >= 0 ? tc : null },
    aws: { type: 'alb', alb, cible, statutCible: sc, tempsCible: tc, parAlb, raison: j[24] && j[24] !== '-' ? j[24] : null, trace: j[17] || null, domaine: j[18] || null }
  }
}

// ---------- VPC Flow Logs ----------
export const CHAMPS_FLUX = ['version', 'account-id', 'interface-id', 'srcaddr', 'dstaddr', 'srcport', 'dstport', 'protocol', 'packets', 'bytes', 'start', 'end', 'action', 'log-status']
function lireFlux(l, ctx) {
  const champs = ctx.champsFlux || CHAMPS_FLUX
  const j = l.trim().split(/\s+/); if (j.length !== champs.length) return null
  const f = Object.fromEntries(champs.map((c, k) => [c, j[k]]))
  if (!/^(ACCEPT|REJECT|-)$/.test(f.action || '') || !/^\d+$/.test(f.start || '') || !(f['interface-id'] || '').match(/^(eni-|-)/)) return null
  if (f['log-status'] === 'NODATA' || f['log-status'] === 'SKIPDATA') return { format: 'vpc', t: +f.start * 1000, niveau: 'DEBUG', source: f['interface-id'], message: `${f['log-status']} (aucun flux enregistré)`, motifFixe: f['log-status'], aws: { type: 'vpc', vide: true } }
  const proto = PROTOCOLES[f.protocol] || `proto ${f.protocol}`, port = +f.dstport, nom = NOMS_PORTS[port]
  const refus = f.action === 'REJECT'
  return {
    format: 'vpc', t: +f.start * 1000, niveau: refus ? 'WARN' : 'INFO', source: f['interface-id'],
    message: `${f.action} ${f.srcaddr}:${f.srcport} → ${f.dstaddr}:${f.dstport}/${proto}${nom ? ` (${nom})` : ''} · ${f.packets} paquets, ${f.bytes} octets`,
    motifFixe: `${f.action} → port ${f.dstport}/${proto}${nom ? ` (${nom})` : ''}`,
    aws: { type: 'vpc', action: f.action, src: f.srcaddr, dst: f.dstaddr, srcport: +f.srcport, port, proto, octets: +f.bytes || 0, paquets: +f.packets || 0, eni: f['interface-id'] },
  }
}

// ---------- S3 (journaux d'accès serveur) ----------
function lireS3(l) {
  if (!/^[0-9a-f]{64} \S+ \[\d\d\/\w{3}\/\d{4}:/.test(l) && !/^- \S+ \[\d\d\/\w{3}\/\d{4}:/.test(l)) return null
  const j = jetons(l); if (j.length < 18) return null
  const [, bucket, quand, ip, demandeur, , opération, clé, requête, statut, codeErreur, octets, , tempsTotal] = j
  const [méthode = '-', uri = '-'] = (requête || '').split(' ')
  const s = +statut || 0, anonyme = demandeur === '-'
  return {
    format: 's3', t: dateCrochets(quand), niveau: s >= 500 ? 'ERROR' : s >= 400 ? 'WARN' : 'INFO', source: bucket,
    message: `${opération} ${bucket}/${clé === '-' ? '' : clé} → ${s}${codeErreur !== '-' ? ` ${codeErreur}` : ''} · ${anonyme ? 'anonyme' : courtArn(demandeur)} depuis ${ip}`,
    motifFixe: `${opération} → ${s}${codeErreur !== '-' ? ` ${codeErreur}` : ''}${anonyme ? ' (anonyme)' : ''}`,
    http: { ip, utilisateur: anonyme ? '-' : courtArn(demandeur), méthode, url: uri.split('?')[0], statut: s, octets: +octets || 0, référent: '', agent: j[17] || '', durée: nombre(tempsTotal) != null ? nombre(tempsTotal) / 1000 : null },
    aws: { type: 's3', bucket, opération, clé, erreur: codeErreur === '-' ? null : codeErreur, demandeur: anonyme ? null : demandeur, anonyme },
  }
}

// ---------- CloudFront (format W3C, séparé par des tabulations) ----------
function lireCloudFront(l, ctx) {
  if (!ctx.champsW3C || !l.includes('\t')) return null
  const j = l.split('\t'); if (j.length < 10) return null
  const f = Object.fromEntries(ctx.champsW3C.map((c, k) => [c, j[k]]))
  if (!/^\d{4}-\d\d-\d\d$/.test(f.date || '')) return null
  const s = +f['sc-status'] || 0, résultat = f['x-edge-result-type'] || '-', détail = f['x-edge-detailed-result-type'] || résultat
  const url = f['cs-uri-stem'] || '-'
  return {
    format: 'cloudfront', t: Date.parse(`${f.date}T${f.time}Z`), niveau: s >= 500 ? 'ERROR' : s >= 400 ? 'WARN' : 'INFO', source: f['x-edge-location'] || '',
    message: `${f['cs-method']} ${url} → ${s} (${détail}) · ${f['x-edge-location']} · ${f['time-taken']} s`,
    motifFixe: `${f['cs-method']} ${numéroté(url)} → ${s} (${résultat})`,
    http: { ip: f['c-ip'], utilisateur: '-', méthode: f['cs-method'], url, statut: s, octets: +f['sc-bytes'] || 0, référent: '', agent: decodeURIComponentSûr(f['cs(User-Agent)'] || ''), durée: nombre(f['time-taken']) },
    aws: { type: 'cloudfront', résultat, détail, pop: f['x-edge-location'], hôte: f['x-host-header'] || f['cs(Host)'] }
  }
}
const decodeURIComponentSûr = s => { try { return decodeURIComponent(s) } catch { return s } }

// ---------- CloudTrail ----------
const courtArn = a => (a || '').replace(/^arn:aws[\w-]*:(iam|sts)::\d+:/, '')
export function quiCloudTrail(u = {}) {
  if (u.type === 'Root') return 'root (compte racine)'
  if (u.type === 'IAMUser') return `utilisateur ${u.userName || courtArn(u.arn).replace(/^user\//, '')}`
  if (u.type === 'AssumedRole') {
    const r = u.sessionContext?.sessionIssuer?.userName || /assumed-role\/([^/]+)/.exec(u.arn || '')?.[1] || '?'
    const s = /assumed-role\/[^/]+\/(.+)$/.exec(u.arn || '')?.[1]
    return `rôle ${r}${s ? ` (${s})` : ''}`
  }
  if (u.type === 'AWSService') return `service ${u.invokedBy || 'AWS'}`
  if (u.type === 'FederatedUser') return `fédéré ${courtArn(u.arn)}`
  if (u.type === 'AWSAccount') return `compte ${u.accountId || u.principalId}`
  return u.arn ? courtArn(u.arn) : u.type || '?'
}
const CIBLES = ['bucketName', 'instanceId', 'groupId', 'roleName', 'userName', 'policyArn', 'dBInstanceIdentifier', 'functionName', 'clusterName', 'cluster', 'logGroupName', 'trailName', 'keyId', 'tableName', 'queueUrl', 'topicArn', 'stackName', 'hostedZoneId', 'volumeId', 'snapshotId', 'vpcId', 'subnetId', 'loadBalancerArn', 'repositoryName', 'secretId', 'name']
function cibleCloudTrail(p) {
  if (!p || typeof p !== 'object') return ''
  if (p.bucketName && p.key) return `${p.bucketName}/${p.key}`
  const ids = p.instancesSet?.items?.map(x => x.instanceId).filter(Boolean)
  if (ids?.length) return ids.join(', ')
  for (const k of CIBLES) if (typeof p[k] === 'string') return p[k].length > 80 ? courtArn(p[k]) : p[k]
  return ''
}
const SERVICE_IAM = { monitoring: 'cloudwatch', signin: 'signin', email: 'ses', elasticloadbalancing: 'elasticloadbalancing' }
export const actionIam = ev => `${SERVICE_IAM[(ev.eventSource || '').split('.')[0]] || (ev.eventSource || '').split('.')[0]}:${ev.eventName}`
const RE_REFUS = /AccessDenied|UnauthorizedOperation|Unauthorized|Forbidden|AuthorizationError|NotAuthorized/i
export const RE_SUPPRESSION = /^(Delete|Terminate|Remove|Deregister|Detach|Disassociate|Purge|Cancel|Revoke|Disable|Stop)/
const RE_JOURNAL = /^(StopLogging|DeleteTrail|UpdateTrail|PutEventSelectors|DeleteFlowLogs|DeleteDetector|DisassociateFromMasterAccount|StopConfigurationRecorder|DeleteConfigurationRecorder|DeleteDeliveryChannel|DisableSecurityHub|DeleteLogGroup|PutRetentionPolicy|DisableEbsEncryptionByDefault|ScheduleKeyDeletion|DisableKey)$/
const RE_IAM = /^(CreateUser|CreateAccessKey|CreateLoginProfile|UpdateLoginProfile|AttachUserPolicy|AttachRolePolicy|AttachGroupPolicy|PutUserPolicy|PutRolePolicy|PutGroupPolicy|UpdateAssumeRolePolicy|AddUserToGroup|CreateRole|CreatePolicyVersion|SetDefaultPolicyVersion|DeactivateMFADevice|DeleteVirtualMFADevice)$/
function ouvertureRéseau(ev) {
  const n = ev.eventName, p = ev.requestParameters || {}
  if (n === 'AuthorizeSecurityGroupIngress') {
    const items = p.ipPermissions?.items || []
    const monde = items.some(i => (i.ipRanges?.items || []).some(r => r.cidrIp === '0.0.0.0/0') || (i.ipv6Ranges?.items || []).some(r => r.cidrIpv6 === '::/0'))
    if (monde) return `ouverture à tout Internet du groupe ${p.groupId || ''} (ports ${items.map(i => (i.fromPort === i.toPort ? i.fromPort : `${i.fromPort}-${i.toPort}`)).join(', ')})`
  }
  if (/^(PutBucketPolicy|PutBucketAcl|DeletePublicAccessBlock|DeleteBucketPublicAccessBlock)$/.test(n)) return `changement d'accès du bucket ${p.bucketName || ''}`
  if (n === 'PutPublicAccessBlock' || n === 'PutBucketPublicAccessBlock') { const c = p.PublicAccessBlockConfiguration || {}; if (Object.values(c).some(v => v === false)) return `blocage de l'accès public assoupli sur ${p.bucketName || 'le compte'}` }
  if (n === 'ModifyDBInstance' && p.publiclyAccessible === true) return `base ${p.dBInstanceIdentifier} rendue accessible publiquement`
  if (n === 'ModifySnapshotAttribute' && JSON.stringify(p).includes('"all"')) return `instantané ${p.snapshotId} partagé publiquement`
  return null
}
export function lireCloudTrail(o) {
  if (!o || typeof o !== 'object' || !o.eventName || !o.eventSource || !o.eventTime) return null
  const qui = quiCloudTrail(o.userIdentity), cible = cibleCloudTrail(o.requestParameters), err = o.errorCode || null
  const connexion = o.eventName === 'ConsoleLogin', échecConnexion = connexion && o.responseElements?.ConsoleLogin === 'Failure'
  const mfa = connexion ? o.additionalEventData?.MFAUsed : null
  const ouverture = ouvertureRéseau(o)
  const catégorie = RE_JOURNAL.test(o.eventName) ? 'journalisation' : ouverture ? 'ouverture' : RE_IAM.test(o.eventName) ? 'iam' : RE_SUPPRESSION.test(o.eventName) ? 'suppression' : null
  const refus = err && RE_REFUS.test(err)
  const niveau = err || échecConnexion ? 'ERROR' : o.userIdentity?.type === 'Root' || catégorie === 'journalisation' || ouverture || (connexion && mfa === 'No') ? 'WARN' : 'INFO'
  const quiMotif = qui.replace(/ \(.*\)$/, '')
  return {
    format: 'cloudtrail', t: Date.parse(o.eventTime), niveau, source: (o.eventSource || '').replace('.amazonaws.com', ''),
    message: `${qui} : ${o.eventName}${cible ? ` ${cible}` : ''}${err ? ` → ${err}${o.errorMessage ? ` (${String(o.errorMessage).slice(0, 160)})` : ''}` : ''}${échecConnexion ? ' → échec' : ''}${connexion && mfa ? ` · MFA ${mfa === 'Yes' ? 'oui' : 'non'}` : ''} · ${o.awsRegion || ''} · ${o.sourceIPAddress || ''}`,
    motifFixe: `${o.eventName} (${(o.eventSource || '').split('.')[0]})${err ? ` → ${err}` : ''}${échecConnexion ? ' → échec' : ''} par ${quiMotif}`,
    aws: { type: 'cloudtrail', qui, quiCourt: quiMotif, root: o.userIdentity?.type === 'Root', action: actionIam(o), évènement: o.eventName, service: (o.eventSource || '').split('.')[0], cible, erreur: err, refus: !!refus, connexion, échecConnexion, mfa, ip: o.sourceIPAddress, région: o.awsRegion, agent: o.userAgent || '', catégorie, ouverture, lecture: o.readOnly === true }
  }
}

// ---------- pré-traitement : documents CloudTrail sur plusieurs lignes, en-têtes ----------
// Transforme { "Records": [...] }, { "Events": [... CloudTrailEvent ...] } ou un tableau JSON en un événement par ligne.
export function préparerAws(texte) {
  const t = String(texte).trim()
  if (!/^[[{]/.test(t) || !/eventName|CloudTrailEvent/.test(t.slice(0, 20000))) return null
  const docs = []
  try { docs.push(JSON.parse(t)) } catch {
    // plusieurs documents JSON collés à la suite (plusieurs fichiers)
    let prof = 0, début = -1, dansChaîne = false, échappé = false
    for (let i = 0; i < t.length; i++) {
      const c = t[i]
      if (dansChaîne) { if (échappé) échappé = false; else if (c === '\\') échappé = true; else if (c === '"') dansChaîne = false; continue }
      if (c === '"') dansChaîne = true
      else if (c === '{' || c === '[') { if (prof === 0) début = i; prof++ }
      else if (c === '}' || c === ']') { prof--; if (prof === 0 && début >= 0) { try { docs.push(JSON.parse(t.slice(début, i + 1))) } catch { /* ignoré */ } début = -1 } }
    }
  }
  const évts = []
  const ajouter = x => { if (!x) return; if (typeof x.CloudTrailEvent === 'string') { try { évts.push(JSON.parse(x.CloudTrailEvent)) } catch { /* ignoré */ } } else if (x.eventName) évts.push(x) }
  for (const d of docs) {
    if (Array.isArray(d)) d.forEach(ajouter)
    else if (Array.isArray(d?.Records)) d.Records.forEach(ajouter)
    else if (Array.isArray(d?.Events)) d.Events.forEach(ajouter)
    else ajouter(d)
  }
  if (!évts.length) return null
  évts.sort((a, b) => Date.parse(a.eventTime) - Date.parse(b.eventTime))
  return évts.map(e => JSON.stringify(e)).join('\n')
}

// Lit une ligne AWS (ctx garde les en-têtes rencontrés : #Fields de CloudFront, en-tête des Flow Logs).
export function lireLigneAws(l, ctx) {
  const t = l.trim()
  if (t.startsWith('#Fields:')) { ctx.champsW3C = t.slice(8).trim().split(/\s+/); return { ignorer: true } }
  if (t.startsWith('#Version:')) return { ignorer: true }
  if (/^version account-id /.test(t) || /^(account-id|interface-id|srcaddr) /.test(t) && t.includes('dstport')) { ctx.champsFlux = t.split(/\s+/); return { ignorer: true } }
  return lireAlb(t) || lireS3(t) || lireCloudFront(l, ctx) || (/^\d+ /.test(t) || ctx.champsFlux ? lireFlux(t, ctx) : null)
}

// ---------- problèmes reconnus propres à AWS ----------
export const PROBLÈMES_AWS = [
  { id: 'alb-503', titre: 'ALB 503 : aucune cible saine', gravité: 'critique', explication: 'L\'ALB n\'a trouvé aucune cible en bonne santé dans le groupe cible : toutes échouent au contrôle de santé, ou le groupe est vide (tâches ECS / pods qui redémarrent, déploiement raté).', actions: ['aws elbv2 describe-target-health --target-group-arn <tg-arn> : regarde State et Reason (Target.FailedHealthChecks, Target.ResponseCodeMismatch, Target.Timeout).', 'Vérifie le chemin et le port du contrôle de santé, et que le groupe de sécurité de la cible autorise celui de l\'ALB (outil 🛡️ Réseau AWS).', 'Fiche d\'incident « ALB renvoie des 5xx » dans l\'onglet 🚑 Incidents AWS.'] },
  { id: 'alb-502', titre: 'ALB 502 : la cible a fermé ou mal répondu', gravité: 'élevée', explication: 'L\'ALB a reçu une réponse invalide ou une fermeture de connexion de la cible : application plantée ou redémarrée, délai keep-alive de l\'application plus court que le délai d\'inactivité de l\'ALB, mauvais port ou protocole (HTTP / HTTPS).', actions: ['Regarde les logs de l\'application cible à la même heure (plantage, redémarrage, OOM).', 'Le keep-alive de l\'application doit être plus long que l\'idle timeout de l\'ALB (60 s par défaut) ; ex. Node.js : server.keepAliveTimeout = 65000.', 'Colonne error_reason du log ALB : elle précise souvent la cause.'] },
  { id: 'alb-504', titre: 'ALB 504 : la cible n\'a pas répondu à temps', gravité: 'élevée', explication: 'La cible n\'a pas répondu avant le délai d\'inactivité de l\'ALB (target_processing_time = -1), ou la connexion vers elle n\'a pas pu s\'établir.', actions: ['Compare le temps de réponse de l\'application au délai d\'inactivité : aws elbv2 describe-load-balancer-attributes --load-balancer-arn <alb-arn>.', 'Cherche les requêtes lentes (base de données, appel externe) sur les URL concernées.', 'Si aucune connexion ne s\'établit : groupe de sécurité ou NACL qui bloquent l\'ALB vers la cible.'] },
  { id: 'alb-cible-5xx', titre: 'Erreurs 5xx renvoyées par l\'application', gravité: 'élevée', explication: 'Ce n\'est pas l\'ALB : la cible (ton application) a elle-même répondu 500, 502, 503… L\'ALB ne fait que transmettre.', actions: ['Cherche l\'erreur dans les logs de l\'application (même heure, même URL) ; le Trace ID X-Amzn-Trace-Id permet de suivre la requête.', 'Regarde quelle cible concentre les erreurs : une seule instance malade peut suffire.'] },
  { id: 'alb-460', titre: 'Clients qui abandonnent (460)', gravité: 'moyenne', explication: 'Le client a fermé la connexion avant la réponse de l\'ALB, souvent parce que la cible est trop lente ou que le délai du client est court.', actions: ['Regarde le temps de réponse des cibles sur ces URL.', 'Vérifie le délai côté client (application mobile, autre service, API Gateway).'] },
  { id: 'vpc-ouvert', titre: 'Port sensible accepté depuis Internet', gravité: 'critique', explication: 'Les Flow Logs montrent des connexions ACCEPTÉES depuis une adresse publique vers un port d\'administration ou de base de données : le groupe de sécurité est trop ouvert.', actions: ['Colle aws ec2 describe-security-groups dans l\'outil 🛡️ Réseau AWS pour trouver la règle 0.0.0.0/0 en cause.', 'Restreins la source (IP de bureau, VPN) ou passe par SSM Session Manager à la place de SSH.', 'Une base de données ne doit jamais être joignable depuis Internet : sous-réseau privé, publiclyAccessible = false.'] },
  { id: 'vpc-scan', titre: 'Balayage de ports', gravité: 'moyenne', explication: 'Une même adresse a tenté de nombreux ports différents : c\'est un scanner (souvent automatique sur Internet). Les tentatives refusées sont normales, mais vérifie qu\'aucune n\'a été acceptée.', actions: ['Vérifie dans les Flow Logs qu\'aucun flux ACCEPT ne vient de cette adresse.', 'Si elle insiste : règle de refus dans la NACL ou AWS WAF / Network Firewall ; active GuardDuty, qui détecte ces comportements.'] },
  { id: 'ct-journalisation', titre: 'Journalisation ou sécurité désactivée', gravité: 'critique', explication: 'Quelqu\'un a arrêté ou modifié un journal d\'audit, un détecteur ou une clé de chiffrement (StopLogging, DeleteTrail, DeleteFlowLogs, DeleteDetector, ScheduleKeyDeletion…). C\'est typique d\'un attaquant qui efface ses traces, ou d\'une erreur grave.', actions: ['Vérifie immédiatement qui (identité, IP) et pourquoi ; réactive : aws cloudtrail start-logging --name <trail>.', 'Une suppression de clé KMS peut être annulée pendant le délai d\'attente : aws kms cancel-key-deletion --key-id <key-id>.', 'Protège ces actions par une SCP (AWS Organizations).'] },
  { id: 'ct-root', titre: 'Utilisation du compte root', gravité: 'critique', explication: 'Le compte racine a tous les droits et ne doit servir qu\'à de rares tâches (facturation, récupération). Toute activité root doit être expliquée.', actions: ['Vérifie l\'adresse IP et les actions faites ; supprime toute clé d\'accès root (CreateAccessKey par root = alerte).', 'Active une MFA matérielle sur root et utilise IAM Identity Center pour le travail quotidien.'] },
  { id: 'ct-mfa', titre: 'Connexion console sans MFA', gravité: 'élevée', explication: 'Une connexion à la console a réussi sans second facteur : un mot de passe volé suffit pour entrer.', actions: ['Impose la MFA (politique IAM qui refuse tout sans aws:MultiFactorAuthPresent), ou passe par IAM Identity Center.', 'aws iam list-mfa-devices --user-name <utilisateur> pour vérifier.'] },
  { id: 'ct-echec-connexion', titre: 'Échecs de connexion console', gravité: 'élevée', explication: 'Des connexions à la console ont échoué : erreur de mot de passe, ou tentative d\'accès.', actions: ['Regarde l\'adresse IP source et le nombre de tentatives.', 'Plusieurs échecs suivis d\'une réussite depuis la même IP : à examiner de près.'] },
  { id: 'ct-ouverture', titre: 'Ouverture réseau ou accès public', gravité: 'élevée', explication: 'Un groupe de sécurité a été ouvert à tout Internet, une politique ou une ACL de bucket a changé, ou une ressource a été rendue publique.', actions: ['Vérifie la règle ajoutée (outil 🛡️ Réseau AWS) et la politique du bucket (aws s3api get-bucket-policy --bucket <bucket>).', 'Active le blocage de l\'accès public S3 au niveau du compte.'] },
  { id: 'ct-iam', titre: 'Changements de droits IAM', gravité: 'moyenne', explication: 'Création d\'utilisateurs ou de clés d\'accès, ajout de politiques, modification de la confiance d\'un rôle : ce sont les actions préférées pour s\'octroyer des droits.', actions: ['Vérifie que chaque changement est prévu (ticket, déploiement Terraform).', 'Préfère les rôles aux utilisateurs IAM avec clés longue durée.'] },
  { id: 'ct-refus', titre: 'Accès refusés (AccessDenied)', gravité: 'moyenne', explication: 'Des appels ont été refusés faute de droits. Un ou deux, c\'est souvent une permission manquante après un déploiement ; beaucoup, depuis une identité inhabituelle, peut être une exploration malveillante.', actions: ['Copie l\'action (ex. ec2:RunInstances) dans l\'outil 🔑 Règle IAM pour générer la règle minimale.', 'Si la politique semble correcte : cherche une SCP, une limite de permissions (permissions boundary) ou une politique de ressource qui refuse.'] },
  { id: 'ct-suppression', titre: 'Suppressions de ressources', gravité: 'moyenne', explication: 'Des ressources ont été supprimées, arrêtées ou détachées.', actions: ['Vérifie qu\'elles étaient prévues ; pour S3 versionné, un objet supprimé peut être restauré.', 'Active la protection contre la suppression sur les ressources critiques (RDS, instances, piles CloudFormation).'] },
  { id: 's3-anonyme', titre: 'Accès anonyme réussi à un bucket S3', gravité: 'élevée', explication: 'Des objets ont été lus sans identité (demandeur « - ») : le bucket ou ces objets sont publics.', actions: ['aws s3api get-public-access-block --bucket <bucket> et get-bucket-policy pour voir ce qui l\'autorise.', 'Si le contenu doit être public, sers-le plutôt via CloudFront avec OAC et laisse le bucket privé.'] },
  { id: 's3-refus', titre: 'Accès S3 refusés (403)', gravité: 'moyenne', explication: 'Des requêtes S3 ont été refusées : droits IAM, politique du bucket, clé KMS, ou objet appartenant à un autre compte.', actions: ['aws sts get-caller-identity pour savoir qui appelle, puis outil 🔑 Règle IAM.', 'Bucket chiffré avec KMS : il faut aussi kms:Decrypt sur la clé.', 'Fiche d\'incident « S3 AccessDenied ».'] },
  { id: 'cf-origine', titre: 'Erreurs de l\'origine CloudFront', gravité: 'élevée', explication: 'CloudFront n\'a pas obtenu de réponse correcte de l\'origine (ALB, S3, API) : 502, 503 ou 504 renvoyés aux visiteurs.', actions: ['Vérifie l\'origine en direct (ALB, bucket) et ses logs à la même heure.', '502 : souvent un problème de certificat ou de protocole entre CloudFront et l\'origine ; 504 : origine trop lente (délai de réponse de l\'origine).'] },
]

export function problèmeAws(e) {
  const a = e.aws; if (!a) return null
  if (a.type === 'alb') {
    const s = e.http.statut
    if (s === 503 && a.parAlb) return 'alb-503'
    if (s === 502 && a.parAlb) return 'alb-502'
    if (s === 504 && a.parAlb) return 'alb-504'
    if (s === 460) return 'alb-460'
    if (s >= 500 && !a.parAlb) return 'alb-cible-5xx'
    return s === 429 ? 'trop' : null
  }
  if (a.type === 'vpc') return a.action === 'ACCEPT' && NOMS_PORTS[a.port] && SENSIBLES_PORTS.has(a.port) && ipPublique(a.src) && !ipPublique(a.dst) ? 'vpc-ouvert' : null
  if (a.type === 'cloudtrail') {
    if (a.catégorie === 'journalisation' && !a.erreur) return 'ct-journalisation'
    if (a.root) return 'ct-root'
    if (a.échecConnexion) return 'ct-echec-connexion'
    if (a.connexion && a.mfa === 'No') return 'ct-mfa'
    if (a.ouverture && !a.erreur) return 'ct-ouverture'
    if (a.refus) return 'ct-refus'
    if (a.catégorie === 'iam' && !a.erreur) return 'ct-iam'
    if (a.catégorie === 'suppression' && !a.erreur) return 'ct-suppression'
    return null
  }
  if (a.type === 's3') return a.anonyme && e.http.statut < 300 && /GET|HEAD/.test(a.opération) ? 's3-anonyme' : e.http.statut === 403 ? 's3-refus' : null
  if (a.type === 'cloudfront') return e.http.statut >= 502 && e.http.statut <= 504 ? 'cf-origine' : null
  return null
}

// ---------- statistiques AWS ----------
const centile = (a, p) => { if (!a.length) return null; const s = [...a].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor((p / 100) * s.length))] }
const top = (m, n = 10) => [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, n)
export function statsAws(évts) {
  const r = {}
  const alb = évts.filter(e => e.aws?.type === 'alb')
  if (alb.length) {
    const cibles = new Map(), raisons = new Map(), codesAlb = new Map(), codesCible = new Map(), temps = []
    let parAlb5 = 0, cible5 = 0
    for (const e of alb) {
      const a = e.aws, s = e.http.statut
      if (a.tempsCible != null && a.tempsCible >= 0) temps.push(a.tempsCible)
      if (s >= 500) { if (a.parAlb) { parAlb5++; codesAlb.set(s, (codesAlb.get(s) || 0) + 1) } else { cible5++; codesCible.set(a.statutCible, (codesCible.get(a.statutCible) || 0) + 1) } }
      if (a.raison) raisons.set(a.raison, (raisons.get(a.raison) || 0) + 1)
      if (a.cible !== '-') { const c = cibles.get(a.cible) || { cible: a.cible, nb: 0, erreurs: 0, temps: [] }; c.nb++; if (s >= 500 || (a.statutCible ?? 0) >= 500) c.erreurs++; if (a.tempsCible >= 0) c.temps.push(a.tempsCible); cibles.set(a.cible, c) }
    }
    r.alb = { total: alb.length, parAlb5, cible5, codesAlb: Object.fromEntries(codesAlb), codesCible: Object.fromEntries(codesCible), raisons: top(raisons).map(([raison, nb]) => ({ raison, nb })),
      sansCible: alb.filter(e => e.aws.cible === '-').length, temps: { p50: centile(temps, 50), p95: centile(temps, 95), p99: centile(temps, 99), max: temps.length ? temps.reduce((m, x) => (x > m ? x : m), 0) : null },
      cibles: [...cibles.values()].map(c => ({ cible: c.cible, nb: c.nb, erreurs: c.erreurs, p95: centile(c.temps, 95), moyenne: c.temps.length ? c.temps.reduce((s, x) => s + x, 0) / c.temps.length : null })).sort((a, b) => b.erreurs - a.erreurs || b.nb - a.nb).slice(0, 15) }
  }
  const flux = évts.filter(e => e.aws?.type === 'vpc' && !e.aws.vide)
  if (flux.length) {
    const portsRefus = new Map(), sources = new Map(), ouverts = new Map(), échanges = new Map()
    let refusés = 0, octets = 0
    for (const e of flux) {
      const a = e.aws; octets += a.octets
      if (a.action === 'REJECT') {
        refusés++
        const k = `${a.port}/${a.proto}`; portsRefus.set(k, (portsRefus.get(k) || 0) + 1)
        const s = sources.get(a.src) || { ip: a.src, nb: 0, ports: new Set(), cibles: new Set() }; s.nb++; s.ports.add(a.port); s.cibles.add(a.dst); sources.set(a.src, s)
      } else {
        if (SENSIBLES_PORTS.has(a.port) && ipPublique(a.src) && !ipPublique(a.dst)) { const k = `${a.src} → ${a.dst}:${a.port}`; const o = ouverts.get(k) || { src: a.src, dst: a.dst, port: a.port, nom: NOMS_PORTS[a.port], nb: 0 }; o.nb++; ouverts.set(k, o) }
        const k = `${a.src} → ${a.dst}`; échanges.set(k, (échanges.get(k) || 0) + a.octets)
      }
    }
    const src = [...sources.values()].map(s => ({ ip: s.ip, nb: s.nb, ports: s.ports.size, cibles: s.cibles.size, publique: ipPublique(s.ip) }))
    const scans = src.filter(s => s.ports >= 10 || s.cibles >= 20).sort((a, b) => b.ports - a.ports)
    const ipsScan = new Set(scans.map(s => s.ip))
    for (const e of flux) if (e.aws.action === 'REJECT' && ipsScan.has(e.aws.src) && !e.problème) e.problème = 'vpc-scan'
    r.flux = { total: flux.length, refusés, acceptés: flux.length - refusés, octets,
      portsRefusés: top(portsRefus).map(([k, nb]) => { const [port, proto] = k.split('/'); return { port: +port, proto, nom: NOMS_PORTS[+port] || '', nb } }),
      sourcesRefusées: src.sort((a, b) => b.nb - a.nb).slice(0, 10), scans: scans.slice(0, 10), sensiblesOuverts: [...ouverts.values()].sort((a, b) => b.nb - a.nb),
      échanges: top(échanges, 8).map(([k, o]) => ({ flux: k, octets: o })) }
  }
  const ct = évts.filter(e => e.aws?.type === 'cloudtrail')
  if (ct.length) {
    const ids = new Map(), refus = new Map(), ips = new Map(), régions = new Map(), agents = new Map()
    const root = [], connexions = [], sensibles = []
    for (const e of ct) {
      const a = e.aws
      const x = ids.get(a.qui) || { qui: a.qui, nb: 0, erreurs: 0, actions: new Set(), écritures: 0 }; x.nb++; if (a.erreur) x.erreurs++; x.actions.add(a.évènement); if (!a.lecture) x.écritures++; ids.set(a.qui, x)
      if (a.refus) { const k = `${a.quiCourt}|${a.action}`; const y = refus.get(k) || { qui: a.quiCourt, action: a.action, erreur: a.erreur, nb: 0, cible: a.cible }; y.nb++; refus.set(k, y) }
      if (a.root) root.push({ action: a.évènement, ip: a.ip, t: e.t, erreur: a.erreur })
      if (a.connexion) connexions.push({ qui: a.qui, ok: !a.échecConnexion, mfa: a.mfa, ip: a.ip, t: e.t })
      if (a.catégorie && !a.erreur) sensibles.push({ qui: a.qui, action: a.évènement, cible: a.cible, catégorie: a.catégorie, t: e.t, détail: a.ouverture })
      if (a.ip) ips.set(a.ip, (ips.get(a.ip) || 0) + 1)
      if (a.région) régions.set(a.région, (régions.get(a.région) || 0) + 1)
      const ag = /console\.amazonaws|AWS Internal|signin/i.test(a.agent) ? 'Console' : /Terraform/i.test(a.agent) ? 'Terraform' : /aws-cli/i.test(a.agent) ? 'AWS CLI' : /Boto3|botocore/i.test(a.agent) ? 'Python (boto3)' : /aws-sdk/i.test(a.agent) ? 'SDK' : /amazonaws\.com$/.test(a.agent) ? 'Service AWS' : a.agent ? 'Autre' : '—'
      agents.set(ag, (agents.get(ag) || 0) + 1)
    }
    r.cloudtrail = { total: ct.length, identités: [...ids.values()].map(x => ({ qui: x.qui, nb: x.nb, erreurs: x.erreurs, actions: x.actions.size, écritures: x.écritures })).sort((a, b) => b.nb - a.nb).slice(0, 15),
      refus: [...refus.values()].sort((a, b) => b.nb - a.nb).slice(0, 15), root, connexions, sensibles: sensibles.slice(0, 50),
      ips: top(ips, 8).map(([ip, nb]) => ({ ip, nb, publique: ipPublique(ip) })), régions: top(régions).map(([région, nb]) => ({ région, nb })), agents: top(agents).map(([agent, nb]) => ({ agent, nb })) }
  }
  const s3 = évts.filter(e => e.aws?.type === 's3')
  if (s3.length) {
    const ops = new Map(), erreurs = new Map(), demandeurs = new Map(), buckets = new Map()
    for (const e of s3) { const a = e.aws; ops.set(a.opération, (ops.get(a.opération) || 0) + 1); if (a.erreur) erreurs.set(a.erreur, (erreurs.get(a.erreur) || 0) + 1); const d = a.anonyme ? 'anonyme' : courtArn(a.demandeur); demandeurs.set(d, (demandeurs.get(d) || 0) + 1); buckets.set(a.bucket, (buckets.get(a.bucket) || 0) + 1) }
    r.s3 = { total: s3.length, opérations: top(ops).map(([o, nb]) => ({ opération: o, nb })), erreurs: top(erreurs).map(([code, nb]) => ({ code, nb })), demandeurs: top(demandeurs).map(([qui, nb]) => ({ qui, nb })), buckets: top(buckets).map(([bucket, nb]) => ({ bucket, nb })),
      anonymesRéussis: s3.filter(e => e.aws.anonyme && e.http.statut < 300).length }
  }
  const cf = évts.filter(e => e.aws?.type === 'cloudfront')
  if (cf.length) {
    const rés = new Map(), pops = new Map()
    for (const e of cf) { rés.set(e.aws.résultat, (rés.get(e.aws.résultat) || 0) + 1); pops.set(e.aws.pop, (pops.get(e.aws.pop) || 0) + 1) }
    const hit = (rés.get('Hit') || 0) + (rés.get('RefreshHit') || 0), miss = rés.get('Miss') || 0
    r.cloudfront = { total: cf.length, résultats: top(rés).map(([résultat, nb]) => ({ résultat, nb })), tauxCache: hit + miss ? Math.round((hit / (hit + miss)) * 1000) / 10 : null, pops: top(pops, 8).map(([pop, nb]) => ({ pop, nb })),
      erreursOrigine: cf.filter(e => e.http.statut >= 502 && e.http.statut <= 504).length, octets: cf.reduce((s, e) => s + e.http.octets, 0) }
  }
  return r
}

// Phrases du résumé pour les formats AWS
export function résuméAws(a) {
  const R = [], n = x => x.toLocaleString('fr-FR'), ms = s => (s == null ? '?' : s < 1 ? `${Math.round(s * 1000)} ms` : `${(Math.round(s * 10) / 10).toLocaleString('fr-FR')} s`)
  if (a.alb) {
    const x = a.alb, c = o => Object.entries(o).map(([k, v]) => `${k} : ${v}`).join(', ')
    if (x.parAlb5 + x.cible5) R.push(`ALB : ${n(x.parAlb5 + x.cible5)} réponse(s) 5xx, dont ${n(x.parAlb5)} générée(s) par l'ALB lui-même${x.parAlb5 ? ` (${c(x.codesAlb)} : la cible n'a pas répondu correctement)` : ''} et ${n(x.cible5)} renvoyée(s) par l'application${x.cible5 ? ` (${c(x.codesCible)})` : ''}.`)
    if (x.temps.p50 != null) R.push(`Temps de réponse des cibles : médiane ${ms(x.temps.p50)}, p95 ${ms(x.temps.p95)}, p99 ${ms(x.temps.p99)}.`)
    const pire = x.cibles[0]; if (pire?.erreurs) R.push(`Cible la plus en erreur : ${pire.cible} (${n(pire.erreurs)} erreur(s) sur ${n(pire.nb)} requêtes).`)
  }
  if (a.flux) {
    const x = a.flux
    R.push(`VPC Flow Logs : ${n(x.total)} flux, ${n(x.refusés)} refusé(s) (${Math.round((x.refusés / x.total) * 100)} %).${x.portsRefusés.length ? ` Ports les plus visés : ${x.portsRefusés.slice(0, 4).map(p => `${p.port}${p.nom ? ` (${p.nom})` : ''} ×${p.nb}`).join(', ')}.` : ''}`)
    if (x.scans.length) R.push(`${x.scans.length} adresse(s) balaient les ports, dont ${x.scans[0].ip} (${x.scans[0].ports} ports différents).`)
    for (const o of x.sensiblesOuverts.slice(0, 3)) R.push(`Attention : port ${o.port} (${o.nom}) ACCEPTÉ depuis Internet : ${o.src} → ${o.dst} (${o.nb} flux). Vérifie le groupe de sécurité.`)
  }
  if (a.cloudtrail) {
    const x = a.cloudtrail
    R.push(`CloudTrail : ${n(x.total)} événement(s) par ${x.identités.length} identité(s) ; la plus active : ${x.identités[0].qui} (${n(x.identités[0].nb)}).`)
    if (x.refus.length) R.push(`${n(x.refus.reduce((s, y) => s + y.nb, 0))} accès refusé(s), surtout ${x.refus[0].qui} sur ${x.refus[0].action} (${x.refus[0].nb}×).`)
    if (x.root.length) R.push(`Le compte root a été utilisé ${x.root.length} fois (${[...new Set(x.root.map(y => y.action))].slice(0, 4).join(', ')}).`)
    const sansMfa = x.connexions.filter(c => c.ok && c.mfa === 'No'), échecs = x.connexions.filter(c => !c.ok)
    if (sansMfa.length) R.push(`${sansMfa.length} connexion(s) console sans MFA (${[...new Set(sansMfa.map(c => c.qui))].join(', ')}).`)
    if (échecs.length) R.push(`${échecs.length} échec(s) de connexion console.`)
    const parCat = cat => x.sensibles.filter(s => s.catégorie === cat)
    if (parCat('journalisation').length) R.push(`Journalisation / sécurité modifiée : ${parCat('journalisation').map(s => `${s.action} par ${s.qui}`).join(', ')}.`)
    if (parCat('ouverture').length) R.push(`Ouverture : ${parCat('ouverture').map(s => s.détail).join(' ; ')}.`)
    if (parCat('suppression').length) R.push(`${parCat('suppression').length} suppression(s) : ${[...new Set(parCat('suppression').map(s => s.action))].slice(0, 5).join(', ')}.`)
  }
  if (a.s3) { const x = a.s3; R.push(`S3 : ${n(x.total)} requête(s) sur ${x.buckets.map(b => b.bucket).join(', ')}${x.erreurs.length ? ` ; erreurs : ${x.erreurs.map(e => `${e.code} ×${e.nb}`).join(', ')}` : ''}.`); if (x.anonymesRéussis) R.push(`${n(x.anonymesRéussis)} lecture(s) anonyme(s) réussie(s) : du contenu du bucket est public.`) }
  if (a.cloudfront) { const x = a.cloudfront; R.push(`CloudFront : ${n(x.total)} requête(s)${x.tauxCache != null ? `, ${x.tauxCache.toLocaleString('fr-FR')} % servies depuis le cache` : ''}${x.erreursOrigine ? ` ; ${n(x.erreursOrigine)} erreur(s) 502/503/504 venant de l'origine` : ''}.`); if (x.tauxCache != null && x.tauxCache < 50) R.push('Taux de cache faible : vérifie les en-têtes Cache-Control de l\'origine et la politique de cache (cookies / paramètres inclus dans la clé de cache).') }
  return R
}
