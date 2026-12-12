// 📈 CloudWatch Logs Insights : description en français → requête expliquée ligne à ligne, recettes prêtes à l'emploi,
// explication d'une requête existante, commande AWS CLI. Tout est local (règles, pas d'IA en ligne).

export const SOURCES = {
  appli: { nom: 'Application (JSON)', groupe: '/ecs/mon-service', champs: { niveau: 'level', message: '@message', statut: 'status', durée: 'duration', chemin: 'path', ip: 'ip', utilisateur: 'user', service: 'service', requête: 'requestId', erreur: 'error', méthode: 'method' }, unitéDurée: 'ms' },
  texte: { nom: 'Application (texte)', groupe: '/var/log/app', champs: { message: '@message', ip: 'ip' }, unitéDurée: 'ms' },
  lambda: { nom: 'Lambda', groupe: '/aws/lambda/ma-fonction', champs: { message: '@message', durée: '@duration', mémoire: '@maxMemoryUsed', requête: '@requestId', type: '@type' }, unitéDurée: 'ms' },
  apigw: { nom: 'API Gateway (accès)', groupe: 'API-Gateway-Execution-Logs_abc123/prod', champs: { statut: 'status', durée: 'responseLatency', chemin: 'resourcePath', ip: 'ip', méthode: 'httpMethod', requête: 'requestId', message: '@message' }, unitéDurée: 'ms' },
  vpc: { nom: 'VPC Flow Logs', groupe: '/vpc/flow-logs', champs: { ip: 'srcAddr', source: 'srcAddr', destination: 'dstAddr', port: 'dstPort', action: 'action', octets: 'bytes', interface: 'interfaceId', protocole: 'protocol', message: '@message' } },
  cloudtrail: { nom: 'CloudTrail', groupe: 'aws-cloudtrail-logs-123456789012', champs: { action: 'eventName', service: 'eventSource', utilisateur: 'userIdentity.arn', ip: 'sourceIPAddress', erreur: 'errorCode', région: 'awsRegion', bucket: 'requestParameters.bucketName', message: '@message' } },
}

export const EXEMPLES_DESCRIPTIONS = {
  appli: ['nombre d\'erreurs par 5 minutes', 'les 20 dernières erreurs contenant "timeout"', 'p95 de la durée par chemin', 'top 10 des chemins les plus lents', 'statut 5xx par minute', 'regroupe les messages d\'erreur semblables'],
  texte: ['les 50 dernières lignes contenant "Exception"', 'nombre d\'erreurs par heure', 'regroupe les messages semblables'],
  lambda: ['les 10 invocations les plus lentes', 'démarrages à froid par heure', 'mémoire utilisée maximum et moyenne', 'les timeouts', 'p99 de la durée par 5 minutes'],
  apigw: ['taux de 5xx par minute', 'p95 de la latence par chemin', 'nombre de requêtes par ip', 'statut 429 par 5 minutes'],
  vpc: ['top 10 des sources refusées', 'ports les plus visés refusés', 'connexions acceptées vers le port 22', 'octets par interface', 'flux de l\'adresse 203.0.113.50'],
  cloudtrail: ['accès refusés par utilisateur et action', 'activité du compte root', 'connexions console sans mfa', 'suppressions par utilisateur', 'appels RunInstances'],
}

const norme = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
const regexÉchappée = s => s.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&')
const BINS = [[/par (une |1 )?minute|chaque minute|\/ ?min\b/, '1m', 'minute'], [/par 5 ?min|5 minutes/, '5m', '5 minutes'], [/par 10 ?min/, '10m', '10 minutes'], [/par 15 ?min|quart d.heure/, '15m', '15 minutes'], [/par heure|chaque heure|horaire/, '1h', 'heure'], [/par jour|quotidien|chaque jour/, '1d', 'jour']]
const GROUPES = [
  [/par (utilisateur|user|identite|personne|qui)/, 'utilisateur'], [/par (ip|adresse|client)/, 'ip'], [/par (source|origine)/, 'source'], [/par (destination|cible)/, 'destination'],
  [/par (chemin|url|route|endpoint|page|ressource)/, 'chemin'], [/par (statut|code)/, 'statut'], [/par (service)/, 'service'], [/(par|et) (action|evenement|appel|api)\b/, 'action'],
  [/par (port)/, 'port'], [/par (interface|eni)/, 'interface'], [/par (niveau|level|gravite)/, 'niveau'], [/par (methode|verbe)/, 'méthode'], [/par (region)/, 'région'], [/par (bucket)/, 'bucket'],
  [/par (message|type d.erreur|erreur)/, 'message'],
]

