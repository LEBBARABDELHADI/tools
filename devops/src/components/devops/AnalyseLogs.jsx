import { useEffect, useMemo, useRef, useState } from 'react'
import { analyserLogs, rapportMarkdown, masquerSensibles, durée, heure, dateHeure } from '../../lib/analyseLogs'
import { EXEMPLES_ANALYSE } from '../../lib/analyseLogsExemples'
import { grotesk } from '../../lib/theme'
import SectionsAws from './AnalyseLogsAws'

// 🧠 Analyse de logs : tout est calculé dans le navigateur (dans un Web Worker), rien n'est envoyé.

const COULEURS = { FATAL: '#9b1c1c', ERROR: '#d33', WARN: '#c98a00', INFO: '#3b6fd8', DEBUG: '#8a8a8a', '?': '#9a9a9a' }
const NOMS_NIVEAUX = { FATAL: 'Fatal', ERROR: 'Erreur', WARN: 'Avert.', INFO: 'Info', DEBUG: 'Debug', '?': 'Sans niveau' }
const GRAVITÉ = { critique: ['🟥', '#d33'], élevée: ['🟧', '#e8590c'], moyenne: ['🟨', '#c98a00'] }
const NOMS_FORMAT = { json: 'JSON', accès: 'Accès HTTP', klog: 'klog (K8s)', horodaté: 'Texte horodaté', syslog: 'syslog', texte: 'Texte libre', vide: '—', alb: 'ALB (AWS)', vpc: 'VPC Flow Logs', cloudtrail: 'CloudTrail', s3: 'Accès S3', cloudfront: 'CloudFront' }
const mono = 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace'
const PAR_PAGE = 300
const RE_SUSPECT = '/(\\.\\.\\/|etc\\/passwd|wp-admin|wp-login|\\.env\\b|phpmyadmin|union|<script|\\.git\\/)/i'

// Lance l'analyse dans un worker (repli : sur le fil principal si le navigateur refuse).
function créerAnalyseur() {
  let w = null, n = 0
  const attente = new Map()
  try {
    w = new Worker(new URL('../../lib/analyseLogs.worker.js', import.meta.url), { type: 'module' })
    w.onmessage = e => { const f = attente.get(e.data.id); if (f) { attente.delete(e.data.id); f(e.data) } }
    w.onerror = () => { w = null; for (const [id, f] of attente) f({ id, erreur: 'worker' }); attente.clear() }
  } catch { w = null }
  return {
    analyser: texte => new Promise(résoudre => {
      if (!w) { try { résoudre({ r: analyserLogs(texte) }) } catch (err) { résoudre({ erreur: String(err?.message || err) }) } return }
      const id = ++n; attente.set(id, d => (d.erreur === 'worker' ? résoudre({ r: analyserLogs(texte) }) : résoudre(d))); w.postMessage({ id, texte })
    }),
    fermer: () => w?.terminate(),
  }
}

async function lireFichiers(fichiers) {
  const textes = []
  for (const f of fichiers) {
    if (/\.gz$/i.test(f.name) && typeof DecompressionStream !== 'undefined') textes.push(await new Response(f.stream().pipeThrough(new DecompressionStream('gzip'))).text())
    else textes.push(await f.text())
  }
  return textes.join('\n')
}

function filtreTexte(q) {
  if (!q.trim()) return null
  const m = /^\/(.+)\/([a-z]*)$/.exec(q.trim())
  if (m) { try { const re = new RegExp(m[1], m[2].replace('g', '')); return s => re.test(s) } catch { return null } }
  const bas = q.toLowerCase(); return s => s.toLowerCase().includes(bas)
}

