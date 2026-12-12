import { Link, Navigate, useParams, useSearchParams } from 'react-router-dom'
import Icon from '../components/Icon'
import { BoutonIcone } from '../components/UI'
import { grotesk, serif, useTheme, useThemeMode } from '../lib/theme'
import { FOYERS, foyerDeLEspace } from '../lib/foyers'
import { NIVEAUX as NIVEAUX_PLOMBIER } from '../lib/jeux/niveaux'
import { NIVEAUX_NORMAUX, migrer, étoilesTotal, pourcentageTotal } from '../lib/tarzan/progression'

// Page « Jeux » : on y choisit entre Super Plombier (plateforme rétro façon Game Boy), Tarzan (aventure 2,5D dans la jungle), Mots secrets (jeu d'indices à deux ou en équipes) et Course (course de voitures en 3D) et Kart (course de karts façon arcade).
const GB = { fond: '#0f380f', moyen: '#306230', clair: '#8bac0f', pâle: '#9bbc0f' }

function lireJSON(clé) {
  try { return JSON.parse(localStorage.getItem(clé)) } catch { return null }
}
// Résumé de la progression de chaque jeu, lu dans les sauvegardes locales (aucun calcul lourd, jamais d'erreur si elles sont absentes ou abîmées)
function bilanPlombier() {
  const p = lireJSON('react-blocs-jeux')
  const étoiles = Object.values(p?.niveaux || {}).reduce((a, x) => a + (x?.étoiles || 0), 0)
  return { étoiles, total: NIVEAUX_PLOMBIER.length * 3, parties: p?.parties || 0 }
}
function bilanMots() {
  const p = lireJSON('react-blocs-motssecrets')
  return { parties: p?.stats?.parties || 0, victoires: p?.stats?.victoires || 0 }
}
function bilanTarzan() {
  const p = migrer(lireJSON('react-blocs-tarzan'))
  return { étoiles: étoilesTotal(p.niveaux), total: NIVEAUX_NORMAUX * 3, pourcent: pourcentageTotal(p.niveaux), parties: p.parties || 0 }
}
function bilanKart() { const p = lireJSON('react-blocs-kart'), s = p?.stats || {}, a = p?.aventure?.trophées || {}; return { courses: Number(s.courses) || 0, trophées: Object.keys(a).length } }
function bilanCourse() {
  const p = lireJSON('react-blocs-course'), s = p?.stats || {}
  return { courses: Number(s.courses) || 0, victoires: Number(s.victoires) || 0 }
}

