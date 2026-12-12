import { test } from 'node:test'
import assert from 'node:assert/strict'
import { lireRéseau, analyserGroupes, peutJoindre, documentsJson, évaluerNacl } from '../../src/lib/reseauAws.js'
import { EXEMPLE_RESEAU, EXEMPLE_GROUPES_SEULS, QUESTIONS_EXEMPLE } from '../../src/lib/reseauAwsExemple.js'

const r = lireRéseau(EXEMPLE_RESEAU), a = analyserGroupes(r)
const q = i => peutJoindre(r, QUESTIONS_EXEMPLE[i])

test('plusieurs documents JSON collés à la suite', () => {
  const { docs, erreurs } = documentsJson('{"a":1}\n\n{"b":"}{"}\n[1,2]')
  assert.equal(docs.length, 3); assert.equal(erreurs.length, 0)
  assert.equal(r.reconnus.length, 6)
  assert.equal(r.interfaces.length, 4)
})

test('constats : SSH, MySQL et tout le trafic ouverts à Internet sont critiques', () => {
  const crit = a.constats.filter(c => c.gravité === 'critique').map(c => r.groupes.get(c.groupe).nom).sort()
  assert.deepEqual(crit, ['app-boutique', 'rds-boutique', 'test-2023'])
  assert.match(a.constats[0].correction, /^aws ec2 revoke-security-group-ingress --group-id sg-/)
  assert.ok(a.constats.some(c => /default/.test(c.titre)))
  assert.equal(a.constats.filter(c => /443/.test(c.titre)).length, 1, 'IPv4 et IPv6 regroupés')
})

test('groupes inutilisés : seulement avec les interfaces réseau', () => {
  assert.deepEqual(a.inutilisés.map(id => r.groupes.get(id).nom), ['test-2023'])
  const seuls = analyserGroupes(lireRéseau(EXEMPLE_GROUPES_SEULS))
  assert.equal(seuls.inutilisés.length, 0); assert.ok(seuls.sansDonnéesEni)
})

test('application → base 5432 : autorisé, avec chaque étape', () => {
  const v = q(0)
  assert.equal(v.verdict, 'autorisé')
  assert.ok(v.étapes.some(e => /NACL acl-0db/.test(e.titre) && /règle 100/.test(e.détail)))
})

test('ALB → base : bloqué par le groupe de la base et par la NACL de retour', () => {
  const v = q(1)
  assert.equal(v.verdict, 'bloqué')
  const b = v.étapes.filter(e => e.statut === 'bloqué').map(e => e.titre)
  assert.ok(b.some(t => /Retour : NACL acl-0db/.test(t)))
  assert.ok(b.some(t => /Entrée de base RDS/.test(t)))
})

test('Internet → ALB 443 autorisé ; Internet → appli SSH bloqué faute d\'IP publique malgré le groupe ouvert', () => {
  assert.equal(q(2).verdict, 'autorisé')
  const v = q(3)
  assert.equal(v.verdict, 'bloqué')
  assert.match(v.message, /groupe de sécurité, lui, laisse passer/)
})

test('NACL : première règle qui correspond, règle * par défaut', () => {
  const acl = r.nacls.find(x => x.id === 'acl-0db0000000000000a')
  assert.equal(évaluerNacl(acl, false, '10.0.2.17', 'tcp', 5432).entrée.n, 100)
  assert.equal(évaluerNacl(acl, false, '10.0.1.20', 'tcp', 22).action, 'deny')
})

test('adresse IP saisie à la main', () => {
  const v = peutJoindre(r, { source: '203.0.113.9', cible: 'eni-0a1b2c3d4e5f6a001', port: 443, proto: 'tcp' })
  assert.equal(v.verdict, 'autorisé')
})

test('texte qui n\'est pas du JSON', () => {
  assert.ok(lireRéseau('sg-123 tcp 22').erreurs.length > 0)
})
