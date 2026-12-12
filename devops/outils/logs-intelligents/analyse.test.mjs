import { test } from 'node:test'
import assert from 'node:assert/strict'
import { analyserLogs, motif, rapportMarkdown } from '../../src/lib/analyseLogs.js'
import { EXEMPLES_ANALYSE } from '../../src/lib/analyseLogsExemples.js'

const ex = id => EXEMPLES_ANALYSE.find(e => e.id === id).texte

test('motif : masque les valeurs variables', () => {
  assert.equal(motif('Commande 1234 traitée en 56 ms pour 10.0.0.12'), 'Commande <n> traitée en <n> ms pour <ip>')
  assert.equal(motif('user=bob id=7f3a9c21-1b2c-4d5e-8f90-123456789abc'), 'user=bob id=<uuid>')
  assert.equal(motif('PgConnection@fecfaf45 closed'), 'PgConnection@<hex> closed')
  assert.equal(motif('Fichier "a.txt" introuvable'), motif('Fichier "b.txt" introuvable'))
})

test('détection des formats', () => {
  assert.equal(analyserLogs('{"level":"error","msg":"x","time":"2026-01-01T00:00:00Z"}').format, 'json')
  assert.equal(analyserLogs('1.2.3.4 - - [05/Dec/2026:10:00:00 +0000] "GET / HTTP/1.1" 200 12 "-" "curl/8"').format, 'accès')
  assert.equal(analyserLogs('2026-12-05 10:00:00,123 ERROR [main] App - boom').format, 'horodaté')
  assert.equal(analyserLogs('Dec  5 10:00:00 hote sshd[42]: Failed password for root').format, 'syslog')
  assert.equal(analyserLogs('E1205 10:00:00.123456   1 reflector.go:138] watch failed').format, 'klog')
})

test('lignes horodatées : niveau, source, fil et message', () => {
  const r = analyserLogs('2026-12-05T10:00:00.000Z WARN  [http-nio-8080-exec-1] c.e.App - Attention : lent')
  const e = r.évts[0]
  assert.equal(e.n, 'WARN'); assert.equal(e.s, 'c.e.App'); assert.equal(e.m, 'Attention : lent')
})

test('pile d\'exception regroupée avec sa ligne', () => {
  const r = analyserLogs(['2026-12-05 10:00:00 ERROR App - échec', 'java.lang.NullPointerException: x', '\tat a.b.C.d(C.java:1)', 'Caused by: java.io.IOException: y', '2026-12-05 10:00:01 INFO App - ok'].join('\n'))
  assert.equal(r.évts.length, 2)
  assert.equal(r.évts[0].x.length, 3)
  assert.equal(r.exceptions[0].type, 'java.lang.NullPointerException')
  assert.ok(r.problèmes.some(p => p.id === 'npe'))
})

test('niveau déduit quand il manque', () => {
  const r = analyserLogs('connexion perdue: failed to write\nretrying in 5s\ntout va bien')
  assert.deepEqual(r.évts.map(e => e.n), ['ERROR', 'WARN', '?'])
})

test('exemple Java : pic, cause probable et problème', () => {
  const r = analyserLogs(ex('java'))
  assert.equal(r.format, 'horodaté')
  assert.equal(r.pics.length, 1)
  const p = r.pics[0]
  assert.match(new Date(p.t).toISOString(), /T10:1[34]/)
  assert.match(p.cause.modèle, /refused/)
  assert.equal(p.cause.problème, 'Connexion refusée')
  assert.match(p.principal.modèle, /Échec du traitement/)
  assert.equal(r.problèmes[0].id, 'pool')
  assert.ok(r.motifs.find(g => /Échec du traitement/.test(g.modèle)).nouveau)
  assert.ok(r.requêtes[0].nb >= 2, 'une requête suivie sur plusieurs lignes')
  assert.deepEqual(r.sensibles.map(s => s.nom).sort(), ['adresse e-mail', 'mot de passe'])
  assert.ok(r.résumé.some(s => s.startsWith('Cause probable (connexion refusée)')))
})

test('exemple nginx : 502 sur le paiement, scan, URL lente', () => {
  const r = analyserLogs(ex('nginx'))
  assert.equal(r.format, 'accès')
  assert.equal(r.pics.length, 1)
  assert.match(r.pics[0].cause.modèle, /POST \/api\/paiement → 502/)
  assert.equal(r.http.urlsErreurs[0].url, '/api/paiement')
  assert.equal(r.http.suspects, 6)
  assert.ok(r.http.robots.some(x => x.a === 'sqlmap'))
  assert.equal(r.http.plusLentes[0].url, '/api/paiement')
  assert.ok(r.motifs.some(g => g.modèle === 'GET /images/p0.webp → 404'), 'les URL avec numéros sont regroupées')
})

test('exemple Kubernetes : OOM, DNS, tendance mémoire', () => {
  const r = analyserLogs(ex('k8s'))
  assert.equal(r.format, 'json')
  assert.equal(r.problèmes[0].id, 'oom')
  assert.ok(r.problèmes.some(p => p.id === 'dns'))
  assert.equal(r.tendances[0].sens, 'hausse')
  assert.match(r.tendances[0].modèle, /Mémoire élevée/)
})

test('pas d\'erreur : résumé rassurant, pas de pic', () => {
  const lignes = Array.from({ length: 50 }, (_, i) => `2026-12-05T10:${String(i).padStart(2, '0')}:00Z INFO App - requête ${i} ok`)
  const r = analyserLogs(lignes.join('\n'))
  assert.equal(r.nbErreurs, 0); assert.equal(r.pics.length, 0)
  assert.match(r.résumé[1], /Aucune erreur/)
  assert.equal(r.motifs.length, 1)
})

test('numéro de carte : seulement si le contrôle de Luhn passe', () => {
  assert.ok(analyserLogs('paiement carte 4111 1111 1111 1111').sensibles.some(s => s.nom === 'numéro de carte'))
  assert.ok(!analyserLogs('horodatage 1796465640000 1796465640001').sensibles.some(s => s.nom === 'numéro de carte'))
})

test('rapport Markdown', () => {
  const md = rapportMarkdown(analyserLogs(ex('java')))
  assert.match(md, /^# Analyse de logs/)
  assert.match(md, /## Pics d'erreurs/)
  assert.match(md, /\| Nb \| Niveau \| Motif \|/)
})

test('limite de lignes', () => {
  const r = analyserLogs(Array.from({ length: 30 }, () => 'x').join('\n'), { maxLignes: 10 })
  assert.ok(r.tronqué); assert.equal(r.nbLignes, 10)
})

test('masquage des données sensibles', async () => {
  const { masquerSensibles } = await import('../../src/lib/analyseLogs.js')
  const m = masquerSensibles('login marie@exemple.fr password=Secret123 carte 4111 1111 1111 1111 Authorization: Bearer abcdefghijklmnopqrstuvwxyz')
  assert.equal(m, 'login ***@exemple.fr password=*** carte **** **** **** 1111 Authorization: Bearer ***')
  assert.equal(analyserLogs(m).sensibles.length, 0)
})