export default function AnalyseLogs({ T, S, exemple }) {
  const [texte, setTexte] = useState(exemple?.texte ?? '')
  const [res, setRes] = useState(null)             // { texte, r } ou { texte, erreur }
  const [calcul, setCalcul] = useState(false)
  const [glisse, setGlisse] = useState(false)
  const [nomFichier, setNomFichier] = useState('')
  const [filtres, setFiltres] = useState({})        // motif, requête, problème, source, intervalle:[t0,t1]
  const [niveauxVus, setNiveauxVus] = useState(null) // null = tous
  const [recherche, setRecherche] = useState('')
  const [affichés, setAffichés] = useState(PAR_PAGE)
  const [tousMotifs, setTousMotifs] = useState(false)
  const [copié, setCopié] = useState(false)
  const analyseur = useRef(null), compteur = useRef(0), zoneLignes = useRef(null), entréeFichier = useRef(null)

  useEffect(() => { const a = créerAnalyseur(); analyseur.current = a; return () => a.fermer() }, [])
  useEffect(() => {
    const id = ++compteur.current
    if (!texte.trim()) return undefined
    const minuteur = setTimeout(() => {
      setCalcul(true)
      const a = analyseur.current || créerAnalyseur()
      a.analyser(texte).then(d => {
        if (id !== compteur.current) return
        setRes({ texte, ...d }); setCalcul(false); setFiltres({}); setNiveauxVus(null); setRecherche(''); setAffichés(PAR_PAGE)
      })
    }, texte.length > 300000 ? 30 : 350)
    return () => clearTimeout(minuteur)
  }, [texte])

  const r = texte.trim() && res?.r ? res.r : null
  const motifParId = useMemo(() => new Map((r?.motifs || []).map(g => [g.id, g])), [r])
  const filtrées = useMemo(() => {
    if (!r) return []
    const ft = filtreTexte(recherche), f = filtres
    return r.évts.filter(e => (!niveauxVus || niveauxVus.includes(e.n)) && (f.motif == null || e.p === f.motif) && (!f.requête || e.r === f.requête) && (!f.problème || e.q === f.problème) && (!f.source || e.s === f.source)
      && (!f.intervalle || (e.t != null && e.t >= f.intervalle[0] && e.t < f.intervalle[1])) && (!ft || ft(e.b) || ft(e.m) || (e.x.length > 0 && ft(e.x.join('\n')))))
  }, [r, recherche, filtres, niveauxVus])

  const charger = async fichiers => {
    if (!fichiers?.length) return
    setNomFichier([...fichiers].map(f => f.name).join(', '))
    try { setTexte(await lireFichiers([...fichiers])) } catch (err) { setRes({ texte: '', erreur: `Lecture impossible : ${err.message}` }) }
  }
  const voirLignes = (f, extra) => {
    setFiltres(f); if (extra?.niveaux !== undefined) setNiveauxVus(extra.niveaux); if (extra?.recherche !== undefined) setRecherche(extra.recherche); setAffichés(PAR_PAGE)
    setTimeout(() => zoneLignes.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 30)
  }
  const exporter = mode => {
    const md = rapportMarkdown(r)
    if (mode === 'copier') { navigator.clipboard?.writeText(md).then(() => { setCopié(true); setTimeout(() => setCopié(false), 1500) }); return }
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([md], { type: 'text/markdown' })); a.download = 'analyse-logs.md'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000)
  }

  const petit = { ...S.puce(false), minHeight: 32, fontSize: 12.5, padding: '0 10px' }
  const cases = { padding: '6px 8px', borderBottom: `1px solid ${T.border}`, fontSize: 13, textAlign: 'left', verticalAlign: 'top' }

  return (
    <>
      <div style={{ ...S.carte, outline: glisse ? `2px dashed ${T.accent}` : 'none' }}
        onDragOver={e => { e.preventDefault(); setGlisse(true) }} onDragLeave={() => setGlisse(false)} onDrop={e => { e.preventDefault(); setGlisse(false); charger(e.dataTransfer.files) }}>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 10 }}>
          <button onClick={() => entréeFichier.current?.click()} style={S.puce(true)}>📂 Ouvrir un fichier</button>
          {EXEMPLES_ANALYSE.filter(x => !x.aws).map(x => <button key={x.id} onClick={() => { setNomFichier(''); setTexte(x.texte) }} style={S.puce(false)}>{x.nom}</button>)}
          {texte && <button onClick={() => { setTexte(''); setNomFichier('') }} style={S.puce(false)}>✕ Vider</button>}
          <input ref={entréeFichier} type="file" multiple accept=".log,.txt,.json,.jsonl,.out,.gz,text/*,application/json,application/gzip" onChange={e => { charger(e.target.files); e.target.value = '' }} style={{ display: 'none' }} aria-label="Fichiers de log" />
        </div>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center', marginBottom: 10 }}>
          <span style={{ fontSize: 12.5, color: T.textMuted, fontFamily: grotesk, fontWeight: 700 }}>Exemples AWS :</span>
          {EXEMPLES_ANALYSE.filter(x => x.aws).map(x => <button key={x.id} onClick={() => { setNomFichier(''); setTexte(x.texte) }} style={{ ...S.puce(false), minHeight: 34, fontSize: 12.5 }}>{x.nom}</button>)}
        </div>
        <textarea value={texte.length > 200000 ? `${texte.slice(0, 200000)}\n… (${(texte.length / 1e6).toFixed(1)} Mo chargés, aperçu tronqué ; l'analyse porte sur tout le fichier)` : texte} readOnly={texte.length > 200000}
          onChange={e => setTexte(e.target.value)} rows={8} spellCheck={false} aria-label="Logs à analyser"
          placeholder={'Colle tes logs ici, ou glisse un fichier (.log, .txt, .json, .gz).\nFormats reconnus : JSON, nginx / Apache, syslog, Kubernetes (klog), lignes horodatées (Java, Python, Node…), et AWS : ALB, VPC Flow Logs, CloudTrail, accès S3, CloudFront.'}
          style={{ ...S.champ, resize: 'vertical', fontSize: 12.5, whiteSpace: 'pre', overflowX: 'auto' }} />
        <p style={{ fontSize: 12.5, color: T.textMuted, margin: '6px 0 0', lineHeight: 1.5 }}>
          {nomFichier ? `📄 ${nomFichier} · ` : ''}{calcul ? '⏳ Analyse en cours…' : '🔒 Analyse 100 % locale : rien ne quitte ton téléphone ou ton ordinateur.'}
        </p>
      </div>

      {res?.erreur && texte.trim() && <div style={S.carte}><p style={{ margin: 0, color: T.danger }}>❌ {res.erreur}</p></div>}

      {r && (
        <>
          {/* Résumé */}
          <section style={{ ...S.carte, borderLeft: `4px solid ${r.nbErreurs ? '#d33' : '#2e9e6b'}` }} aria-label="Résumé">
            <Titre S={S} droite={<span style={{ display: 'flex', gap: 6 }}><button onClick={() => exporter('copier')} style={petit}>{copié ? '✓ Copié' : '📋 Copier le rapport'}</button><button onClick={() => exporter('télécharger')} style={petit}>⬇️ .md</button></span>}>🧠 Ce qu'il faut retenir</Titre>
            <ul style={{ margin: 0, paddingLeft: 18, lineHeight: 1.55, fontSize: 14.5 }}>
              {r.résumé.map((x, k) => <li key={k} style={{ marginBottom: 4, fontWeight: /^(Cause probable|Pic d'erreurs)/.test(x) ? 700 : 400, color: /^Attention/.test(x) ? '#b07400' : undefined }}>{x}</li>)}
            </ul>
          </section>

          {/* Chiffres */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: 8, marginBottom: 12 }}>
            {[['Événements', r.évts.length.toLocaleString('fr-FR'), `${r.nbLignes.toLocaleString('fr-FR')} lignes`],
              ['Erreurs', (r.nbErreurs).toLocaleString('fr-FR'), `${r.pct} %`, r.nbErreurs ? '#d33' : '#2e9e6b'],
              ['Avertissements', (r.niveaux.WARN || 0).toLocaleString('fr-FR'), '', r.niveaux.WARN ? '#c98a00' : undefined],
              ['Période', r.début != null ? durée(r.fin - r.début) : '—', r.début != null ? `${heure(r.début)} → ${heure(r.fin)}` : 'pas de date'],
              ['Sortes de messages', r.motifs.length.toLocaleString('fr-FR'), NOMS_FORMAT[r.format]]].map(([n, v, s, c]) => (
              <div key={n} style={{ ...S.carte, marginBottom: 0, padding: 10 }}>
                <div style={{ fontSize: 11.5, color: T.textMuted, fontFamily: grotesk, fontWeight: 700 }}>{n}</div>
                <div style={{ fontSize: 22, fontFamily: grotesk, fontWeight: 800, color: c }}>{v}</div>
                <div style={{ fontSize: 12, color: T.textMuted }}>{s}</div>
              </div>
            ))}
          </div>

          {/* Histogramme */}
          {r.histogramme.length > 1 && <Histogramme T={T} S={S} r={r} intervalle={filtres.intervalle} choisir={iv => voirLignes(iv ? { intervalle: iv } : {})} />}

          {/* Problèmes reconnus */}
          {r.problèmes.length > 0 && (
            <section style={S.carte} aria-label="Problèmes reconnus">
              <Titre S={S}>🩺 Problèmes reconnus</Titre>
              {r.problèmes.map(p => (
                <details key={p.id} open={r.problèmes.length <= 2} style={{ padding: '8px 10px', borderRadius: 10, background: T.bg, borderLeft: `4px solid ${GRAVITÉ[p.gravité][1]}`, marginBottom: 8 }}>
                  <summary style={{ cursor: 'pointer', fontFamily: grotesk, fontWeight: 800, fontSize: 14.5 }}>{GRAVITÉ[p.gravité][0]} {p.titre} <span style={{ color: T.textMuted, fontWeight: 600 }}>· {p.nb} fois · gravité {p.gravité}{p.premier != null ? ` · dès ${heure(p.premier)}` : ''}</span></summary>
                  <p style={{ margin: '8px 0 6px', fontSize: 14, lineHeight: 1.5 }}>{p.explication}</p>
                  <p style={{ ...S.étiquette, margin: '8px 0 4px' }}>Que faire</p>
                  <ol style={{ margin: 0, paddingLeft: 20, fontSize: 14, lineHeight: 1.55 }}>{p.actions.map(a => <li key={a}>{a}</li>)}</ol>
                  <code style={{ display: 'block', marginTop: 8, fontSize: 12, color: T.textMuted, wordBreak: 'break-all' }}>{r.évts[p.exemple].b.slice(0, 300)}</code>
                  <button onClick={() => voirLignes({ problème: p.id })} style={{ ...petit, marginTop: 8 }}>🔍 Voir les {p.nb} lignes</button>
                </details>
              ))}
            </section>
          )}

          {/* Tendances */}
          {r.tendances.length > 0 && (
            <section style={S.carte} aria-label="Tendances">
              <Titre S={S}>📈 Signes avant-coureurs</Titre>
              {r.tendances.slice(0, 5).map(t => (
                <div key={t.id} style={{ padding: '6px 0', borderBottom: `1px dashed ${T.border}`, fontSize: 14 }}>
                  <strong style={{ color: t.sens === 'hausse' ? '#e8590c' : '#3b6fd8' }}>{t.sens === 'hausse' ? '↗' : '↘'} {t.de.toLocaleString('fr-FR')} → {t.à.toLocaleString('fr-FR')}</strong> entre {heure(t.premier)} et {heure(t.dernier)} ({t.nb} mesures)
                  <code style={{ display: 'block', fontSize: 12.5, color: T.textMuted, wordBreak: 'break-all' }}>{t.modèle}</code>
                  <button onClick={() => voirLignes({ motif: t.id })} style={{ ...petit, marginTop: 4 }}>🔍 Voir</button>
                </div>
              ))}
            </section>
          )}

          {/* Motifs */}
          <section style={S.carte} aria-label="Motifs">
            <Titre S={S} droite={r.motifs.length > 12 && <button onClick={() => setTousMotifs(x => !x)} style={petit}>{tousMotifs ? 'Réduire' : `Tout voir (${r.motifs.length})`}</button>}>🧩 Messages regroupés par motif</Titre>
            <p style={{ fontSize: 12.5, color: T.textMuted, margin: '0 0 8px', lineHeight: 1.5 }}>Les valeurs qui changent (nombres, identifiants, adresses, dates) sont remplacées par &lt;n&gt;, &lt;v&gt;, &lt;ip&gt;… : chaque ligne ci-dessous est une « sorte » de message. Touche-en une pour voir ses lignes.</p>
            {(tousMotifs ? r.motifs : r.motifs.slice(0, 12)).map(g => {
              const max = r.motifs.reduce((m, x) => (x.nb > m ? x.nb : m), 1)
              return (
                <button key={g.id} onClick={() => voirLignes({ motif: g.id }, { niveaux: null })} style={{ display: 'block', width: '100%', textAlign: 'left', background: 'transparent', border: 'none', borderBottom: `1px dashed ${T.border}`, padding: '7px 0', cursor: 'pointer', color: T.text }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <Badge n={g.niveau} />
                    <strong style={{ fontFamily: grotesk, fontSize: 14 }}>{g.nb.toLocaleString('fr-FR')}×</strong>
                    {g.nouveau && <span style={{ fontSize: 11.5, fontWeight: 800, color: '#d33', fontFamily: grotesk }}>🆕 NOUVEAU</span>}
                    <span style={{ fontSize: 12, color: T.textMuted }}>{g.premier != null ? (g.premier === g.dernier ? heure(g.premier) : `${heure(g.premier)} → ${heure(g.dernier)}`) : ''}</span>
                  </div>
                  <div style={{ height: 4, borderRadius: 2, background: T.surface2, margin: '5px 0' }}><div style={{ height: '100%', width: `${Math.max(1, (g.nb / max) * 100)}%`, borderRadius: 2, background: COULEURS[g.niveau] }} /></div>
                  <code style={{ fontSize: 12.5, wordBreak: 'break-all', fontFamily: mono }}>{g.modèle}</code>
                </button>
              )
            })}
          </section>

          {/* Exceptions */}
          {r.exceptions.length > 0 && (
            <section style={S.carte} aria-label="Exceptions">
              <Titre S={S}>💥 Exceptions</Titre>
              {r.exceptions.slice(0, 10).map(x => { const e = r.évts[x.exemple]; return (
                <details key={x.type} style={{ padding: '6px 0', borderBottom: `1px dashed ${T.border}` }}>
                  <summary style={{ cursor: 'pointer', fontSize: 14 }}><code style={{ fontWeight: 700, wordBreak: 'break-all' }}>{x.type}</code> <span style={{ color: T.textMuted }}>· {x.nb} fois{x.premier != null ? ` · dès ${heure(x.premier)}` : ''}</span></summary>
                  <pre style={{ margin: '6px 0 0', padding: 8, borderRadius: 8, background: T.bg, fontSize: 12, lineHeight: 1.45, overflowX: 'auto', fontFamily: mono }}>{[e.b, ...e.x].slice(0, 25).join('\n')}</pre>
                </details>
              ) })}
            </section>
          )}

          {/* AWS */}
          <SectionsAws T={T} S={S} aws={r.aws} voir={q => voirLignes({}, { recherche: q, niveaux: null })} />

          {/* HTTP */}
          {r.http && <SectionHttp T={T} S={S} h={r.http} petit={petit} cases={cases} voir={(q, niv) => voirLignes({}, { recherche: q, niveaux: niv ?? null })} />}

          {/* Requêtes en erreur */}
          {r.requêtes.length > 0 && (
            <section style={S.carte} aria-label="Requêtes en erreur">
              <Titre S={S}>🔗 Requêtes en erreur (suivies par identifiant)</Titre>
              <p style={{ fontSize: 12.5, color: T.textMuted, margin: '0 0 6px' }}>« Suivre » affiche toutes les lignes d'une même requête (requestId, traceId…), dans l'ordre : on voit ce qui s'est passé avant l'erreur.</p>
              {r.requêtes.slice(0, 8).map(x => (
                <div key={x.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, padding: '6px 0', borderBottom: `1px dashed ${T.border}` }}>
                  <span style={{ fontSize: 13.5, minWidth: 0 }}><code style={{ wordBreak: 'break-all' }}>{x.id}</code> <span style={{ color: T.textMuted }}>· {x.nb} ligne(s), {x.erreurs} erreur(s)</span></span>
                  <button onClick={() => voirLignes({ requête: x.id }, { niveaux: null })} style={petit}>Suivre</button>
                </div>
              ))}
            </section>
          )}

          {/* Données sensibles */}
          {r.sensibles.length > 0 && (
            <section style={{ ...S.carte, borderLeft: '4px solid #c98a00' }} aria-label="Données sensibles">
              <Titre S={S}>⚠️ Données sensibles dans ces logs</Titre>
              <p style={{ margin: '0 0 8px', fontSize: 14 }}>{r.sensibles.map(s => `${s.nom} (${s.nb})`).join(' · ')}</p>
              <p style={{ margin: '0 0 8px', fontSize: 13, color: T.textMuted, lineHeight: 1.5 }}>Une application ne devrait jamais écrire de mot de passe ou de jeton dans ses logs. Masque-les avant de copier ces lignes dans un ticket.</p>
              <button onClick={() => setTexte(t => masquerSensibles(t))} style={petit}>🙈 Masquer dans le texte</button>
            </section>
          )}

          {/* Sources */}
          {r.sources.length > 1 && (
            <section style={S.carte} aria-label="Sources">
              <Titre S={S}>🏷️ Sources (logger, service)</Titre>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>{r.sources.map(([s, n]) => <button key={s} onClick={() => voirLignes({ source: s }, { niveaux: null })} style={{ ...petit, fontFamily: mono, fontWeight: 400 }}>{s} · {n}</button>)}</div>
            </section>
          )}

          {/* Explorateur de lignes */}
          <section ref={zoneLignes} style={{ ...S.carte, scrollMarginTop: 12 }} aria-label="Lignes">
            <Titre S={S}>📜 Lignes</Titre>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 8 }}>
              {['FATAL', 'ERROR', 'WARN', 'INFO', 'DEBUG', '?'].filter(n => r.niveaux[n]).map(n => {
                const actif = !niveauxVus || niveauxVus.includes(n)
                return <button key={n} aria-pressed={actif} onClick={() => setNiveauxVus(v => { const base = v || Object.keys(r.niveaux); const s = base.includes(n) ? base.filter(x => x !== n) : [...base, n]; return s.length === Object.keys(r.niveaux).length ? null : s })}
                  style={{ ...petit, background: actif ? `${COULEURS[n]}22` : T.surface, borderColor: actif ? COULEURS[n] : T.border, color: actif ? COULEURS[n] : T.textMuted }}>{NOMS_NIVEAUX[n]} · {r.niveaux[n].toLocaleString('fr-FR')}</button>
              })}
              {(r.niveaux.ERROR || r.niveaux.FATAL) && <button onClick={() => setNiveauxVus(['FATAL', 'ERROR'])} style={petit}>Erreurs seulement</button>}
            </div>
            <input value={recherche} onChange={e => { setRecherche(e.target.value); setAffichés(PAR_PAGE) }} placeholder="Chercher (texte, ou /expression/i)" aria-label="Chercher dans les lignes" style={{ ...S.champ, fontSize: 14 }} />
            {Object.keys(filtres).length > 0 && (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 8 }}>
                {filtres.motif != null && <Puce T={T} texte={`Motif : ${(motifParId.get(filtres.motif)?.modèle || '').slice(0, 50)}`} ôter={() => setFiltres({})} />}
                {filtres.requête && <Puce T={T} texte={`Requête ${filtres.requête}`} ôter={() => setFiltres({})} />}
                {filtres.problème && <Puce T={T} texte={`Problème : ${r.problèmes.find(p => p.id === filtres.problème)?.titre}`} ôter={() => setFiltres({})} />}
                {filtres.source && <Puce T={T} texte={`Source : ${filtres.source}`} ôter={() => setFiltres({})} />}
                {filtres.intervalle && <Puce T={T} texte={`${heure(filtres.intervalle[0])} → ${heure(filtres.intervalle[1])}`} ôter={() => setFiltres({})} />}
              </div>
            )}
            <p style={{ fontSize: 12.5, color: T.textMuted, margin: '8px 0 6px' }}>{filtrées.length.toLocaleString('fr-FR')} événement(s) sur {r.évts.length.toLocaleString('fr-FR')}</p>
            <div style={{ display: 'flex', flexDirection: 'column' }}>
              {filtrées.slice(0, affichés).map(e => (
                <div key={e.l} style={{ padding: '5px 0', borderBottom: `1px solid ${T.border}`, fontFamily: mono, fontSize: 12.5, lineHeight: 1.45 }}>
                  <div style={{ display: 'flex', gap: 6, alignItems: 'baseline', flexWrap: 'wrap' }}>
                    <span style={{ color: T.textMuted }}>{e.t != null ? heure(e.t) : `L${e.l}`}</span>
                    <Badge n={e.n} />
                    {e.s && <span style={{ color: T.accent }}>{e.s}</span>}
                    {e.r && filtres.requête !== e.r && <button onClick={() => voirLignes({ requête: e.r }, { niveaux: null })} title="Suivre cette requête" style={{ border: `1px solid ${T.border}`, background: T.surface, color: T.textMuted, borderRadius: 6, fontSize: 11, padding: '0 6px', cursor: 'pointer' }}>🔗 {e.r.slice(0, 10)}</button>}
                  </div>
                  <div style={{ wordBreak: 'break-word', whiteSpace: 'pre-wrap', color: e.n === 'ERROR' || e.n === 'FATAL' ? COULEURS.ERROR : T.text }}>{e.m}</div>
                  {e.x.length > 0 && <details><summary style={{ cursor: 'pointer', color: T.textMuted, fontFamily: grotesk, fontSize: 12 }}>+ {e.x.length} ligne(s) de suite (pile d'appels)</summary><pre style={{ margin: '4px 0 0', fontSize: 11.5, overflowX: 'auto', color: T.textMuted }}>{e.x.join('\n')}</pre></details>}
                </div>
              ))}
            </div>
            {filtrées.length > affichés && <button onClick={() => setAffichés(n => n + PAR_PAGE)} style={{ ...S.puce(false), marginTop: 10 }}>Afficher {Math.min(PAR_PAGE, filtrées.length - affichés)} de plus</button>}
          </section>
          {r.tronqué && <p style={{ fontSize: 12.5, color: '#b07400' }}>⚠️ Fichier très long : seules les {r.nbLignes.toLocaleString('fr-FR')} premières lignes ont été analysées.</p>}
          <p style={{ fontSize: 12, color: T.textMuted, lineHeight: 1.5 }}>ℹ️ L'« intelligence » de l'outil repose sur des règles et des statistiques calculées sur ton appareil (pas d'IA en ligne) : une cause probable reste une piste à vérifier, pas une certitude.</p>
        </>
      )}
    </>
  )
}

function Badge({ n }) {
  return <span style={{ display: 'inline-block', minWidth: 46, textAlign: 'center', padding: '1px 6px', borderRadius: 6, background: `${COULEURS[n]}22`, color: COULEURS[n], fontFamily: grotesk, fontWeight: 800, fontSize: 11.5 }}>{n === '?' ? '—' : n}</span>
}

function Titre({ S, children, droite }) {
  return <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 8 }}><p style={{ ...S.étiquette, margin: 0 }}>{children}</p>{droite}</div>
}

