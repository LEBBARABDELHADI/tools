import { useState } from 'react'
import { chmodDepuisOctal, chmodDepuisSymbolique, chmodOctal, chmodSymbolique } from '../../../lib/outilsDevops'
import { Ligne } from './commun'

export default function OutilChmod({ T, S, exemple }) {
  const [droits, setDroits] = useState(() => chmodDepuisOctal(exemple?.saisie ?? '750'))
  const [saisie, setSaisie] = useState(exemple?.saisie ?? '750')
  const appliquer = v => { setSaisie(v); const d = chmodDepuisOctal(v) || chmodDepuisSymbolique(v); if (d) setDroits(d) }
  const basculer = (i, j) => { const d = droits.map(r => [...r]); d[i][j] = !d[i][j]; setDroits(d); setSaisie(chmodOctal(d)) }
  return (
    <div style={S.carte}>
      <p style={S.étiquette}>Octal (755) ou symbolique (rwxr-xr-x)</p>
      <input value={saisie} onChange={e => appliquer(e.target.value)} aria-label="Droits" style={S.champ} />
      <table style={{ width: '100%', borderCollapse: 'collapse', margin: '12px 0', textAlign: 'center' }}>
        <thead><tr><th />{['Lecture (r)', 'Écriture (w)', 'Exécution (x)'].map(h => <th key={h} style={{ fontSize: 12.5, color: T.textMuted, padding: 4 }}>{h}</th>)}</tr></thead>
        <tbody>{['Propriétaire', 'Groupe', 'Autres'].map((qui, i) => (
          <tr key={qui}><td style={{ textAlign: 'left', fontSize: 14, padding: 6 }}>{qui}</td>{[0, 1, 2].map(j => <td key={j}><input type="checkbox" checked={droits[i][j]} onChange={() => basculer(i, j)} aria-label={`${qui} ${'rwx'[j]}`} style={{ width: 24, height: 24, accentColor: T.accent }} /></td>)}</tr>
        ))}</tbody>
      </table>
      <Ligne T={T} nom="Octal" valeur={chmodOctal(droits)} />
      <Ligne T={T} nom="Symbolique" valeur={chmodSymbolique(droits)} />
      <Ligne T={T} nom="Commande" valeur={`chmod ${chmodOctal(droits)} <fichier>`} />
    </div>
  )
}
