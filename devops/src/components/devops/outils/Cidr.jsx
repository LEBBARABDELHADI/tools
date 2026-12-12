import { useState } from 'react'
import { grotesk } from '../../../lib/theme'
import { analyserCidr, découperCidr } from '../../../lib/outilsDevops'
import { Ligne } from './commun'

export default function OutilCidr({ T, S, exemple }) {
  const [cidr, setCidr] = useState(exemple?.cidr ?? '10.0.0.0/24')
  const [découpe, setDécoupe] = useState(exemple?.découpe ?? 26)
  const a = analyserCidr(cidr)
  const d = !a.erreur ? découperCidr(cidr, découpe) : null
  return (
    <div style={S.carte}>
      <p style={S.étiquette}>Adresse / préfixe</p>
      <input value={cidr} onChange={e => setCidr(e.target.value)} aria-label="Bloc CIDR" style={S.champ} placeholder="10.0.0.0/24" />
      {a.erreur ? <p style={{ color: T.danger }}>{a.erreur}</p> : (
        <div style={{ marginTop: 10 }}>
          {!a.aligné && <p style={{ fontSize: 13, color: '#b07400', margin: '0 0 6px' }}>⚠️ L'adresse n'est pas le début du bloc : le réseau est {a.réseau}/{a.préfixe}.</p>}
          <Ligne T={T} nom="Réseau" valeur={`${a.réseau}/${a.préfixe}`} />
          <Ligne T={T} nom="Masque" valeur={a.masque} />
          <Ligne T={T} nom="Masque inverse (joker)" valeur={a.joker} />
          <Ligne T={T} nom="Plage" valeur={`${a.réseau} → ${a.diffusion}`} />
          <Ligne T={T} nom="Adresses au total" valeur={a.taille.toLocaleString('fr-FR')} copier={false} />
          <Ligne T={T} nom="Utilisables (réseau classique)" valeur={`${a.utilisables.toLocaleString('fr-FR')} (${a.premièreUtilisable} → ${a.dernièreUtilisable})`} copier={false} />
          <Ligne T={T} nom="Plage privée (RFC 1918)" valeur={a.privée ? 'oui' : 'non'} copier={false} />
          {a.aws && (
            <div style={{ marginTop: 12, padding: 12, borderRadius: 10, background: '#ff99001a' }}>
              <p style={{ margin: '0 0 6px', fontFamily: grotesk, fontWeight: 800 }}>☁️ Dans un sous-réseau AWS : {a.aws.utilisables.toLocaleString('fr-FR')} adresses utilisables</p>
              <p style={{ margin: '0 0 6px', fontSize: 13.5 }}>Première : <code>{a.aws.premièreUtilisable}</code> · dernière : <code>{a.aws.dernièreUtilisable}</code></p>
              <ul style={{ margin: 0, paddingLeft: 18, fontSize: 13.5, lineHeight: 1.6 }}>{a.aws.réservées.map(([ip, r]) => <li key={ip}><code>{ip}</code> : {r}</li>)}</ul>
              <p style={{ margin: '6px 0 0', fontSize: 12.5, color: a.aws.valideVpc ? T.textMuted : T.danger }}>{a.aws.valideVpc ? 'Taille acceptée pour un VPC ou un sous-réseau (/16 à /28).' : 'AWS accepte des blocs de /16 à /28 pour les VPC et sous-réseaux.'}</p>
            </div>
          )}
          <p style={{ ...S.étiquette, marginTop: 14 }}>Découper en sous-réseaux</p>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
            <span>/</span><input type="number" min={a.préfixe} max={32} value={découpe} onChange={e => setDécoupe(Number(e.target.value))} aria-label="Préfixe des sous-réseaux" style={{ ...S.champ, width: 90 }} />
            {d && !d.erreur && <span style={{ fontSize: 13.5, color: T.textMuted }}>{d.total.toLocaleString('fr-FR')} sous-réseaux de {(2 ** (32 - découpe)).toLocaleString('fr-FR')} adresses</span>}
          </div>
          {d?.erreur ? <p style={{ color: T.danger, fontSize: 13.5 }}>{d.erreur}</p> : <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>{d?.sousRéseaux.map(x => <code key={x} style={{ padding: '4px 8px', borderRadius: 6, background: T.bg, border: `1px solid ${T.border}`, fontSize: 13 }}>{x}</code>)}{d?.total > d?.sousRéseaux.length && <span style={{ fontSize: 13, color: T.textMuted }}>… (64 premiers)</span>}</div>}
        </div>
      )}
    </div>
  )
}
