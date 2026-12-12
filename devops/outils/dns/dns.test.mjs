import test from 'node:test'
import assert from 'node:assert/strict'
import { analyserDig, expliquer, durée } from '../../src/lib/dns.js'
import { EXEMPLE_DIG } from '../../src/lib/dnsExemple.js'

test('sortie complète de dig : en-tête, sections, chaîne CNAME, alertes', () => {
  const r = analyserDig(EXEMPLE_DIG)
  assert.equal(r.statut, 'NOERROR'); assert.deepEqual(r.drapeaux, ['qr', 'rd', 'ra'])
  assert.deepEqual(r.question, { nom: 'www.boutique-exemple.fr.', type: 'A' })
  assert.equal(r.sections.ANSWER.length, 4); assert.equal(r.temps, 38); assert.equal(r.serveur, '1.1.1.1#53(1.1.1.1) (UDP)')
  assert.deepEqual(r.chaîne.étapes, ['www.boutique-exemple.fr.', 'boutique-exemple.cdn-demo.net.', 'edge.cdn-demo.net.'])
  assert.deepEqual(r.chaîne.finales, ['203.0.113.10', '203.0.113.11'])
  assert.ok(r.alertes.some(a => /non autoritaire/.test(a.texte)))
  assert.ok(r.alertes.some(a => /TTL très court/.test(a.texte)))
  assert.match(r.sections.ANSWER[0].explication, /alias de boutique-exemple\.cdn-demo\.net/)
})

test('erreurs et cas particuliers', () => {
  const nx = analyserDig(';; ->>HEADER<<- opcode: QUERY, status: NXDOMAIN, id: 1\n;; flags: qr rd ra; QUERY: 1, ANSWER: 0, AUTHORITY: 1, ADDITIONAL: 1\n\n;; QUESTION SECTION:\n;nexistepas.exemple.fr.\tIN\tA\n\n;; AUTHORITY SECTION:\nexemple.fr.\t300\tIN\tSOA\tns1.exemple.fr. admin.exemple.fr. 2026120501 3600 600 604800 300')
  assert.equal(nx.alertes[0].niveau, 'erreur'); assert.match(nx.alertes[0].texte, /NXDOMAIN/)
  assert.match(nx.sections.AUTHORITY[0].explication, /contact admin@exemple\.fr.*version 2026120501.*5 min/)
  const vide = analyserDig(';; ->>HEADER<<- opcode: QUERY, status: NOERROR, id: 2\n;; flags: qr aa rd; QUERY: 1, ANSWER: 0, AUTHORITY: 0, ADDITIONAL: 1\n;; QUESTION SECTION:\n;exemple.fr. IN AAAA')
  assert.ok(vide.alertes.some(a => /NODATA/.test(a.texte))); assert.ok(vide.alertes.some(a => /pas de récursion/.test(a.texte)))
  const mail = analyserDig('exemple.fr. 3600 IN TXT "v=spf1 include:_spf.google.com ~all"\nexemple.fr. 3600 IN TXT "v=spf1 mx -all"\nexemple.fr. 3600 IN MX 10 mail.exemple.fr.\nmail.exemple.fr. 3600 IN CNAME relais.exemple.fr.')
  assert.equal(mail.format, 'réponse seule')
  assert.ok(mail.alertes.some(a => /2 enregistrements SPF/.test(a.texte))); assert.ok(mail.alertes.some(a => /MX pointe vers mail\.exemple\.fr, qui est un CNAME/.test(a.texte)))
  assert.match(mail.sections.ANSWER[0].explication, /inclut les serveurs de _spf\.google\.com, marque le reste comme suspect/)
  const court = analyserDig('10.0.12.7\n203.0.113.5')
  assert.equal(court.format, 'court'); assert.match(court.courtExpliqué[0].sens, /privée/)
  assert.equal(durée(86400 + 7200), '1 j 2 h'); assert.equal(durée(45), '45 s')
  assert.match(expliquer({ nom: '_dmarc.x.fr.', type: 'TXT', données: '"v=DMARC1; p=reject; rua=mailto:a@x.fr"' }), /les rejeter/)
})
