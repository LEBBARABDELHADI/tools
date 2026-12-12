// Coffre de commandes : classement automatique, niveau de risque, variabilisation, secrets, import d'historique,
// recherche, recettes et exports (script, fonctions shell, Markdown). Fonctions pures, testées sans navigateur.
import { variablesDe } from './outilsDevops.js'

// ---------- découpage ----------
export function mots(cmd) {
  const r = []; let cur = '', q = null
  for (const c of String(cmd)) {
    if (q) { if (c === q) q = null; else cur += c }
    else if (c === '"' || c === "'") q = c
    else if (/\s/.test(c)) { if (cur) { r.push(cur); cur = '' } }
    else cur += c
  }
  if (cur) r.push(cur)
  return r
}
// première commande utile (sans sudo, variables d'environnement, time…)
function tête(cmd) {
  const m = mots(String(cmd).split(/\s*(?:\|\||&&|;|\|)\s*/)[0])
  while (m.length && (/^[A-Z_][A-Z0-9_]*=/.test(m[0]) || ['sudo', 'time', 'nohup', 'exec', 'watch', 'env'].includes(m[0]) || /^-/.test(m[0]))) m.shift()
  return m
}

// ---------- catégories ----------
const SERVICES = { ec2: 'EC2', s3: 'S3', s3api: 'S3', iam: 'IAM', sts: 'IAM', logs: 'CloudWatch Logs', cloudwatch: 'CloudWatch', ecs: 'ECS', eks: 'EKS', lambda: 'Lambda', rds: 'RDS', ssm: 'SSM', elbv2: 'Load balancers', elb: 'Load balancers', route53: 'Route 53', acm: 'ACM', ce: 'Coûts', cloudformation: 'CloudFormation', dynamodb: 'DynamoDB', sqs: 'SQS', sns: 'SNS', kms: 'KMS', secretsmanager: 'Secrets Manager', ecr: 'ECR', cloudtrail: 'CloudTrail', autoscaling: 'Auto Scaling', organizations: 'Organizations', sso: 'SSO', configure: 'Configuration', cloudfront: 'CloudFront', apigateway: 'API Gateway', apigatewayv2: 'API Gateway', events: 'EventBridge', stepfunctions: 'Step Functions', elasticache: 'ElastiCache', efs: 'EFS', backup: 'Backup', guardduty: 'GuardDuty', wafv2: 'WAF', budgets: 'Coûts' }
const OUTILS_CAT = [
  [/^(kubectl|k|k9s|kubens|kubectx|kustomize|stern)$/, 'Kubernetes'], [/^helm$/, 'Kubernetes/Helm'], [/^(eksctl)$/, 'AWS/EKS'],
  [/^(terraform|tf|tofu|terragrunt|tflint|tfsec|checkov)$/, 'Terraform'], [/^(docker|docker-compose|podman|buildah|crane|skopeo)$/, 'Docker'],
  [/^(git|gh|glab)$/, 'Git'], [/^(psql|pg_dump|pg_restore|mysql|mysqldump|redis-cli|mongosh|mongo|sqlite3)$/, 'Bases de données'],
  [/^(dig|nslookup|host|curl|wget|nc|ncat|ping|traceroute|mtr|openssl|ssh|scp|sftp|telnet|ss|netstat|tcpdump|ip|iptables|nmap)$/, 'Réseau'],
  [/^(systemctl|journalctl|df|du|top|htop|ps|kill|pkill|free|tail|head|grep|rg|find|chmod|chown|tar|gzip|lsof|uptime|crontab|mount|lsblk|vmstat|iostat)$/, 'Système'],
  [/^(gcloud|gsutil|bq)$/, 'GCP'], [/^az$/, 'Azure'], [/^(ansible|ansible-playbook|ansible-galaxy)$/, 'Ansible'], [/^(npm|npx|yarn|pnpm|node|python3?|pip3?|go|cargo|make|mvn|gradle)$/, 'Développement'],
  [/^(jq|yq|jp)$/, 'JSON / YAML'],
]
export function catégorieAuto(cmd) {
  const m = tête(cmd); if (!m.length) return 'Divers'
  if (m[0] === 'aws') { const s = m.find((x, i) => i > 0 && !x.startsWith('-')); return `AWS/${SERVICES[s] || (s ? s.toUpperCase() : 'Général')}` }
  for (const [re, c] of OUTILS_CAT) if (re.test(m[0])) return c
  return 'Divers'
}

