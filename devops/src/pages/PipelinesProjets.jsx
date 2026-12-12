// Formation « Pipelines CI/CD par la pratique » (Jenkins et GitLab CI, en français) : 8 projets courts, 3 projets
// complets et les notions à maîtriser. Chaque projet donne le même pipeline en Jenkinsfile et en .gitlab-ci.yml.
// La progression (leçons faites, checklists, quiz) reste dans ce navigateur.
import { lazy, Suspense, useEffect, useMemo, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import Icon from '../components/Icon'
import { BoutonIcone } from '../components/UI'
import { grotesk, serif, useTheme, useThemeMode } from '../lib/theme'
import { FOYERS, foyerDeLEspace } from '../lib/foyers'
import Blocs from '../components/pipelines/Blocs'
import { PLAN, DURÉE_TOTALE, durée } from '../lib/pipelines/plan'

const CLÉ = 'react-blocs-pipelines-projets'
const ROUGE = '#d24939'
const lireProgrès = () => { try { return JSON.parse(localStorage.getItem(CLÉ) || '{}') } catch { return {} } }
const chargerContenu = () => import('../lib/pipelines/projets')
const LecteurDemo = lazy(() => import('../components/pipelines/LecteurDemo'))
// Durée de chaque démo (calculée à part pour ne pas charger les scénarios avec le plan)
const DEMOS_DISPO = PLAN.filter(l => l.id !== 'notions').map(l => l.id)

export default function PipelinesProjets() {
  const { espace } = useParams()
  const foyer = FOYERS[foyerDeLEspace(espace)]
  const T = useTheme()
  const { mode, basculer } = useThemeMode()
  const [params, setParams] = useSearchParams()
  const vue = PLAN.some(l => l.id === params.get('vue')) || params.get('vue') === 'demo' ? params.get('vue') : 'plan'
  const [progrès, setProgrès] = useState(lireProgrès)
  const enregistrer = fn => setProgrès(p => { const n = fn(p); try { localStorage.setItem(CLÉ, JSON.stringify(n)) } catch { /* stockage indisponible */ } return n })
  const aller = id => { setParams(id === 'plan' ? {} : { vue: id }, { replace: false }); window.scrollTo({ top: 0, behavior: 'smooth' }) }
  const faites = PLAN.filter(l => progrès.faites?.[l.id])
  const minutesFaites = faites.reduce((n, l) => n + l.durée, 0)
  const état = useMemo(() => ({
    cases: progrès.cases ?? {},
    meilleur: progrès.quiz ?? {},
    cocher: (id, i, n) => enregistrer(p => { const l = [...(p.cases?.[id] ?? Array(n).fill(false))]; l[i] = !l[i]; return { ...p, cases: { ...(p.cases ?? {}), [id]: l } } }),
    score: (id, bonnes, total) => enregistrer(p => ({ ...p, quiz: { ...(p.quiz ?? {}), [id]: Math.max(p.quiz?.[id] ?? 0, Math.round((bonnes / total) * 100)) } })),
  }), [progrès])
  const marquerFaite = id => enregistrer(p => ({ ...p, faites: { ...(p.faites ?? {}), [id]: p.faites?.[id] ? undefined : new Date().toISOString().slice(0, 10) } }))
  const [contenu, setContenu] = useState(null)
  const [échec, setÉchec] = useState(false)
  useEffect(() => {
    if (vue === 'plan' || vue === 'demo' || contenu) return
    let actif = true
    chargerContenu().then(m => { if (actif) setContenu(m.default) }).catch(() => { if (actif) setÉchec(true) })
    return () => { actif = false }
  }, [vue, contenu])
  const leçon = PLAN.find(l => l.id === vue)
  const i = PLAN.findIndex(l => l.id === vue)
  const blocs = leçon && contenu ? contenu[leçon.id] : null
  const autre = espace.endsWith('pro') ? espace.replace(/pro$/, 'perso') : espace.replace(/perso$/, 'pro')
  const S = {
    carte: { background: T.surface, border: `1px solid ${T.border}`, borderRadius: 16, padding: 16, marginBottom: 14 },
    bouton: (plein = false) => ({ minHeight: 44, padding: '0 16px', borderRadius: 12, border: `1px solid ${plein ? T.accent : T.border}`, background: plein ? T.accent : T.surface, color: plein ? T.accentText : T.text, fontFamily: grotesk, fontWeight: 800, fontSize: 14, cursor: 'pointer' }),
  }

  return (
    <div style={{ background: T.bg, minHeight: '100dvh', color: T.text, padding: 'max(18px, env(safe-area-inset-top)) 16px 70px', overflowWrap: 'anywhere' }}>
      <div style={{ maxWidth: 900, margin: '0 auto' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 10 }}>
          <Link to={foyer.accueil} style={{ display: 'flex', alignItems: 'center', gap: 6, color: T.textMuted, fontSize: 13, fontFamily: grotesk, minHeight: 36, textDecoration: 'none' }}><Icon nom="fleche" taille={13} style={{ transform: 'rotate(180deg)' }} /> Accueil</Link>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <div style={{ display: 'flex', background: T.surface, border: `1px solid ${T.border}`, borderRadius: 9, padding: 3 }}>
              {[espace.endsWith('pro') ? autre : espace, espace.endsWith('pro') ? espace : autre].map(e => (
                <Link key={e} to={`/pipelines/${e}${vue !== 'plan' ? `?vue=${vue}` : ''}`} style={{ fontSize: 12, fontFamily: grotesk, fontWeight: 600, padding: '7px 12px', borderRadius: 6, textDecoration: 'none', background: e === espace ? T.accent : 'transparent', color: e === espace ? T.accentText : T.textMuted }}>{e.endsWith('pro') ? 'Pro' : 'Perso'}</Link>
              ))}
            </div>
            <BoutonIcone icon={mode === 'sombre' ? 'soleil' : 'lune'} title={mode === 'sombre' ? 'Thème clair' : 'Thème sombre'} onClick={basculer} />
          </div>
        </div>

        <h1 style={{ fontFamily: serif, fontStyle: 'italic', fontWeight: 500, fontSize: 'clamp(26px, 6vw, 36px)', margin: '0 0 4px', lineHeight: 1.1 }}>🛠️ Pipelines CI/CD par la pratique</h1>
        <p style={{ color: T.textMuted, fontSize: 14.5, margin: '0 0 12px', lineHeight: 1.55 }}>Jenkins et GitLab CI : 8 petits projets, 3 projets complets. Chaque étape expliquée en une phrase, chaque pipeline écrit dans les deux outils.</p>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
          <div style={{ flex: 1, height: 8, borderRadius: 4, background: T.surface2 ?? T.surface }} role="progressbar" aria-valuenow={minutesFaites} aria-valuemin={0} aria-valuemax={DURÉE_TOTALE} aria-label="Avancement">
            <div style={{ width: `${(minutesFaites / DURÉE_TOTALE) * 100}%`, height: '100%', borderRadius: 4, background: '#2e9e6b' }} />
          </div>
          <span style={{ fontFamily: grotesk, fontWeight: 800, fontSize: 13 }}>{faites.length}/{PLAN.length} · {durée(minutesFaites)} / {durée(DURÉE_TOTALE)}</span>
        </div>

        <nav aria-label="Leçons" style={{ display: 'flex', gap: 6, overflowX: 'auto', paddingBottom: 6, marginBottom: 16, scrollbarWidth: 'none' }}>
          {[{ id: 'plan', court: '📋 Plan' }, { id: 'demo', court: '🎬 Démo' }, ...PLAN].map(l => (
            <button key={l.id} type="button" onClick={() => aller(l.id)} aria-current={vue === l.id ? 'page' : undefined} aria-label={l.id === 'plan' ? 'Plan' : l.id === 'demo' ? 'Mode démo' : `${l.num} : ${l.titre}`} style={{
              display: 'flex', alignItems: 'center', gap: 6, minHeight: 42, minWidth: 42, justifyContent: 'center', padding: '0 13px', borderRadius: 21, flexShrink: 0, cursor: 'pointer', fontFamily: grotesk, fontWeight: 700, fontSize: 14,
              background: vue === l.id ? T.accent : T.surface, color: vue === l.id ? T.accentText : T.text, border: `1px solid ${vue === l.id ? T.accent : T.border}`,
            }}>{progrès.faites?.[l.id] ? '✓ ' : ''}{l.court}</button>
          ))}
        </nav>

        {vue === 'plan' && <Plan T={T} S={S} progrès={progrès} aller={aller} />}
        {vue === 'demo' && <ModeDémo T={T} S={S} aller={aller} />}

        {leçon && (
          <article key={vue}>
            <header style={{ ...S.carte, borderTop: `4px solid ${ROUGE}` }}>
              <p style={{ margin: 0, fontFamily: grotesk, fontWeight: 800, fontSize: 13, color: T.textMuted }}>{leçon.num} · ⏱️ {durée(leçon.durée)}</p>
              <h2 style={{ fontFamily: grotesk, fontSize: 24, margin: '4px 0 6px' }}>{leçon.titre}</h2>
              <p style={{ margin: 0, fontSize: 15, lineHeight: 1.6, color: T.textMuted }}>{leçon.but}</p>
            </header>
            {DEMOS_DISPO.includes(leçon.id) && <DémoLeçon key={leçon.id} id={leçon.id} T={T} S={S} />}
            {!blocs ? (
              <div style={S.carte} role="status">{échec ? <p style={{ margin: 0 }}>⚠️ La leçon n'a pas pu être chargée. Vérifie ta connexion puis recharge la page.</p> : <p style={{ margin: 0, color: T.textMuted }}>⏳ Chargement…</p>}</div>
            ) : (
              <>
                <div style={{ ...S.carte, padding: '6px 16px 16px' }}><Blocs blocs={blocs} T={T} état={état} leçon={leçon.id} /></div>
                <div style={{ ...S.carte, display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                  <button type="button" onClick={() => marquerFaite(leçon.id)} style={S.bouton(!progrès.faites?.[leçon.id])}>{progrès.faites?.[leçon.id] ? `✓ Faite le ${progrès.faites[leçon.id]} (annuler)` : '✓ Marquer comme faite'}</button>
                  <span style={{ fontSize: 13.5, color: T.textMuted }}>La progression, les checklists et les quiz restent dans ce navigateur.</span>
                </div>
              </>
            )}
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, marginTop: 6 }}>
              <button type="button" onClick={() => aller(i > 0 ? PLAN[i - 1].id : 'plan')} style={S.bouton(false)}>← {i > 0 ? PLAN[i - 1].num : 'Plan'}</button>
              {i < PLAN.length - 1 && <button type="button" onClick={() => aller(PLAN[i + 1].id)} style={S.bouton(true)}>{PLAN[i + 1].num} →</button>}
            </div>
          </article>
        )}
      </div>
    </div>
  )
}

function Plan({ T, S, progrès, aller }) {
  const suivante = PLAN.find(l => !progrès.faites?.[l.id]) ?? PLAN[0]
  const groupes = [['Mise en place', PLAN.slice(0, 1)], ['8 projets courts', PLAN.slice(1, 9)], ['3 projets complets', PLAN.slice(9, 12)], ['Bilan', PLAN.slice(12)]]
  return (
    <section aria-labelledby="plan-titre">
      <div style={S.carte}>
        <h2 id="plan-titre" style={{ fontFamily: grotesk, fontSize: 22, margin: '0 0 8px' }}>Le principe</h2>
        <p style={{ margin: '0 0 8px', fontSize: 15.5, lineHeight: 1.6 }}>De petits projets pratiques pour comprendre <strong>chaque étape d'un pipeline</strong>, <strong>pourquoi elle existe</strong> et <strong>comment les étapes communiquent</strong> entre elles.</p>
        <ul style={{ margin: '0 0 12px', paddingLeft: 22, fontSize: 15, lineHeight: 1.6 }}>
          <li>Chaque projet : l'objectif, les étapes, le <strong>même pipeline en Jenkinsfile et en .gitlab-ci.yml</strong>, les erreurs fréquentes et un mini-quiz.</li>
          <li>Tout tourne sur ta machine (Docker) et un projet GitLab ; l'étape 0 installe le labo.</li>
        </ul>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button type="button" onClick={() => aller(suivante.id)} style={S.bouton(true)}>{progrès.faites?.[PLAN[0].id] ? `▶ Continuer : ${suivante.num}` : '▶ Commencer'}</button>
          <button type="button" onClick={() => aller('demo')} style={S.bouton(false)}>🎬 Mode démo : voir les pipelines tourner</button>
        </div>
      </div>
      {groupes.map(([titre, leçons]) => (
        <div key={titre}>
          <p style={{ fontFamily: grotesk, fontWeight: 800, fontSize: 12, letterSpacing: '.1em', textTransform: 'uppercase', color: T.textMuted, margin: '18px 0 8px' }}>{titre}</p>
          <ol style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: 8 }}>
            {leçons.map(l => (
              <li key={l.id}>
                <button type="button" onClick={() => aller(l.id)} style={{ ...S.carte, marginBottom: 0, width: '100%', textAlign: 'left', cursor: 'pointer', color: T.text, display: 'flex', gap: 12, alignItems: 'center', borderLeft: `4px solid ${progrès.faites?.[l.id] ? '#2e9e6b' : ROUGE}` }}>
                  <span style={{ flex: '0 0 34px', height: 34, borderRadius: 17, background: progrès.faites?.[l.id] ? '#2e9e6b' : T.accent, color: progrès.faites?.[l.id] ? '#fff' : T.accentText, fontFamily: grotesk, fontWeight: 900, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>{progrès.faites?.[l.id] ? '✓' : l.court}</span>
                  <span style={{ flex: 1, minWidth: 0 }}>
                    <span style={{ display: 'block', fontFamily: grotesk, fontWeight: 800, fontSize: 16 }}>{l.titre}</span>
                    <span style={{ display: 'block', fontSize: 13.5, color: T.textMuted, lineHeight: 1.45 }}>{l.but} · ⏱️ {durée(l.durée)}</span>
                  </span>
                </button>
              </li>
            ))}
          </ol>
        </div>
      ))}
    </section>
  )
}

// Démo d'une leçon : repliée par défaut, chargée seulement quand on l'ouvre.
function DémoLeçon({ id, T, S }) {
  const [ouverte, setOuverte] = useState(false)
  return (
    <section style={{ ...S.carte, padding: ouverte ? 10 : 16 }} aria-label="Démo vidéo">
      {!ouverte
        ? <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <span style={{ fontSize: 26 }}>🎬</span>
            <span style={{ flex: 1, minWidth: 180, fontSize: 14.5, lineHeight: 1.5 }}><strong style={{ fontFamily: grotesk }}>Démo vidéo</strong> : regarde ce projet tourner dans Jenkins et GitLab, étape par étape, avec sous-titres et voix off.</span>
            <button type="button" onClick={() => setOuverte(true)} style={S.bouton(true)}>▶ Regarder</button>
          </div>
        : <>
            <Suspense fallback={<p style={{ margin: 0, color: T.textMuted }}>⏳ Chargement de la démo…</p>}><LecteurDemo id={id} auto /></Suspense>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginTop: 8, flexWrap: 'wrap' }}>
              <span style={{ fontSize: 12.5, color: T.textMuted }}>Simulation : écrans et logs reconstitués pour illustrer la leçon, pas des captures réelles.</span>
              <button type="button" onClick={() => setOuverte(false)} style={{ ...S.bouton(false), minHeight: 36 }}>Fermer</button>
            </div>
          </>}
    </section>
  )
}

