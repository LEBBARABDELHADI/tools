import { useEffect, useMemo, useRef, useState } from 'react'
import { grotesk } from '../../lib/theme'
import { créerSystème, exécuter, compléter, invite, EXERCICES } from '../../lib/bacASable'
import { QUESTIONS, OUTILS_QUIZ, bonneRéponse, idQuestion } from '../../lib/quizCommandes'
import { modifierOutil } from '../../lib/donneesFoyer'

// Onglet « S'entraîner » des Outils DevOps : bac à sable Linux (faux terminal + exercices vérifiés) et quiz « quelle commande ? ».
const CLÉ_BAC = 'react-blocs-bac-linux', CLÉ_QUIZ = 'react-blocs-quiz-commandes'
const lireJ = (k, déf) => { try { return JSON.parse(localStorage.getItem(k)) || déf } catch { return déf } }
const écrireJ = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)) } catch { /* ignore */ } }
const auj = () => new Date().toISOString().slice(0, 10)

export default function Entrainement({ T, S, espace }) {
  const [vue, setVue] = useState(() => { try { return localStorage.getItem('react-blocs-entrainement-vue') || 'bac' } catch { return 'bac' } })
  const choisir = v => { setVue(v); try { localStorage.setItem('react-blocs-entrainement-vue', v) } catch { /* ignore */ } }
  return (
    <>
      <div role="tablist" aria-label="Entraînement" style={{ display: 'flex', gap: 6, marginBottom: 10, flexWrap: 'wrap' }}>
        {[['bac', '🐧 Bac à sable Linux'], ['quiz', '❓ Quelle commande ?']].map(([id, nom]) => <button key={id} role="tab" aria-selected={vue === id} onClick={() => choisir(id)} style={S.puce(vue === id)}>{nom}</button>)}
      </div>
      {vue === 'bac' ? <BacASable T={T} S={S} /> : <Quiz T={T} S={S} espace={espace} />}
    </>
  )
}

