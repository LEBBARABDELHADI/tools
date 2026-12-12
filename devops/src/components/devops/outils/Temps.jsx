import { useState } from 'react'
import { analyserHorodatage } from '../../../lib/outilsDevops'
import { Ligne } from './commun'

export default function OutilTemps({ T, S, exemple }) {
  const [texte, setTexte] = useState(() => exemple?.texte ?? String(Math.floor(Date.now() / 1000)))
  const r = analyserHorodatage(texte)
  return (
    <div style={S.carte}>
      <p style={S.étiquette}>Epoch (secondes ou millisecondes) ou date</p>
      <div style={{ display: 'flex', gap: 8 }}>
        <input value={texte} onChange={e => setTexte(e.target.value)} aria-label="Horodatage" style={S.champ} />
        <button onClick={() => setTexte(String(Math.floor(Date.now() / 1000)))} style={S.puce(false)}>Maintenant</button>
      </div>
      {r?.erreur && <p style={{ color: T.danger }}>{r.erreur}</p>}
      {r && !r.erreur && <div style={{ marginTop: 8 }}>
        <Ligne T={T} nom="ISO 8601 (UTC)" valeur={r.iso} />
        <Ligne T={T} nom="Heure locale" valeur={r.local} />
        <Ligne T={T} nom="Epoch secondes" valeur={r.secondes} />
        <Ligne T={T} nom="Epoch millisecondes" valeur={r.millisecondes} />
        <Ligne T={T} nom="Par rapport à maintenant" valeur={r.relatif} copier={false} />
      </div>}
    </div>
  )
}
