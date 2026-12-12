import { test } from 'node:test'
import assert from 'node:assert/strict'
import { PROGRAMMES, réglagesParDéfaut, compléter, planifier, préparation, trajectoire, ajouterBlanc, versIcs, tâches, iso, ajouter } from '../../src/lib/certification.js'

const AUJ = new Date(2026, 11, 14) // lundi 14 décembre 2026

test('poids des domaines = 100 % pour chaque programme', () => {
  for (const [id, p] of Object.entries(PROGRAMMES)) assert.equal(p.domaines.reduce((s, d) => s + d.poids, 0), 100, id)
})

test('plan par défaut : tout tient, aucun jour au-dessus de sa capacité, rien le jour de l\'examen', () => {
  const r = réglagesParDéfaut(AUJ)
  const p = planifier(r, AUJ)
  assert.equal(p.débordement.length, 0)
  for (const j of Object.values(p.jours)) {
    const charge = j.tâches.reduce((s, x) => s + x.minutes, 0)
    assert.ok(charge <= j.capacité, `${j.date} : ${charge} > ${j.capacité}`)
  }
  assert.equal(p.jours[r.examen].tâches.length, 0)
  const toutes = Object.values(p.jours).flatMap(j => j.tâches)
  assert.equal(new Set(toutes.map(x => x.id)).size, toutes.length, 'tâche en double')
  assert.equal(new Set(toutes.filter(x => x.type === 'blanc').map(x => x.groupe)).size, 3)
  assert.ok(toutes.some(x => x.type === 'révision'))
  assert.ok(p.stats.margeJours >= 0)
})

test('les séances respectent la durée maximale et les examens blancs sont dans l\'ordre', () => {
  const r = réglagesParDéfaut(AUJ)
  const p = planifier(r, AUJ)
  const toutes = Object.values(p.jours).flatMap(j => j.tâches.map(x => ({ ...x, date: j.date })))
  for (const x of toutes.filter(x => x.type === 'étude' || x.type === 'pratique')) assert.ok(x.minutes <= r.séanceMax, x.id)
  const parties = g => toutes.filter(x => x.groupe === g).map(x => x.date).sort()
  const b = ['blanc-1', 'blanc-2', 'blanc-3'].map(parties)
  assert.ok(b[0].at(-1) < b[1][0] && b[1].at(-1) < b[2][0], JSON.stringify(b))
  const a1 = toutes.find(x => x.id === 'analyse-1').date
  assert.ok(a1 > b[0].at(-1))
  // avec un jour de 3 h, l'examen blanc n'est plus coupé
  const r3 = { ...r, dispo: [200, 45, 45, 45, 45, 0, 120] }
  assert.ok(Object.values(planifier(r3, AUJ).jours).some(j => j.tâches.some(x => x.id === 'blanc-1')))
})

test('une tâche manquée est replanifiée à partir d\'aujourd\'hui', () => {
  const r = réglagesParDéfaut(AUJ)
  const plus10 = ajouter(AUJ, 10)
  const p = planifier(r, plus10)
  for (const j of Object.values(p.jours)) if (j.date < iso(plus10)) assert.equal(j.tâches.filter(x => !x.fait).length, 0, j.date)
})

test('jour indisponible : plus rien ce jour-là ; tâche faite gardée à sa date', () => {
  const r = réglagesParDéfaut(AUJ)
  const p0 = planifier(r, AUJ)
  const premier = p0.jours[iso(AUJ)].tâches[0]
  const r2 = { ...r, indispo: [iso(ajouter(AUJ, 1))], faites: { [premier.id]: { date: iso(AUJ), minutes: premier.minutes, note: 4 } } }
  const p = planifier(r2, AUJ)
  assert.equal(p.jours[iso(ajouter(AUJ, 1))].tâches.length, 0)
  assert.ok(p.jours[iso(AUJ)].tâches.some(x => x.id === premier.id && x.fait))
})

test('pas assez de temps : débordement et conseil chiffré', () => {
  const r = { ...réglagesParDéfaut(AUJ), examen: iso(ajouter(AUJ, 20)) }
  const p = planifier(r, AUJ)
  assert.ok(p.débordement.length > 0)
  const t = trajectoire(r, p, AUJ)
  assert.equal(t.état, 'retard')
  assert.match(t.conseils[0], /Il manque/)
})

test('examen blanc faible : rattrapage créé et placé en priorité', () => {
  const r = ajouterBlanc(réglagesParDéfaut(AUJ), { date: iso(AUJ), score: 640, domaines: { d1: 80, d2: 55, d3: 72, d4: 60, d5: 90, d6: 75 } })
  assert.deepEqual(r.remédiations.map(x => x.domaine), ['d2', 'd4'])
  const p = planifier(r, AUJ)
  const remed = Object.values(p.jours).flatMap(j => j.tâches.map(x => ({ ...x, date: j.date }))).filter(x => x.type === 'remédiation')
  assert.equal(remed.length, 2)
  assert.ok(remed.every(x => x.date <= iso(ajouter(AUJ, 3))))
  const prep = préparation(r, p)
  assert.equal(prep.faible.id, 'd2')
})

test('confiance basse : le domaine passe en tête de l\'entrelacement', () => {
  const r = { ...réglagesParDéfaut(AUJ), confiance: { d4: 1 } }
  assert.equal(tâches(r).étude[0].domaine, 'd4')
})

test('export iCalendar valide', () => {
  const r = réglagesParDéfaut(AUJ)
  const ics = versIcs(r, planifier(r, AUJ))
  assert.match(ics, /^BEGIN:VCALENDAR\r\n/)
  assert.match(ics, /END:VCALENDAR\r\n$/)
  assert.equal((ics.match(/BEGIN:VEVENT/g) || []).length, (ics.match(/END:VEVENT/g) || []).length)
  assert.match(ics, /DTSTART:20261214T193000/)
  assert.match(ics, /Examen DOP-C02/)
})

test('compléter tolère des données vides ou partielles', () => {
  const r = compléter({ cert: 'cka', dispo: [1, 2] }, AUJ)
  assert.equal(r.cert, 'cka'); assert.equal(r.dispo.length, 7)
  const p = planifier(r, AUJ)
  assert.ok(Object.keys(p.jours).length > 0)
})

test('date conseillée : plus courte pour Terraform que pour DOP-C02, et le plan y tient', async () => {
  const { dateConseillée } = await import('../../src/lib/certification.js')
  const dop = dateConseillée(réglagesParDéfaut(AUJ, 'aws-dop'), AUJ), tf = dateConseillée(réglagesParDéfaut(AUJ, 'terraform'), AUJ)
  assert.ok(tf < dop, `${tf} ${dop}`)
  assert.equal(planifier({ ...réglagesParDéfaut(AUJ), examen: dop }, AUJ).débordement.length, 0)
})
