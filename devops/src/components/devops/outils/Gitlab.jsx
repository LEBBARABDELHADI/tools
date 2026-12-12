import { useState, useMemo } from 'react'
import yaml from 'js-yaml'
import { grotesk } from '../../../lib/theme'
import { analyserGitlabCi, MOTS_CLÉS } from '../../../lib/gitlabCi'
import { Alertes, Bilan } from './commun'

const EXEMPLE_GITLAB = `stages: [build, test, deploy]

default:
  interruptible: true

workflow:
  rules:
    - if: $CI_PIPELINE_SOURCE == "merge_request_event"
    - if: $CI_COMMIT_BRANCH == $CI_DEFAULT_BRANCH

.node:
  image: node:20-alpine
  cache:
    key: { files: [package-lock.json] }
    paths: [node_modules/]

build:
  extends: .node
  stage: build
  script: [npm ci, npm run build]
  artifacts: { paths: [dist/], expire_in: 1 week }

lint:
  extends: .node
  stage: test
  needs: [build]
  script: [npm run lint]

test:
  extends: .node
  stage: test
  needs: [build]
  script: [npm test]

deploy_production:
  stage: deploy
  image: amazon/aws-cli:2.15.0
  needs: [lint, test]
  script: [aws s3 sync dist/ s3://$BUCKET]
  environment: { name: production, url: https://exemple.fr }
  resource_group: production
  rules:
    - if: $CI_COMMIT_BRANCH == $CI_DEFAULT_BRANCH
      when: manual`

export default function OutilGitlab({ T, S, exemple }) {
  const [texte, setTexte] = useState(exemple?.texte ?? '')
  const r = useMemo(() => {
    if (!texte.trim()) return null
    try { return analyserGitlabCi(yaml.load(texte)) } catch (e) { return { erreur: `YAML invalide : ${e.message.split('\n')[0]}` } }
  }, [texte])
  const clés = r?.jobs ? [...new Set(r.jobs.flatMap(j => j.clés))].filter(k => MOTS_CLÉS[k]) : []
  return (
    <>
      <div style={S.carte}>
        <p style={S.étiquette}>Colle ton .gitlab-ci.yml</p>
        <textarea value={texte} onChange={e => setTexte(e.target.value)} rows={10} spellCheck={false} aria-label="Fichier GitLab CI" style={{ ...S.champ, resize: 'vertical' }} />
        <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
          <button onClick={() => setTexte(EXEMPLE_GITLAB)} style={S.puce(false)}>Exemple</button>
          {texte && <button onClick={() => setTexte('')} style={S.puce(false)}>Effacer</button>}
        </div>
        {r?.erreur && <p style={{ color: T.danger, fontFamily: 'ui-monospace, Menlo, monospace', fontSize: 13.5 }}>❌ {r.erreur}</p>}
      </div>
      {r && !r.erreur && (
        <>
          <div style={S.carte}>
            <div style={{ display: 'flex', gap: 8, alignItems: 'baseline', flexWrap: 'wrap', marginBottom: 10 }}>
              <strong style={{ fontFamily: grotesk, fontSize: 17 }}>🦊 Pipeline : {r.jobs.length} job(s)</strong><Bilan T={T} alertes={r.alertes} />
            </div>
            <div style={{ display: 'flex', gap: 10, overflowX: 'auto', paddingBottom: 8 }} aria-label="Pipeline par étape">
              {r.stages.map(st => (
                <div key={st} style={{ flex: '0 0 190px', background: T.bg, borderRadius: 12, padding: 8 }}>
                  <p style={{ margin: '0 0 8px', fontFamily: grotesk, fontWeight: 800, fontSize: 13, color: r.déclarés.includes(st) || st.startsWith('.') ? T.textMuted : T.danger, textTransform: 'uppercase', letterSpacing: '.06em' }}>{st}</p>
                  {r.jobs.filter(j => j.étape === st).map(j => (
                    <div key={j.nom} style={{ background: T.surface, border: `1px solid ${T.border}`, borderRadius: 10, padding: '8px 10px', marginBottom: 6 }}>
                      <strong style={{ fontFamily: 'ui-monospace, Menlo, monospace', fontSize: 13.5, wordBreak: 'break-all' }}>{j.trigger ? '↗ ' : ''}{j.nom}</strong>
                      <div style={{ fontSize: 12, color: T.textMuted, marginTop: 3, lineHeight: 1.45 }}>
                        {j.image && <div>🐳 {j.image}</div>}
                        {j.needs.length > 0 && <div>⏩ après {j.needs.join(', ')}</div>}
                        {j.when !== 'on_success' && <div>{j.when === 'manual' ? '▶️ manuel' : `⚙️ ${j.when}`}</div>}
                        {j.environment && <div>🌍 {j.environment}</div>}
                        {j.extends.length > 0 && <div>🧬 {j.extends.join(', ')}</div>}
                        {j.allow_failure && <div>🟡 échec toléré</div>}
                      </div>
                    </div>
                  ))}
                </div>
              ))}
            </div>
            {r.modèles.length > 0 && <p style={{ fontSize: 13, color: T.textMuted, margin: '4px 0 10px' }}>Modèles cachés (non lancés) : {r.modèles.join(', ')}</p>}
            <Alertes T={T} alertes={r.alertes} />
          </div>
          {clés.length > 0 && (
            <div style={S.carte}>
              <p style={S.étiquette}>Mots-clés utilisés</p>
              {clés.map(k => <div key={k} style={{ padding: '6px 0', borderBottom: `1px dashed ${T.border}`, fontSize: 14 }}><code style={{ color: T.accent, fontWeight: 700 }}>{k}</code> <span style={{ color: T.textMuted }}>{MOTS_CLÉS[k]}</span></div>)}
            </div>
          )}
        </>
      )}
    </>
  )
}
