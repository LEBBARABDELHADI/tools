import { useState, useMemo } from 'react'
import yaml from 'js-yaml'
import { analyserManifestes } from '../../../lib/k8sExplication'
import CartesK8s from './CartesK8s'

const EXEMPLE_K8S = `apiVersion: apps/v1
kind: Deployment
metadata:
  name: web
  namespace: prod
spec:
  replicas: 2
  selector:
    matchLabels:
      app: web
  template:
    metadata:
      labels:
        app: web
    spec:
      containers:
        - name: api
          image: registre.exemple.com/api:1.4.2
          ports:
            - containerPort: 8080
          resources:
            requests: { cpu: 100m, memory: 128Mi }
            limits: { memory: 256Mi }
          readinessProbe:
            httpGet: { path: /health, port: 8080 }
          livenessProbe:
            httpGet: { path: /health, port: 8080 }
            initialDelaySeconds: 10
---
apiVersion: v1
kind: Service
metadata:
  name: web
  namespace: prod
spec:
  selector:
    app: web
  ports:
    - port: 80
      targetPort: 8080
`

export default function OutilK8s({ T, S, exemple }) {
  const [texte, setTexte] = useState(exemple?.texte ?? '')
  const [détails, setDétails] = useState(true)
  const r = useMemo(() => {
    if (!texte.trim()) return null
    try { return { manifestes: analyserManifestes(yaml.loadAll(texte)) } } catch (e) { return { erreur: e.message.split('\n')[0] } }
  }, [texte])
  return (
    <>
      <div style={S.carte}>
        <p style={S.étiquette}>Colle un ou plusieurs manifestes (séparés par ---)</p>
        <textarea value={texte} onChange={e => setTexte(e.target.value)} rows={10} spellCheck={false} aria-label="Manifeste Kubernetes" style={{ ...S.champ, resize: 'vertical' }} />
        <div style={{ display: 'flex', gap: 8, marginTop: 8, flexWrap: 'wrap', alignItems: 'center' }}>
          <button onClick={() => setTexte(EXEMPLE_K8S)} style={S.puce(false)}>Exemple</button>
          {texte && <button onClick={() => setTexte('')} style={S.puce(false)}>Effacer</button>}
          <label style={{ display: 'flex', gap: 6, alignItems: 'center', fontSize: 14 }}><input type="checkbox" checked={détails} onChange={e => setDétails(e.target.checked)} /> Explication champ par champ</label>
        </div>
        {r?.erreur && <p style={{ color: T.danger, fontFamily: 'ui-monospace, Menlo, monospace', fontSize: 13.5 }}>❌ YAML invalide : {r.erreur}</p>}
      </div>
      <CartesK8s T={T} S={S} manifestes={r?.manifestes} détails={détails} />
    </>
  )
}
