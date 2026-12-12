import { heure } from '../../lib/analyseLogs'
import { grotesk } from '../../lib/theme'

// Sections propres aux logs AWS dans 🧠 Analyse de logs : ALB, VPC Flow Logs, CloudTrail, S3, CloudFront.
// voir(texte) filtre les lignes affichées sur ce texte (ou /expression/).

const ms = s => (s == null ? '—' : s < 1 ? `${Math.round(s * 1000)} ms` : `${(Math.round(s * 100) / 100).toLocaleString('fr-FR')} s`)
const n = x => (x ?? 0).toLocaleString('fr-FR')
const octets = o => (o > 1e9 ? `${(o / 1e9).toFixed(1)} Go` : o > 1e6 ? `${(o / 1e6).toFixed(1)} Mo` : o > 1e3 ? `${Math.round(o / 1e3)} Ko` : `${o} o`)
const échapper = s => s.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&')

function Carte({ S, titre, aria, bord, children }) {
  return <section style={{ ...S.carte, ...(bord ? { borderLeft: `4px solid ${bord}` } : {}) }} aria-label={aria}><p style={{ ...S.étiquette, margin: '0 0 8px' }}>{titre}</p>{children}</section>
}
function Tableau({ T, colonnes, lignes, clic }) {
  const c = { padding: '6px 8px', borderBottom: `1px solid ${T.border}`, fontSize: 13, textAlign: 'left', verticalAlign: 'top' }
  return (
    <div style={{ overflowX: 'auto' }}>
      <table style={{ borderCollapse: 'collapse', width: '100%' }}>
        <thead><tr>{colonnes.map(x => <th key={x} style={{ ...c, color: T.textMuted, fontWeight: 700 }}>{x}</th>)}</tr></thead>
        <tbody>{lignes.map((l, k) => <tr key={k} onClick={clic ? () => clic(k) : undefined} style={{ cursor: clic ? 'pointer' : 'default' }}>{l.map((v, j) => <td key={j} style={{ ...c, wordBreak: j === 0 ? 'break-word' : 'normal', whiteSpace: (typeof v === 'string' || typeof v === 'number') && String(v).length <= 15 ? 'nowrap' : 'normal' }}>{v}</td>)}</tr>)}</tbody>
      </table>
    </div>
  )
}
function Puces({ T, items, clic }) {
  return <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>{items.map(([cle, texte, couleur]) => <button key={cle} onClick={clic ? () => clic(cle) : undefined} style={{ minHeight: 30, padding: '0 10px', borderRadius: 15, border: `1px solid ${couleur || T.border}`, background: T.surface, color: couleur || T.text, fontFamily: grotesk, fontWeight: 700, fontSize: 12.5, cursor: clic ? 'pointer' : 'default' }}>{texte}</button>)}</div>
}
function Chiffre({ T, nom, valeur, sous, couleur }) {
  return <div style={{ flex: '1 1 120px', padding: 10, borderRadius: 10, background: T.bg, border: `1px solid ${T.border}` }}><div style={{ fontSize: 11.5, color: T.textMuted, fontFamily: grotesk, fontWeight: 700 }}>{nom}</div><div style={{ fontSize: 20, fontFamily: grotesk, fontWeight: 800, color: couleur }}>{valeur}</div>{sous && <div style={{ fontSize: 11.5, color: T.textMuted }}>{sous}</div>}</div>
}
const Note = ({ T, children }) => <p style={{ fontSize: 12.5, color: T.textMuted, lineHeight: 1.5, margin: '8px 0 0' }}>{children}</p>

