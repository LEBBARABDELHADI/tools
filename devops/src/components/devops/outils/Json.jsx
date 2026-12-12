import { useState, useMemo } from 'react'
import yaml from 'js-yaml'
import BlocCode from '../../BlocCode'
import { grotesk } from '../../../lib/theme'

export default function OutilJson({ T, S, exemple }) {
  const [texte, setTexte] = useState(exemple?.texte ?? '')
  const r = useMemo(() => {
    const t = texte.trim()
    if (!t) return null
    try { return { format: 'JSON', objet: JSON.parse(t) } } catch (eJson) {
      // Commence comme du JSON : on le juge comme du JSON (YAML tolérerait les erreurs).
      if (t.startsWith('{') || t.startsWith('[')) return { erreur: `JSON invalide : ${eJson.message}` }
      try { const o = yaml.load(t); if (o === undefined || typeof o === 'string') throw new Error('Texte simple, ni JSON ni YAML structuré', { cause: eJson }); return { format: 'YAML', objet: o } } catch (eYaml) {
        return { erreur: t.startsWith('{') || t.startsWith('[') ? `JSON invalide : ${eJson.message}` : `YAML invalide : ${eYaml.message.split('\n')[0]}` }
      }
    }
  }, [texte])
  return (
    <div style={S.carte}>
      <p style={S.étiquette}>Colle du JSON ou du YAML</p>
      <textarea value={texte} onChange={e => setTexte(e.target.value)} rows={8} spellCheck={false} aria-label="JSON ou YAML" style={{ ...S.champ, resize: 'vertical' }} />
      {r?.erreur && <p style={{ color: T.danger, fontFamily: 'ui-monospace, Menlo, monospace', fontSize: 13.5 }}>❌ {r.erreur}</p>}
      {r && !r.erreur && <>
        <p style={{ fontFamily: grotesk, fontWeight: 800, color: '#2e9e6b', margin: '8px 0' }}>✅ {r.format} valide</p>
        <p style={S.étiquette}>JSON formaté</p><BlocCode code={JSON.stringify(r.objet, null, 2)} langage="json" numéros={false} />
        <p style={{ ...S.étiquette, marginTop: 10 }}>JSON sur une ligne</p><BlocCode code={JSON.stringify(r.objet)} langage="json" numéros={false} />
        <p style={{ ...S.étiquette, marginTop: 10 }}>YAML</p><BlocCode code={yaml.dump(r.objet, { lineWidth: 120 })} langage="yaml" numéros={false} />
      </>}
    </div>
  )
}
