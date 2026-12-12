import { useState } from 'react'
import { grotesk } from '../../lib/theme'

// Carte « Prise en main » affichée au-dessus de chaque outil DevOps : un exemple concret, les étapes et la lecture du résultat.
// Repliable ; l'état (ouvert / replié) est retenu sur l'appareil pour tous les outils.
const CLÉ = 'react-blocs-guides-devops'
const lireOuvert = () => { try { return localStorage.getItem(CLÉ) !== '0' } catch { return true } }

export default function GuideOutil({ id, guide: g, T, S, onCharger }) {
  const [ouvert, setOuvert] = useState(lireOuvert)
  if (!g) return null
  const basculer = () => { const v = !ouvert; setOuvert(v); try { localStorage.setItem(CLÉ, v ? '1' : '0') } catch { /* ignore */ } }
  const titre = { fontFamily: grotesk, fontWeight: 800, fontSize: 13, margin: '12px 0 6px', color: T.text }
  return (
    <section data-guide={id} aria-label="Prise en main : exemple guidé" style={{ ...S.carte, marginBottom: 12, borderLeft: `4px solid ${T.accent}` }}>
      <button type="button" onClick={basculer} aria-expanded={ouvert} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, width: '100%', background: 'none', border: 'none', padding: 0, color: T.text, cursor: 'pointer', textAlign: 'left', minHeight: 32 }}>
        <span style={{ fontFamily: grotesk, fontWeight: 800, fontSize: 15 }}>💡 Prise en main : exemple guidé</span>
        <span style={{ fontSize: 13, color: T.textMuted }}>{ouvert ? 'Masquer ▲' : 'Afficher ▼'}</span>
      </button>
      {ouvert && (
        <div style={{ fontSize: 14, lineHeight: 1.55 }}>
          <p style={{ margin: '10px 0 0' }}><strong>À quoi ça sert :</strong> {g.but}</p>
          <p style={{ margin: '6px 0 0' }}><strong>L'exemple :</strong> {g.cas}</p>
          {g.exemple && <pre style={{ margin: '8px 0 0', padding: 10, borderRadius: 8, background: T.bg, border: `1px solid ${T.border}`, fontSize: 12.5, lineHeight: 1.45, overflowX: 'auto', maxHeight: 220, whiteSpace: 'pre' }}><code>{g.exemple}</code></pre>}
          {g.valeurs && onCharger && (
            <button type="button" data-charger-exemple onClick={onCharger} style={{ ...S.puce(true), marginTop: 10, minHeight: 40 }}>▶ Charger l'exemple dans l'outil</button>
          )}
          <p style={titre}>Pas à pas</p>
          <ol style={{ margin: 0, paddingLeft: 20 }}>{g.étapes.map((e, i) => <li key={i} style={{ marginBottom: 3 }}>{e}</li>)}</ol>
          <p style={titre}>Comment lire le résultat</p>
          <ul style={{ margin: 0, paddingLeft: 20 }}>{g.lecture.map((e, i) => <li key={i} style={{ marginBottom: 3 }}>{e}</li>)}</ul>
          {g.astuce && <p style={{ margin: '10px 0 0', padding: '8px 10px', borderRadius: 8, background: T.bg, fontSize: 13.5 }}>✨ <strong>Astuce :</strong> {g.astuce}</p>}
        </div>
      )}
    </section>
  )
}
