import test from 'node:test'
import assert from 'node:assert/strict'
import { QUESTIONS, OUTILS_QUIZ, bonneRéponse, idQuestion } from '../../src/lib/quizCommandes.js'

test('quiz : questions complètes, réponses et variantes acceptées, identifiants uniques', () => {
  for (const o of Object.keys(OUTILS_QUIZ)) assert.ok(QUESTIONS.filter(q => q.outil === o).length >= 10, o)
  for (const q of QUESTIONS) { assert.ok(q.q && q.r && q.e); assert.ok(bonneRéponse(q, q.r)); for (const v of q.v) assert.ok(bonneRéponse(q, v), v) }
  const q = QUESTIONS[0]
  assert.ok(bonneRéponse(q, '  kubectl   get pods  -A ')); assert.ok(!bonneRéponse(q, 'kubectl get pods'))
  assert.ok(bonneRéponse(QUESTIONS.find(x => x.r.includes('-var=')), "terraform plan -var='region=eu-west-3'"))
  assert.equal(new Set(QUESTIONS.map(idQuestion)).size, QUESTIONS.length)
})
