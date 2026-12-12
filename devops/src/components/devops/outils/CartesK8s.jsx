import { grotesk } from '../../../lib/theme'
import { NIVEAUX } from './styles'

// Cartes de résultats de l'analyse Kubernetes (outil YAML et outil Helm)
export default function CartesK8s({ T, S, manifestes, détails = true, sources = null }) {
  return (
    <>
      {manifestes?.map((m, i) => {
        const par = n => m.alertes.filter(a => a.niveau === n).length
        return (
          <div key={i} style={S.carte}>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, flexWrap: 'wrap' }}>
              <strong style={{ fontFamily: grotesk, fontSize: 17 }}>☸️ {m.nom}</strong>{sources?.[i] && <code style={{ fontSize: 12, color: T.textMuted }}>{sources[i]}</code>}
              <span style={{ fontSize: 13, color: par('erreur') ? T.danger : par('alerte') ? '#c98a00' : '#2e9e6b', fontFamily: grotesk, fontWeight: 700 }}>{par('erreur') ? `${par('erreur')} erreur(s)` : par('alerte') ? `${par('alerte')} point(s) à revoir` : '✓ rien de bloquant'}</span>
            </div>
            {m.description && <p style={{ margin: '4px 0 10px', fontSize: 14.5, color: T.textMuted }}>{m.description}</p>}
            {m.planning && !m.planning.erreur && <p style={{ margin: '0 0 10px', fontSize: 14.5 }}>⏰ <strong>{m.planning.description}</strong> · prochaine exécution : {m.planning.prochaines[0]?.toLocaleString('fr-FR')} (heure de cet appareil ; le cluster est souvent en UTC)</p>}
            {m.alertes.length > 0 && (
              <ul style={{ listStyle: 'none', margin: '0 0 10px', padding: 0, display: 'flex', flexDirection: 'column', gap: 6 }}>
                {[...m.alertes].sort((a, b) => ['erreur', 'alerte', 'info'].indexOf(a.niveau) - ['erreur', 'alerte', 'info'].indexOf(b.niveau)).map((a, k) => (
                  <li key={k} style={{ display: 'flex', gap: 8, padding: '8px 10px', borderRadius: 10, background: T.bg, borderLeft: `4px solid ${NIVEAUX[a.niveau][1]}`, fontSize: 14, lineHeight: 1.45 }}><span>{NIVEAUX[a.niveau][0]}</span><span>{a.texte}</span></li>
                ))}
              </ul>
            )}
            {détails && (
              <details open={i === 0}>
                <summary style={{ cursor: 'pointer', fontFamily: grotesk, fontWeight: 700, fontSize: 14, minHeight: 32 }}>Champ par champ ({m.lignes.filter(l => l.explication).length} expliqués)</summary>
                <div style={{ marginTop: 6, fontSize: 13.5 }}>
                  {m.lignes.map(l => (
                    <div key={l.chemin} style={{ paddingLeft: l.profondeur * 14, padding: `4px 0 4px ${l.profondeur * 14}px`, borderBottom: `1px dashed ${T.border}` }}>
                      <code style={{ color: T.accent, fontWeight: 700 }}>{l.clé}</code>{l.valeur !== null && l.valeur !== undefined && <code style={{ marginLeft: 6, wordBreak: 'break-all' }}>{String(l.valeur)}</code>}
                      {l.explication && <div style={{ color: T.textMuted, fontSize: 13, lineHeight: 1.4, marginTop: 2 }}>{l.explication}</div>}
                    </div>
                  ))}
                </div>
              </details>
            )}
          </div>
        )
      })}
    </>
  )
}
