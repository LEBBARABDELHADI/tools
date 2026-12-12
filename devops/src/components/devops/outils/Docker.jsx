import { useState, useMemo } from 'react'
import { grotesk } from '../../../lib/theme'
import { analyserDockerfile } from '../../../lib/dockerfile'
import { Alertes, Bilan } from './commun'

const DOCKER_À_REVOIR = `FROM node
ENV API_KEY=abc123
WORKDIR /app
COPY . .
RUN apt-get update
RUN apt-get install -y curl git
RUN npm install && npm run build
CMD node dist/server.js`
const DOCKER_BON = `FROM node:20-alpine AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM node:20-alpine
RUN addgroup -S app && adduser -S app -G app
WORKDIR /app
COPY --from=build --chown=app:app /app/dist ./dist
USER app
EXPOSE 3000
HEALTHCHECK CMD wget -qO- http://localhost:3000/health || exit 1
CMD ["node", "dist/server.js"]`

export default function OutilDocker({ T, S, exemple }) {
  const [texte, setTexte] = useState(exemple?.texte ?? '')
  const r = useMemo(() => analyserDockerfile(texte), [texte])
  return (
    <>
      <div style={S.carte}>
        <p style={S.étiquette}>Colle ton Dockerfile</p>
        <textarea value={texte} onChange={e => setTexte(e.target.value)} rows={10} spellCheck={false} aria-label="Dockerfile" style={{ ...S.champ, resize: 'vertical' }} />
        <div style={{ display: 'flex', gap: 8, marginTop: 8, flexWrap: 'wrap' }}>
          <button onClick={() => setTexte(DOCKER_À_REVOIR)} style={S.puce(false)}>Exemple à corriger</button>
          <button onClick={() => setTexte(DOCKER_BON)} style={S.puce(false)}>Exemple propre</button>
          {texte && <button onClick={() => setTexte('')} style={S.puce(false)}>Effacer</button>}
        </div>
      </div>
      {r && (
        <>
          <div style={S.carte}>
            <div style={{ display: 'flex', gap: 8, alignItems: 'baseline', flexWrap: 'wrap', marginBottom: 8 }}>
              <strong style={{ fontFamily: grotesk, fontSize: 17 }}>🐳 {r.stats.étapes > 1 ? `Build multi-étapes (${r.stats.étapes})` : '1 étape'}</strong><Bilan T={T} alertes={r.alertes} />
            </div>
            {r.étapes.length > 0 && <p style={{ margin: '0 0 10px', fontSize: 14, color: T.textMuted }}>{r.étapes.map((e, i) => `${i + 1}. ${e.image}${e.nom ? ` (« ${e.nom} »)` : ''}`).join(' → ')}{r.étapes.length > 1 ? ' : seule la dernière étape forme l\'image finale.' : ''}</p>}
            <Alertes T={T} alertes={r.alertes} avecLigne />
          </div>
          <div style={S.carte}>
            <p style={S.étiquette}>Instruction par instruction</p>
            {r.instructions.map((x, i) => (
              <div key={i} style={{ padding: '7px 0', borderBottom: `1px dashed ${T.border}` }}>
                <div style={{ display: 'flex', gap: 8, alignItems: 'baseline' }}>
                  <span style={{ fontSize: 12, color: T.textMuted, minWidth: 28, fontFamily: 'ui-monospace, Menlo, monospace' }}>L{x.ligne}</span>
                  <code style={{ wordBreak: 'break-all', fontSize: 13.5 }}><strong style={{ color: T.accent }}>{x.instruction}</strong> {x.arguments}</code>
                </div>
                {x.explication && <div style={{ fontSize: 13, color: T.textMuted, marginLeft: 36, lineHeight: 1.4 }}>{x.explication}</div>}
              </div>
            ))}
          </div>
        </>
      )}
    </>
  )
}
