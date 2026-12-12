import { test } from 'node:test'
import assert from 'node:assert/strict'
import { analyserLogs } from '../../src/lib/analyseLogs.js'
import { jetons, préparerAws, lireCloudTrail, quiCloudTrail } from '../../src/lib/logsAws.js'
import { EXEMPLES_ANALYSE } from '../../src/lib/analyseLogsExemples.js'
import { ipPublique, dansCidr } from '../../src/lib/portsConnus.js'

const ex = id => EXEMPLES_ANALYSE.find(e => e.id === id).texte

test('jetons : guillemets et crochets', () => {
  assert.deepEqual(jetons('a "b c" [d e] f'), ['a', 'b c', 'd e', 'f'])
})

test('adresses publiques et privées', () => {
  assert.ok(ipPublique('203.0.113.5')); assert.ok(!ipPublique('10.0.3.12')); assert.ok(!ipPublique('172.20.1.1')); assert.ok(ipPublique('172.32.0.1'))
  assert.ok(dansCidr('10.0.2.17', '10.0.0.0/16')); assert.ok(!dansCidr('10.1.0.1', '10.0.0.0/16'))
})

test('ALB : une ligne réelle', () => {
  const l = 'https 2026-12-05T14:00:01.123456Z app/my-alb/50dc6c495c0c9188 192.0.2.15:46532 10.0.2.17:8080 0.000 -1 -1 502 - 312 162 "GET https://site.exemple.fr:443/api/x?y=1 HTTP/1.1" "curl/8.5" ECDHE-RSA-AES128-GCM-SHA256 TLSv1.2 arn:aws:elasticloadbalancing:eu-west-3:123456789012:targetgroup/tg/73e2 "Root=1-abc-def" "site.exemple.fr" "-" 0 2026-12-05T14:00:01.100000Z "forward" "-" "TargetConnectionErrorCodes" "10.0.2.17:8080" "-" "-" "-"'
  const r = analyserLogs(l)
  assert.equal(r.format, 'alb')
  const e = r.évts[0]
  assert.equal(e.n, 'ERROR'); assert.equal(e.q, 'alb-502')
  assert.match(e.m, /\/api\/x → 502 \[réponse de l'ALB\]/)
  assert.equal(r.aws.alb.parAlb5, 1)
})

test('exemple ALB : 503, 502, 504 générés par l\'ALB, 500 de l\'application, cible en cause', () => {
  const r = analyserLogs(ex('alb'))
  assert.deepEqual(r.problèmes.map(p => p.id).slice(0, 2), ['alb-503', 'alb-502'])
  assert.ok(r.problèmes.some(p => p.id === 'alb-cible-5xx'))
  assert.equal(r.aws.alb.cibles[0].cible, '10.0.2.17:8080')
  assert.match(r.pics[0].cause.modèle, /502 \(généré par l'ALB\)/)
  assert.ok(r.aws.alb.temps.p95 > 1)
})

test('VPC Flow Logs : en-tête, refus, balayage, port sensible ouvert', () => {
  const r = analyserLogs(ex('vpc'))
  assert.equal(r.format, 'vpc')
  assert.equal(r.aws.flux.scans[0].ip, '198.51.100.77')
  assert.equal(r.aws.flux.sensiblesOuverts[0].port, 3306)
  assert.equal(r.problèmes[0].id, 'vpc-ouvert')
  assert.equal(r.aws.flux.portsRefusés[0].port, 22)
  assert.ok(!r.sensibles.some(s => s.nom === 'numéro de carte'), 'les horodatages ne sont pas des cartes')
})

test('CloudTrail : document Records converti, identités, refus, root, MFA, StopLogging', () => {
  const r = analyserLogs(ex('cloudtrail'))
  assert.equal(r.format, 'cloudtrail')
  const ct = r.aws.cloudtrail
  assert.equal(ct.refus[0].action, 'ec2:RunInstances'); assert.equal(ct.refus[0].nb, 8)
  assert.equal(ct.root.length, 2)
  assert.ok(ct.connexions.some(c => c.ok && c.mfa === 'No' && /bob/.test(c.qui)))
  assert.ok(ct.sensibles.some(s => s.action === 'StopLogging'))
  assert.ok(ct.sensibles.some(s => s.catégorie === 'ouverture' && /22/.test(s.détail)))
  assert.deepEqual(r.problèmes.slice(0, 2).map(p => p.id).sort(), ['ct-journalisation', 'ct-root'])
  assert.ok(r.résumé.some(x => /converti en \d+ événements/.test(x)))
})

test('CloudTrail : sortie de lookup-events et événement isolé', () => {
  const évt = { eventTime: '2026-12-05T10:00:00Z', eventSource: 'iam.amazonaws.com', eventName: 'CreateAccessKey', userIdentity: { type: 'IAMUser', userName: 'carla', arn: 'arn:aws:iam::1:user/carla' }, requestParameters: { userName: 'carla' } }
  const lookup = JSON.stringify({ Events: [{ EventId: 'x', CloudTrailEvent: JSON.stringify(évt) }] })
  const t = préparerAws(lookup)
  assert.equal(t.split('\n').length, 1)
  const e = lireCloudTrail(évt)
  assert.equal(e.aws.catégorie, 'iam'); assert.equal(e.aws.action, 'iam:CreateAccessKey')
  assert.equal(quiCloudTrail({ type: 'AssumedRole', arn: 'arn:aws:sts::1:assumed-role/Deploy/ci-42' }), 'rôle Deploy (ci-42)')
})

test('S3 : accès anonymes et refus', () => {
  const r = analyserLogs(ex('s3'))
  assert.equal(r.format, 's3')
  assert.ok(r.aws.s3.anonymesRéussis > 100)
  assert.equal(r.aws.s3.erreurs[0].code, 'AccessDenied')
  assert.deepEqual(r.problèmes.map(p => p.id).sort(), ['s3-anonyme', 's3-refus'])
})

test('CloudFront : #Fields, taux de cache, erreurs de l\'origine', () => {
  const r = analyserLogs(ex('cloudfront'))
  assert.equal(r.format, 'cloudfront')
  assert.ok(r.aws.cloudfront.tauxCache > 30 && r.aws.cloudfront.tauxCache < 80)
  assert.ok(r.aws.cloudfront.erreursOrigine > 10)
  assert.equal(r.pics.length, 1)
  assert.equal(r.problèmes[0].id, 'cf-origine')
})

test('les formats non AWS ne changent pas', () => {
  assert.equal(analyserLogs(ex('nginx')).format, 'accès')
  assert.equal(analyserLogs(ex('k8s')).format, 'json')
})
