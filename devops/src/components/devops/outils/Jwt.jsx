import { useState } from 'react'
import BlocCode from '../../BlocCode'
import { grotesk } from '../../../lib/theme'
import { décoderJwt } from '../../../lib/outilsDevops'
import { Ligne } from './commun'

export default function OutilJwt({ T, S, exemple }) {
  const [jeton, setJeton] = useState(exemple?.jeton ?? '')
  const r = jeton.trim() ? décoderJwt(jeton) : null
  return (
    <div style={S.carte}>
      <p style={S.étiquette}>Jeton JWT</p>
      <textarea value={jeton} onChange={e => setJeton(e.target.value)} rows={4} aria-label="Jeton JWT" placeholder="eyJhbGciOi…" style={{ ...S.champ, resize: 'vertical', wordBreak: 'break-all' }} />
      {r?.erreur && <p style={{ color: T.danger }}>{r.erreur}</p>}
      {r && !r.erreur && <>
        {r.expiré !== null && <p style={{ fontFamily: grotesk, fontWeight: 800, color: r.expiré ? T.danger : '#2e9e6b' }}>{r.expiré ? '⛔ Expiré' : '✅ Pas encore expiré'}</p>}
        {r.dates.map(([k, d]) => <Ligne key={k} T={T} nom={{ iat: 'Émis (iat)', nbf: 'Valide à partir de (nbf)', exp: 'Expire (exp)' }[k]} valeur={d.toLocaleString('fr-FR')} copier={false} />)}
        <p style={{ ...S.étiquette, marginTop: 10 }}>En-tête</p><BlocCode code={JSON.stringify(r.entête, null, 2)} langage="json" numéros={false} />
        <p style={{ ...S.étiquette, marginTop: 10 }}>Contenu (claims)</p><BlocCode code={JSON.stringify(r.contenu, null, 2)} langage="json" numéros={false} />
      </>}
      <p style={{ fontSize: 12.5, color: '#b07400', margin: '8px 0 0' }}>⚠️ Décodage seulement : la signature n'est pas vérifiée. Rien n'est envoyé, mais évite de coller des jetons de production encore valides.</p>
    </div>
  )
}