// ---------- bac à sable ----------
function BacASable({ T, S }) {
  const [progrès, setProgrès] = useState(() => lireJ(CLÉ_BAC, { faits: {} }))
  const [idx, setIdx] = useState(() => { const p = lireJ(CLÉ_BAC, { faits: {} }); const i = EXERCICES.findIndex(e => !p.faits[e.id]); return i < 0 ? 0 : i })
  const [sys, setSys] = useState(créerSystème)
  const [lignes, setLignes] = useState([{ t: 'info', v: 'Bienvenue dans le bac à sable : un faux Linux, rien n\'est exécuté pour de vrai. Tape help pour la liste des commandes.' }])
  const [saisie, setSaisie] = useState('')
  const [réussi, setRéussi] = useState(false)
  const [aide, setAide] = useState(0)          // 0 rien, 1 indice, 2 solution
  const [hist, setHist] = useState({ i: -1 })
  const champ = useRef(null), écran = useRef(null)
  const ex = EXERCICES[idx]
  useEffect(() => { if (écran.current) écran.current.scrollTop = écran.current.scrollHeight }, [lignes])
  const recommencer = (i = idx) => { setSys(créerSystème()); setLignes([{ t: 'info', v: `Exercice ${i + 1} : système remis à neuf.` }]); setRéussi(false); setAide(0); setSaisie(''); setHist({ i: -1 }) }
  const aller = i => { setIdx(i); recommencer(i) }
  const envoyer = () => {
    const l = saisie; setSaisie(''); setHist({ i: -1 })
    const avant = invite(sys), r = exécuter(sys, l)
    const nouvelles = [{ t: 'cmd', v: l, p: avant }]
    if (r.sortie) nouvelles.push({ t: 'out', v: r.sortie.replace(/\n$/, '') })
    if (r.erreur) nouvelles.push({ t: 'err', v: r.erreur })
    const fini = !réussi && ex.ok(sys)
    if (fini) { const p = { ...progrès, faits: { ...progrès.faits, [ex.id]: auj() } }; setProgrès(p); écrireJ(CLÉ_BAC, p); setRéussi(true); nouvelles.push({ t: 'ok', v: `✅ Exercice réussi : ${ex.titre}` }) }
    setLignes(r.effacer ? [] : [...lignes, ...nouvelles])
    setSys({ ...sys })
  }
  const surTouche = e => {
    if (e.key === 'Enter') { e.preventDefault(); envoyer() }
    else if (e.key === 'Tab') { e.preventDefault(); setSaisie(compléter(sys, saisie)) }
    else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      e.preventDefault(); const h = sys.historique; if (!h.length) return
      const i = e.key === 'ArrowUp' ? (hist.i < 0 ? h.length - 1 : Math.max(0, hist.i - 1)) : hist.i < 0 ? -1 : hist.i + 1
      if (i < 0 || i >= h.length) { setHist({ i: -1 }); setSaisie('') } else { setHist({ i }); setSaisie(h[i]) }
    } else if (e.key === 'l' && e.ctrlKey) { e.preventDefault(); setLignes([]) }
  }
  const nbFaits = EXERCICES.filter(e => progrès.faits[e.id]).length
  const couleurs = { cmd: '#e6edf3', out: '#c9d1d9', err: '#ff7b72', info: '#8b949e', ok: '#3fb950' }
  return (
    <>
      <div style={S.carte} data-bac>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 10, flexWrap: 'wrap' }}>
          <strong style={{ fontFamily: grotesk, fontSize: 17 }}>🐧 Bac à sable Linux</strong>
          <span style={{ fontSize: 13.5, color: T.textMuted }}>{nbFaits}/{EXERCICES.length} exercices réussis</span>
        </div>
        <div style={{ height: 6, borderRadius: 3, background: T.border, margin: '8px 0 10px', overflow: 'hidden' }}><div style={{ width: `${(nbFaits / EXERCICES.length) * 100}%`, height: '100%', background: '#2e9e6b' }} /></div>
        <div style={{ display: 'flex', gap: 6, overflowX: 'auto', paddingBottom: 6 }}>
          {EXERCICES.map((e, i) => <button key={e.id} onClick={() => aller(i)} aria-current={i === idx} title={e.titre} style={{ ...S.puce(i === idx), flexShrink: 0, minWidth: 38 }}>{progrès.faits[e.id] ? '✓' : i + 1}</button>)}
        </div>
        <div style={{ marginTop: 8, padding: 12, borderRadius: 10, background: T.bg, border: `1px solid ${réussi ? '#2e9e6b' : T.border}` }} data-exercice={ex.id}>
          <div style={{ fontSize: 12.5, color: T.textMuted, fontFamily: grotesk, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '.06em' }}>Exercice {idx + 1} · {ex.thème}</div>
          <div style={{ fontFamily: grotesk, fontWeight: 800, fontSize: 16, margin: '2px 0 4px' }}>{ex.titre}</div>
          <div style={{ fontSize: 14.5, lineHeight: 1.5 }}>{ex.consigne}</div>
          {aide >= 1 && <p style={{ margin: '8px 0 0', fontSize: 14 }}>💡 <strong>Indice :</strong> {ex.indice}</p>}
          {aide >= 2 && <p style={{ margin: '6px 0 0', fontSize: 14 }}>👀 <strong>Solution :</strong> <code>{ex.solution}</code></p>}
          {réussi && <div style={{ marginTop: 10, padding: '8px 10px', borderRadius: 8, background: '#2e9e6b22', fontSize: 14, lineHeight: 1.5 }} data-reussi>✅ <strong>Réussi !</strong> {ex.explication}</div>}
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 10 }}>
            {!réussi && aide < 2 && <button onClick={() => setAide(aide + 1)} style={S.puce(false)}>{aide === 0 ? '💡 Indice' : '👀 Solution'}</button>}
            <button onClick={() => recommencer()} style={S.puce(false)}>↺ Recommencer</button>
            {idx < EXERCICES.length - 1 && <button onClick={() => aller(idx + 1)} style={S.puce(réussi)}>Exercice suivant →</button>}
          </div>
        </div>
      </div>
      <div onClick={() => champ.current?.focus()} style={{ borderRadius: 12, background: '#0d1117', border: '1px solid #30363d', padding: 12, marginBottom: 12, fontFamily: 'ui-monospace, Menlo, Consolas, monospace', fontSize: 13.5, lineHeight: 1.5 }}>
        <div ref={écran} style={{ maxHeight: 340, overflowY: 'auto', whiteSpace: 'pre-wrap', wordBreak: 'break-word' }} data-terminal>
          {lignes.map((l, i) => <div key={i} style={{ color: couleurs[l.t] }}>{l.t === 'cmd' ? <><span style={{ color: '#3fb950' }}>{l.p}</span> {l.v}</> : l.v}</div>)}
        </div>
        <div style={{ display: 'flex', gap: 6, alignItems: 'center', marginTop: 4 }}>
          <span style={{ color: '#3fb950', whiteSpace: 'nowrap' }}>{invite(sys)}</span>
          <input ref={champ} value={saisie} onChange={e => setSaisie(e.target.value)} onKeyDown={surTouche} aria-label="Commande" autoCapitalize="off" autoCorrect="off" autoComplete="off" spellCheck={false}
            style={{ flex: 1, minWidth: 0, background: 'transparent', border: 'none', outline: 'none', color: '#e6edf3', font: 'inherit', padding: '4px 0' }} placeholder="tape une commande…" />
          <button onClick={envoyer} style={{ background: '#238636', color: '#fff', border: 'none', borderRadius: 6, padding: '6px 10px', fontWeight: 700, cursor: 'pointer' }} aria-label="Exécuter">⏎</button>
        </div>
      </div>
      <p style={{ margin: '0 0 12px', fontSize: 12.5, color: T.textMuted }}>Raccourcis : Entrée exécute · Tab complète un nom · ↑ ↓ rappellent les commandes · Ctrl+L efface l'écran. Tubes (|), redirections (&gt; et &gt;&gt;), &amp;&amp;, jokers (*) et sudo sont simulés.</p>
    </>
  )
}

