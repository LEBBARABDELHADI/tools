import { useCallback, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import Icon from '../components/Icon'
import Jungle from '../components/tarzan/Jungle'
import Cinema from '../components/tarzan/Cinema'
import { BoutonIcone } from '../components/UI'
import { grotesk, serif, useTheme, useThemeMode } from '../lib/theme'
import { NIVEAUX, ID } from '../lib/tarzan/niveaux'
import { CLÉ, VERSION, CRITÈRES, SUCCÈS, NIVEAUX_NORMAUX, migrer, profilVide, appliquerFin, débloqué, pourcentage, pourcentageTotal, séquenceOuverte, étoilesTotal } from '../lib/tarzan/progression'
import { SÉQUENCES, ORDRE_CINÉMA } from '../lib/tarzan/sequences'

const VERT = '#2f8e3a', OR = '#ffd24a'

function lire() {
  try {
    const brut = localStorage.getItem(CLÉ)
    if (!brut) return profilVide()
    try {
      const p = JSON.parse(brut)
      // ancienne sauvegarde (niveaux indexés par numéro) : copie de sécurité avant la conversion
      if (p.version !== VERSION && !localStorage.getItem(CLÉ + '.v1')) localStorage.setItem(CLÉ + '.v1', brut)
      return migrer(p)
    } catch {
      localStorage.setItem(CLÉ + '.sauvegarde', brut)
      return { ...profilVide(), avertissement: true }
    }
  } catch { return profilVide() }
}
const écrire = p => { try { localStorage.setItem(CLÉ, JSON.stringify(p)) } catch { /* stockage indisponible */ } }

const DIFFS = [['Facile', 'Plus de vies de santé, ennemis plus lents, conseils de Terk'], ['Moyen', 'Réglage standard, conseils de Terk'], ['Difficile', 'Moins de santé, ennemis plus rapides, pas de conseils']]
const FONDS = ['linear-gradient(135deg,#1f6a3a,#58b86a)', 'linear-gradient(135deg,#a8501f,#f0a850)', 'linear-gradient(135deg,#3a2f66,#d4705a)', 'linear-gradient(135deg,#0b4f63,#3aa89c)', 'linear-gradient(135deg,#3a3a5a,#a87a5a)', 'linear-gradient(135deg,#3f5a2a,#a8b45a)', 'linear-gradient(135deg,#0e1430,#3a4a8a)']

export default function Tarzan() {
  const { espace } = useParams()
  const T = useTheme()
  const { mode, basculer } = useThemeMode()
  const [params, setParams] = useSearchParams()
  const [profil, setProfil] = useState(lire)
  const [introFaite, setIntroFaite] = useState({})   // niveaux dont la séquence d'introduction a été jouée ou passée pendant cette visite
  const paramN = params.get('niveau'), n = Math.max(0, Math.min(NIVEAUX.length - 1, /^\d+$/.test(paramN || '') ? parseInt(paramN, 10) - 1 : Math.max(0, ID(paramN || ''))))
  const jouer = params.get('jeu') === 'jungle'
  const cinéma = SÉQUENCES[params.get('cinema')] ? params.get('cinema') : null
  const niveaux = profil.niveaux || {}
  const diff = profil.diff ?? 1
  const ouvert = i => débloqué(niveaux, i)
  const idNiveau = NIVEAUX[n].id
  const intro = jouer && !cinéma && !profil.sansCinéma && !!SÉQUENCES[idNiveau] && !profil.vus?.[idNiveau] && !introFaite[idNiveau]
  const marquerVu = id => { setIntroFaite(x => ({ ...x, [id]: true })); setProfil(p => { const nv = { ...p, vus: { ...(p.vus || {}), [id]: true } }; écrire(nv); return nv }) }
  const réglerCinéma = v => setProfil(p => { const nv = { ...p, sansCinéma: !v }; écrire(nv); return nv })
  const kicker = id => { const i = NIVEAUX.findIndex(q => q.id === id); return i < 0 ? (id === 'fin' ? 'FIN' : 'SECRET') : NIVEAUX[i].bonus ? 'NIVEAU BONUS' : `NIVEAU ${i + 1}` }
  const changerDiff = d => setProfil(p => { const nv = { ...p, diff: d }; écrire(nv); return nv })
  const fin = useCallback(b => {
    setProfil(p => { const nv = appliquerFin(p, b, new Date().toISOString().slice(0, 10)); écrire(nv); return nv })
  }, [])
  const carte = { background: T.surface, border: `1px solid ${T.border}`, borderRadius: 16, padding: 16, marginBottom: 14 }
  const titre = { fontFamily: grotesk, fontSize: 11.5, fontWeight: 800, letterSpacing: '.1em', textTransform: 'uppercase', color: T.textMuted, margin: '0 0 10px' }
  const totalÉtoiles = étoilesTotal(niveaux)
  const TOUS = [...SUCCÈS.slice(0, 7), ['maître', '👑', 'Légende de la jungle', `Obtenir les ${NIVEAUX_NORMAUX * 3} étoiles`], ...SUCCÈS.slice(7)]
  const total = pourcentageTotal(niveaux)
  const choisirApparence = a => setProfil(p => { const nv = { ...p, apparence: a }; écrire(nv); return nv })
  const lancer = i => setParams({ jeu: 'jungle', niveau: String(i + 1) })
  const menu = () => setParams({}, { replace: true })
  return (
    <div style={{ background: T.bg, minHeight: '100dvh', color: T.text, padding: 'max(18px, env(safe-area-inset-top)) 16px 70px' }}>
      <div style={{ maxWidth: 880, margin: '0 auto' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 10 }}>
          {jouer || cinéma
            ? <button type="button" onClick={menu} style={{ display: 'flex', alignItems: 'center', gap: 6, color: T.textMuted, fontSize: 13, fontFamily: grotesk, minHeight: 36, background: 'none', border: 'none', cursor: 'pointer' }}><Icon nom="fleche" taille={13} style={{ transform: 'rotate(180deg)' }} /> Mes niveaux</button>
            : <Link to={`/jeux/${espace}`} style={{ display: 'flex', alignItems: 'center', gap: 6, color: T.textMuted, fontSize: 13, fontFamily: grotesk, minHeight: 36, textDecoration: 'none' }}><Icon nom="fleche" taille={13} style={{ transform: 'rotate(180deg)' }} /> Jeux</Link>}
          <BoutonIcone icon={mode === 'sombre' ? 'soleil' : 'lune'} title={mode === 'sombre' ? 'Thème clair' : 'Thème sombre'} onClick={basculer} />
        </div>
        <h1 style={{ fontFamily: serif, fontStyle: 'italic', fontWeight: 500, fontSize: 'clamp(28px, 6vw, 38px)', margin: '0 0 12px', lineHeight: 1.1 }}>🌴 {cinéma ? `Tarzan · ${SÉQUENCES[cinéma].titre}` : jouer ? `Tarzan · ${NIVEAUX[n].nom}` : 'Tarzan'}</h1>
        {profil.avertissement && !jouer && <div role="alert" style={{ ...carte, borderColor: '#d97706', fontSize: 13 }}>Ta sauvegarde n'a pas pu être lue. Elle n'a pas été supprimée : une copie est conservée dans ce navigateur (clé « {CLÉ}.sauvegarde »).</div>}
        {cinéma ? (
          <Cinema key={cinéma} id={cinéma} kicker={kicker(cinéma)} onFin={menu} />
        ) : jouer && intro ? (
          <Cinema key={'intro-' + idNiveau} id={idNiveau} auto kicker={kicker(idNiveau)} onFin={() => marquerVu(idNiveau)} />
        ) : jouer ? (
          <Jungle key={n} niveau={n} diff={diff} pièces0={profil.pièces || 0} apparence={profil.secret ? profil.apparence : 'normal'} aSuivant={n < NIVEAUX.length - 1 && !NIVEAUX[n + 1].bonus} meilleur={niveaux[NIVEAUX[n].id]} onFin={fin} onSuivant={() => lancer(n + 1)} onMenu={menu} onFinale={() => setParams({ cinema: 'fin' })} />
        ) : (
          <>
            <div style={{ ...carte, display: 'flex', gap: 16, flexWrap: 'wrap', alignItems: 'center' }}>
              <div style={{ width: 52, height: 52, borderRadius: 26, background: VERT, display: 'grid', placeItems: 'center', fontSize: 26 }}>🌴</div>
              <div style={{ flex: '1 1 200px' }}>
                <div style={{ fontFamily: grotesk, fontWeight: 800, fontSize: 17 }}>Aventure dans la jungle</div>
                <div style={{ color: T.textMuted, fontSize: 13 }}>Jeu d'action-plateforme en 2,5D inspiré du jeu PlayStation de 1999 : {NIVEAUX.length - 1} niveaux, balance-toi de liane en liane, glisse sur les troncs et les tyroliennes, traverse les rivières sur le dos de Tantor, libère les captifs, lance des fruits (4 puissances), frappe au couteau, ramasse des pièces (100 = une vie), retrouve les lettres T-A-R-Z-A-N et les 4 morceaux du croquis de Jane pour débloquer le niveau bonus.</div>
                <div style={{ color: T.textMuted, fontSize: 12, marginTop: 4 }}>Graphismes, personnages et sons 100 % originaux, dessinés et synthétisés dans le navigateur (aucun élément repris d'un jeu ou d'un film).</div>
              </div>
              <div style={{ textAlign: 'right', fontFamily: grotesk, fontWeight: 800, color: VERT, lineHeight: 1.5 }}>⭐ {totalÉtoiles}/{NIVEAUX_NORMAUX * 3}<br />🏆 {Object.keys(profil.succès || {}).length}/{TOUS.length}<br /><span data-testid="total-pourcent">✔ {total} %</span></div>
            </div>
            <h2 style={titre}>Difficulté</h2>
            <div style={{ ...carte, display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }} role="radiogroup" aria-label="Difficulté">
              {DIFFS.map(([nom], k) => (
                <button key={nom} type="button" role="radio" aria-checked={diff === k} onClick={() => changerDiff(k)}
                  style={{ minHeight: 40, padding: '0 16px', borderRadius: 12, border: `2px solid ${diff === k ? VERT : T.border}`, background: diff === k ? VERT : 'transparent', color: diff === k ? '#fff' : T.text, fontFamily: grotesk, fontWeight: 700, fontSize: 14, cursor: 'pointer' }}>{nom}</button>
              ))}
              <span style={{ color: T.textMuted, fontSize: 12.5, flex: '1 1 220px' }}>{DIFFS[diff][1]}</span>
            </div>
            <h2 style={titre}>Choisis un niveau</h2>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 12, marginBottom: 18 }}>
              {NIVEAUX.map((nv, i) => {
                const ok = ouvert(i), d = niveaux[nv.id] || {}, st = d.étoiles || 0, crit = d.crit, pc = pourcentage(d)
                return (
                  <div key={nv.id} data-niveau={nv.id} style={{ borderRadius: 16, overflow: 'hidden', background: FONDS[nv.thème], color: '#fff', opacity: ok ? 1 : 0.6, boxShadow: '0 4px 14px rgba(0,0,0,.18)' }}>
                    <button type="button" disabled={!ok} onClick={() => lancer(i)} aria-label={ok ? `Lancer le niveau ${i + 1}, ${nv.nom}` : nv.bonus ? 'Niveau bonus verrouillé : retrouve les 4 morceaux du croquis dans un niveau' : `Niveau ${i + 1} verrouillé : termine le niveau ${i} d'abord`}
                      style={{ all: 'unset', cursor: ok ? 'pointer' : 'not-allowed', display: 'block', width: '100%', boxSizing: 'border-box', padding: 14 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontFamily: grotesk, fontWeight: 800, fontSize: 16 }}>
                        <span>{ok ? '' : '🔒 '}{nv.bonus ? '★ ' : `${i + 1}. `}{nv.nom}</span>
                        <span aria-label={`${st} étoiles sur 3`} style={{ letterSpacing: 3 }}>{[1, 2, 3].map(k => <span key={k} style={{ color: k <= st ? OR : 'rgba(255,255,255,.4)' }}>★</span>)}</span>
                      </div>
                      <div style={{ fontSize: 13, marginTop: 4, opacity: 0.95 }}>{nv.sous}{nv.jeune ? ' · Tarzan enfant' : ''}</div>
                      <div style={{ fontSize: 12, marginTop: 6, opacity: 0.9 }}>{ok ? (d.meilleur ? `Record ${d.meilleur}${d.temps ? ` · ${Math.floor(d.temps / 60)} s` : ''}` : 'Pas encore joué') : nv.bonus ? 'Retrouve les 4 morceaux du croquis dans un niveau' : `Termine le niveau ${i} pour débloquer`}</div>
                      {ok && <div role="progressbar" aria-label={`Complétion du niveau : ${pc} %`} aria-valuenow={pc} aria-valuemin={0} aria-valuemax={100} style={{ marginTop: 8, height: 7, borderRadius: 4, background: 'rgba(0,0,0,.28)', overflow: 'hidden' }}><div style={{ width: `${pc}%`, height: '100%', background: pc === 100 ? OR : '#e8ffd0' }} /></div>}
                    </button>
                    {ok && (
                      <ul style={{ listStyle: 'none', margin: 0, padding: '8px 14px 14px', fontSize: 12.5, lineHeight: 1.7 }}>
                        {CRITÈRES.map(([k, txt]) => <li key={k} style={{ opacity: crit?.[k] ? 1 : 0.75 }}>{crit?.[k] ? '★' : '☆'} {txt}</li>)}
                        <li style={{ fontWeight: 800 }}>{pc === 100 ? '💯' : '✔'} {pc} % du niveau</li>
                      </ul>
                    )}
                  </div>
                )
              })}
            </div>
            <h2 style={titre}>Cinéma</h2>
            <div style={carte}>
              <label style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 13.5, marginBottom: 12 }}>
                <input type="checkbox" checked={!profil.sansCinéma} onChange={e => réglerCinéma(e.target.checked)} style={{ accentColor: VERT, width: 18, height: 18 }} />
                Jouer la séquence animée avant chaque nouveau niveau
              </label>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(230px, 1fr))', gap: 10 }}>
                {ORDRE_CINÉMA.map(id => {
                  const ok = séquenceOuverte(profil, id), nv = NIVEAUX.find(q => q.id === id)
                  const indice = nv ? `Trouve les 6 lettres T-A-R-Z-A-N dans « ${nv.nom} »` : id === 'fin' ? 'Termine « Face à Clayton »' : 'Réussis le jeu à 100 %'
                  return (
                    <button key={id} type="button" disabled={!ok} data-sequence={id} onClick={() => setParams({ cinema: id })} aria-label={ok ? `Regarder la séquence ${SÉQUENCES[id].titre}` : `Séquence verrouillée : ${indice}`}
                      style={{ textAlign: 'left', padding: 12, borderRadius: 12, border: `1px solid ${T.border}`, background: ok ? 'transparent' : T.surface, color: T.text, opacity: ok ? 1 : 0.55, cursor: ok ? 'pointer' : 'not-allowed', minHeight: 64 }}>
                      <div style={{ fontFamily: grotesk, fontWeight: 800, fontSize: 14 }}>{ok ? '▶ ' : '🔒 '}{SÉQUENCES[id].titre}</div>
                      <div style={{ fontSize: 12, color: T.textMuted, marginTop: 2 }}>{ok ? kicker(id) : indice}</div>
                    </button>
                  )
                })}
              </div>
            </div>
            {profil.secret && (
              <>
                <h2 style={titre}>Récompense secrète</h2>
                <div style={{ ...carte, display: 'flex', gap: 14, alignItems: 'center', flexWrap: 'wrap', borderColor: OR }}>
                  <div style={{ fontSize: 34 }} aria-hidden="true">🏅</div>
                  <div style={{ flex: '1 1 220px' }}>
                    <strong>Tu as réussi le jeu à 100 % !</strong>
                    <div style={{ color: T.textMuted, fontSize: 13 }}>Tarzan peut désormais porter son costume doré dans tous les niveaux.</div>
                  </div>
                  <div role="radiogroup" aria-label="Apparence de Tarzan" style={{ display: 'flex', gap: 8 }}>
                    {[['normal', 'Tarzan'], ['doré', 'Tarzan doré']].map(([v, lib]) => (
                      <button key={v} type="button" role="radio" aria-checked={(profil.apparence || 'normal') === v} onClick={() => choisirApparence(v)}
                        style={{ minHeight: 40, padding: '0 14px', borderRadius: 12, border: `2px solid ${(profil.apparence || 'normal') === v ? OR : T.border}`, background: (profil.apparence || 'normal') === v ? OR : 'transparent', color: (profil.apparence || 'normal') === v ? '#3a2410' : T.text, fontFamily: grotesk, fontWeight: 700, fontSize: 14, cursor: 'pointer' }}>{lib}</button>
                    ))}
                  </div>
                </div>
              </>
            )}
            <h2 style={titre}>Commandes</h2>
            <div style={{ ...carte, fontSize: 13.5, lineHeight: 1.8 }}>
              <div><strong>Clavier</strong> : ← → (ou Q/D) courir · Espace sauter (maintiens pour sauter plus haut) · X lancer un fruit (avec le couteau, frappe l'ennemi collé à toi) · ↓ + X au sol : lancer tendu · ↓ en l'air : plongeon · ↓ sur une branche : descendre · P pause · F grand écran · M son</div>
              <div><strong>Tactile</strong> : croix gauche/droite, A sauter, B lancer, ↓ plongeon · <strong>Manette</strong> : stick ou croix, A sauter, X lancer, bas plongeon, Start pause</div>
              <div style={{ color: T.textMuted }}>Saute vers une liane pour t'y accrocher, penche-toi dans le sens du balancier pour prendre de l'élan, puis Espace pour lâcher. Casse les caisses d'un plongeon ou d'un fruit. Les fruits changent de couleur selon leur puissance : vert, jaune, orange puis violet.</div>
            </div>
            <h2 style={titre}>Succès</h2>
            <div style={carte}>
              {TOUS.map(([id, emoji, nom, desc], k) => {
                const date = profil.succès?.[id]
                return (
                  <div key={id} style={{ display: 'flex', gap: 12, alignItems: 'center', padding: '9px 0', borderBottom: k < TOUS.length - 1 ? `1px solid ${T.border}` : 'none', opacity: date ? 1 : 0.5 }}>
                    <span style={{ fontSize: 24, width: 32, textAlign: 'center', filter: date ? 'none' : 'grayscale(1)' }}>{emoji}</span>
                    <span style={{ flex: 1 }}><strong style={{ fontSize: 14.5 }}>{nom}</strong><br /><span style={{ color: T.textMuted, fontSize: 13 }}>{desc}</span></span>
                    <span style={{ fontSize: 12, color: VERT, fontWeight: 700 }}>{date ? `✓ ${date}` : '🔒'}</span>
                  </div>
                )
              })}
            </div>
          </>
        )}
      </div>
    </div>
  )
}