export default function Jeux() {
  const { espace } = useParams()
  const foyer = FOYERS[foyerDeLEspace(espace)]
  const T = useTheme()
  const { mode, basculer } = useThemeMode()
  const [params] = useSearchParams()
  // ancien lien direct vers le Super Plombier (/jeux/perso?jeu=plateforme&niveau=2) : on le garde valable
  if (params.get('jeu') === 'plateforme') return <Navigate to={`/jeux/${espace}/plombier?${params.toString()}`} replace />
  const plombier = bilanPlombier(), tarzan = bilanTarzan(), mots = bilanMots(), course = bilanCourse(), kart = bilanKart()
  const choix = [
    {
      id: 'plombier', to: `/jeux/${espace}/plombier`, emoji: '🍄', nom: 'Super Plombier', accroche: 'Plateforme rétro façon Game Boy',
      détail: 'Cours, saute, écrase les ennemis, ramasse les pièces et trouve les secrets jusqu\'au drapeau.',
      stats: plombier.parties || plombier.étoiles ? `⭐ ${plombier.étoiles}/${plombier.total} · ${plombier.parties} partie${plombier.parties > 1 ? 's' : ''}` : `${NIVEAUX_PLOMBIER.length} niveaux à découvrir`,
      style: { background: GB.fond, color: GB.pâle, border: `3px solid ${GB.moyen}`, fontFamily: 'ui-monospace, "Courier New", monospace', textTransform: 'uppercase', letterSpacing: '.03em' },
      pastille: { background: GB.pâle, color: GB.fond },
    },
    {
      id: 'tarzan', to: `/tarzan/${espace}`, emoji: '🌴', nom: 'Tarzan', accroche: 'Aventure 2,5D dans la jungle',
      détail: 'Lianes, tyroliennes, Tantor et alligators : 13 niveaux, des séquences animées et des secrets à 100 %.',
      stats: tarzan.parties || tarzan.étoiles ? `⭐ ${tarzan.étoiles}/${tarzan.total} · ✔ ${tarzan.pourcent} %` : '13 niveaux à découvrir',
      style: { background: 'linear-gradient(135deg, #1f6a3a, #58b86a)', color: '#fff', border: '3px solid rgba(255,255,255,.25)' },
      pastille: { background: '#ffd24a', color: '#3a2410' },
    },
    {
      id: 'mots', to: `/jeux/${espace}/mots`, emoji: '🕵️', nom: 'Mots secrets', accroche: 'Jeu d\'indices à deux ou en équipes',
      détail: 'Un indice d\'un seul mot pour faire trouver les agents cachés, sans toucher le piège. Sur un seul téléphone, ou chacun sur le sien.',
      stats: mots.parties ? `🏆 ${mots.victoires} victoire${mots.victoires > 1 ? 's' : ''} · ${mots.parties} partie${mots.parties > 1 ? 's' : ''}` : 'Duo, en ligne ou en équipes',
      style: { background: 'linear-gradient(135deg, #1c2541, #3a506b)', color: '#fff', border: '3px solid rgba(255,255,255,.22)' },
      pastille: { background: '#f0a839', color: '#2b1c05' },
    },
    {
      id: 'course', to: `/jeux/${espace}/course`, emoji: '🏎️', nom: 'Course', accroche: 'Course 3D sur un vrai circuit',
      détail: 'Quatre voitures à la conduite réaliste, un circuit avec relief et virages relevés, des adversaires qui se battent pour chaque place. Freine avant le virage et vise la corde.',
      stats: course.courses ? `🏆 ${course.victoires} victoire${course.victoires > 1 ? 's' : ''} · ${course.courses} course${course.courses > 1 ? 's' : ''}` : '4 voitures, 1 circuit',
      style: { background: 'linear-gradient(135deg, #14161d, #3b1a17 60%, #7a2418)', color: '#fff', border: '3px solid rgba(255,255,255,.2)' },
      pastille: { background: '#ffcf3a', color: '#241a00' },
    },
    {
      id: 'kart', to: `/jeux/${espace}/kart`, emoji: '🏁', nom: 'Kart', accroche: 'Karts façon années 1990 : glissades, turbos, objets',
      détail: 'Saute, glisse et tape TURBO au bon moment, ramasse les fruits et les caisses « ? », lance fusées et caisses TNT, gagne les 4 trophées de l\'Aventure puis bats le boss.',
      stats: kart.courses ? `🏆 ${kart.trophées}/4 trophées · ${kart.courses} course${kart.courses > 1 ? 's' : ''}` : '6 pilotes, 4 circuits, 1 boss',
      style: { background: 'linear-gradient(135deg, #2a1450, #d0482a 70%, #ffb02a)', color: '#fff', border: '3px solid rgba(255,255,255,.25)' },
      pastille: { background: '#ffd23a', color: '#2a1a00' },
    },
  ]
  return (
    <div style={{ background: T.bg, minHeight: '100dvh', color: T.text, padding: 'max(18px, env(safe-area-inset-top)) 16px 70px' }}>
      <style>{`
        .choix-jeu { transition: transform .15s, box-shadow .15s }
        .choix-jeu:hover { transform: translateY(-3px); box-shadow: 0 12px 28px rgba(0,0,0,.28) !important }
        .choix-jeu:focus-visible { outline: 3px solid ${T.accent}; outline-offset: 3px }
        @media (prefers-reduced-motion: reduce) { .choix-jeu, .choix-jeu:hover { transition: none; transform: none } }
      `}</style>
      <div style={{ maxWidth: 880, margin: '0 auto' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 10 }}>
          <Link to={foyer.accueil} style={{ display: 'flex', alignItems: 'center', gap: 6, color: T.textMuted, fontSize: 13, fontFamily: grotesk, minHeight: 36, textDecoration: 'none' }}><Icon nom="fleche" taille={13} style={{ transform: 'rotate(180deg)' }} /> Accueil</Link>
          <BoutonIcone icon={mode === 'sombre' ? 'soleil' : 'lune'} title={mode === 'sombre' ? 'Thème clair' : 'Thème sombre'} onClick={basculer} />
        </div>
        <h1 style={{ fontFamily: serif, fontStyle: 'italic', fontWeight: 500, fontSize: 'clamp(28px, 6vw, 38px)', margin: '0 0 6px', lineHeight: 1.1 }}>🎮 Jeux</h1>
        <p style={{ margin: '0 0 18px', color: T.textMuted, fontSize: 15 }}>Choisis ton jeu.</p>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 340px), 1fr))', gap: 16 }}>
          {choix.map(c => (
            <Link key={c.id} to={c.to} className="choix-jeu" data-jeu={c.id} aria-label={`Ouvrir ${c.nom}`}
              style={{ display: 'flex', flexDirection: 'column', gap: 12, padding: 18, minHeight: 220, borderRadius: 20, textDecoration: 'none', boxShadow: '0 6px 20px rgba(0,0,0,.18)', boxSizing: 'border-box', ...c.style }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                <span aria-hidden="true" style={{ fontSize: 50, lineHeight: 1 }}>{c.emoji}</span>
                <div>
                  <div style={{ fontWeight: 800, fontSize: 24, lineHeight: 1.15, fontFamily: c.id === 'plombier' ? 'inherit' : grotesk }}>{c.nom}</div>
                  <div style={{ fontSize: 13.5, opacity: 0.92, marginTop: 2 }}>{c.accroche}</div>
                </div>
              </div>
              <p style={{ margin: 0, fontSize: 13.5, lineHeight: 1.55, opacity: 0.92, textTransform: 'none' }}>{c.détail}</p>
              <div style={{ marginTop: 'auto', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                <span style={{ fontSize: 13, fontWeight: 700 }}>{c.stats}</span>
                <span style={{ padding: '9px 18px', borderRadius: 999, fontWeight: 800, fontSize: 14, ...c.pastille }}>Jouer ▶</span>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </div>
  )
}