// ---------- quiz ----------
function mélanger(t, graine) { const a = t.slice(); let s = graine; for (let i = a.length - 1; i > 0; i--) { s = (s * 9301 + 49297) % 233280; const j = Math.floor((s / 233280) * (i + 1)); [a[i], a[j]] = [a[j], a[i]] } return a }
function Quiz({ T, S, espace }) {
  const [outil, setOutil] = useState('kubectl')
  const [mode, setMode] = useState('écrire')
  const [graine, setGraine] = useState(() => Date.now() % 233280)
  const questions = useMemo(() => mélanger(QUESTIONS.filter(q => outil === 'tout' || q.outil === outil), graine).slice(0, 8), [outil, graine])
  const [i, setI] = useState(0), [saisie, setSaisie] = useState(''), [verdict, setVerdict] = useState(null), [résultats, setRésultats] = useState([])
  const [record, setRecord] = useState(() => lireJ(CLÉ_QUIZ, {}))
  const [avis, setAvis] = useState(null)
  const q = questions[i], fini = i >= questions.length
  const choix = useMemo(() => (q ? mélanger([q.r, ...mélanger(QUESTIONS.filter(x => x.outil === q.outil && x !== q), graine + i).slice(0, 3).map(x => x.r)], graine * 7 + i) : []), [q, graine, i])
  const relancer = (o = outil, m = mode) => { setOutil(o); setMode(m); setGraine(g => (g * 31 + 7) % 233280); setI(0); setSaisie(''); setVerdict(null); setRésultats([]); setAvis(null) }
  const répondre = rép => {
    if (verdict) return
    const ok = bonneRéponse(q, rép); setVerdict({ ok, rép })
    const r = [...résultats, { q, ok, rép }]; setRésultats(r)
    if (i === questions.length - 1) { const score = Math.round((r.filter(x => x.ok).length / r.length) * 100); if (score > (record[outil] || 0)) { const n = { ...record, [outil]: score }; setRecord(n); écrireJ(CLÉ_QUIZ, n) } }
  }
  const suivante = () => { setI(i + 1); setSaisie(''); setVerdict(null) }
  const versMémoriser = async liste => {
    try {
      let ajoutées = 0
      await modifierOutil('memoriser', espace, d => {
        const paquets = (d.paquets || []).some(p => p.id === 'quizcmd-paquet') ? d.paquets : [...(d.paquets || []), { id: 'quizcmd-paquet', nom: '⌨️ Quiz commandes', couleur: '#3b6fd8' }]
        const déjà = new Set((d.cartes || []).map(c => c.id))
        const neuves = liste.map(x => ({ id: idQuestion(x), paquetId: 'quizcmd-paquet', recto: `${OUTILS_QUIZ[x.outil]} : ${x.q}`, verso: `\`\`\`bash\n${x.r}\n\`\`\`\n\n${x.e}`, niveau: 0, prochaineRevision: auj() })).filter(c => !déjà.has(c.id))
        ajoutées = neuves.length
        return { ...d, paquets, cartes: [...(d.cartes || []), ...neuves] }
      })
      setAvis(ajoutées ? `🧠 ${ajoutées} carte(s) ajoutée(s) au paquet « ⌨️ Quiz commandes » de Mémoriser (${espace}).` : 'Ces questions sont déjà dans Mémoriser.')
    } catch (e) { setAvis(`Impossible d'écrire dans Mémoriser : ${e.message || e}`) }
  }
  const nbOk = résultats.filter(x => x.ok).length
  return (
    <div style={S.carte} data-quiz>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 10, flexWrap: 'wrap' }}>
        <strong style={{ fontFamily: grotesk, fontSize: 17 }}>❓ Quelle commande ?</strong>
        <span style={{ fontSize: 13, color: T.textMuted }}>Record : {Object.entries(OUTILS_QUIZ).map(([k, n]) => `${n.split(' ')[1]} ${record[k] ?? '–'}${record[k] !== undefined ? ' %' : ''}`).join(' · ')}</span>
      </div>
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', margin: '10px 0 6px' }}>
        {[...Object.entries(OUTILS_QUIZ), ['tout', '🎲 Tout mélangé']].map(([id, nom]) => <button key={id} onClick={() => relancer(id, mode)} style={S.puce(outil === id)}>{nom}</button>)}
      </div>
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 10 }}>
        {[['écrire', '⌨️ Je tape la commande'], ['qcm', '🔘 Choix multiple']].map(([id, nom]) => <button key={id} onClick={() => relancer(outil, id)} style={S.puce(mode === id)}>{nom}</button>)}
      </div>
      {!fini ? (
        <div data-question>
          <div style={{ fontSize: 12.5, color: T.textMuted }}>Question {i + 1}/{questions.length} · {OUTILS_QUIZ[q.outil]}</div>
          <div style={{ fontFamily: grotesk, fontWeight: 700, fontSize: 16, margin: '4px 0 10px', lineHeight: 1.4 }}>{q.q}</div>
          {mode === 'écrire' ? (
            <form onSubmit={e => { e.preventDefault(); répondre(saisie) }} style={{ display: 'flex', gap: 6 }}>
              <input value={saisie} onChange={e => setSaisie(e.target.value)} disabled={!!verdict} aria-label="Ta commande" autoCapitalize="off" autoCorrect="off" spellCheck={false} placeholder={`${q.outil} …`} style={{ ...S.champ, fontFamily: 'ui-monospace, Menlo, monospace', flex: 1 }} />
              {!verdict && <button type="submit" style={S.puce(true)}>Valider</button>}
              {!verdict && <button type="button" onClick={() => répondre('')} style={S.puce(false)}>Je ne sais pas</button>}
            </form>
          ) : (
            <div style={{ display: 'grid', gap: 6 }}>
              {choix.map(c => { const bon = verdict && c === q.r, mauvais = verdict && c === verdict.rép && !verdict.ok; return <button key={c} disabled={!!verdict} onClick={() => répondre(c)} style={{ textAlign: 'left', padding: '10px 12px', borderRadius: 10, border: `2px solid ${bon ? '#2e9e6b' : mauvais ? T.danger : T.border}`, background: bon ? '#2e9e6b22' : T.bg, color: T.text, fontFamily: 'ui-monospace, Menlo, monospace', fontSize: 13.5, cursor: verdict ? 'default' : 'pointer' }}>{c}</button> })}
            </div>
          )}
          {verdict && (
            <div style={{ marginTop: 10, padding: '10px 12px', borderRadius: 10, background: T.bg, borderLeft: `4px solid ${verdict.ok ? '#2e9e6b' : T.danger}`, fontSize: 14, lineHeight: 1.5 }} data-verdict>
              <strong>{verdict.ok ? '✅ Exact !' : '❌ Pas tout à fait.'}</strong> Réponse : <code>{q.r}</code><br />{q.e}
              <div style={{ marginTop: 8 }}><button onClick={suivante} autoFocus style={S.puce(true)}>{i === questions.length - 1 ? 'Voir mon score' : 'Question suivante →'}</button></div>
            </div>
          )}
        </div>
      ) : (
        <div data-score>
          <div style={{ fontFamily: grotesk, fontWeight: 800, fontSize: 22 }}>{nbOk}/{résultats.length} · {Math.round((nbOk / résultats.length) * 100)} % {nbOk === résultats.length ? '🏆' : nbOk >= résultats.length * 0.7 ? '👍' : '💪'}</div>
          <ul style={{ paddingLeft: 18, fontSize: 14, lineHeight: 1.6 }}>{résultats.map((x, k) => <li key={k}>{x.ok ? '✅' : '❌'} {x.q.q} <code>{x.q.r}</code></li>)}</ul>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {résultats.some(x => !x.ok) && <button onClick={() => versMémoriser(résultats.filter(x => !x.ok).map(x => x.q))} style={S.puce(true)}>🧠 Mes erreurs dans Mémoriser</button>}
            <button onClick={() => versMémoriser(QUESTIONS.filter(x => outil === 'tout' || x.outil === outil))} style={S.puce(false)}>🧠 Tout le quiz {outil === 'tout' ? '' : OUTILS_QUIZ[outil]} dans Mémoriser</button>
            <button onClick={() => relancer()} style={S.puce(false)}>↻ Nouvelle série</button>
          </div>
          {avis && <p style={{ margin: '10px 0 0', fontSize: 14 }} data-avis-quiz>{avis}</p>}
        </div>
      )}
    </div>
  )
}
