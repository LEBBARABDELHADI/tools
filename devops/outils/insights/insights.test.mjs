import { test } from 'node:test'
import assert from 'node:assert/strict'
import { générerInsights, expliquerInsights, commandeCli, RECETTES, EXEMPLES_DESCRIPTIONS } from '../../src/lib/insights.js'

const q = (d, s) => générerInsights(d, s).requête

test('erreurs par 5 minutes (appli JSON)', () => {
  assert.equal(q('nombre d\'erreurs par 5 minutes', 'appli'), 'filter level in ["ERROR", "error", "FATAL"] or @message like /(?i)exception/\n| stats count(*) as nb by bin(5m)')
})

test('dernières lignes contenant un texte cité, avec limite', () => {
  const r = q('les 20 dernières erreurs contenant "timeout"', 'appli')
  assert.match(r, /filter @message like \/timeout\//); assert.match(r, /limit 20$/); assert.match(r, /^fields @timestamp/)
})

test('exclusion d\'un texte cité', () => {
  assert.match(q('erreurs sauf "healthcheck"', 'texte'), /filter @message not like \/healthcheck\//)
})

test('centile, regroupement et tri', () => {
  assert.equal(q('p95 de la durée par chemin', 'appli'), 'stats pct(duration, 95) as p95 by path\n| sort p95 desc\n| limit 20')
  assert.match(q('top 10 des chemins les plus lents', 'appli'), /by path\n\| sort p95 desc\n\| limit 10/)
})

test('seuil de durée converti en millisecondes', () => {
  assert.match(q('requêtes de plus de 2 secondes', 'appli'), /filter duration > 2000/)
  assert.match(q('requêtes de plus de 300 ms', 'apigw'), /filter responseLatency > 300/)
})

test('Lambda : lignes REPORT, démarrages à froid, détection automatique', () => {
  assert.match(q('les 10 invocations les plus lentes', 'lambda'), /filter @type = "REPORT"[\s\S]*sort @duration desc[\s\S]*limit 10/)
  const r = générerInsights('cold starts par heure de ma lambda', 'appli')
  assert.equal(r.source, 'lambda'); assert.match(r.requête, /ispresent\(@initDuration\)[\s\S]*bin\(1h\)/)
})

test('VPC Flow Logs : refus, ports, adresses', () => {
  assert.equal(q('top 10 des sources refusées', 'vpc'), 'filter action = "REJECT"\n| stats count(*) as nb by srcAddr\n| sort nb desc\n| limit 10')
  assert.match(q('connexions acceptées vers le port 22', 'vpc'), /filter action = "ACCEPT"\n\| filter dstPort = 22/)
  assert.match(q('flux de l\'adresse 203.0.113.50', 'vpc'), /srcAddr = "203.0.113.50" or dstAddr = "203.0.113.50"/)
})

test('CloudTrail : refus par identité et action, root, MFA, action CamelCase', () => {
  assert.equal(q('accès refusés par utilisateur et action', 'cloudtrail'), 'filter errorCode like /AccessDenied|UnauthorizedOperation|Forbidden/\n| stats count(*) as nb by userIdentity.arn, eventName\n| sort nb desc\n| limit 20')
  assert.match(q('activité du compte root', 'cloudtrail'), /filter userIdentity.type = "Root"[\s\S]*sort @timestamp desc/)
  assert.match(q('connexions console sans mfa', 'cloudtrail'), /MFAUsed = "No"/)
  assert.match(q('appels RunInstances', 'cloudtrail'), /eventName = "RunInstances"/)
})

test('motifs : commande pattern', () => {
  assert.match(q('regroupe les messages semblables', 'texte'), /^pattern @message$/)
})

test('tous les exemples proposés produisent une requête', () => {
  for (const [s, l] of Object.entries(EXEMPLES_DESCRIPTIONS)) for (const d of l) { const r = générerInsights(d, s); assert.ok(r.requête.length > 10, `${s} : ${d}`); assert.ok(r.compris.length, `rien compris : ${d}`) }
})

test('expliquer : chaque commande des recettes est reconnue', () => {
  for (const l of Object.values(RECETTES)) for (const r of l) for (const e of expliquerInsights(r.requête)) assert.ok(!e.inconnue, `${r.titre} : ${e.commande}`)
  const e = expliquerInsights('filter @message like /x|y/ | stats count(*) as nb by bin(5m) | sort nb desc')
  assert.equal(e.length, 3, 'le | dans une regex ne coupe pas la requête')
  assert.match(e[1].détails.join(' '), /tranche de 5 minute/)
})

test('commande CLI', () => {
  const c = commandeCli('filter x = \'a\'\n| limit 5', '/aws/lambda/f', '24h')
  assert.match(c, /--log-group-name '\/aws\/lambda\/f'/); assert.match(c, /date -d '-24 hours'/); assert.match(c, /x = '\\''a'\\'' \| limit 5/)
})
