import { useState } from 'react'
import BlocCode from '../../BlocCode'
import { base64Encoder, base64Décoder } from '../../../lib/outilsDevops'

export default function OutilBase64({ T, S, exemple }) {
  const [texte, setTexte] = useState(exemple?.texte ?? '')
  const [url, setUrl] = useState(false)
  let encodé, décodé = '', erreur = ''
  try { encodé = base64Encoder(texte, url) } catch { encodé = '' }
  try { décodé = texte.trim() ? base64Décoder(texte) : '' } catch { erreur = 'Ce texte n\'est pas du Base64 valide' }
  return (
    <div style={S.carte}>
      <p style={S.étiquette}>Texte ou Base64</p>
      <textarea value={texte} onChange={e => setTexte(e.target.value)} rows={4} aria-label="Texte à encoder ou décoder" style={{ ...S.champ, resize: 'vertical' }} />
      <label style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 14, margin: '8px 0' }}><input type="checkbox" checked={url} onChange={e => setUrl(e.target.checked)} /> Variante URL (sans + / =)</label>
      {texte && <>
        <p style={S.étiquette}>Encodé en Base64</p><BlocCode code={encodé} langage="base64" numéros={false} />
        <p style={{ ...S.étiquette, marginTop: 10 }}>Décodé</p>{erreur ? <p style={{ color: T.textMuted, fontSize: 13.5 }}>{erreur}</p> : <BlocCode code={décodé} langage="texte" numéros={false} />}
      </>}
      <p style={{ fontSize: 12.5, color: T.textMuted, margin: '8px 0 0' }}>Tout se calcule dans ton navigateur : rien n'est envoyé.</p>
    </div>
  )
}
