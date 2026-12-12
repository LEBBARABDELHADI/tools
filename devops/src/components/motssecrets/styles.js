import { grotesk, serif } from '../../lib/theme'

// Styles communs aux écrans de « Mots secrets »
export const bouton = (T, primaire = true, extra = null) => ({
  minHeight: 52, padding: '0 18px', borderRadius: 14, fontWeight: 800, fontSize: 16, cursor: 'pointer', fontFamily: grotesk, boxSizing: 'border-box',
  border: primaire ? 'none' : `1.5px solid ${T.border}`, background: primaire ? T.accent : T.surface, color: primaire ? T.accentText : T.text, ...extra,
})
export const bloc = T => ({ background: T.surface, border: `1px solid ${T.border}`, borderRadius: 14, padding: '10px 12px', boxSizing: 'border-box' })
export const panneau = T => ({ background: T.surface, border: `1px solid ${T.border}`, borderRadius: 18, padding: 16, display: 'grid', gap: 14, boxSizing: 'border-box' })
export const page = T => ({ background: T.bg, minHeight: '100dvh', color: T.text, padding: 'max(18px, env(safe-area-inset-top)) 16px 70px', boxSizing: 'border-box' })
export const titrePage = { fontFamily: serif, fontStyle: 'italic', fontWeight: 500, fontSize: 'clamp(28px, 6vw, 36px)', margin: 0, lineHeight: 1.1 }
