import test from 'node:test'
import assert from 'node:assert/strict'
import { créerSystème, exécuter, EXERCICES, trouver, compléter, invite } from '../../src/lib/bacASable.js'

test('chaque exercice : la solution proposée le réussit, et il n\'est pas réussi d\'avance', () => {
  for (const e of EXERCICES) {
    const S = créerSystème()
    assert.equal(!!e.ok(S), false, `${e.id} réussi sans rien faire`)
    for (const l of e.solution.split(/\s{2,}puis\s{2,}/)) { const r = exécuter(S, l); assert.equal(r.erreur, '', `${e.id} : ${l} → ${r.erreur}`) }
    assert.ok(e.ok(S), `${e.id} : la solution « ${e.solution} » ne valide pas (sortie : ${S.dernière.sortie.slice(0, 120)})`)
  }
})

test('variantes acceptées et erreurs réalistes', () => {
  let S = créerSystème(); exécuter(S, 'grep ERROR /var/log/app.log | wc -l'); assert.ok(EXERCICES.find(e => e.id === 'compter').ok(S))
  S = créerSystème(); exécuter(S, 'chmod 744 deploy.sh'); assert.ok(EXERCICES.find(e => e.id === 'exec').ok(S))
  S = créerSystème(); exécuter(S, 'find /tmp -name "*.tmp" -delete'); assert.ok(EXERCICES.find(e => e.id === 'tmp').ok(S))
  S = créerSystème(); exécuter(S, 'pgrep java'); assert.equal(S.dernière.sortie, '1550\n'); exécuter(S, 'kill -9 1550'); assert.ok(EXERCICES.find(e => e.id === 'kill').ok(S))
  S = créerSystème()
  assert.match(exécuter(S, 'cat /nexiste/pas').erreur, /Aucun fichier/)
  assert.match(exécuter(S, 'mkdir a/b/c').erreur, /ajoute -p/)
  assert.match(exécuter(S, 'kill 812').erreur, /il faut sudo/)
  assert.equal(exécuter(S, 'sudo kill 812').erreur, '')
  assert.match(exécuter(S, 'touch /etc/x').erreur, /Permission refusée/)
  assert.match(exécuter(S, 'frobnique').erreur, /commande introuvable/)
  assert.match(exécuter(S, 'rm projets').erreur, /utilise -r/)
  exécuter(S, 'cd /var/log'); assert.equal(invite(S), 'alice@lab:/var/log$'); exécuter(S, 'cd'); assert.equal(invite(S), 'alice@lab:~$')
  exécuter(S, 'echo bonjour > a.txt && cat a.txt'); assert.equal(S.dernière.sortie, 'bonjour\n')
  exécuter(S, 'false_cmd && echo non'); assert.equal(S.dernière.sortie, '')
  assert.equal(trouver(S, '/home/alice/a.txt').contenu, 'bonjour\n')
  exécuter(S, 'ls -l deploy.sh'); assert.match(S.dernière.sortie, /^-rw-r--r-- 1 alice/)
  assert.equal(compléter(S, 'cat dep'), 'cat deploy.sh '); assert.equal(compléter(S, 'cd /var/lo'), 'cd /var/log/')
  exécuter(S, 'cat /var/log/app.log | grep -i warn | cut -d " " -f 3'); assert.equal(S.dernière.sortie, 'WARN\n')
})