function Puce({ T, texte, ôter }) {
  return <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '4px 4px 4px 10px', borderRadius: 16, background: `${T.accent}22`, color: T.text, fontSize: 12.5, maxWidth: '100%' }}>
    <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{texte}</span>
    <button onClick={ôter} aria-label="Retirer le filtre" style={{ border: 'none', background: T.surface, color: T.text, borderRadius: 10, width: 22, height: 22, cursor: 'pointer' }}>✕</button>
  </span>
}

function Histogramme({ T, S, r, intervalle, choisir }) {
  const h = r.histogramme, L = 600, H = 130, bas = 112, n = h.length, l = L / n
  const max = Math.max(1, ...h.map(b => b.total))
  const étiquettes = [0, Math.floor(n / 2), n - 1]
  return (
    <section style={S.carte} aria-label="Chronologie">
      <Titre S={S} droite={intervalle && <button onClick={() => choisir(null)} style={{ ...S.puce(false), minHeight: 30, fontSize: 12 }}>✕ Toute la période</button>}>📊 Chronologie (une barre = {durée(r.pas)})</Titre>
      <svg viewBox={`0 0 ${L} ${H}`} style={{ width: '100%', height: 'auto', display: 'block', touchAction: 'manipulation' }} role="img" aria-label="Nombre de lignes et d'erreurs dans le temps">
        {r.pics.map((p, k) => { const i0 = h.findIndex(b => b.t === p.t), i1 = h.findIndex(b => b.t + r.pas === p.tFin); return <rect key={k} x={i0 * l} y={0} width={(i1 - i0 + 1) * l} height={bas} fill="#d33" opacity={0.08} /> })}
        {h.map((b, k) => {
          const ht = (b.total / max) * (bas - 12), he = (b.erreurs / max) * (bas - 12), ha = (b.avert / max) * (bas - 12), choisi = intervalle && intervalle[0] === b.t
          return (
            <g key={k} onClick={() => choisir(choisi ? null : [b.t, b.t + r.pas])} style={{ cursor: 'pointer' }}>
              <rect x={k * l} y={0} width={l} height={bas} fill={choisi ? T.accent : 'transparent'} opacity={0.15} />
              <rect x={k * l + l * 0.12} y={bas - ht} width={l * 0.76} height={ht} fill={T.textMuted} opacity={0.35} rx={1} />
              <rect x={k * l + l * 0.12} y={bas - he - ha} width={l * 0.76} height={ha} fill="#c98a00" rx={1} />
              <rect x={k * l + l * 0.12} y={bas - he} width={l * 0.76} height={he} fill="#d33" rx={1} />
              <title>{`${dateHeure(b.t)} : ${b.total} lignes, ${b.erreurs} erreurs, ${b.avert} avertissements`}</title>
            </g>
          )
        })}
        <line x1={0} x2={L} y1={bas} y2={bas} stroke={T.border} />
        {étiquettes.map((k, j) => <text key={j} x={Math.min(L - 2, Math.max(2, k * l + l / 2))} y={H - 4} fontSize={11} fill={T.textMuted} textAnchor={j === 0 ? 'start' : j === 2 ? 'end' : 'middle'}>{heure(h[k].t)}</text>)}
      </svg>
      <p style={{ fontSize: 12, color: T.textMuted, margin: '6px 0 0' }}><span style={{ color: '#d33' }}>■</span> erreurs · <span style={{ color: '#c98a00' }}>■</span> avertissements · <span style={{ opacity: 0.6 }}>■</span> total{r.pics.length > 0 && <> · <span style={{ background: 'rgba(221,51,51,.15)', padding: '0 4px' }}>zone rosée</span> = pic d'erreurs</>} · touche une barre pour voir ses lignes</p>
    </section>
  )
}

function SectionHttp({ T, S, h, petit, cases, voir }) {
  const couleur = c => (c.startsWith('5') ? '#d33' : c.startsWith('4') ? '#c98a00' : c.startsWith('3') ? '#3b6fd8' : '#2e9e6b')
  const s = x => (x == null ? '—' : x < 1 ? `${Math.round(x * 1000)} ms` : `${x.toFixed(1)} s`)
  return (
    <section style={S.carte} aria-label="Trafic HTTP">
      <Titre S={S}>🌐 Trafic HTTP</Titre>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 10 }}>
        {Object.entries(h.codes).sort().map(([c, n]) => <button key={c} onClick={() => voir(`/" ${c} /`)} style={{ ...petit, color: couleur(c), borderColor: couleur(c) }}>{c} · {n} ({Math.round((n / h.total) * 1000) / 10} %)</button>)}
      </div>
      {h.urlsErreurs.length > 0 && <>
        <p style={{ ...S.étiquette, marginTop: 6 }}>URL en erreur</p>
        <div style={{ overflowX: 'auto' }}><table style={{ borderCollapse: 'collapse', width: '100%' }}><thead><tr><th style={cases}>URL</th><th style={cases}>Appels</th><th style={cases}>5xx</th><th style={cases}>4xx</th></tr></thead>
          <tbody>{h.urlsErreurs.slice(0, 6).map(u => <tr key={u.url}><td style={{ ...cases, wordBreak: 'break-all' }}><code>{u.url}</code></td><td style={cases}>{u.nb}</td><td style={{ ...cases, color: u.erreurs5 ? '#d33' : undefined, fontWeight: u.erreurs5 ? 700 : 400 }}>{u.erreurs5}</td><td style={cases}>{u.erreurs4}</td></tr>)}</tbody></table></div>
      </>}
      {h.plusLentes.length > 0 && h.plusLentes[0].max != null && <>
        <p style={{ ...S.étiquette, marginTop: 12 }}>Les plus lentes</p>
        <div style={{ overflowX: 'auto' }}><table style={{ borderCollapse: 'collapse', width: '100%' }}><thead><tr><th style={cases}>URL</th><th style={cases}>Max</th><th style={cases}>Moyenne</th></tr></thead>
          <tbody>{h.plusLentes.map(u => <tr key={u.url}><td style={{ ...cases, wordBreak: 'break-all' }}><code>{u.url}</code></td><td style={{ ...cases, color: u.max >= 5 ? '#d33' : u.max >= 1 ? '#c98a00' : undefined }}>{s(u.max)}</td><td style={cases}>{s(u.moyenne)}</td></tr>)}</tbody></table></div>
      </>}
      <p style={{ ...S.étiquette, marginTop: 12 }}>Adresses IP les plus actives</p>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>{h.topIps.map(x => <button key={x.ip} onClick={() => voir(x.ip)} style={{ ...petit, fontFamily: mono, fontWeight: 400 }}>{x.ip} · {x.nb}</button>)}</div>
      {(h.robots.length > 0 || h.suspects > 0) && <div style={{ marginTop: 12, padding: '8px 10px', borderRadius: 10, background: T.bg, borderLeft: `4px solid ${h.suspects ? '#d33' : T.border}`, fontSize: 14, lineHeight: 1.5 }}>
        {h.robots.length > 0 && <div>🤖 Robots et outils : {h.robots.map(x => `${x.a} (${x.nb})`).join(', ')}</div>}
        {h.suspects > 0 && <div>🚨 {h.suspects} requête(s) suspecte(s) : recherche de fichiers sensibles (.env, .git, /etc/passwd) ou injection SQL. Elles ont échoué (404) si ton serveur est bien configuré ; bloque l'adresse si elles sont nombreuses. <button onClick={() => voir(RE_SUSPECT)} style={{ ...petit, marginTop: 4 }}>🔍 Voir</button></div>}
      </div>}
    </section>
  )
}
