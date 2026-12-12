// Rendu des blocs de la formation « Pipelines CI/CD par la pratique » : objectif, notions, étapes numérotées,
// Jenkinsfile et .gitlab-ci.yml côte à côte (onglets), flux entre étapes, encadrés, tableaux, erreurs fréquentes,
// défi avec solution, checklist, quiz et liens.
import { useState } from 'react'
import { grotesk } from '../../lib/theme'
import BlocCode from '../BlocCode'
import { Texte } from '../jenkins/Blocs'

const ENCADRÉS = { pourquoi: ['🤔', 'Pourquoi ?', '#2e9e6b'], attention: ['⚠️', 'Attention', '#d97706'], astuce: ['💡', 'Astuce', '#2563eb'] }
const JENKINS = '#d24939', GITLAB = '#fc6d26'

function Comparer({ b, T }) {
  const [onglet, setOnglet] = useState('jenkins')
  const onglets = [['jenkins', '🤵 Jenkinsfile', JENKINS], ['gitlab', '🦊 .gitlab-ci.yml', GITLAB]]
  return (
    <section style={{ margin: '14px 0' }} aria-label="Jenkins et GitLab CI">
      <div role="tablist" style={{ display: 'flex', gap: 6, marginBottom: 6 }}>
        {onglets.map(([id, nom, couleur]) => (
          <button key={id} type="button" role="tab" aria-selected={onglet === id} onClick={() => setOnglet(id)} style={{ flex: 1, minHeight: 40, borderRadius: 10, border: `1.5px solid ${onglet === id ? couleur : T.border}`, background: onglet === id ? `${couleur}1f` : T.surface, color: T.text, fontFamily: grotesk, fontWeight: 800, fontSize: 13.5, cursor: 'pointer' }}>{nom}</button>
        ))}
      </div>
      <BlocCode code={onglet === 'jenkins' ? b.jenkins : b.gitlab} langage={onglet === 'jenkins' ? 'groovy' : 'yaml'} libellés={['Copier', '✓ Copié']} taille={12.5} />
      {b.notes && <ul style={{ margin: '8px 0 0', paddingLeft: 20, fontSize: 14, lineHeight: 1.55 }}>{b.notes.map((n, k) => <li key={k}><Texte texte={n} T={T} /></li>)}</ul>}
    </section>
  )
}

function Quiz({ b, T, état, id }) {
  const [réponses, setRéponses] = useState({})
  const bonnes = b.questions.filter((q, i) => réponses[i] === q.bonne).length
  const répondues = Object.keys(réponses).length
  const choisir = (i, k) => {
    if (réponses[i] !== undefined) return
    const n = { ...réponses, [i]: k }
    setRéponses(n)
    if (Object.keys(n).length === b.questions.length) état.score(id, b.questions.filter((q, j) => n[j] === q.bonne).length, b.questions.length)
  }
  return (
    <section aria-label="Quiz" style={{ margin: '18px 0 6px', padding: '12px 14px', borderRadius: 14, border: `1px solid ${T.border}`, background: T.surface }}>
      <p style={{ margin: '0 0 8px', fontFamily: grotesk, fontWeight: 900 }}>🧠 Mini-quiz</p>
      {b.questions.map((q, i) => (
        <div key={i} style={{ marginBottom: 12 }}>
          <p style={{ margin: '0 0 6px', fontWeight: 700, fontSize: 15 }}><Texte texte={q.q} T={T} /></p>
          <div style={{ display: 'grid', gap: 6 }}>
            {q.choix.map((ch, k) => {
              const répondu = réponses[i] !== undefined, bonne = k === q.bonne, choisi = réponses[i] === k
              const couleur = répondu && bonne ? '#2e9e6b' : répondu && choisi ? '#dc2626' : T.border
              return <button key={k} type="button" onClick={() => choisir(i, k)} disabled={répondu} style={{ textAlign: 'left', minHeight: 42, padding: '8px 12px', borderRadius: 10, border: `1.5px solid ${couleur}`, background: répondu && bonne ? '#2e9e6b14' : T.bg, color: T.text, fontSize: 14.5, cursor: répondu ? 'default' : 'pointer' }}>{répondu && bonne ? '✅ ' : répondu && choisi ? '❌ ' : ''}<Texte texte={ch} T={T} /></button>
            })}
          </div>
          {réponses[i] !== undefined && <p style={{ margin: '6px 0 0', fontSize: 14, color: T.textMuted }}>💬 <Texte texte={q.pourquoi} T={T} /></p>}
        </div>
      ))}
      <p role="status" style={{ margin: 0, fontFamily: grotesk, fontWeight: 800, fontSize: 14 }}>{répondues < b.questions.length ? `${répondues}/${b.questions.length} répondue(s)` : `Score : ${bonnes}/${b.questions.length}${état.meilleur[id] !== undefined ? ` · meilleur : ${état.meilleur[id]} %` : ''}`}</p>
    </section>
  )
}

