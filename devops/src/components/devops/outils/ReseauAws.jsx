import { useMemo, useRef, useState } from 'react'
import { grotesk } from '../../../lib/theme'
import CommandeColoree from '../CommandeColoree'
import { lireRéseau, analyserGroupes, peutJoindre, pointsDeTerminaison, résuméRéseau, portsTexte, sourceTexte } from '../../../lib/reseauAws'
import { EXEMPLE_RESEAU, QUESTIONS_EXEMPLE } from '../../../lib/reseauAwsExemple'

// 🛡️ Réseau AWS : groupes de sécurité, NACL, routes ; constats et simulation « A peut-il joindre B ? ».

const GRAVITÉ = { critique: ['🟥', '#d33'], élevée: ['🟧', '#e8590c'], moyenne: ['🟨', '#c98a00'], info: ['ℹ️', '#3b6fd8'] }
const STATUT = { ok: ['✅', '#2e9e6b'], bloqué: ['⛔', '#d33'], inconnu: ['❓', '#c98a00'], 'sans objet': ['➖', '#8a8a8a'] }
const COMMANDES = `# Remplace <vpc-id> (ou retire le filtre pour tout le compte)
aws ec2 describe-security-groups --filters Name=vpc-id,Values=<vpc-id> > sg.json
aws ec2 describe-network-interfaces --filters Name=vpc-id,Values=<vpc-id> > eni.json
aws ec2 describe-route-tables --filters Name=vpc-id,Values=<vpc-id> > routes.json
aws ec2 describe-network-acls --filters Name=vpc-id,Values=<vpc-id> > nacl.json
aws ec2 describe-instances --filters Name=vpc-id,Values=<vpc-id> > instances.json`
const PORTS_RAPIDES = [22, 80, 443, 3306, 5432, 6379, 8080]
const mono = 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace'

function Copier({ S, texte }) {
  const [ok, setOk] = useState(false)
  return <button onClick={() => { navigator.clipboard?.writeText(texte); setOk(true); setTimeout(() => setOk(false), 1200) }} style={{ ...S.puce(false), minHeight: 30, fontSize: 12 }}>{ok ? '✓ Copié' : '📋 Copier'}</button>
}

