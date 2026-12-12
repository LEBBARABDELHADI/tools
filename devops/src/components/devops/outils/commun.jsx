// Éléments partagés par les outils DevOps : ligne copiable, liste d'alertes et bilan.
import { useState } from 'react'
import { grotesk } from '../../../lib/theme'
import { NIVEAUX } from './styles'

export function Ligne({ T, nom, valeur, copier = true }) {
  const [ok, setOk] = useState(false)
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '7px 0', borderBottom: `1px solid ${T.border}` }}>
      <span style={{ flex: '0 0 42%', fontSize: 13.5, color: T.textMuted }}>{nom}</span>
      <code style={{ flex: 1, minWidth: 0, fontSize: 14, wordBreak: 'break-all', color: T.text }}>{valeur}</code>
      {copier && <button onClick={() => { navigator.clipboard?.writeText(String(valeur)); setOk(true); setTimeout(() => setOk(false), 1200) }} aria-label={`Copier ${nom}`} style={{ minWidth: 36, minHeight: 32, borderRadius: 8, border: `1px solid ${T.border}`, background: T.bg, color: ok ? '#2e9e6b' : T.text, cursor: 'pointer' }}>{ok ? '✓' : '📋'}</button>}
    </div>
  )
}

export function Alertes({ T, alertes, avecLigne }) {
  if (!alertes.length) return null
  return (
    <ul style={{ listStyle: 'none', margin: '0 0 10px', padding: 0, display: 'flex', flexDirection: 'column', gap: 6 }}>
      {alertes.map((a, k) => (
        <li key={k} style={{ display: 'flex', gap: 8, padding: '8px 10px', borderRadius: 10, background: T.bg, borderLeft: `4px solid ${NIVEAUX[a.niveau][1]}`, fontSize: 14, lineHeight: 1.45 }}>
          <span>{NIVEAUX[a.niveau][0]}</span>
          <span>{avecLigne && a.ligne ? <strong style={{ fontFamily: 'ui-monospace, Menlo, monospace', marginRight: 6 }}>L{a.ligne}</strong> : null}{a.job ? <strong style={{ fontFamily: 'ui-monospace, Menlo, monospace', marginRight: 6 }}>{a.job}</strong> : null}{a.texte}</span>
        </li>
      ))}
    </ul>
  )
}
export const Bilan = ({ T, alertes }) => {
  const n = k => alertes.filter(a => a.niveau === k).length
  return <span style={{ fontSize: 13.5, color: n('erreur') ? T.danger : n('alerte') ? '#c98a00' : '#2e9e6b', fontFamily: grotesk, fontWeight: 800 }}>{n('erreur') ? `${n('erreur')} erreur(s)` : ''}{n('erreur') && n('alerte') ? ' · ' : ''}{n('alerte') ? `${n('alerte')} point(s) à revoir` : ''}{!n('erreur') && !n('alerte') ? '✓ rien de bloquant' : ''}</span>
}