// Mode démo : toutes les démos à la suite, comme une playlist.
function ModeDémo({ T, S, aller }) {
  const [courante, setCourante] = useState(DEMOS_DISPO[0])
  const [enchaîner, setEnchaîner] = useState(true)
  const [lancée, setLancée] = useState(false)
  const [n, setN] = useState(0)               // relance la démo même si on retouche la même
  const i = DEMOS_DISPO.indexOf(courante)
  const leçon = PLAN.find(l => l.id === courante)
  const suivante = () => { if (enchaîner && i < DEMOS_DISPO.length - 1) { setCourante(DEMOS_DISPO[i + 1]); setLancée(true) } }
  return (
    <section aria-labelledby="demo-titre">
      <div style={S.carte}>
        <h2 id="demo-titre" style={{ fontFamily: grotesk, fontSize: 22, margin: '0 0 6px' }}>🎬 Mode démo</h2>
        <p style={{ margin: '0 0 10px', fontSize: 15, lineHeight: 1.55 }}>Regarde les pipelines de la formation tourner, comme dans une vidéo : stages, logs, validations, alertes. Sous-titres, voix off (🔇 → 🔊), vitesse et plein écran dans la barre du lecteur.</p>
        <div style={{ display: 'flex', gap: 6, overflowX: 'auto', paddingBottom: 4 }} aria-label="Démos">
          {DEMOS_DISPO.map(id => { const l = PLAN.find(x => x.id === id); return <button key={id} type="button" onClick={() => { setCourante(id); setLancée(true); setN(x => x + 1) }} aria-pressed={courante === id} style={{ ...S.bouton(courante === id), minHeight: 36, fontSize: 13, flexShrink: 0 }}>{l.court} · {l.titre.split(' (')[0].replace(/^Le labo.*/, 'Le labo')}</button> })}
        </div>
        <label style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 8, fontSize: 14 }}><input type="checkbox" checked={enchaîner} onChange={e => setEnchaîner(e.target.checked)} style={{ width: 18, height: 18, accentColor: T.accent }} /> Enchaîner automatiquement la démo suivante</label>
      </div>
      <div style={{ ...S.carte, padding: 10 }}>
        <p style={{ margin: '2px 4px 8px', fontFamily: grotesk, fontWeight: 800 }}>{leçon.num} · {leçon.titre}</p>
        <Suspense fallback={<p style={{ margin: 0, color: T.textMuted }}>⏳ Chargement…</p>}><LecteurDemo key={`${courante}-${n}`} id={courante} auto={lancée} onFin={suivante} /></Suspense>
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, marginTop: 8, flexWrap: 'wrap', alignItems: 'center' }}>
          <span style={{ fontSize: 12.5, color: T.textMuted }}>Simulation : écrans et logs reconstitués, pas des captures réelles.</span>
          <button type="button" onClick={() => aller(courante)} style={{ ...S.bouton(false), minHeight: 36 }}>📖 Lire la leçon</button>
        </div>
      </div>
    </section>
  )
}