export default function OutilReseauAws({ T, S, exemple }) {
  const [texte, setTexte] = useState(exemple?.texte ?? '')
  const [source, setSource] = useState('')
  const [ipLibre, setIpLibre] = useState('203.0.113.9')
  const [cible, setCible] = useState('')
  const [port, setPort] = useState(5432)
  const [proto, setProto] = useState('tcp')
  const [voirAide, setVoirAide] = useState(false)
  const entrée = useRef(null), zoneSimu = useRef(null)

  const réseau = useMemo(() => (texte.trim() ? lireRéseau(texte) : null), [texte])
  const analyse = useMemo(() => (réseau?.groupes.size ? analyserGroupes(réseau) : null), [réseau])
  const points = useMemo(() => (réseau ? pointsDeTerminaison(réseau) : []), [réseau])
  const cibles = points.filter(p => p.eni)
  const src = source === 'ip' ? ipLibre.trim() : points.some(p => p.id === source) ? source : (cibles[0]?.id || 'internet')
  const cib = cibles.some(p => p.id === cible) ? cible : (cibles.find(p => p.id !== src)?.id || cibles[0]?.id || '')
  const simulation = réseau && cib ? peutJoindre(réseau, { source: src, cible: cib, port: +port || 0, proto }) : null   // calcul instantané

  const ouvrir = async fichiers => { const t = []; for (const f of fichiers) t.push(await f.text()); setTexte(x => (x.trim() ? `${x}\n${t.join('\n')}` : t.join('\n'))) }
  const poser = qn => { setSource(qn.source); setCible(qn.cible); setPort(qn.port); setProto(qn.proto); setTimeout(() => zoneSimu.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 30) }
  const étiquette = (t, droite) => <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 8 }}><p style={{ ...S.étiquette, margin: 0 }}>{t}</p>{droite}</div>
  const petit = { ...S.puce(false), minHeight: 32, fontSize: 12.5 }

  return (
    <>
      <div style={S.carte} onDragOver={e => e.preventDefault()} onDrop={e => { e.preventDefault(); ouvrir([...e.dataTransfer.files]) }}>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 10 }}>
          <button onClick={() => entrée.current?.click()} style={S.puce(true)}>📂 Ouvrir des fichiers .json</button>
          <button onClick={() => setTexte(EXEMPLE_RESEAU)} style={S.puce(false)}>Exemple : VPC complet</button>
          <button onClick={() => setVoirAide(v => !v)} style={S.puce(voirAide)}>⌨️ Commandes à lancer</button>
          {texte && <button onClick={() => setTexte('')} style={S.puce(false)}>✕ Vider</button>}
          <input ref={entrée} type="file" multiple accept=".json,application/json,.txt" onChange={e => { ouvrir([...e.target.files]); e.target.value = '' }} style={{ display: 'none' }} aria-label="Fichiers JSON AWS" />
        </div>
        {voirAide && <div style={{ marginBottom: 10 }}>
          <CommandeColoree code={COMMANDES} taille={12} />
          <div style={{ display: 'flex', gap: 6, alignItems: 'center', marginTop: 6 }}><Copier S={S} texte={COMMANDES} /><span style={{ fontSize: 12.5, color: T.textMuted }}>Puis ouvre les fichiers ici (plusieurs à la fois), ou colle leur contenu à la suite. Seul describe-security-groups est indispensable.</span></div>
        </div>}
        <textarea value={texte} onChange={e => setTexte(e.target.value)} rows={7} spellCheck={false} aria-label="Sorties JSON de l'AWS CLI"
          placeholder={'Colle ici la sortie JSON de aws ec2 describe-security-groups\n(et si tu veux : describe-network-interfaces, describe-route-tables, describe-network-acls, describe-instances, describe-subnets, à la suite).'}
          style={{ ...S.champ, resize: 'vertical', fontSize: 12.5 }} />
        <p style={{ fontSize: 12.5, color: T.textMuted, margin: '6px 0 0' }}>🔒 Analyse locale : aucun appel à AWS, aucune clé nécessaire.</p>
        {réseau?.reconnus.length > 0 && <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 8 }}>{réseau.reconnus.map(x => <span key={x} style={{ fontSize: 12, padding: '3px 8px', borderRadius: 999, background: T.bg, border: `1px solid ${T.border}` }}>✓ {x}</span>)}</div>}
        {réseau?.erreurs.map((e, k) => <p key={k} style={{ margin: '8px 0 0', color: T.danger, fontSize: 13.5 }}>❌ {e}</p>)}
      </div>

      {réseau && analyse && (
        <>
          <section style={{ ...S.carte, borderLeft: `4px solid ${analyse.constats.some(c => c.gravité === 'critique') ? '#d33' : '#2e9e6b'}` }} aria-label="Résumé réseau">
            {étiquette('🧠 Ce qu\'il faut retenir')}
            <ul style={{ margin: 0, paddingLeft: 18, lineHeight: 1.55, fontSize: 14.5 }}>{résuméRéseau(réseau, analyse).map((x, k) => <li key={k}>{x}</li>)}</ul>
          </section>

          {analyse.constats.length > 0 && (
            <section style={S.carte} aria-label="Constats">
              {étiquette(`🩺 Constats (${analyse.constats.length})`)}
              {analyse.constats.map((c, k) => (
                <div key={k} style={{ padding: '8px 10px', borderRadius: 10, background: T.bg, borderLeft: `4px solid ${GRAVITÉ[c.gravité][1]}`, marginBottom: 8 }}>
                  <div style={{ fontFamily: grotesk, fontWeight: 800, fontSize: 14.5 }}>{GRAVITÉ[c.gravité][0]} {c.titre} <span style={{ color: T.textMuted, fontWeight: 600 }}>· {réseau.groupes.get(c.groupe)?.nom} ({c.groupe})</span></div>
                  <p style={{ margin: '6px 0 0', fontSize: 13.5, lineHeight: 1.5 }}>{c.explication}</p>
                  {c.correction && <div style={{ marginTop: 6 }}><CommandeColoree code={c.correction} taille={12} /><div style={{ marginTop: 4 }}><Copier S={S} texte={c.correction} /></div></div>}
                </div>
              ))}
            </section>
          )}

          {réseau.interfaces.length > 0 && (
            <section ref={zoneSimu} style={{ ...S.carte, scrollMarginTop: 12 }} aria-label="Simulation de connexion">
              {étiquette('🔌 Est-ce que A peut joindre B ?')}
              <div style={{ display: 'grid', gap: 8 }}>
                <label style={{ fontSize: 13, color: T.textMuted }}>A (source)
                  <select value={source === 'ip' ? 'ip' : src} onChange={e => setSource(e.target.value)} style={{ ...S.champ, marginTop: 4, fontSize: 14 }}>
                    {points.map(p => <option key={p.id} value={p.id}>{p.nom}</option>)}
                    <option value="ip">✏️ Autre adresse IP…</option>
                  </select>
                </label>
                {source === 'ip' && <input value={ipLibre} onChange={e => setIpLibre(e.target.value)} placeholder="ex. 203.0.113.9 (ton IP de bureau)" aria-label="Adresse IP source" style={{ ...S.champ, fontSize: 14 }} />}
                <label style={{ fontSize: 13, color: T.textMuted }}>B (cible)
                  <select value={cib} onChange={e => setCible(e.target.value)} style={{ ...S.champ, marginTop: 4, fontSize: 14 }}>{cibles.map(p => <option key={p.id} value={p.id}>{p.nom}</option>)}</select>
                </label>
                <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
                  <select value={proto} onChange={e => setProto(e.target.value)} aria-label="Protocole" style={{ ...S.champ, width: 90, fontSize: 14 }}><option value="tcp">TCP</option><option value="udp">UDP</option><option value="icmp">ICMP</option></select>
                  {proto !== 'icmp' && <input type="number" min={0} max={65535} value={port} onChange={e => setPort(e.target.value)} aria-label="Port" style={{ ...S.champ, width: 100, fontSize: 14 }} />}
                  {proto !== 'icmp' && PORTS_RAPIDES.map(p => <button key={p} onClick={() => setPort(p)} style={{ ...petit, ...(+port === p ? { background: T.accent, color: T.accentText, borderColor: T.accent } : {}) }}>{p}</button>)}
                </div>
              </div>
              {texte === EXEMPLE_RESEAU && <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 10 }}>{QUESTIONS_EXEMPLE.map(qn => <button key={qn.titre} onClick={() => poser(qn)} style={{ ...petit, fontWeight: 600 }}>❔ {qn.titre}</button>)}</div>}
              {simulation && (
                <div style={{ marginTop: 12 }}>
                  <div style={{ padding: '10px 12px', borderRadius: 10, fontFamily: grotesk, fontWeight: 800, fontSize: 15, lineHeight: 1.4, background: `${{ autorisé: '#2e9e6b', bloqué: '#d33', probable: '#c98a00', inconnu: '#8a8a8a' }[simulation.verdict]}22`, color: { autorisé: '#2e9e6b', bloqué: '#d33', probable: '#b07400', inconnu: T.text }[simulation.verdict] }}>{simulation.message}</div>
                  <ol style={{ listStyle: 'none', padding: 0, margin: '8px 0 0' }}>
                    {simulation.étapes.map((e, k) => (
                      <li key={k} style={{ display: 'flex', gap: 8, padding: '8px 0', borderBottom: `1px dashed ${T.border}` }}>
                        <span style={{ fontSize: 16 }}>{STATUT[e.statut][0]}</span>
                        <div style={{ minWidth: 0 }}><div style={{ fontFamily: grotesk, fontWeight: 700, fontSize: 14, color: STATUT[e.statut][1] }}>{k + 1}. {e.titre}</div><div style={{ fontSize: 13.5, lineHeight: 1.5, wordBreak: 'break-word' }}>{e.détail}</div></div>
                      </li>
                    ))}
                  </ol>
                  <p style={{ fontSize: 12.5, color: T.textMuted, margin: '8px 0 0', lineHeight: 1.5 }}>Ordre suivi par un paquet : groupe de sécurité de sortie → table de routage → NACL de sortie → NACL d'entrée → groupe de sécurité d'entrée. Les groupes de sécurité gardent l'état de la connexion (la réponse repart seule), pas les NACL : il faut aussi autoriser le retour sur les ports éphémères. Pour une vérification en conditions réelles : VPC Reachability Analyzer.</p>
                </div>
              )}
            </section>
          )}

          <section style={S.carte} aria-label="Groupes de sécurité">
            {étiquette(`🧱 Groupes de sécurité (${réseau.groupes.size})`)}
            {[...réseau.groupes.values()].map(g => {
              const util = analyse.utilisation.get(g.id) || []
              return (
                <details key={g.id} style={{ padding: '8px 0', borderBottom: `1px dashed ${T.border}` }}>
                  <summary style={{ cursor: 'pointer', fontSize: 14 }}>
                    <strong style={{ fontFamily: grotesk }}>{g.nom}</strong> <code style={{ fontSize: 12, color: T.textMuted }}>{g.id}</code>
                    {' '}<span style={{ fontSize: 12.5, color: T.textMuted }}>· {g.entrées.length} entrée(s){analyse.sansDonnéesEni ? '' : util.length ? ` · ${util.length} ressource(s)` : ' · '}</span>
                    {!analyse.sansDonnéesEni && !util.length && g.nom !== 'default' && <span style={{ fontSize: 12, fontWeight: 800, color: '#c98a00' }}> inutilisé</span>}
                  </summary>
                  {g.description && <p style={{ margin: '6px 0', fontSize: 13, color: T.textMuted }}>{g.description}</p>}
                  {util.length > 0 && <p style={{ margin: '6px 0', fontSize: 13 }}>Utilisé par : {util.map(e => e.nom).join(', ')}</p>}
                  <p style={{ ...S.étiquette, margin: '8px 0 4px' }}>Entrées</p>
                  {g.entrées.length ? g.entrées.map((r, k) => <div key={k} style={{ fontSize: 13, padding: '3px 0', fontFamily: mono, color: r.source.valeur === '0.0.0.0/0' || r.source.valeur === '::/0' ? '#d33' : T.text }}>⬅ {portsTexte(r)} depuis {sourceTexte(r.source, réseau.groupes)}{r.source.description ? <span style={{ color: T.textMuted }}> « {r.source.description} »</span> : ''}</div>) : <div style={{ fontSize: 13, color: T.textMuted }}>Aucune : tout est refusé en entrée.</div>}
                  <p style={{ ...S.étiquette, margin: '8px 0 4px' }}>Sorties</p>
                  {g.sorties.length ? g.sorties.map((r, k) => <div key={k} style={{ fontSize: 13, padding: '3px 0', fontFamily: mono }}>➡ {portsTexte(r)} vers {sourceTexte(r.source, réseau.groupes)}</div>) : <div style={{ fontSize: 13, color: T.textMuted }}>Aucune sortie autorisée.</div>}
                </details>
              )
            })}
          </section>
        </>
      )}
    </>
  )
}