// Génère la requête à partir d'une description en français.
export function générerInsights(description, source = 'appli') {
  const brut = String(description || '')
  let d = norme(brut)
  let src = source
  if (/\blambda\b|cold start|demarrages? a froid/.test(d)) src = 'lambda'
  else if (/flow ?logs?|\bvpc\b/.test(d)) src = 'vpc'
  else if (/cloudtrail|\broot\b|console|assumerole|accessdenied/.test(d) && source !== 'vpc') src = source === 'appli' || source === 'texte' ? 'cloudtrail' : source
  const S = SOURCES[src], C = S.champs, champ = k => C[k] || k
  const lignes = [], filtres = [], compris = []
  const filtre = (code, explication) => { filtres.push({ code, explication }); return true }
  const cités = [...brut.matchAll(/["«“]\s*([^"»”]+?)\s*["»”]/g)].map(m => m[1])
  d = d.replace(/["«“][^"»”]*["»”]/g, ' ')

  // ---- filtres ----
  if (/\b(erreurs?|errors?|exceptions?|echecs?|failed|plantages?|fatal)\b/.test(d) && !/statut|code|5xx|4xx|\d{3}/.test(d)) {
    compris.push('erreurs')
    if (src === 'appli') filtre(`filter ${champ('niveau')} in ["ERROR", "error", "FATAL"] or @message like /(?i)exception/`, `Garde les lignes de niveau ERROR ou FATAL (champ ${champ('niveau')} de tes logs JSON), plus celles qui contiennent « exception ».`)
    else if (src === 'cloudtrail') filtre('filter ispresent(errorCode)', 'Garde les appels qui ont échoué (champ errorCode présent).')
    else if (src !== 'vpc') filtre('filter @message like /(?i)(error|exception|fatal)/', 'Garde les lignes qui contiennent error, exception ou fatal, sans tenir compte des majuscules ((?i)).')
  }
  if (/\b(avertissements?|warnings?|warn)\b/.test(d) && src === 'appli') { compris.push('avertissements'); filtre(`filter ${champ('niveau')} in ["WARN", "warn", "WARNING"]`, 'Garde les avertissements.') }
  if (/(refus|rejet|reject|bloque|denied|interdit)/.test(d)) {
    compris.push('refusés')
    if (src === 'vpc') filtre('filter action = "REJECT"', 'Garde les flux refusés par un groupe de sécurité ou une NACL.')
    else if (src === 'cloudtrail') filtre('filter errorCode like /AccessDenied|UnauthorizedOperation|Forbidden/', 'Garde les appels refusés faute de droits.')
    else filtre(`filter ${champ('statut')} = 403`, 'Garde les réponses 403 (accès refusé).')
  }
  if (/(accepte|autorise)/.test(d) && src === 'vpc') { compris.push('acceptés'); filtre('filter action = "ACCEPT"', 'Garde les flux acceptés.') }
  if (/time ?out|delai depasse|expir/.test(d)) { compris.push('délais dépassés'); filtre(src === 'lambda' ? 'filter @message like /Task timed out/' : 'filter @message like /(?i)time(d)? ?out/', src === 'lambda' ? 'Garde les invocations arrêtées parce qu\'elles ont dépassé leur délai (message « Task timed out »).' : 'Garde les lignes qui parlent de délai dépassé (timeout).') }
  if (src === 'lambda' && /froid|cold/.test(d)) { compris.push('démarrages à froid'); filtre('filter @type = "REPORT" and ispresent(@initDuration)', 'Garde les lignes REPORT qui ont une durée d\'initialisation : ce sont les démarrages à froid.') }
  if (src === 'cloudtrail') {
    if (/\broot\b|compte racine/.test(d)) { compris.push('compte root'); filtre('filter userIdentity.type = "Root"', 'Garde les actions faites avec le compte root.') }
    if (/connexion|login|console/.test(d)) { compris.push('connexions console'); filtre('filter eventName = "ConsoleLogin"', 'Garde les connexions à la console AWS.') }
    if (/sans (la )?mfa|pas de mfa/.test(d)) { compris.push('sans MFA'); filtre('filter additionalEventData.MFAUsed = "No"', 'Garde les connexions faites sans second facteur.') }
    if (/suppression|supprim|delete|terminate/.test(d)) { compris.push('suppressions'); filtre('filter eventName like /^(Delete|Terminate|Remove)/', 'Garde les actions de suppression (Delete…, Terminate…, Remove…).') }
    for (const m of brut.matchAll(/\b([A-Z][a-z]+(?:[A-Z][a-z0-9]+)+)\b/g)) if (!/^(Root|Console)/.test(m[1])) { compris.push(`action ${m[1]}`); filtre(`filter eventName = "${m[1]}"`, `Garde les appels ${m[1]}.`) }
    const qui = /(?:de|par) l?'?(?:utilisateur|user|role) ([\w.@+-]+)/.exec(brut); if (qui && !/^(et|ou|par|avec|action|evenement|service|ip)$/i.test(qui[1])) { compris.push(`identité ${qui[1]}`); filtre(`filter userIdentity.arn like /${regexÉchappée(qui[1])}/`, `Garde les actions de l'identité dont l'ARN contient « ${qui[1]} ».`) }
  }
  const classe = /\b([1-5])xx\b/.exec(d), code = /\b(?:statut|code|status|http)?\s*\b([1-5]\d\d)\b/.exec(d.replace(/\b\d+(?:[.,]\d+)? ?(ms|s|sec|secondes?|millisecondes?|minutes?|min)\b/g, '').replace(/\bport\s*\d+/g, '').replace(/\b(top|les|p)\s*\d+/g, ''))
  if (classe && src !== 'vpc' && src !== 'cloudtrail') { compris.push(`statut ${classe[1]}xx`); filtre(`filter ${champ('statut')} >= ${classe[1]}00 and ${champ('statut')} < ${+classe[1] + 1}00`, `Garde les réponses ${classe[1]}xx (${classe[1] === '5' ? 'erreurs du serveur' : classe[1] === '4' ? 'erreurs du client : 404, 403, 429…' : 'codes ' + classe[1] + '00 à ' + classe[1] + '99'}).`) }
  else if (code && src !== 'vpc' && src !== 'cloudtrail') { compris.push(`statut ${code[1]}`); filtre(`filter ${champ('statut')} = ${code[1]}`, `Garde les réponses ${code[1]}.`) }
  const seuil = /(?:plus de|>|superieure? a|au.dessus de|depassant|plus longues? que|plus lentes? que)\s*(\d+(?:[.,]\d+)?)\s*(ms|millisecondes?|s|sec|secondes?)\b/.exec(d)
  if (seuil && C.durée) { const v = +seuil[1].replace(',', '.') * (/^(s|sec|seconde)/.test(seuil[2]) ? 1000 : 1); compris.push(`durée > ${v} ms`); filtre(`filter ${C.durée} > ${v}`, `Garde les requêtes qui ont duré plus de ${v} ms (champ ${C.durée}, en millisecondes).`) }
  const port = /port\s*(\d{1,5})/.exec(d); if (port && src === 'vpc') { compris.push(`port ${port[1]}`); filtre(`filter dstPort = ${port[1]}`, `Garde les flux vers le port ${port[1]}.`) }
  for (const m of d.matchAll(/\b(\d{1,3}(?:\.\d{1,3}){3})\b/g)) { compris.push(`adresse ${m[1]}`); filtre(src === 'vpc' ? `filter srcAddr = "${m[1]}" or dstAddr = "${m[1]}"` : src === 'cloudtrail' ? `filter sourceIPAddress = "${m[1]}"` : `filter @message like /${regexÉchappée(m[1])}/`, `Garde ce qui concerne l'adresse ${m[1]}.`) }
  const sauf = /(?:sauf|hors|sans|exclu\w*)\s+["«“]?([^"»”]+)/.exec(brut)
  for (const t of cités) {
    const exclu = sauf && sauf[1].trim().startsWith(t)
    compris.push(`${exclu ? 'sans' : 'contient'} « ${t} »`)
    filtre(`filter @message ${exclu ? 'not like' : 'like'} /${regexÉchappée(t)}/`, `${exclu ? 'Exclut' : 'Garde'} les lignes qui contiennent « ${t} » (sensible aux majuscules ; ajoute (?i) au début pour l'ignorer).`)
  }
  if (src === 'lambda' && !filtres.some(f => /@type|timed out|@message/.test(f.code)) && /dure|lent|latence|memoire|temps|invocation|cout|facture/.test(d)) filtre('filter @type = "REPORT"', 'Les mesures (durée, mémoire) sont dans les lignes REPORT écrites par Lambda à la fin de chaque invocation.')

  // ---- motifs ----
  if (/semblables|motifs?|patterns?|regroupe les messages|similaires/.test(d)) {
    compris.push('regroupement en motifs')
    lignes.push(...filtres, { code: `pattern ${champ('message')}`, explication: 'Regroupe automatiquement les messages qui se ressemblent (les parties variables deviennent <*>) et compte chaque motif : idéal pour voir les erreurs différentes.' })
    return fin(lignes, compris, src)
  }

  // ---- agrégation ----
  const bin = BINS.find(([re]) => re.test(d)) || (/au fil du temps|evolution|chronologie|courbe|graphique|tendance/.test(d) ? [null, '5m', '5 minutes'] : null)
  const grp = GROUPES.filter(([re]) => re.test(d)).map(([, k]) => k).filter((k, i, a) => a.indexOf(k) === i)
  // « top 10 des chemins les plus lents », « ports les plus visés » : regroupement implicite
  if (!grp.length && /plus (frequent|vis|lent|actif|utilis|appel|courant|souvent|gros|bavard)|\btop \d+/.test(d)) {
    const NOMS = [[/\b(chemins?|urls?|routes?|endpoints?|pages?)\b/, 'chemin'], [/\b(ips?|adresses?|clients?)\b/, 'ip'], [/\bsources?\b/, 'source'], [/\bdestinations?\b/, 'destination'], [/\bports?\b/, 'port'], [/\b(utilisateurs?|identites?)\b/, 'utilisateur'], [/\b(actions?|evenements?|appels?)\b/, 'action'], [/\bservices?\b/, 'service'], [/\binterfaces?\b/, 'interface'], [/\b(messages?|erreurs?)\b/, 'message']]
    const trouvés = NOMS.map(([re, k]) => [re.exec(d)?.index ?? -1, k]).filter(([i, k]) => i >= 0 && (C[k] || k === 'message')).sort((a, b) => a[0] - b[0])
    if (trouvés.length && !(src === 'lambda' && trouvés[0][1] === 'message')) grp.push(trouvés[0][1])
  }
  const mesuré = /memoire|ram/.test(d) ? 'mémoire' : /octets|volume|donnees|bytes|trafic/.test(d) ? 'octets' : 'durée'
  const champMesuré = mesuré === 'mémoire' ? '@maxMemoryUsed / 1000 / 1000' : mesuré === 'octets' ? champ('octets') : C.durée
  const métriques = []
  const pct = /\bp(\d{2})\b|percentile (\d{2})|centile (\d{2})/.exec(d)
  if (/taux/.test(d) && (classe || code)) { const c = classe ? `${champ('statut')} >= ${classe[1]}00 and ${champ('statut')} < ${+classe[1] + 1}00` : `${champ('statut')} = ${code[1]}`; filtres.pop(); métriques.push({ code: `sum(${c}) * 100 / count(*) as taux`, explication: 'Pourcentage des requêtes concernées : la comparaison vaut 1 quand elle est vraie, 0 sinon ; leur somme divisée par le total donne le taux (si Insights refuse l\'expression, compte séparément avec filter puis stats count(*))' }) }
  if (pct && champMesuré) métriques.push({ code: `pct(${champMesuré}, ${pct[1] || pct[2] || pct[3]}) as p${pct[1] || pct[2] || pct[3]}`, explication: `${pct[1] || pct[2] || pct[3]}e centile : ${pct[1] || pct[2] || pct[3]} % des valeurs sont en dessous (les plus lentes sont au-dessus).` })
  if (/mediane/.test(d) && champMesuré) métriques.push({ code: `pct(${champMesuré}, 50) as mediane`, explication: 'Médiane : la moitié des valeurs est en dessous.' })
  if (/moyen/.test(d) && champMesuré) métriques.push({ code: `avg(${champMesuré}) as moyenne`, explication: `Moyenne de ${mesuré === 'mémoire' ? 'la mémoire utilisée (Mo)' : mesuré}.` })
  if (/\bmax|maximum|pire|plus grand/.test(d) && champMesuré && !/plus lent/.test(d)) métriques.push({ code: `max(${champMesuré}) as maximum`, explication: `Valeur maximale de ${mesuré === 'mémoire' ? 'la mémoire utilisée (Mo)' : mesuré}.` })
  if (/\bmin\b|minimum/.test(d) && champMesuré) métriques.push({ code: `min(${champMesuré}) as minimum`, explication: 'Valeur minimale.' })
  if (/somme|total des|volume/.test(d) || (mesuré === 'octets' && grp.length)) métriques.push({ code: `sum(${champ('octets')}) as total_octets`, explication: 'Somme des octets.' })
  if (/distinct|unique|differente?s/.test(d)) { const k = grp[0] || 'ip'; métriques.push({ code: `count_distinct(${champ(k)}) as nb_${k.replace(/\W/g, '')}`, explication: `Nombre de valeurs différentes de ${champ(k)} (estimation rapide sur de gros volumes).` }) }
  if (src === 'lambda' && mesuré === 'mémoire' && !métriques.length) métriques.push({ code: 'max(@memorySize / 1000 / 1000) as memoire_allouee_mo', explication: 'Mémoire allouée à la fonction, en Mo.' }, { code: 'max(@maxMemoryUsed / 1000 / 1000) as memoire_max_mo', explication: 'Mémoire réellement utilisée au maximum, en Mo : si elle est loin de l\'allouée, tu peux réduire (et payer moins).' })
  if (src === 'lambda' && compris.includes('démarrages à froid') && !métriques.length && (bin || grp.length || /combien|nombre/.test(d))) métriques.push({ code: 'count(*) as demarrages_a_froid', explication: 'Nombre de démarrages à froid.' }, { code: 'avg(@initDuration) as init_moyenne_ms', explication: 'Durée moyenne d\'initialisation, en ms.' })
  if (grp.length && !métriques.length && /plus lent|latence|lente|temps de reponse/.test(d) && C.durée) métriques.push({ code: `pct(${C.durée}, 95) as p95`, explication: '95e centile de la durée : 95 % des requêtes sont plus rapides' }, { code: `max(${C.durée}) as maximum`, explication: 'Durée maximale' })
  if (/combien|nombre|\bcompter\b|\bcompte (le|les|des)\b|frequen|volume de requetes|requetes par|vis(e|es)\b/.test(d) || ((bin || grp.length) && !métriques.length) || (grp.length && /plus lent|latence|lente/.test(d))) métriques.unshift({ code: 'count(*) as nb', explication: 'Compte les lignes.' })
  for (const m of métriques) { const a = m.code.split(' as ')[1]; compris.push(a === 'nb' ? 'nombre' : a.replace(/_/g, ' ')) }
  const plusFréquents = /plus frequent|plus courant|plus souvent|les plus vis|top/.test(d)
  const n = +(/\b(?:top|les)\s*(\d+)\b/.exec(d)?.[1] || 0)
  lignes.push(...filtres)
  if (métriques.length) {
    const par = [...grp.map(k => champ(k)), ...(bin ? [`bin(${bin[1]})`] : [])]
    lignes.push({ code: `stats ${métriques.map(m => m.code).join(', ')}${par.length ? ` by ${par.join(', ')}` : ''}`, explication: `Calcule ${métriques.map(m => m.explication.replace(/\.$/, '').toLowerCase()).join(' ; ')}${par.length ? `, pour chaque ${[...grp.map(k => `${k} (${champ(k)})`), ...(bin ? [`tranche de ${bin[2]}`] : [])].join(' et ')}` : ''}.` })
    if (bin) compris.push(`par ${bin[2]}`)
    grp.forEach(k => compris.push(`par ${k}`))
    if (!bin) {
      const tri = /plus lent|pire|lente|latence/.test(d) && métriques.some(m => /pct|avg|max/.test(m.code)) ? métriques.find(m => /pct|max|avg/.test(m.code)).code.split(' as ')[1] : métriques[0].code.split(' as ')[1]
      if (grp.length || plusFréquents) lignes.push({ code: `sort ${tri} desc`, explication: `Trie du plus grand au plus petit ${tri}.` })
      if (grp.length) lignes.push({ code: `limit ${n || 20}`, explication: `Garde les ${n || 20} premiers.` })
    }
    if (bin) compris.push('→ affiche l\'onglet « Visualisation » pour la courbe')
  } else {
    const champsVus = src === 'vpc' ? 'srcAddr, srcPort, dstAddr, dstPort, protocol, action, bytes' : src === 'cloudtrail' ? 'eventName, userIdentity.arn, sourceIPAddress, errorCode, awsRegion' : src === 'lambda' ? (filtres.some(f => /REPORT/.test(f.code)) ? '@requestId, @duration, @billedDuration, @maxMemoryUsed / 1000 / 1000 as memoire_mo' + (compris.includes('démarrages à froid') ? ', @initDuration' : '') : '@requestId, @message') : src === 'apigw' ? 'httpMethod, resourcePath, status, responseLatency, ip' : src === 'appli' ? `${champ('niveau')}, @message` : '@message'
    lignes.unshift({ code: `fields @timestamp, ${champsVus}`, explication: `Choisit les colonnes à afficher : l'heure (@timestamp) et ${champsVus.split(', ').length > 2 ? 'les champs utiles pour ce type de logs' : 'le message'}.` })
    const lent = /plus lent|lente|pire|long/.test(d) && C.durée
    lignes.push(lent ? { code: `sort ${C.durée} desc`, explication: 'Les plus longues en premier.' } : { code: 'sort @timestamp desc', explication: 'Les plus récentes en premier.' })
    lignes.push({ code: `limit ${n || 50}`, explication: `Affiche au plus ${n || 50} lignes (10 000 maximum).` })
    if (lent) compris.push('les plus lentes')
  }
  return fin(lignes, compris, src)
}
function fin(lignes, compris, source) {
  const propres = lignes.filter(l => l.code)
  const requête = propres.map(l => l.code).join('\n| ')
  return { source, lignes: propres, requête, compris: [...new Set(compris)], vide: !compris.length }
}

// Commande AWS CLI qui lance la requête (GNU date ; sur macOS : date -v-1H +%s)
const PÉRIODES = { '15m': ['15 minutes', '15 min'], '1h': ['1 hour', '1H'], '24h': ['24 hours', '24H'], '7d': ['7 days', '7d'] }
export function commandeCli(requête, groupe, période = '1h') {
  const [gnu] = PÉRIODES[période] || PÉRIODES['1h']
  const q = requête.replace(/\n\| /g, ' | ').replace(/'/g, `'\\''`)
  return `aws logs start-query \\\n  --log-group-name '${groupe}' \\\n  --start-time $(date -d '-${gnu}' +%s) --end-time $(date +%s) \\\n  --query-string '${q}'\n\n# puis, avec le queryId affiché (relance tant que status = Running) :\naws logs get-query-results --query-id <query-id>`
}

// ---------- recettes ----------
export const RECETTES = {
  appli: [
    { titre: 'Les 50 dernières erreurs', requête: 'fields @timestamp, level, @message\n| filter level in ["ERROR", "error", "FATAL"] or @message like /(?i)exception/\n| sort @timestamp desc\n| limit 50' },
    { titre: 'Erreurs par 5 minutes (courbe)', requête: 'filter level in ["ERROR", "error", "FATAL"]\n| stats count(*) as erreurs by bin(5m)' },
    { titre: 'Les erreurs différentes (motifs)', requête: 'filter level in ["ERROR", "error", "FATAL"]\n| pattern @message' },
    { titre: 'Latence p50 / p95 / p99 par chemin', requête: 'filter ispresent(duration)\n| stats count(*) as nb, pct(duration, 50) as p50, pct(duration, 95) as p95, pct(duration, 99) as p99 by path\n| sort p95 desc\n| limit 20' },
    { titre: 'Extraire une valeur d\'un message texte (parse)', requête: 'filter @message like /took/\n| parse @message "took * ms" as duree\n| stats avg(duree) as moyenne, max(duree) as maximum by bin(5m)' },
  ],
  lambda: [
    { titre: 'Les 20 invocations les plus lentes', requête: 'filter @type = "REPORT"\n| fields @timestamp, @requestId, @duration, @billedDuration, @maxMemoryUsed / 1000 / 1000 as memoire_mo\n| sort @duration desc\n| limit 20' },
    { titre: 'Démarrages à froid par heure', requête: 'filter @type = "REPORT" and ispresent(@initDuration)\n| stats count(*) as demarrages_a_froid, avg(@initDuration) as init_moyenne_ms by bin(1h)' },
    { titre: 'Mémoire allouée vs utilisée', requête: 'filter @type = "REPORT"\n| stats max(@memorySize / 1000 / 1000) as allouee_mo, max(@maxMemoryUsed / 1000 / 1000) as max_utilisee_mo, avg(@maxMemoryUsed / 1000 / 1000) as moyenne_utilisee_mo, allouee_mo - max_utilisee_mo as surplus_mo' },
    { titre: 'Timeouts', requête: 'filter @message like /Task timed out/\n| fields @timestamp, @requestId, @message\n| sort @timestamp desc\n| limit 50' },
  ],
  apigw: [
    { titre: 'Taux de 5xx par minute', requête: 'stats sum(status >= 500) * 100 / count(*) as taux_5xx, count(*) as nb by bin(1m)' },
    { titre: 'Routes les plus lentes (p95)', requête: 'stats count(*) as nb, pct(responseLatency, 95) as p95 by httpMethod, resourcePath\n| sort p95 desc\n| limit 20' },
    { titre: 'Clients limités (429)', requête: 'filter status = 429\n| stats count(*) as nb by ip\n| sort nb desc\n| limit 20' },
  ],
  vpc: [
    { titre: 'Top 10 des sources refusées', requête: 'filter action = "REJECT"\n| stats count(*) as nb by srcAddr\n| sort nb desc\n| limit 10' },
    { titre: 'Ports les plus visés (refusés)', requête: 'filter action = "REJECT"\n| stats count(*) as nb by dstPort\n| sort nb desc\n| limit 20' },
    { titre: 'Qui se connecte en SSH (22) avec succès', requête: 'filter dstPort = 22 and action = "ACCEPT"\n| stats count(*) as nb by srcAddr, dstAddr\n| sort nb desc' },
    { titre: 'Plus gros consommateurs de trafic', requête: 'stats sum(bytes) as octets by srcAddr, dstAddr\n| sort octets desc\n| limit 20' },
  ],
  cloudtrail: [
    { titre: 'Accès refusés par identité et action', requête: 'filter errorCode like /AccessDenied|UnauthorizedOperation/\n| stats count(*) as nb by userIdentity.arn, eventSource, eventName\n| sort nb desc\n| limit 20' },
    { titre: 'Activité du compte root', requête: 'filter userIdentity.type = "Root"\n| fields @timestamp, eventName, sourceIPAddress, userAgent\n| sort @timestamp desc' },
    { titre: 'Connexions console sans MFA', requête: 'filter eventName = "ConsoleLogin" and additionalEventData.MFAUsed = "No"\n| fields @timestamp, userIdentity.arn, sourceIPAddress, responseElements.ConsoleLogin' },
    { titre: 'Suppressions des dernières 24 h', requête: 'filter eventName like /^(Delete|Terminate|Remove)/ and not ispresent(errorCode)\n| fields @timestamp, userIdentity.arn, eventName, requestParameters.bucketName, requestParameters.instancesSet.items.0.instanceId\n| sort @timestamp desc' },
    { titre: 'Changements de groupes de sécurité', requête: 'filter eventName in ["AuthorizeSecurityGroupIngress", "RevokeSecurityGroupIngress", "ModifySecurityGroupRules"]\n| fields @timestamp, userIdentity.arn, eventName, requestParameters.groupId\n| sort @timestamp desc' },
  ],
}
RECETTES.texte = [
  { titre: 'Lignes contenant « Exception »', requête: 'fields @timestamp, @message\n| filter @message like /Exception/\n| sort @timestamp desc\n| limit 50' },
  { titre: 'Erreurs par heure', requête: 'filter @message like /(?i)error/\n| stats count(*) as erreurs by bin(1h)' },
  { titre: 'Messages semblables', requête: 'pattern @message' },
]

// ---------- explication d'une requête existante ----------
function découperPipes(q) {
  const r = []; let cur = '', guill = false, regex = false
  for (let i = 0; i < q.length; i++) {
    const c = q[i]
    if (c === '"' && !regex && q[i - 1] !== '\\') guill = !guill
    else if (c === '/' && !guill && (regex || /(like|=~|\(|,)\s*$/.test(cur))) regex = !regex
    if (c === '|' && !guill && !regex) { r.push(cur.trim()); cur = '' } else cur += c
  }
  if (cur.trim()) r.push(cur.trim())
  return r.filter(Boolean)
}
const FONCTIONS = { count: 'nombre de lignes', count_distinct: 'nombre de valeurs différentes', avg: 'moyenne', sum: 'somme', min: 'minimum', max: 'maximum', pct: 'centile', stddev: 'écart type', earliest: 'première valeur dans le temps', latest: 'dernière valeur dans le temps', sortsFirst: 'premier dans l\'ordre', sortsLast: 'dernier dans l\'ordre' }
const COMMANDES = {
  fields: 'Choisit les champs (colonnes) à afficher ; on peut en calculer de nouveaux avec « as ».',
  display: 'Choisit les seuls champs affichés dans le résultat final.',
  filter: 'Garde seulement les lignes qui respectent la condition.',
  stats: 'Calcule des statistiques (comptes, moyennes, centiles…), éventuellement par groupe (by) ou par tranche de temps (bin).',
  sort: 'Trie les résultats (asc = croissant, desc = décroissant).',
  limit: 'Limite le nombre de lignes renvoyées.',
  parse: 'Extrait des valeurs d\'un texte avec un motif (* = partie à capturer) ou une expression régulière à groupes nommés.',
  dedup: 'Supprime les doublons selon les champs indiqués.',
  pattern: 'Regroupe les messages qui se ressemblent en motifs, avec leur nombre.',
  unmask: 'Affiche le contenu masqué par une politique de protection des données (droit spécial requis).',
  diff: 'Compare les motifs de la période choisie avec une période précédente.',
  unnest: 'Aplatit une liste JSON en plusieurs lignes.',
  anomaly: 'Détecte les motifs inhabituels par rapport à l\'historique.',
}
export function expliquerInsights(requête) {
  const commandes = découperPipes(String(requête).replace(/\n/g, ' '))
  return commandes.map(c => {
    const nom = /^\w+/.exec(c)?.[0] || '?', reste = c.slice(nom.length).trim()
    const détails = []
    if (nom === 'filter') {
      for (const m of reste.matchAll(/([@\w.]+)\s+(not like|like|=~)\s+\/([^/]+)\//g)) détails.push(`${m[1]} ${m[2] === 'not like' ? 'ne correspond pas' : 'correspond'} à l'expression /${m[3]}/${m[3].startsWith('(?i)') ? ' (sans tenir compte des majuscules)' : ''}`)
      for (const m of reste.matchAll(/([@\w.]+)\s*(>=|<=|!=|=|<|>)\s*("[^"]*"|[\w.-]+)/g)) détails.push(`${m[1]} ${{ '=': 'égal à', '!=': 'différent de', '>': 'supérieur à', '<': 'inférieur à', '>=': 'au moins', '<=': 'au plus' }[m[2]]} ${m[3]}`)
      for (const m of reste.matchAll(/ispresent\(([^)]+)\)/g)) détails.push(`le champ ${m[1]} existe`)
      for (const m of reste.matchAll(/([@\w.]+)\s+in\s+\[([^\]]*)\]/g)) détails.push(`${m[1]} vaut l'une de : ${m[2]}`)
      if (/\bor\b/.test(reste)) détails.push('« or » : il suffit qu\'une des conditions soit vraie')
      if (/\band\b/.test(reste)) détails.push('« and » : toutes les conditions doivent être vraies')
    }
    if (nom === 'stats') {
      const [calc, par] = reste.split(/\s+by\s+/)
      for (const m of calc.matchAll(/(\w+)\(([^()]*(?:\([^()]*\))?[^()]*)\)(?:\s+as\s+(\w+))?/g)) détails.push(`${FONCTIONS[m[1]] || m[1]}${m[2] && m[2] !== '*' ? ` de ${m[2]}` : ''}${m[3] ? ` → colonne « ${m[3]} »` : ''}`)
      if (par) for (const g of par.split(',').map(x => x.trim())) { const b = /bin\((\d+)([smhd])\)/.exec(g); détails.push(b ? `par tranche de ${b[1]} ${{ s: 'seconde(s)', m: 'minute(s)', h: 'heure(s)', d: 'jour(s)' }[b[2]]} : idéal pour une courbe (onglet Visualisation)` : `pour chaque valeur de ${g}`) }
    }
    if (nom === 'sort') détails.push(`selon ${reste.replace(/\bdesc\b/, '(décroissant)').replace(/\basc\b/, '(croissant)')}`)
    if (nom === 'limit') détails.push(`au plus ${reste} lignes`)
    if (nom === 'parse') { const m = /"([^"]+)"\s+as\s+(.+)$/.exec(reste); if (m) détails.push(`motif « ${m[1]} » : chaque * devient ${m[2]}`) }
    if (nom === 'fields' || nom === 'display') détails.push(reste.split(',').map(x => x.trim()).join(' · '))
    return { commande: c, nom, explication: COMMANDES[nom] || 'Commande non reconnue : vérifie l\'orthographe (fields, filter, stats, sort, limit, parse, display, dedup, pattern…).', détails, inconnue: !COMMANDES[nom] }
  })
}
