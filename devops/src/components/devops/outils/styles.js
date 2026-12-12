// Styles et niveaux d'alerte partagés par les outils DevOps.
import { grotesk } from '../../../lib/theme'

export const NIVEAUX = { erreur: ['⛔', '#d33'], alerte: ['⚠️', '#c98a00'], info: ['ℹ️', '#3b6fd8'] }

export function useStyles(T) {
  return {
    carte: { background: T.surface, border: `1px solid ${T.border}`, borderRadius: 14, padding: 14, marginBottom: 12 },
    champ: { width: '100%', boxSizing: 'border-box', minHeight: 42, padding: '8px 12px', borderRadius: 10, border: `1px solid ${T.border}`, background: T.bg, color: T.text, fontSize: 15, fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace' },
    puce: actif => ({ minHeight: 38, padding: '0 12px', borderRadius: 19, border: `1px solid ${actif ? T.accent : T.border}`, background: actif ? T.accent : T.surface, color: actif ? T.accentText : T.text, fontFamily: grotesk, fontWeight: 700, fontSize: 13.5, cursor: 'pointer', whiteSpace: 'nowrap' }),
    étiquette: { fontFamily: grotesk, fontSize: 11, fontWeight: 800, letterSpacing: '.1em', textTransform: 'uppercase', color: T.textMuted, margin: '0 0 6px' },
  }
}
