import { analyserDig, durée, STATUTS, DRAPEAUX, TYPES } from '../../../lib/dns'
import { EXEMPLE_DIG, EXEMPLE_DIG_NX, EXEMPLE_DIG_MAIL } from '../../../lib/dnsExemple'
import { useState, useMemo } from 'react'
import { grotesk } from '../../../lib/theme'
import { NIVEAUX } from './styles'

// Analyseur DNS : sortie de dig expliquée (en-tête, chaîne CNAME, enregistrements, alertes)
const COULEUR_TYPE = { A: '#2e9e6b', AAAA: '#2e9e6b', CNAME: '#3b6fd8', MX: '#b05cd6', TXT: '#c98a00', NS: '#d36b2e', SOA: '#d36b2e', PTR: '#2a9bb0', SRV: '#2a9bb0', CAA: '#d33' }
export default function OutilDns({ T, S, exemple }) {
  const [texte, setTexte] = useState(exemple?.texte ?? '')
  const r = useMemo(() => (texte.trim() ? analyserDig(texte) : null), [texte])
  const vide = r && !r.statut && !Object.values(r.sections).flat().length && !r.court.length
  const ligne = (x, k) => (
    <div key={k} style={{ padding: '8px 0', borderBottom: `1px dashed ${T.border}` }}>
      <div style={{ display: 'flex', gap: 8, alignItems: 'baseline', flexWrap: 'wrap', fontFamily: 'ui-monospace, Menlo, monospace', fontSize: 13 }}>
        <span style={{ padding: '1px 7px', borderRadius: 6, background: (COULEUR_TYPE[x.type] || '#888') + '26', color: COULEUR_TYPE[x.type] || T.text, fontWeight: 800 }}>{x.type}</span>
        <span>{x.nom}</span><span style={{ color: T.textMuted }}>→</span><span style={{ wordBreak: 'break-all' }}>{x.données}</span>
        <span style={{ marginLeft: 'auto', color: T.textMuted, fontFamily: grotesk, fontSize: 12.5 }} title={`TTL ${x.ttl} s`}>⏱ {durée(x.ttl)}</span>
      </div>
      <div style={{ fontSize: 14, marginTop: 3, lineHeight: 1.45 }}>{x.explication}</div>
    </div>
  )
  return (
    <>
      <div style={S.carte}>
        <p style={S.étiquette}>Colle la sortie de dig (complète, +short ou +noall +answer)</p>
        <textarea value={texte} onChange={e => setTexte(e.target.value)} rows={10} spellCheck={false} aria-label="Sortie de dig" style={{ ...S.champ, resize: 'vertical', fontFamily: 'ui-monospace, Menlo, monospace', fontSize: 13 }} />
        <div style={{ display: 'flex', gap: 8, marginTop: 8, flexWrap: 'wrap' }}>
          <button onClick={() => setTexte(EXEMPLE_DIG)} style={S.puce(false)}>Exemple : site derrière un CDN</button>
          <button onClick={() => setTexte(EXEMPLE_DIG_NX)} style={S.puce(false)}>Exemple : NXDOMAIN</button>
          <button onClick={() => setTexte(EXEMPLE_DIG_MAIL)} style={S.puce(false)}>Exemple : e-mails (MX, SPF, DMARC)</button>
          {texte && <button onClick={() => setTexte('')} style={S.puce(false)}>Effacer</button>}
        </div>
        <p style={{ margin: '8px 0 0', fontSize: 12.5, color: T.textMuted }}>Astuces : dig nom TYPE (A, AAAA, MX, TXT, NS…) · dig @8.8.8.8 nom pour interroger un autre serveur · dig +trace nom pour suivre la délégation depuis la racine · dig -x IP pour la résolution inverse.</p>
      </div>
      {vide && <div style={S.carte}><p style={{ margin: 0, color: T.danger }}>Aucun élément de dig reconnu : colle la sortie complète de la commande.</p></div>}
      {r && !vide && (
        <div style={S.carte} data-dns>
          {r.statut && <div style={{ display: 'flex', alignItems: 'baseline', gap: 10, flexWrap: 'wrap' }}><strong style={{ fontFamily: grotesk, fontSize: 18, color: r.statut === 'NOERROR' ? '#2e9e6b' : T.danger }}>{r.statut === 'NOERROR' ? '✅' : '⛔'} {r.statut}</strong><span style={{ fontSize: 14 }}>{STATUTS[r.statut] || ''}</span></div>}
          {r.question && <p style={{ margin: '6px 0 0', fontSize: 14 }}>Question : quel est l'enregistrement <strong>{r.question.type}</strong> de <code>{r.question.nom}</code> ? {TYPES[r.question.type] && <span style={{ color: T.textMuted }}>({TYPES[r.question.type]})</span>}</p>}
          {r.format !== 'complet' && <p style={{ margin: '6px 0 0', fontSize: 13.5, color: T.textMuted }}>Format {r.format} : pas d'en-tête (statut, drapeaux, serveur). Lance dig sans +short pour un diagnostic complet.</p>}
          {(r.drapeaux.length > 0 || r.serveur) && (
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', margin: '10px 0 0' }}>
              {r.drapeaux.map(d => <span key={d} title={DRAPEAUX[d]} style={{ fontSize: 12.5, padding: '3px 8px', borderRadius: 999, background: T.bg, border: `1px solid ${T.border}` }}><code>{d}</code> {DRAPEAUX[d] || ''}</span>)}
            </div>
          )}
          {(r.serveur || r.temps !== null) && <p style={{ margin: '8px 0 0', fontSize: 13.5, color: T.textMuted }}>{r.serveur && <>Serveur interrogé : <code>{r.serveur}</code> · </>}{r.temps !== null && <>temps de réponse : {r.temps} ms</>}{r.taille && <> · {r.taille} octets</>}</p>}
          {r.chaîne && (
            <div style={{ marginTop: 12, padding: 10, borderRadius: 10, background: T.bg }} data-chaine>
              <p style={{ ...S.étiquette, margin: '0 0 6px' }}>Chemin de résolution</p>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center', fontFamily: 'ui-monospace, Menlo, monospace', fontSize: 13 }}>
                {r.chaîne.étapes.map((e, k) => <span key={k} style={{ display: 'flex', gap: 6, alignItems: 'center' }}>{k > 0 && <span style={{ color: '#3b6fd8' }}>→ CNAME →</span>}<code>{e}</code></span>)}
                {r.chaîne.finales.length > 0 && <><span style={{ color: '#2e9e6b' }}>→ A/AAAA →</span>{r.chaîne.finales.map(f => <code key={f} style={{ color: '#2e9e6b', fontWeight: 700 }}>{f}</code>)}</>}
              </div>
            </div>
          )}
          {r.alertes.length > 0 && (
            <ul style={{ listStyle: 'none', margin: '12px 0 0', padding: 0, display: 'flex', flexDirection: 'column', gap: 6 }}>
              {[...r.alertes].sort((a, b) => ['erreur', 'alerte', 'info'].indexOf(a.niveau) - ['erreur', 'alerte', 'info'].indexOf(b.niveau)).map((a, k) => <li key={k} style={{ display: 'flex', gap: 8, padding: '8px 10px', borderRadius: 10, background: T.bg, borderLeft: `4px solid ${NIVEAUX[a.niveau][1]}`, fontSize: 14, lineHeight: 1.45 }}><span>{NIVEAUX[a.niveau][0]}</span><span>{a.texte}</span></li>)}
            </ul>
          )}
          {['ANSWER', 'AUTHORITY', 'ADDITIONAL'].filter(k => r.sections[k].length).map(k => (
            <div key={k} style={{ marginTop: 14 }}>
              <p style={{ ...S.étiquette, margin: 0 }}>{{ ANSWER: 'Réponse (ANSWER)', AUTHORITY: 'Autorité (AUTHORITY) : qui gère la zone', ADDITIONAL: 'Informations supplémentaires (ADDITIONAL)' }[k]}</p>
              {r.sections[k].map(ligne)}
            </div>
          ))}
          {r.format === 'court' && (
            <div style={{ marginTop: 12 }}>
              <p style={{ ...S.étiquette, margin: 0 }}>Valeurs (+short)</p>
              {r.courtExpliqué.map((c, k) => <div key={k} style={{ padding: '6px 0', borderBottom: `1px dashed ${T.border}`, fontSize: 14 }}><code>{c.valeur}</code> : {c.sens}</div>)}
            </div>
          )}
        </div>
      )}
    </>
  )
}
