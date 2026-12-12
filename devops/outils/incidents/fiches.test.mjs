import { test } from 'node:test'
import assert from 'node:assert/strict'
import { FICHES, toutesCommandes } from '../../src/lib/fichesIncidents.js'
import { risque } from '../../src/lib/coffre.js'
import { variablesDe } from '../../src/lib/outilsDevops.js'

const OUTILS = ['k8s', 'helm', 'tfplan', 'tfpv', 'query', 'iam', 'reseau', 'docker', 'gitlab', 'analyse', 'insights', 'logs', 'dns', 'cidr', 'cron', 'chmod', 'base64', 'jwt', 'temps', 'json']

test('fiches complètes et identifiants uniques', () => {
  assert.ok(FICHES.length >= 10)
  assert.equal(new Set(FICHES.map(f => f.id)).size, FICHES.length)
  for (const f of FICHES) {
    assert.ok(f.titre && f.symptômes.length && f.étapes.length && f.causes.length, f.id)
    for (const [id] of f.outils) assert.ok(OUTILS.includes(id), `${f.id} : outil ${id} inconnu`)
    for (const c of toutesCommandes(f)) assert.ok(c.titre && c.commande && c.regarder, `${f.id} : ${c.titre}`)
  }
})

test('commandes : guillemets équilibrés, variables bien formées', () => {
  for (const f of FICHES) for (const c of toutesCommandes(f)) {
    const sans = c.commande.replace(/\$'\\t'/g, '')
    assert.equal((sans.match(/'/g) || []).length % 2, 0, `apostrophes : ${f.id} / ${c.titre}`)
    assert.equal((sans.match(/"/g) || []).length % 2, 0, `guillemets : ${f.id} / ${c.titre}`)
    for (const v of variablesDe(c.commande)) assert.match(v, /^[a-z][a-z0-9-]*$/, `${f.id} : <${v}>`)
  }
})

test('niveaux de risque attendus', () => {
  const c = id => FICHES.flatMap(toutesCommandes).find(x => x.titre === id).commande
  assert.equal(risque(c('Santé des cibles')).niveau, 'lecture')
  assert.equal(risque(c('Nouveau déploiement')).niveau, 'modification')
  assert.equal(risque(c('Nettoyer Docker')).niveau, 'destructrice')
  assert.equal(risque(c('Arrêter (puis start-instances)')).niveau, 'modification')
})
