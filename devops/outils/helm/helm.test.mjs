import test from 'node:test'
import assert from 'node:assert/strict'
import yaml from 'js-yaml'
import { rendreChart, découperFichiers, assemblerChart, lireTar } from '../../src/lib/helm.js'
import { EXEMPLE_CHART, EXEMPLE_VALUES, EXEMPLE_TEMPLATES } from '../../src/lib/helmExemple.js'
import { analyserManifestes } from '../../src/lib/k8sExplication.js'

const rendre = (tpl, values = '', extra = {}) => rendreChart({ chartYaml: 'name: app\nappVersion: "2.0"', valuesYaml: values, templates: `# fichier: templates/t.yaml\n${tpl}`, release: 'r1', ...extra })

test('chart d\'exemple : rendu complet, YAML valide, analysé comme des manifestes Kubernetes', () => {
  const r = rendreChart({ chartYaml: EXEMPLE_CHART, valuesYaml: EXEMPLE_VALUES, templates: EXEMPLE_TEMPLATES, release: 'demo' })
  assert.deepEqual(r.erreurs, [])
  assert.equal(r.documents.length, 3, 'Deployment, Service, Ingress (le helper n\'est pas rendu)')
  const docs = yaml.loadAll(r.texte).filter(Boolean)
  const [dep, svc, ing] = docs
  assert.equal(dep.metadata.name, 'demo-boutique')
  assert.equal(dep.spec.replicas, 2)
  assert.equal(dep.spec.template.spec.containers[0].image, 'nginx:1.27.0', 'tag vide → appVersion')
  assert.deepEqual(dep.spec.template.spec.containers[0].env, [{ name: 'LOG_LEVEL', value: 'info' }, { name: 'REGION', value: 'eu-west-3' }])
  assert.equal(dep.spec.template.spec.containers[0].resources, undefined, 'with sur {} : bloc absent')
  assert.equal(dep.metadata.labels['app.kubernetes.io/version'], '1.27.0')
  assert.equal(svc.spec.ports[0].targetPort, 'http'); assert.equal(ing.spec.rules[0].host, 'boutique.exemple.fr')
  assert.deepEqual(r.inutilisées, ['oubliee'])
  assert.match(r.texte, /# Source: boutique\/templates\/deployment.yaml/)
  const m = analyserManifestes(docs)
  assert.ok(m[0].alertes.some(a => /resources/.test(a.texte)), 'les vérifications Kubernetes s\'appliquent')
  // ingress désactivé par --set
  const r2 = rendreChart({ chartYaml: EXEMPLE_CHART, valuesYaml: EXEMPLE_VALUES, templates: EXEMPLE_TEMPLATES, surcharges: 'ingress.enabled=false\nimage.tag=1.28.1' })
  assert.equal(r2.documents.length, 2); assert.match(r2.texte, /nginx:1\.28\.1/)
})

test('langage des templates : conditions, boucles, variables, fonctions, espaces', () => {
  assert.equal(rendre('a: {{ .Values.x | default "d" | upper }}', 'x: ""').documents[0].texte, 'a: D\n')
  assert.equal(rendre('{{- if eq .Values.env "prod" }}p{{ else if .Values.b }}b{{ else }}autre{{ end }}', 'env: dev\nb: true').documents[0].texte, 'b\n')
  assert.equal(rendre('{{ range $i, $v := .Values.l }}{{ $i }}={{ $v }} {{ end }}', 'l: [a, b]').documents[0].texte, '0=a 1=b\n')
  assert.equal(rendre('{{ range .Values.l }}x{{ else }}vide{{ end }}', 'l: []').documents[0].texte, 'vide\n')
  assert.equal(rendre('{{ $n := .Release.Name }}{{ with .Values.o }}{{ .k }}-{{ $n }}-{{ $.Chart.Name }}{{ end }}', 'o: {k: v}').documents[0].texte, 'v-r1-app\n')
  assert.equal(rendre('a:\n  {{- toYaml .Values.o | nindent 2 }}', 'o: {b: 1, c: [x]}').documents[0].texte, 'a:\n  b: 1\n  c:\n    - x\n')
  assert.equal(rendre('{{ printf "%s:%d" "a" 3 }} {{ quote 5 }} {{ len .Values.l }} {{ b64enc "ab" }} {{ trunc 3 "abcdef" }}', 'l: [1, 2]').documents[0].texte, 'a:3 "5" 2 YWI= abc\n')
  assert.equal(rendre('{{/* commentaire */}}a{{- " b " -}} c').documents[0].texte, 'a b c\n')
  assert.equal(rendre('{{ and .Values.a .Values.b }} {{ or .Values.z "repli" }} {{ not .Values.a }}', 'a: 1\nb: 2').documents[0].texte, '2 repli false\n')
})

test('erreurs et avertissements utiles', () => {
  assert.match(rendre('{{ if .Values.a }}x').erreurs[0], /t\.yaml:1 .*if.*sans .*end/)
  assert.match(rendre('{{ include "absent" . }}').erreurs[0], /introuvable/)
  assert.match(rendre('{{ required "image.tag est obligatoire" .Values.image.tag }}', 'image: {}').erreurs[0], /image\.tag est obligatoire/)
  assert.match(rendre('{{ foo 1 }}').erreurs[0], /fonction « foo » inconnue/)
  const r = rendre('img: {{ .Values.image.tag }}', 'image: {}'); assert.equal(r.manquantes[0].réf, '.Values.image.tag'); assert.equal(r.documents[0].texte, 'img:\n')
  assert.match(rendreChart({ valuesYaml: 'a: [', templates: 'x' }).erreurs[0], /values\.yaml/)
})

test('fichiers : découpage par séparateurs, assemblage d\'un dossier, archive tar', () => {
  const f = découperFichiers('# fichier: templates/a.yaml\nA\n# Source: chart/templates/b.yaml\nB')
  assert.deepEqual(f.map(x => x.nom), ['templates/a.yaml', 'templates/b.yaml'])
  const c = assemblerChart([{ chemin: 'monchart/Chart.yaml', texte: 'name: x' }, { chemin: 'monchart/values.yaml', texte: 'a: 1' }, { chemin: 'monchart/templates/svc.yaml', texte: 'S' }, { chemin: 'monchart/templates/_helpers.tpl', texte: 'H' }, { chemin: 'monchart/templates/tests/t.yaml', texte: 'T' }, { chemin: 'monchart/charts/sub/Chart.yaml', texte: 'name: sub' }])
  assert.equal(c.chartYaml, 'name: x'); assert.equal(c.valuesYaml, 'a: 1'); assert.match(c.templates, /_helpers\.tpl\nH[\s\S]*svc\.yaml\nS/); assert.doesNotMatch(c.templates, /tests/)
  // tar minimal : un fichier « c/Chart.yaml »
  const enc = new TextEncoder(), contenu = enc.encode('name: t\n'), tête = new Uint8Array(512)
  tête.set(enc.encode('c/Chart.yaml')); tête.set(enc.encode(contenu.length.toString(8).padStart(11, '0') + '\0'), 124); tête[156] = 48
  const corps = new Uint8Array(512); corps.set(contenu)
  const tar = new Uint8Array(512 * 4); tar.set(tête); tar.set(corps, 512)
  assert.deepEqual(lireTar(tar), [{ chemin: 'c/Chart.yaml', texte: 'name: t\n' }])
})