// ---------- titre automatique ----------
export function titreAuto(cmd) {
  const m = tête(cmd); if (!m.length) return 'Commande'
  const sans = m.filter(x => !x.startsWith('-'))
  if (m[0] === 'aws' && sans[1]) return `${SERVICES[sans[1]] || sans[1]} · ${sans[2] || ''}`.trim()
  if (/^(kubectl|helm|terraform|docker|git)$/.test(m[0])) return sans.slice(0, 3).join(' ')
  // autres outils : programme + arguments positionnels (on saute les options et leur valeur)
  const pos = []
  for (let i = 1; i < m.length && pos.length < 2; i++) {
    if (m[i].startsWith('-')) { if (/^-[A-Za-z]$|^--[\w-]+$/.test(m[i]) && m[i + 1] && !m[i + 1].startsWith('-') && !/^-(f|v|s|L|k|i|x|q|r|a|l)$/.test(m[i])) i++; continue }
    pos.push(m[i].replace(/^https?:\/\/([^/?#]+)([^?#]*).*/, (x, h, c) => `${h}${c.length > 1 ? c : ''}`))
  }
  return [m[0], ...pos].join(' ').slice(0, 60)
}

// ---------- risque ----------
const DESTRUCTRICES = [
  [/\baws\s+\S+\s+(delete|terminate|remove|purge|deregister|revoke|cancel|disable|detach)-[\w-]+/, 'supprime ou désactive une ressource AWS'],
  [/\baws\s+s3\s+(rm|rb)\b/, 'supprime des objets ou un bucket S3'],
  [/\baws\s+s3\s+sync\b.*--delete\b/, 'synchronise en supprimant les fichiers absents'],
  [/\bkubectl\s+(delete|drain)\b/, 'supprime ou vide des ressources Kubernetes'],
  [/\bhelm\s+(uninstall|delete|rollback)\b/, 'désinstalle ou revient en arrière'],
  [/\bterraform\s+destroy\b/, 'détruit l\'infrastructure'], [/\bterraform\s+apply\b.*-auto-approve/, 'applique sans demander de confirmation'], [/\bterraform\s+state\s+rm\b/, 'retire des ressources de l\'état Terraform'],
  [/\brm\s+-[a-zA-Z]*[rf][a-zA-Z]*\b/, 'supprime des fichiers sans retour possible'],
  [/\b(drop|truncate)\s+(table|database|schema)\b|\bdelete\s+from\b/i, 'efface des données'],
  [/\bgit\s+(push\b.*(--force|\s-f\b)|reset\s+--hard|clean\s+-[a-z]*f)/, 'réécrit ou efface l\'historique'],
  [/\bdocker\s+(system|volume|image|container)\s+prune\b|\bdocker\s+rm\s+-f\b/, 'supprime des conteneurs, images ou volumes'],
  [/\b(mkfs|fdisk|wipefs)\b|\bdd\s+if=/, 'écrit directement sur un disque'],
  [/\b(shutdown|reboot|halt|poweroff)\b/, 'arrête ou redémarre la machine'],
  [/--force(?![\w-])/, 'option --force'],
]
const MODIFICATIONS = /\baws\s+\S+\s+(create|put|update|modify|run|start|stop|reboot|attach|associate|tag|untag|enable|set|register|invoke|send|publish|import|copy|restore|change|authorize|apply|reset|replace|upload|execute|start-session)\b|\baws\s+s3\s+(cp|mv|sync)\b|\baws\s+ssm\s+start-session\b|\bkubectl\s+(apply|create|scale|rollout|patch|edit|label|annotate|cordon|uncordon|replace|set|exec|cp|port-forward|run|expose|autoscale|taint)\b|\bhelm\s+(install|upgrade)\b|\bterraform\s+(apply|import|taint|untaint|state\s+mv|init\b.*-upgrade)\b|\bdocker\s+(run|build|push|stop|kill|rm|exec|compose\s+up)\b|\bgit\s+(push|commit|merge|rebase|tag)\b|\b(systemctl\s+(restart|stop|start|reload|enable|disable)|chmod|chown|kill|pkill|mv|cp|apt(-get)?\s+install|yum\s+install|pip\s+install|npm\s+install)\b/
export function risque(cmd) {
  const c = String(cmd)
  for (const [re, raison] of DESTRUCTRICES) if (re.test(c)) return { niveau: 'destructrice', raison }
  const m = MODIFICATIONS.exec(c)
  if (m) return { niveau: 'modification', raison: `modifie quelque chose (${m[0].trim().split(/\s+/).slice(-1)[0]})` }
  return { niveau: 'lecture', raison: 'lecture seule (ne change rien)' }
}
export const NIVEAUX_RISQUE = { lecture: ['🟢', 'Lecture', '#2e9e6b'], modification: ['🟠', 'Modifie', '#e8590c'], destructrice: ['🔴', 'Destructrice', '#d33'] }
export const estProd = nom => /\bprod|production|prd\b|live/i.test(nom || '')

// ---------- secrets ----------
const SECRETS = [   // [nom, motif, remplacement]
  ['clé d\'accès AWS', /\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/g, () => '<aws-access-key-id>'],
  ['clé secrète AWS', /(aws_secret_access_key\s*[=:\s]\s*|--secret-access-key[ =])([A-Za-z0-9/+=]{40})/gi, (m, p) => `${p}<aws-secret-access-key>`],
  ['jeton GitHub', /\bgh[pousr]_[A-Za-z0-9]{36,}\b/g, () => '<github-token>'],
  ['jeton GitLab', /\bglpat-[\w-]{20,}\b/g, () => '<gitlab-token>'],
  ['jeton Bearer', /(Bearer\s+)([\w.~+/-]{16,})/gi, (m, p) => `${p}<token>`],
  ['JWT', /\beyJ[\w-]{8,}\.[\w-]{8,}\.[\w-]+/g, () => '<jwt>'],
  ['mot de passe', /((?:password|passwd|pwd|secret|token|api[_-]?key)(?:\s*[=:]\s*|\s+))(["']?)(?!<)([^\s"'<>]{4,})\2/gi, (m, p, q) => `${p}${q}<mot-de-passe>${q}`],
  ['mot de passe en option', /(\s-p)(?![\s<])(\S{4,})/g, (m, p) => `${p}<mot-de-passe>`],
  ['mot de passe dans une URL', /(\w+:\/\/[^:\s/@]+:)([^@\s<]{3,})(@)/g, (m, p, v, a) => `${p}<mot-de-passe>${a}`],
]
export function trouverSecrets(cmd) {
  const r = []
  for (const [nom, re] of SECRETS) { re.lastIndex = 0; if (re.test(cmd)) r.push(nom); re.lastIndex = 0 }
  return [...new Set(r)]
}
export function masquerSecrets(cmd) {
  let c = String(cmd)
  for (const [, re, f] of SECRETS) { re.lastIndex = 0; c = c.replace(re, f) }
  return c
}

// ---------- variabilisation ----------
const ARN_OPTIONS = { '--target-group-arn': 'tg-arn', '--load-balancer-arn': 'alb-arn', '--role-arn': 'role-arn', '--certificate-arn': 'cert-arn', '--topic-arn': 'topic-arn', '--policy-arn': 'policy-arn', '--secret-id': 'secret-id', '--policy-source-arn': 'role-arn' }
const RÈGLES = [
  // option suivie d'une valeur (préfixe gardé)
  [/(--profile[ =])([\w.-]+)/g, 'aws-profile'], [/(--region[ =])([a-z]{2}(?:-[a-z]+)+-\d)/g, 'region'], [/(--cluster(?:-name)?[ =])([\w-]+)/g, 'cluster'], [/(--services?[ =])([\w-]+)/g, 'service'],
  [/(--function-name[ =])([\w-]+)/g, 'function'], [/(--bucket[ =])([\w.-]+)/g, 'bucket'], [/(s3:\/\/)([a-z0-9][\w.-]{2,62})/g, 'bucket'], [/(--db-instance-identifier[ =])([\w-]+)/g, 'db-id'],
  [/(--log-group-name[ =])(\S+)/g, 'log-group'], [/(\blogs\s+tail\s+)(\/[\w/.-]+)/g, 'log-group'], [/(--context[ =]|use-context\s+)([\w@:./-]+)/g, 'kube-context'], [/((?:\s-n|--namespace)[ =])([\w-]+)/g, 'namespace'],
  [/((?:deploy|deployment)\/)([\w-]+)/g, 'deployment'], [/((?:pod|po)\/)([\w-]+)/g, 'pod'], [/(--hosted-zone-id[ =])([\w/]+)/g, 'zone-id'], [/(--key-id[ =])([\w/-]+)/g, 'key-id'],
  [/(--user-name[ =])([\w+=,.@-]+)/g, 'user'], [/(--role-name[ =])([\w+=,.@-]+)/g, 'role'], [/(--stack-name[ =])([\w-]+)/g, 'stack'], [/(--repository-name[ =])([\w/-]+)/g, 'repository'],
  [/(--name[ =])(\/[\w/.-]+)/g, 'parameter'], [/(--queue-url[ =])(\S+)/g, 'queue-url'],
  // identifiants AWS reconnaissables
  [/\b(i-[0-9a-f]{8,17})\b/g, 'instance-id'], [/\b(sg-[0-9a-f]{8,17})\b/g, 'sg-id'], [/\b(vpc-[0-9a-f]{8,17})\b/g, 'vpc-id'], [/\b(subnet-[0-9a-f]{8,17})\b/g, 'subnet-id'],
  [/\b(ami-[0-9a-f]{8,17})\b/g, 'ami-id'], [/\b(vol-[0-9a-f]{8,17})\b/g, 'volume-id'], [/\b(snap-[0-9a-f]{8,17})\b/g, 'snapshot-id'], [/\b(eni-[0-9a-f]{8,17})\b/g, 'eni-id'],
  [/\b(nat-[0-9a-f]{8,17})\b/g, 'nat-id'], [/\b(rtb-[0-9a-f]{8,17})\b/g, 'rtb-id'], [/\b(acl-[0-9a-f]{8,17})\b/g, 'acl-id'], [/\b(igw-[0-9a-f]{8,17})\b/g, 'igw-id'],
  [/\b(arn:aws[\w-]*:[\w-]+:[\w-]*:\d{12}:[^\s'"]+)/g, 'arn'],
  [/\b((?:us|eu|ap|ca|sa|me|af|il|mx)-(?:north|south|east|west|central|northeast|southeast|northwest|southwest)-\d)\b/g, 'region'],
  [/(?<![\d.])(\d{12})(?![\d.])/g, 'account-id'],
  [/(?<![\d.])((?:\d{1,3}\.){3}\d{1,3})(?![\d.]|\/)/g, 'ip'],
]
export function variabiliser(cmd) {
  let c = String(cmd)
  const valeurs = new Map()   // valeur → variable
  const noms = new Set(variablesDe(c))
  const nommer = (valeur, base) => {
    if (valeurs.has(valeur)) return valeurs.get(valeur)
    let n = base, k = 2; while (noms.has(n)) n = `${base}-${k++}`
    noms.add(n); valeurs.set(valeur, n); return n
  }
  for (const [re, base] of RÈGLES) {
    re.lastIndex = 0
    c = c.replace(re, (...m) => {
      const avecPréfixe = m.length - 3 === 2, préfixe = avecPréfixe ? m[1] : '', valeur = avecPréfixe ? m[2] : m[1]
      if (valeur.startsWith('<') || valeur === '0.0.0.0' || valeur === '127.0.0.1') return m[0]
      const avant = c.slice(0, m[m.length - 2])
      let b = base
      if (base === 'arn') { const opt = /(--[\w-]+)[ =]$/.exec(avant)?.[1]; b = ARN_OPTIONS[opt] || (/:role\//.test(valeur) ? 'role-arn' : 'arn') }
      if (base === 'account-id' && /--(port|max|page|limit|duration|size)/.test(avant.slice(-20))) return m[0]
      return `${préfixe}<${nommer(valeur, b)}>`
    })
  }
  return { commande: c, remplacements: [...valeurs].map(([valeur, variable]) => ({ valeur, variable })) }
}

// ---------- historique shell ----------
const TRIVIALES = /^(ls|ll|la|l|cd|pwd|clear|cls|exit|logout|history|vi|vim|nvim|nano|code|cat|less|more|man|which|whoami|echo|z|j|open|source|\.|reset|fg|bg|jobs|htop|top)(\s|$)/
export function lireHistorique(texte) {
  const compte = new Map()
  for (let l of String(texte).split('\n')) {
    l = l.replace(/^\s*\d+\*?\s+/, '').replace(/^: \d+:\d+;/, '').replace(/^- cmd: /, '').replace(/^\s*when: \d+\s*$/, '').trim()
    if (!l || l.startsWith('#') || TRIVIALES.test(l) || l.length < 8) continue
    const sûre = masquerSecrets(l), forme = variabiliser(sûre).commande
    const x = compte.get(forme) || { forme, exemple: sûre, nb: 0, secrets: trouverSecrets(l) }
    x.nb++; x.exemple = sûre; compte.set(forme, x)
  }
  return [...compte.values()].map(x => ({ ...x, titre: titreAuto(x.forme), catégorie: catégorieAuto(x.forme), risque: risque(x.forme).niveau, variabilisée: variabiliser(x.exemple) }))
    .sort((a, b) => b.nb - a.nb || (a.catégorie === 'Divers') - (b.catégorie === 'Divers')).slice(0, 300)
}

// ---------- recherche ----------
const plat = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
const sousSuite = (a, b) => { let i = 0; for (const c of b) if (c === a[i]) i++; return i === a.length }
export function rechercher(commandes, requête, usages = {}) {
  const jetons = plat(requête).split(/\s+/).filter(Boolean)
  const filtres = [], texte = []
  for (const j of jetons) {
    if (j.startsWith('#')) filtres.push(c => (c.tags || []).some(t => plat(t) === j.slice(1)))
    else if (j.startsWith('cat:')) filtres.push(c => plat(c.catégorie || catégorieAuto(c.commande)).includes(j.slice(4)))
    else if (j.startsWith('risque:')) filtres.push(c => risque(c.commande).niveau.startsWith(j.slice(7).replace('modif', 'modification').slice(0, 5)))
    else if (j.startsWith('var:')) filtres.push(c => variablesDe(c.commande).some(v => plat(v).includes(j.slice(4))))
    else texte.push(j)
  }
  const r = []
  for (const c of commandes) {
    if (!filtres.every(f => f(c))) continue
    let score = 0
    const titre = plat(c.titre), cmd = plat(c.commande), tags = plat((c.tags || []).join(' ')), cat = plat(c.catégorie || catégorieAuto(c.commande)), notes = plat(c.notes)
    let ok = true
    for (const t of texte) {
      const s = (titre.includes(t) ? 3 : 0) + (tags.includes(t) ? 2 : 0) + (cat.includes(t) ? 2 : 0) + (cmd.includes(t) ? 1 : 0) + (notes.includes(t) ? 1 : 0) + (!titre.includes(t) && sousSuite(t, titre) ? 0.5 : 0)
      if (!s) { ok = false; break }
      score += s
    }
    if (!ok) continue
    score += Math.min(2, (usages[c.id]?.n || 0) / 5) + (c.épinglée ? 1 : 0)
    r.push({ c, score })
  }
  return r.sort((a, b) => b.score - a.score).map(x => x.c)
}

// ---------- exports ----------
const nomShell = v => v.toUpperCase().replace(/[^A-Z0-9]+/g, '_').replace(/^(\d)/, '_$1')
export function versScript(commandes, valeurs = {}, titre = 'Commandes') {
  const vars = [...new Set(commandes.flatMap(c => variablesDe(c.commande)))]
  const L = ['#!/usr/bin/env bash', `# ${titre}`, '# Généré par le coffre de commandes (Outils DevOps).', 'set -euo pipefail', '']
  if (vars.length) {
    L.push('# Variables : modifie les valeurs, ou passe-les avant le script (ex. INSTANCE_ID=i-123 ./script.sh)')
    for (const v of vars) L.push(`${nomShell(v)}="\${${nomShell(v)}:-${(valeurs[v] || '').replace(/["$`\\]/g, '\\$&')}}"`)
    for (const v of vars) L.push(`: "\${${nomShell(v)}:?Renseigne ${nomShell(v)} (<${v}>)}"`)
    L.push('')
  }
  commandes.forEach((c, k) => {
    L.push(`# ${k + 1}. ${c.titre}${c.note ? ` : ${c.note}` : ''}`)
    if (risque(c.commande).niveau === 'destructrice') L.push(`read -r -p "⚠️  Commande destructrice (${risque(c.commande).raison}). Taper oui pour continuer : " reponse; [ "$reponse" = oui ] || { echo "Arrêt."; exit 1; }`)
    L.push(c.commande.replace(/<([A-Za-z0-9_.-]+)>/g, (m, v) => `\${${nomShell(v)}}`), '')
  })
  return L.join('\n')
}
export function versFonctions(commandes) {
  const vus = new Set(), L = ['# Fonctions shell générées par le coffre de commandes.', '# À ajouter dans ~/.bashrc ou ~/.zshrc :  source ~/coffre.sh', '']
  for (const c of commandes) {
    let nom = `c_${plat(c.titre).replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '')}`.slice(0, 40)
    while (vus.has(nom)) nom += '_2'
    vus.add(nom)
    const vars = variablesDe(c.commande)
    L.push(`# ${c.titre}${vars.length ? ` — usage : ${nom} ${vars.map(v => `<${v}>`).join(' ')}` : ''}`)
    L.push(`${nom}() {`)
    vars.forEach((v, i) => L.push(`  local ${nomShell(v).toLowerCase()}="\${${i + 1}:?${v} manquant}"`))
    L.push(`  ${c.commande.replace(/<([A-Za-z0-9_.-]+)>/g, (m, v) => `"$${nomShell(v).toLowerCase()}"`)}`, '}', '')
  }
  return L.join('\n')
}
export function versMarkdown(commandes) {
  const parCat = new Map()
  for (const c of commandes) { const k = c.catégorie || catégorieAuto(c.commande); if (!parCat.has(k)) parCat.set(k, []); parCat.get(k).push(c) }
  const L = ['# Coffre de commandes', '']
  for (const [cat, liste] of [...parCat].sort((a, b) => a[0].localeCompare(b[0]))) {
    L.push(`## ${cat.replace('/', ' › ')}`, '')
    for (const c of liste) { const r = NIVEAUX_RISQUE[risque(c.commande).niveau]; L.push(`### ${c.titre} ${r[0]}`, ...(c.notes ? [c.notes, ''] : []), '```bash', c.commande, '```', ...((c.tags || []).length ? [c.tags.map(t => `#${t}`).join(' ')] : []), '') }
  }
  return L.join('\n')
}

// ---------- aide à la lecture ----------
export function docUrl(cmd) {
  const m = tête(cmd), sans = m.filter(x => !x.startsWith('-'))
  if (m[0] === 'aws' && sans[1] && sans[2]) return `https://awscli.amazonaws.com/v2/documentation/api/latest/reference/${sans[1]}/${sans[2]}.html`
  if (m[0] === 'kubectl' && sans[1]) return `https://kubernetes.io/docs/reference/kubectl/generated/kubectl_${sans[1]}/`
  if (m[0] === 'terraform' && sans[1]) return `https://developer.hashicorp.com/terraform/cli/commands/${sans[1]}`
  if (m[0] === 'helm' && sans[1]) return `https://helm.sh/docs/helm/helm_${sans[1]}/`
  if (m[0] === 'docker' && sans[1]) return `https://docs.docker.com/reference/cli/docker/${sans[1]}/`
  return null
}
const OPTIONS = {
  '--profile': 'profil de l\'AWS CLI (quels identifiants utiliser)', '--region': 'région AWS', '--query': 'filtre JMESPath appliqué à la sortie (outil 🧮 Query Generator)', '--output': 'format de sortie : json, table, text, yaml',
  '--filters': 'filtre côté AWS (Name=…,Values=…)', '--dry-run': 'simule sans rien faire', '--force': 'force l\'action (prudence)', '--recursive': 's\'applique à tout le contenu', '--no-cli-pager': 'n\'ouvre pas de pagineur',
  '-n': 'namespace Kubernetes', '--namespace': 'namespace Kubernetes', '-o': 'format de sortie', '-f': 'fichier, ou suivi en continu (logs -f)', '--follow': 'suit en continu', '--since': 'depuis une durée (15m, 1h…)', '-l': 'sélecteur d\'étiquettes',
  '-A': 'tous les namespaces', '--all-namespaces': 'tous les namespaces', '-it': 'terminal interactif', '--rm': 'supprime le conteneur à la sortie', '-p': 'port, ou mot de passe selon l\'outil', '-var-file': 'fichier de variables Terraform', '-auto-approve': 'applique sans confirmation',
  '--with-decryption': 'déchiffre la valeur (SecureString)', '--force-new-deployment': 'relance les tâches avec la même définition', '--target': 'cible (instance, ressource)', '--instance-ids': 'identifiants d\'instances', '--max-items': 'nombre maximal de résultats',
}
export function décomposer(cmd) {
  const m = mots(String(cmd).split(/\s*(?:\||&&|;)\s*/)[0]), r = []
  let i = 0
  while (i < m.length && !m[i].startsWith('-')) { r.push({ partie: m[i], sens: i === 0 ? 'programme' : i === 1 ? (m[0] === 'aws' ? 'service' : 'sous-commande') : (m[0] === 'aws' && i === 2 ? 'opération' : 'argument') }); i++ }
  while (i < m.length) {
    const o = m[i], [nom, val] = o.includes('=') && o.startsWith('--') ? o.split(/=(.*)/s) : [o, null]
    const valeur = val ?? (m[i + 1] && !m[i + 1].startsWith('-') ? m[++i] : null)
    r.push({ partie: valeur != null ? `${nom} ${valeur}` : nom, sens: OPTIONS[nom] || 'option' })
    i++
  }
  return r
}

// ---------- fusion (import, fiches d'incident) ----------
const formeDe = cmd => variabiliser(masquerSecrets(cmd)).commande.replace(/<([\w.-]+?)(-\d+)?>/g, '<$1>').replace(/\s+/g, ' ').trim()
export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 9)
export function doublonDe(commandes, cmd, sauf = null) { const f = formeDe(cmd); return commandes.find(c => c.id !== sauf && formeDe(c.commande) === f) || null }
// Ajoute des commandes au coffre sans doublon ; renvoie { data, ajoutées, existantes, ids }
export function ajouterCommandes(data, liste, { recette = null } = {}) {
  const commandes = [...data.commandes], ids = []
  let ajoutées = 0, existantes = 0
  for (const x of liste) {
    const commande = masquerSecrets(x.commande)
    const déjà = doublonDe(commandes, commande)
    if (déjà) { existantes++; ids.push(déjà.id); continue }
    const c = { id: uid(), titre: x.titre || titreAuto(commande), commande, tags: x.tags || [], catégorie: x.catégorie || catégorieAuto(commande), ...(x.notes ? { notes: x.notes } : {}), créée: Date.now() }
    commandes.unshift(c); ids.push(c.id); ajoutées++
  }
  const recettes = recette ? [...(data.recettes || []).filter(r => r.id !== recette.id), { id: recette.id || uid(), titre: recette.titre, description: recette.description || '', étapes: ids.map((id, k) => ({ commandeId: id, note: liste[k]?.note || '' })) }] : data.recettes || []
  return { data: { ...data, commandes, recettes }, ajoutées, existantes, ids }
}

// ---------- présentation des catégories ----------
export const ICÔNES_CAT = { AWS: '☁️', Kubernetes: '☸️', Terraform: '🏗️', Docker: '🐳', Git: '🌿', Réseau: '🌐', Système: '🖥️', 'Bases de données': '🗄️', Ansible: '📜', GCP: '🟦', Azure: '🔷', Développement: '💻', 'JSON / YAML': '🧾', Incidents: '🚑', Divers: '📦' }
export const icôneCat = c => ICÔNES_CAT[String(c || '').split('/')[0]] || '📁'
export const CATÉGORIES_BASE = ['AWS', 'Kubernetes', 'Terraform', 'Docker', 'Git', 'Réseau', 'Système', 'Bases de données', 'Développement', 'Divers']
export const SOUS_SUGGÉRÉES = {
  AWS: ['EC2', 'S3', 'IAM', 'ECS', 'EKS', 'Lambda', 'RDS', 'CloudWatch Logs', 'SSM', 'Load balancers', 'Route 53', 'Coûts'],
  Kubernetes: ['Helm', 'Debug', 'Déploiement', 'Réseau'], Terraform: ['State', 'Workspaces', 'Modules'], Docker: ['Images', 'Conteneurs', 'Compose'],
  Git: ['Branches', 'Historique'], Réseau: ['DNS', 'TLS', 'Tests de port'], Système: ['Disque', 'Processus', 'Services'], 'Bases de données': ['PostgreSQL', 'MySQL', 'Redis'],
}
export const découperCat = c => { const [p = '', ...r] = String(c || '').split('/'); return [p, r.join('/')] }