export default function SectionsAws({ T, S, aws, voir }) {
  if (!aws) return null
  const { alb, flux, cloudtrail: ct, s3, cloudfront: cf } = aws
  return (
    <>
      {alb && (
        <Carte S={S} titre="🟧 Load balancer (ALB)" aria="ALB">
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 10 }}>
            <Chiffre T={T} nom="5xx générés par l'ALB" valeur={n(alb.parAlb5)} sous="la cible n'a pas répondu correctement" couleur={alb.parAlb5 ? '#d33' : undefined} />
            <Chiffre T={T} nom="5xx renvoyés par l'appli" valeur={n(alb.cible5)} sous="erreur dans ton code" couleur={alb.cible5 ? '#e8590c' : undefined} />
            <Chiffre T={T} nom="Temps des cibles" valeur={ms(alb.temps.p95)} sous={`p95 · médiane ${ms(alb.temps.p50)} · p99 ${ms(alb.temps.p99)}`} />
          </div>
          <Puces T={T} items={[...Object.entries(alb.codesAlb).map(([c, k]) => [`a${c}`, `ALB ${c} · ${k}`, '#d33']), ...Object.entries(alb.codesCible).map(([c, k]) => [`c${c}`, `Appli ${c} · ${k}`, '#e8590c'])]}
            clic={cle => voir(cle[0] === 'a' ? `/→ ${cle.slice(1)} .*réponse de l'ALB/` : `/cible : ${cle.slice(1)}|→ ${cle.slice(1)} en/`)} />
          {alb.cibles.length > 0 && <><p style={{ ...S.étiquette, margin: '12px 0 4px' }}>Cibles (touche une ligne pour voir ses requêtes)</p>
            <Tableau T={T} colonnes={['Cible', 'Requêtes', 'Erreurs', 'p95']} lignes={alb.cibles.map(c => [<code key="c">{c.cible}</code>, n(c.nb), <strong key="e" style={{ color: c.erreurs ? '#d33' : undefined }}>{n(c.erreurs)}</strong>, ms(c.p95)])} clic={k => voir(`cible ${alb.cibles[k].cible}`)} /></>}
          {alb.raisons.length > 0 && <><p style={{ ...S.étiquette, margin: '12px 0 4px' }}>Raisons d'erreur (colonne error_reason)</p><Puces T={T} items={alb.raisons.map(x => [x.raison, `${x.raison} · ${x.nb}`])} clic={voir} /></>}
          <Note T={T}>Dans un log ALB, une erreur avec la cible « - » vient de l'ALB : 502 = la cible a fermé ou mal répondu, 503 = aucune cible saine, 504 = pas de réponse à temps. Une erreur avec un code de cible vient de ton application.</Note>
        </Carte>
      )}

      {flux && (
        <>
          {flux.sensiblesOuverts.length > 0 && (
            <Carte S={S} titre="🚨 Ports sensibles ouverts à Internet" aria="Ports sensibles ouverts" bord="#d33">
              <Tableau T={T} colonnes={['Depuis', 'Vers', 'Port', 'Flux']} lignes={flux.sensiblesOuverts.map(o => [<code key="s">{o.src}</code>, <code key="d">{o.dst}</code>, `${o.port} (${o.nom})`, n(o.nb)])} clic={k => voir(flux.sensiblesOuverts[k].src)} />
              <Note T={T}>Ces connexions ont été ACCEPTÉES. Colle la sortie de aws ec2 describe-security-groups dans l'outil 🛡️ Réseau AWS pour trouver la règle trop ouverte.</Note>
            </Carte>
          )}
          <Carte S={S} titre="🛰️ VPC Flow Logs" aria="VPC Flow Logs">
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 10 }}>
              <Chiffre T={T} nom="Flux" valeur={n(flux.total)} sous={octets(flux.octets)} />
              <Chiffre T={T} nom="Refusés" valeur={n(flux.refusés)} sous={`${Math.round((flux.refusés / flux.total) * 100)} %`} couleur={flux.refusés ? '#c98a00' : undefined} />
              <Chiffre T={T} nom="Balayages" valeur={n(flux.scans.length)} sous="sources qui testent de nombreux ports" couleur={flux.scans.length ? '#d33' : undefined} />
            </div>
            {flux.portsRefusés.length > 0 && <><p style={{ ...S.étiquette, margin: '4px 0' }}>Ports les plus visés (refusés)</p><Puces T={T} items={flux.portsRefusés.map(p => [String(p.port), `${p.port}${p.nom ? ` ${p.nom}` : ''} · ${p.nb}`])} clic={port => voir(`/REJECT .*:${port}\\//`)} /></>}
            {flux.scans.length > 0 && <><p style={{ ...S.étiquette, margin: '12px 0 4px' }}>Balayages de ports</p><Tableau T={T} colonnes={['Source', 'Ports essayés', 'Cibles', 'Tentatives']} lignes={flux.scans.map(s => [<code key="i">{s.ip}</code>, n(s.ports), n(s.cibles), n(s.nb)])} clic={k => voir(flux.scans[k].ip)} /></>}
            {flux.sourcesRefusées.length > 0 && <><p style={{ ...S.étiquette, margin: '12px 0 4px' }}>Sources les plus refusées</p><Puces T={T} items={flux.sourcesRefusées.slice(0, 8).map(s => [s.ip, `${s.ip} · ${s.nb}${s.publique ? '' : ' (privée)'}`])} clic={voir} /></>}
            {flux.échanges.length > 0 && <><p style={{ ...S.étiquette, margin: '12px 0 4px' }}>Plus gros échanges acceptés</p><Tableau T={T} colonnes={['Flux', 'Volume']} lignes={flux.échanges.map(x => [<code key="f">{x.flux}</code>, octets(x.octets)])} /></>}
            <Note T={T}>Les refus sont normaux sur Internet (robots). Ce qui compte : un port sensible ACCEPTÉ depuis une adresse publique, et un refus entre tes propres machines (règle manquante).</Note>
          </Carte>
        </>
      )}

      {ct && (
        <Carte S={S} titre="🕵️ CloudTrail : qui a fait quoi" aria="CloudTrail">
          {(ct.root.length > 0 || ct.sensibles.some(s => s.catégorie === 'journalisation')) && <div style={{ padding: '8px 10px', borderRadius: 10, background: T.bg, borderLeft: '4px solid #d33', fontSize: 14, lineHeight: 1.5, marginBottom: 10 }}>
            {ct.root.length > 0 && <div>👑 Compte root utilisé {ct.root.length} fois : {ct.root.map(x => `${x.action} (${heure(x.t)}, ${x.ip})`).join(' · ')}</div>}
            {ct.sensibles.filter(s => s.catégorie === 'journalisation').map((s, k) => <div key={k}>🙈 {s.action} par {s.qui} à {heure(s.t)}{s.cible ? ` sur ${s.cible}` : ''}</div>)}
          </div>}
          <p style={{ ...S.étiquette, margin: '0 0 4px' }}>Identités (touche pour voir leurs actions)</p>
          <Tableau T={T} colonnes={['Qui', 'Événements', 'Écritures', 'Erreurs']} lignes={ct.identités.map(x => [x.qui, n(x.nb), n(x.écritures), <strong key="e" style={{ color: x.erreurs ? '#d33' : undefined }}>{n(x.erreurs)}</strong>])} clic={k => voir(`${ct.identités[k].qui} :`)} />
          {ct.refus.length > 0 && <><p style={{ ...S.étiquette, margin: '12px 0 4px' }}>Accès refusés</p>
            <Tableau T={T} colonnes={['Qui', 'Action IAM', 'Fois']} lignes={ct.refus.map(x => [x.qui, <code key="a">{x.action}</code>, n(x.nb)])} clic={k => voir(`/${échapper(ct.refus[k].action.split(':')[1])}.*→ .*(AccessDenied|Unauthorized)/`)} />
            <Note T={T}>Pour corriger : copie l'action (ex. {ct.refus[0].action}) dans l'outil 🔑 Règle IAM, qui génère la règle minimale à ajouter au rôle.</Note></>}
          {ct.connexions.length > 0 && <><p style={{ ...S.étiquette, margin: '12px 0 4px' }}>Connexions à la console</p>
            <Tableau T={T} colonnes={['Heure', 'Qui', 'Résultat', 'MFA', 'IP']} lignes={ct.connexions.map(c => [heure(c.t), c.qui, c.ok ? '✅ réussie' : '⛔ échec', c.mfa === 'Yes' ? '✅' : <strong key="m" style={{ color: c.ok ? '#d33' : T.textMuted }}>non</strong>, <code key="i">{c.ip}</code>])} /></>}
          {ct.sensibles.length > 0 && <><p style={{ ...S.étiquette, margin: '12px 0 4px' }}>Actions sensibles</p>
            <Tableau T={T} colonnes={['Heure', 'Qui', 'Action', 'Sur']} lignes={ct.sensibles.map(s => [heure(s.t), s.qui, <span key="a"><strong style={{ color: { journalisation: '#d33', ouverture: '#e8590c', iam: '#c98a00', suppression: '#3b6fd8' }[s.catégorie] }}>{s.action}</strong> <span style={{ color: T.textMuted }}>({{ journalisation: 'journalisation', ouverture: 'ouverture', iam: 'droits IAM', suppression: 'suppression' }[s.catégorie]})</span></span>, s.détail || s.cible || '—'])} clic={k => voir(ct.sensibles[k].action)} /></>}
          <p style={{ ...S.étiquette, margin: '12px 0 4px' }}>Origine des appels</p>
          <Puces T={T} items={[...ct.agents.map(a => [`ag${a.agent}`, `${a.agent} · ${a.nb}`]), ...ct.régions.map(r => [`rg${r.région}`, `🌍 ${r.région} · ${r.nb}`]), ...ct.ips.map(i => [`ip${i.ip}`, `${i.ip} · ${i.nb}`])]} clic={cle => cle.startsWith('ip') && voir(cle.slice(2))} />
        </Carte>
      )}

      {s3 && (
        <Carte S={S} titre="🪣 Accès S3" aria="S3" bord={s3.anonymesRéussis ? '#e8590c' : undefined}>
          {s3.anonymesRéussis > 0 && <p style={{ margin: '0 0 8px', fontSize: 14 }}>🌐 {n(s3.anonymesRéussis)} lecture(s) <strong>anonyme(s) réussie(s)</strong> : ce contenu est public. Normal pour un site statique, à corriger sinon (blocage de l'accès public, CloudFront avec OAC).</p>}
          <p style={{ ...S.étiquette, margin: '0 0 4px' }}>Opérations</p><Puces T={T} items={s3.opérations.map(o => [o.opération, `${o.opération} · ${o.nb}`])} clic={voir} />
          {s3.erreurs.length > 0 && <><p style={{ ...S.étiquette, margin: '12px 0 4px' }}>Codes d'erreur</p><Puces T={T} items={s3.erreurs.map(e => [e.code, `${e.code} · ${e.nb}`, '#c98a00'])} clic={voir} /></>}
          <p style={{ ...S.étiquette, margin: '12px 0 4px' }}>Qui accède</p><Puces T={T} items={s3.demandeurs.map(d => [d.qui, `${d.qui} · ${d.nb}`])} clic={qui => voir(qui === 'anonyme' ? 'anonyme depuis' : qui)} />
        </Carte>
      )}

      {cf && (
        <Carte S={S} titre="🌍 CloudFront" aria="CloudFront">
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 10 }}>
            <Chiffre T={T} nom="Servi depuis le cache" valeur={cf.tauxCache == null ? '—' : `${cf.tauxCache.toLocaleString('fr-FR')} %`} sous="Hit / (Hit + Miss)" couleur={cf.tauxCache != null && cf.tauxCache < 50 ? '#c98a00' : '#2e9e6b'} />
            <Chiffre T={T} nom="Erreurs de l'origine" valeur={n(cf.erreursOrigine)} sous="502 / 503 / 504" couleur={cf.erreursOrigine ? '#d33' : undefined} />
            <Chiffre T={T} nom="Volume servi" valeur={octets(cf.octets)} />
          </div>
          <p style={{ ...S.étiquette, margin: '0 0 4px' }}>Résultats</p><Puces T={T} items={cf.résultats.map(x => [x.résultat, `${x.résultat} · ${x.nb}`, x.résultat === 'Error' ? '#d33' : undefined])} clic={x => voir(`(${x}`)} />
          <p style={{ ...S.étiquette, margin: '12px 0 4px' }}>Points de présence</p><Puces T={T} items={cf.pops.map(p => [p.pop, `${p.pop} · ${p.nb}`])} clic={voir} />
        </Carte>
      )}
    </>
  )
}
