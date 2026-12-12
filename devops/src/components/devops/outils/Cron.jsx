import { useState } from 'react'
import { grotesk } from '../../../lib/theme'
import { analyserCron } from '../../../lib/outilsDevops'

export default function OutilCron({ T, S, exemple }) {
  const [expr, setExpr] = useState(exemple?.expr ?? '0 2 * * 1-5')
  const r = analyserCron(expr)
  return (
    <div style={S.carte}>
      <p style={S.étiquette}>Expression (Unix 5 champs ou AWS 6 champs)</p>
      <input value={expr} onChange={e => setExpr(e.target.value)} aria-label="Expression cron" style={S.champ} />
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, margin: '8px 0' }}>
        {['*/5 * * * *', '0 2 * * 1-5', '30 8 1 * *', 'cron(0 12 ? * MON-FRI *)', 'cron(0 0 L * ? *)'].map(x => <button key={x} onClick={() => setExpr(x)} style={{ ...S.puce(false), fontFamily: 'ui-monospace, Menlo, monospace', fontWeight: 400, fontSize: 12.5 }}>{x}</button>)}
      </div>
      {r.erreur ? <p style={{ color: T.danger }}>{r.erreur}</p> : (
        <>
          <p style={{ fontSize: 17, fontFamily: grotesk, fontWeight: 700, margin: '6px 0' }}>🗣️ {r.description}</p>
          <p style={{ fontSize: 12.5, color: T.textMuted, margin: '0 0 8px' }}>{r.aws ? 'Format AWS EventBridge. ' : 'Format Unix (crontab). '}{r.fuseau}</p>
          <p style={S.étiquette}>5 prochaines exécutions (heure de cet appareil)</p>
          <ol style={{ margin: 0, paddingLeft: 20, lineHeight: 1.7, fontSize: 14.5 }}>{r.prochaines.map(d => <li key={d.getTime()}>{d.toLocaleString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' })}</li>)}</ol>
        </>
      )}
      <p style={{ fontSize: 12.5, color: T.textMuted, margin: '10px 0 0', lineHeight: 1.5 }}>Champs : minute · heure · jour du mois · mois · jour de la semaine (· année pour AWS). Syntaxe : <code>*</code>, <code>*/n</code>, <code>a-b</code>, <code>a,b</code>, noms (MON, JAN), <code>?</code> et <code>L</code> pour AWS.</p>
    </div>
  )
}