export default function Blocs({ blocs, T, état, leçon }) {
  return blocs.map((b, i) => {
    switch (b.t) {
      case 'but': return (
        <section key={i} aria-label="Objectif" style={{ margin: '4px 0 12px', padding: '10px 14px', borderRadius: 14, background: `${T.accent}14`, border: `1px solid ${T.accent}55` }}>
          <p style={{ margin: 0, fontSize: 15.5, lineHeight: 1.55 }}>🎯 <strong>Objectif :</strong> <Texte texte={b.text} T={T} /></p>
        </section>
      )
      case 'notions': return (
        <div key={i} style={{ display: 'flex', flexWrap: 'wrap', gap: 6, margin: '0 0 10px' }} aria-label="Ce que tu apprends">
          {b.items.map((x, k) => <span key={k} style={{ fontSize: 13, padding: '5px 10px', borderRadius: 999, background: T.surface2 ?? T.surface, border: `1px solid ${T.border}`, lineHeight: 1.35 }}>📚 <Texte texte={x} T={T} /></span>)}
        </div>
      )
      case 'h': return <h2 key={i} id={b.id} style={{ fontFamily: grotesk, fontSize: 19, margin: '22px 0 8px', scrollMarginTop: 12 }}>{b.text}</h2>
      case 'p': return <p key={i} style={{ margin: '8px 0', fontSize: 15.5, lineHeight: 1.6 }}><Texte texte={b.text} T={T} /></p>
      case 'ul': return <ul key={i} style={{ margin: '8px 0', paddingLeft: 22, fontSize: 15, lineHeight: 1.6 }}>{b.items.map((x, k) => <li key={k} style={{ marginBottom: 4 }}><Texte texte={x} T={T} /></li>)}</ul>
      case 'étapes': return (
        <ol key={i} style={{ listStyle: 'none', margin: '10px 0', padding: 0 }}>
          {b.items.map((e, k) => (
            <li key={k} style={{ display: 'flex', gap: 10, padding: '8px 0' }}>
              {e.titre ? <span style={{ flex: '0 0 26px', height: 26, borderRadius: 13, background: T.accent, color: T.accentText, fontFamily: grotesk, fontWeight: 900, fontSize: 13, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>{b.items.slice(0, k + 1).filter(x => x.titre).length}</span> : <span style={{ flex: '0 0 26px' }} />}
              <div style={{ flex: 1, minWidth: 0 }}>
                {e.titre && <p style={{ margin: '2px 0 2px', fontFamily: grotesk, fontWeight: 800, fontSize: 15 }}><Texte texte={e.titre} T={T} /></p>}
                {e.texte && <p style={{ margin: '0 0 4px', fontSize: 14.5, lineHeight: 1.55 }}><Texte texte={e.texte} T={T} /></p>}
                {e.code && <div style={{ marginTop: 4 }}>{e.fichier && <p style={{ margin: '0 0 2px', fontSize: 12, color: T.textMuted, fontFamily: 'ui-monospace, Menlo, monospace' }}>📄 {e.fichier}</p>}<BlocCode code={e.code} langage={e.lang || 'bash'} numéros={false} taille={12.5} libellés={['Copier', '✓ Copié']} /></div>}
              </div>
            </li>
          ))}
        </ol>
      )
      case 'code': return (
        <div key={i} style={{ margin: '12px 0' }}>
          <p style={{ margin: '0 0 4px', fontSize: 13, color: T.textMuted, fontFamily: 'ui-monospace, Menlo, monospace' }}>📄 {b.fichier}</p>
          <BlocCode code={b.code} langage={b.lang} taille={12.5} libellés={['Copier', '✓ Copié']} />
        </div>
      )
      case 'comparer': return <Comparer key={i} b={b} T={T} />
      case 'flux': return (
        <section key={i} aria-label={b.titre} style={{ margin: '14px 0', padding: '10px 14px', borderRadius: 14, border: `1px dashed ${T.accent}`, background: T.surface }}>
          <p style={{ margin: '0 0 6px', fontFamily: grotesk, fontWeight: 900 }}>🔗 {b.titre}</p>
          <ul style={{ margin: 0, paddingLeft: 20, fontSize: 14.5, lineHeight: 1.6 }}>{b.items.map((x, k) => <li key={k}><Texte texte={x} T={T} /></li>)}</ul>
        </section>
      )
      case 'astuce': {
        const [icône, nom, couleur] = ENCADRÉS[b.kind] ?? ENCADRÉS.astuce
        return (
          <aside key={i} style={{ margin: '12px 0', padding: '10px 12px', borderRadius: 12, borderLeft: `4px solid ${couleur}`, background: `${couleur}14` }}>
            <p style={{ margin: 0, fontSize: 14.5, lineHeight: 1.6 }}><strong style={{ color: couleur }}>{icône} {nom}</strong> <Texte texte={b.text} T={T} /></p>
          </aside>
        )
      }
      case 'tableau': case 'erreurs': {
        const head = b.t === 'erreurs' ? ['Symptôme', 'Cause', 'Solution'] : b.head
        const cellule = { padding: '7px 9px', borderBottom: `1px solid ${T.border}`, fontSize: 13.5, lineHeight: 1.45, textAlign: 'left', verticalAlign: 'top' }
        return (
          <div key={i} style={{ margin: '12px 0' }}>
            {b.t === 'erreurs' && <p style={{ margin: '0 0 4px', fontFamily: grotesk, fontWeight: 900 }}>🧯 Erreurs fréquentes</p>}
            <div style={{ overflowX: 'auto', border: `1px solid ${T.border}`, borderRadius: 12 }}>
              <table style={{ borderCollapse: 'collapse', width: '100%', minWidth: head.length > 3 ? 560 : 0 }}>
                <thead><tr>{head.map((h, k) => <th key={k} style={{ ...cellule, background: T.surface2 ?? T.surface, fontFamily: grotesk }}>{h}</th>)}</tr></thead>
                <tbody>{b.rows.map((r, k) => <tr key={k}>{r.map((x, j) => <td key={j} style={cellule}><Texte texte={x} T={T} /></td>)}</tr>)}</tbody>
              </table>
            </div>
          </div>
        )
      }
      case 'défi': return (
        <details key={i} style={{ margin: '12px 0', padding: '10px 14px', borderRadius: 14, border: `1px solid ${T.border}`, background: T.surface }}>
          <summary style={{ cursor: 'pointer', fontSize: 15, lineHeight: 1.5 }}><strong>🏋️ Défi :</strong> <Texte texte={b.text} T={T} /> <span style={{ color: T.textMuted, fontSize: 13 }}>(touche pour la solution)</span></summary>
          <div style={{ marginTop: 8 }}><BlocCode code={b.solution} langage={b.lang} numéros={false} taille={12.5} libellés={['Copier', '✓ Copié']} /></div>
        </details>
      )
      case 'checklist': {
        const cases = état.cases[`${leçon}-${b.id}`] ?? []
        return (
          <section key={i} aria-label="Checklist" style={{ margin: '14px 0', padding: '10px 14px', borderRadius: 14, border: `1px solid ${T.border}`, background: T.surface }}>
            <p style={{ margin: '0 0 6px', fontFamily: grotesk, fontWeight: 900 }}>✅ C'est réussi si… ({cases.filter(Boolean).length}/{b.items.length})</p>
            {b.items.map((x, k) => (
              <label key={k} style={{ display: 'flex', gap: 10, alignItems: 'flex-start', padding: '5px 0', fontSize: 14.5, lineHeight: 1.5, cursor: 'pointer' }}>
                <input type="checkbox" checked={!!cases[k]} onChange={() => état.cocher(`${leçon}-${b.id}`, k, b.items.length)} style={{ width: 20, height: 20, marginTop: 2, accentColor: T.accent, flexShrink: 0 }} />
                <span><Texte texte={x} T={T} /></span>
              </label>
            ))}
          </section>
        )
      }
      case 'quiz': return <Quiz key={i} b={b} T={T} état={état} id={leçon} />
      case 'liens': return (
        <div key={i} style={{ display: 'grid', gap: 8, margin: '10px 0' }}>
          {b.items.map(([titre, url, desc]) => (
            <a key={url} href={url} target="_blank" rel="noreferrer" style={{ display: 'block', padding: '10px 12px', borderRadius: 12, border: `1px solid ${T.border}`, background: T.surface, color: T.text, textDecoration: 'none' }}>
              <span style={{ fontFamily: grotesk, fontWeight: 800, color: T.accent }}>{titre} ↗</span>
              <span style={{ display: 'block', fontSize: 13.5, color: T.textMuted, marginTop: 2 }}>{desc}</span>
            </a>
          ))}
        </div>
      )
      default: return null
    }
  })
}
