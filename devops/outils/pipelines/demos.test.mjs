import { test } from 'node:test'
import assert from 'node:assert/strict'
import { compiler, étatÀ, minSec } from '../../src/lib/pipelines/demoMoteur.js'
import { DEMOS } from '../../src/lib/pipelines/demos.js'
import { PLAN } from '../../src/lib/pipelines/plan.js'

test('une démo par leçon pratique', () => {
  assert.deepEqual(Object.keys(DEMOS).sort(), PLAN.filter(l => l.id !== 'notions').map(l => l.id).sort())
})

test('chaque démo se compile, dure entre 15 s et 90 s et finit sur un écran', () => {
  for (const [id, sc] of Object.entries(DEMOS)) {
    const c = compiler(sc)
    assert.ok(c.durée > 15000 && c.durée < 90000, `${id} : ${minSec(c.durée)}`)
    assert.ok(c.chapitres.length >= 1, id)
    const fin = étatÀ(c, c.durée)
    assert.ok(fin.scène, id)
    assert.equal(fin.popup, null, `${id} : popup restée ouverte`)
    for (const p of c.pistes) if (p.ev.stage) assert.ok(étatÀ(c, p.t + p.d).ordre.includes(p.ev.stage), `${id} : stage inconnu ${p.ev.stage}`)
  }
})

test('début : écran vide ; on peut reculer (fonction pure)', () => {
  const c = compiler(DEMOS.p1)
  assert.equal(étatÀ(c, -1).scène, null)
  const milieu = étatÀ(c, c.durée / 2), fin = étatÀ(c, c.durée)
  assert.deepEqual(étatÀ(c, c.durée / 2), milieu)
  assert.notDeepEqual(milieu, fin)
})

test('la voix off ne se chevauche pas : une phrase attend la fin de la précédente', () => {
  const c = compiler([{ dit: 'un deux trois quatre cinq six sept huit', d: 100 }, { dit: 'suite' }])
  assert.ok(c.pistes[1].t >= 2400)
})

test('popup avec clic : survol puis clic, puis fermeture', () => {
  const c = compiler(DEMOS.p7)
  const p = c.pistes.find(x => x.ev.popup?.type === 'validation')
  assert.equal(étatÀ(c, p.t + 100).popup.cliqué, null)
  assert.equal(étatÀ(c, p.t + p.anim * 0.7).popup.survol, 0)
  assert.equal(étatÀ(c, p.t + p.anim - 1).popup.cliqué, 0)
  assert.equal(étatÀ(c, p.t + p.d + 50).popup, null)
})

test('projet B : le Quality Gate échoue puis passe ; projet C : Trivy bloque harbor et deploy', () => {
  const b = compiler(DEMOS.b)
  const échec = b.pistes.find(x => x.ev.statut === 'FAILURE')
  assert.equal(étatÀ(b, échec.t + 10).stages['Quality Gate'], 'ko')
  assert.equal(étatÀ(b, b.durée).statut, 'SUCCESS')
  const cc = compiler(DEMOS.c)
  const bloqué = cc.pistes.find(x => x.ev.statut === 'FAILURE')
  const e = étatÀ(cc, bloqué.t + 10)
  assert.equal(e.stages.trivy, 'ko'); assert.equal(e.stages.harbor, 'ignoré'); assert.equal(e.stages.deploy, 'ignoré')
})

test('Jenkins Basics : une démo par leçon, en anglais, terminée proprement', async () => {
  const { DEMOS_BASICS } = await import('../../src/lib/jenkins/demosBasics.js')
  const { PLAN_BASES } = await import('../../src/lib/jenkins/basics-plan.js')
  assert.deepEqual(Object.keys(DEMOS_BASICS).sort(), PLAN_BASES.map(l => l.id).sort())
  for (const [id, sc] of Object.entries(DEMOS_BASICS)) {
    const c = compiler(sc), fin = étatÀ(c, c.durée)
    assert.ok(c.durée > 15000 && c.durée < 90000, `${id} : ${minSec(c.durée)}`)
    assert.ok(fin.scène, id); assert.equal(fin.popup, null, `${id} : popup ouverte`)
    assert.ok(sc.every(e => !e.dit || !/[éèàç]/.test(e.dit)), `${id} : sous-titre en français ?`)
  }
})
