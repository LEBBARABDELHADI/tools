import { useState, useMemo } from 'react'
import { grotesk } from '../../../lib/theme'
import { testerLogs, EXEMPLES_LOGS } from '../../../lib/logs'

export default function OutilLogs({ T, S, exemple }) {
  const [mode, setMode] = useState(exemple?.mode ?? 'grok')
  const [motif, setMotif] = useState(exemple?.motif ?? '')
  const [drapeaux, setDrapeaux] = useState('')
  const [logs, setLogs] = useState(exemple?.logs ?? '')
  const r = useMemo(() => testerLogs({ mode, motif, drapeaux, logs }), [mode, motif, drapeaux, logs])
  return (
    <>
      <div style={S.carte}>
        <div style={{ display: 'flex', gap: 6, marginBottom: 10, flexWrap: 'wrap' }}>
          {[['grok', 'Règles grok (Datadog)'], ['regex', 'Expression régulière']].map(([id, nom]) => <button key={id} onClick={() => setMode(id)} aria-pressed={mode === id} style={S.puce(mode === id)}>{nom}</button>)}
          <button onClick={() => { setLogs(EXEMPLES_LOGS.logs); setMotif(EXEMPLES_LOGS[mode]) }} style={S.puce(false)}>Exemple</button>
        </div>
        <p style={S.étiquette}>{mode === 'grok' ? 'Règles : une par ligne, « nom_regle motif »' : 'Expression régulière (groupes nommés : (?<nom>…))'}</p>
        <textarea value={motif} onChange={e => setMotif(e.target.value)} rows={mode === 'grok' ? 3 : 2} spellCheck={false} aria-label="Motif" style={{ ...S.champ, resize: 'vertical' }} />
        {mode === 'regex' && <input value={drapeaux} onChange={e => setDrapeaux(e.target.value)} placeholder="Drapeaux : i, m, s" aria-label="Drapeaux" style={{ ...S.champ, marginTop: 6, width: 180 }} />}
        {mode === 'grok' && <p style={{ fontSize: 12.5, color: T.textMuted, margin: '6px 0 0', lineHeight: 1.5 }}>Matchers : word, notSpace, data, integer, number, ip, hostname, uuid, quotedString, date("…"), regex("…")… Filtres : :keyvalue, :json, :lowercase. La règle doit couvrir toute la ligne, comme dans Datadog.</p>}
        <p style={{ ...S.étiquette, marginTop: 12 }}>Lignes de log</p>
        <textarea value={logs} onChange={e => setLogs(e.target.value)} rows={7} spellCheck={false} aria-label="Lignes de log" style={{ ...S.champ, resize: 'vertical' }} />
      </div>
      {r?.erreur && <div style={S.carte}><p style={{ margin: 0, color: T.danger, fontFamily: 'ui-monospace, Menlo, monospace', fontSize: 13.5 }}>❌ {r.erreur}</p></div>}
      {r && !r.erreur && (
        <>
          <div style={S.carte}>
            <p style={{ margin: '0 0 6px', fontFamily: grotesk, fontWeight: 800, color: r.reconnues === r.total ? '#2e9e6b' : '#c98a00' }}>{r.reconnues}/{r.total} lignes reconnues</p>
            <div style={{ height: 8, borderRadius: 4, background: T.surface2, overflow: 'hidden' }}><div style={{ height: '100%', width: `${(r.reconnues / r.total) * 100}%`, background: '#2e9e6b' }} /></div>
            {r.tops.length > 0 && <div style={{ marginTop: 10, display: 'flex', flexDirection: 'column', gap: 4 }}>{r.tops.map(t => <div key={t.champ} style={{ fontSize: 13.5 }}><code style={{ color: T.accent, fontWeight: 700 }}>{t.champ}</code> : {t.valeurs.map(([v, n]) => `${v} (${n})`).join(' · ')}</div>)}</div>}
          </div>
          {r.résultats.map((x, i) => (
            <div key={i} style={{ ...S.carte, borderLeft: `4px solid ${x.ok ? '#2e9e6b' : T.danger}` }}>
              <code style={{ display: 'block', fontSize: 13, wordBreak: 'break-all', color: T.textMuted, marginBottom: x.ok ? 6 : 0 }}>{x.ok ? '✓' : '✗ non reconnue :'} {x.ligne}</code>
              {x.ok && <pre style={{ margin: 0, fontSize: 12.5, lineHeight: 1.5, whiteSpace: 'pre-wrap', wordBreak: 'break-all', fontFamily: 'ui-monospace, Menlo, monospace' }}>{JSON.stringify(x.champs, null, 2)}</pre>}
            </div>
          ))}
        </>
      )}
    </>
  )
}
