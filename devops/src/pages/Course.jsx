import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import Icon from '../components/Icon'
import Course from '../components/course/Course'
import Salon from '../components/course/Salon'
import { BoutonIcone } from '../components/UI'
import { grotesk, serif, useTheme, useThemeMode } from '../lib/theme'
import { VOITURES, voiturePar } from '../lib/course/voiture'
import { COULEURS } from '../lib/course/voitures3d'
import { fiche, barres } from '../lib/course/fiche'
import { formaterTemps } from '../lib/course/course'
import { lire, écrire, appliquerBilan } from '../lib/course/progression'
import { créerSon } from '../lib/course/son'

// Page « Course » : garage (choix de la voiture et de la couleur, réglages de la course, records) puis la course elle-même en plein écran.
const OR = '#ffcf3a', ROUGE = '#e0301e'
const DÉFAUT = { voiture: 'aster', couleur: 'rouge', tours: 3, adversaires: 5, difficulté: 'normal', aides: { abs: true, antipatinage: true, stabilité: true }, qualité: 'auto', autoGaz: false, caméra: 0 }
const TOURS = [1, 2, 3, 5, 8], ADVERSAIRES = [0, 3, 5, 7, 9]
const DIFFICULTÉS = [['facile', 'Facile', 'Les pilotes de l\'ordinateur freinent tôt et ne prennent aucun risque.'], ['normal', 'Normal', 'Des adversaires réguliers : il faut piloter proprement pour les battre.'], ['difficile', 'Difficile', 'Ils utilisent presque toute l\'adhérence et attaquent dès le départ.']]
const QUALITÉS = [['auto', 'Auto'], ['basse', 'Basse'], ['moyenne', 'Moyenne'], ['haute', 'Haute']]
const CAMÉRAS = ['Poursuite', 'Lointaine', 'Capot', 'Pare-chocs']
const AIDES = [['abs', 'ABS', 'Évite que les roues se bloquent au freinage'], ['antipatinage', 'Antipatinage', 'Limite le patinage des roues motrices à l\'accélération'], ['stabilité', 'Contrôle de stabilité', 'Corrige les survirages et sous-virages dangereux']]

const réglagesDe = p => {
  const r = p.réglages || {}
  const v = VOITURES.some(x => x.id === r.voiture) ? r.voiture : DÉFAUT.voiture
  return {
    voiture: v, couleur: COULEURS.some(c => c.id === r.couleur) ? r.couleur : DÉFAUT.couleur,
    tours: TOURS.includes(r.tours) ? r.tours : DÉFAUT.tours, adversaires: ADVERSAIRES.includes(r.adversaires) ? r.adversaires : DÉFAUT.adversaires,
    difficulté: DIFFICULTÉS.some(d => d[0] === r.difficulté) ? r.difficulté : DÉFAUT.difficulté, aides: { ...DÉFAUT.aides, ...(r.aides || {}) },
    qualité: QUALITÉS.some(q => q[0] === r.qualité) ? r.qualité : DÉFAUT.qualité, autoGaz: !!r.autoGaz, caméra: Number.isInteger(r.caméra) && r.caméra >= 0 && r.caméra < CAMÉRAS.length ? r.caméra : 0,
  }
}
// « Auto » : on choisit selon l'appareil (téléphone ou tablette = qualité plus légère, ordinateur = haute)
function qualitéAuto() {
  const tactile = !!window.matchMedia?.('(pointer: coarse)').matches, cœurs = navigator.hardwareConcurrency || 4, mémoire = navigator.deviceMemory || 4
  if (!tactile) return cœurs >= 6 ? 'haute' : 'moyenne'
  return cœurs <= 4 && mémoire <= 2 ? 'basse' : 'moyenne'      // la définition baisse d'elle-même pendant la course si l'appareil peine
}
const date = d => { try { return new Date(d).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' }) } catch { return d || '' } }

export default function CoursePage() {
  const { espace } = useParams()
  const T = useTheme()
  const { mode, basculer } = useThemeMode()
  const [params, setParams] = useSearchParams()
  const [profil, setProfil] = useState(lire)
  const [r, setR] = useState(() => réglagesDe(lire()))
  const sonRef = useRef(null), [sonCourse, setSonCourse] = useState(null), [recordAvant, setRecordAvant] = useState(null)
  const jouer = params.get('jeu') === 'course'
  const spec = voiturePar(r.voiture), couleur = COULEURS.find(c => c.id === r.couleur) || COULEURS[0]
  const f = fiche(spec), barresFiche = barres(f), qualitéEffective = r.qualité === 'auto' ? qualitéAuto() : r.qualité
  const meilleur = profil.meilleurs[spec.id]

  const changer = useCallback(changements => setR(avant => {
    const nv = { ...avant, ...changements }
    setProfil(p => { const q = { ...p, réglages: nv }; écrire(q); return q })
    return nv
  }), [])

  const lancer = () => {
    // le son doit être créé pendant ce clic : sinon les navigateurs (surtout sur iPhone) le laissent muet
    let son
    try { sonRef.current?.détruire(); son = créerSon(); son.activer() } catch { son = null }
    sonRef.current = son; setSonCourse(son); setRecordAvant(profil.meilleurs[spec.id]?.temps ?? null)
    if (window.matchMedia?.('(pointer: coarse)').matches && document.documentElement.requestFullscreen && !document.fullscreenElement) {
      document.documentElement.requestFullscreen().then(() => screen.orientation?.lock?.('landscape').catch(() => {})).catch(() => {})
    }
    setParams({ jeu: 'course' })
  }
  const menu = useCallback(() => {
    if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {})
    try { screen.orientation?.unlock?.() } catch { /* non supporté */ }
    setParams({}, { replace: true })
  }, [setParams])
  const fin = useCallback(b => {
    setProfil(p => { const q = appliquerBilan(p, b); écrire(q); return q })
  }, [])
  // le son de la course est détruit en quittant la page (et à chaque retour au garage)
  useEffect(() => { if (!jouer && sonRef.current) { sonRef.current.détruire(); sonRef.current = null } }, [jouer])
  useEffect(() => () => { sonRef.current?.détruire(); sonRef.current = null }, [])

  const carte = { background: T.surface, border: `1px solid ${T.border}`, borderRadius: 16, padding: 16, marginBottom: 14 }
  const titre = { fontFamily: grotesk, fontSize: 11.5, fontWeight: 800, letterSpacing: '.1em', textTransform: 'uppercase', color: T.textMuted, margin: '16px 0 10px' }
  const choix = (actif, extra = {}) => ({ minHeight: 42, padding: '0 14px', borderRadius: 12, border: `2px solid ${actif ? ROUGE : T.border}`, background: actif ? ROUGE : 'transparent', color: actif ? '#fff' : T.text, fontFamily: grotesk, fontWeight: 700, fontSize: 14, cursor: 'pointer', ...extra })
  const segment = (valeurs, valeur, onChoisir, libellé = v => v, aria) => (
    <div role="radiogroup" aria-label={aria} style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
      {valeurs.map(v => <button key={String(v)} type="button" role="radio" aria-checked={v === valeur} onClick={() => onChoisir(v)} style={choix(v === valeur)}>{libellé(v)}</button>)}
    </div>
  )
  const stats = profil.stats

  if (jouer) {
    const réglagesCourse = { voitureId: r.voiture, couleur: couleur.hex, adversaires: r.adversaires, tours: r.tours, difficulté: r.difficulté, qualité: qualitéEffective, aides: r.aides, autoGaz: r.autoGaz, caméra: r.caméra, recordAvant }
    return (
      <div style={{ position: 'fixed', inset: 0, zIndex: 1000, background: '#000' }}>
        <Course réglages={réglagesCourse} son={sonCourse} onFin={fin} onMenu={menu} />
      </div>
    )
  }

  return (
    <div style={{ background: T.bg, minHeight: '100dvh', color: T.text, padding: 'max(18px, env(safe-area-inset-top)) 16px 110px' }}>
      <div style={{ maxWidth: 880, margin: '0 auto' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 10 }}>
          <Link to={`/jeux/${espace}`} style={{ display: 'flex', alignItems: 'center', gap: 6, color: T.textMuted, fontSize: 13, fontFamily: grotesk, minHeight: 36, textDecoration: 'none' }}><Icon nom="fleche" taille={13} style={{ transform: 'rotate(180deg)' }} /> Jeux</Link>
          <BoutonIcone icon={mode === 'sombre' ? 'soleil' : 'lune'} title={mode === 'sombre' ? 'Thème clair' : 'Thème sombre'} onClick={basculer} />
        </div>
        <h1 style={{ fontFamily: serif, fontStyle: 'italic', fontWeight: 500, fontSize: 'clamp(28px, 6vw, 38px)', margin: '0 0 6px', lineHeight: 1.1 }}>🏎️ Course</h1>
        <p style={{ margin: '0 0 14px', color: T.textMuted, fontSize: 14.5, lineHeight: 1.55 }}>Course 3D sur le Circuit des Cimes : relief, dévers, vibreurs et gravier. Les voitures suivent une vraie simulation (adhérence des pneus, transfert de charge, appui aérodynamique, boîte de vitesses). Les voitures, le circuit et les sons sont 100 % originaux.</p>
        {profil.avertissement && <div role="alert" style={{ ...carte, borderColor: '#d97706', fontSize: 13 }}>Ta sauvegarde n'a pas pu être lue. Elle n'a pas été supprimée : une copie est conservée dans ce navigateur.</div>}

        <h2 style={{ ...titre, marginTop: 4 }}>Garage</h2>
        <div style={{ ...carte, padding: 12 }}>
          <Salon voitureId={r.voiture} couleur={couleur.hex} qualité={qualitéEffective === 'basse' ? 'basse' : 'moyenne'} />
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 10, flexWrap: 'wrap', margin: '12px 2px 2px' }}>
            <div><span data-voiture-nom style={{ fontFamily: grotesk, fontWeight: 800, fontSize: 22 }}>{spec.nom}</span> <span style={{ color: T.textMuted, fontSize: 13.5 }}>{spec.classe} · {{ AR: 'propulsion', AV: 'traction', INT: 'transmission intégrale' }[spec.transmission]}</span></div>
            <div style={{ color: T.textMuted, fontSize: 12.5 }}>Glisse sur la voiture pour la faire tourner</div>
          </div>
          <p style={{ margin: '4px 2px 12px', fontSize: 13.5, color: T.textMuted, lineHeight: 1.5 }}>{spec.description}</p>

          <div role="radiogroup" aria-label="Voiture" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 8, marginBottom: 14 }}>
            {VOITURES.map(v => {
              const actif = v.id === r.voiture, ff = fiche(v)
              return (
                <button key={v.id} type="button" role="radio" aria-checked={actif} data-voiture={v.id} onClick={() => changer({ voiture: v.id })}
                  style={{ ...choix(actif), textAlign: 'left', padding: '8px 12px', minHeight: 56, display: 'grid', gap: 1 }}>
                  <span style={{ fontWeight: 800 }}>{v.nom}</span>
                  <span style={{ fontWeight: 500, fontSize: 12, opacity: 0.85 }}>{v.classe} · {Math.round(ff.puissanceCh)} ch</span>
                </button>
              )
            })}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', marginBottom: 14 }}>
            <span style={{ fontFamily: grotesk, fontSize: 12, fontWeight: 800, letterSpacing: '.08em', textTransform: 'uppercase', color: T.textMuted }}>Peinture</span>
            <div role="radiogroup" aria-label="Couleur de la peinture" style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {COULEURS.map(c => (
                <button key={c.id} type="button" role="radio" aria-checked={c.id === r.couleur} aria-label={c.nom} title={c.nom} data-couleur={c.id} onClick={() => changer({ couleur: c.id })}
                  style={{ width: 38, height: 38, borderRadius: 19, border: `3px solid ${c.id === r.couleur ? OR : T.border}`, background: `#${c.hex.toString(16).padStart(6, '0')}`, boxShadow: c.id === r.couleur ? `0 0 0 2px ${T.bg}, 0 0 0 4px ${OR}` : 'none', cursor: 'pointer', padding: 0 }} />
              ))}
            </div>
            <span style={{ fontSize: 13, color: T.textMuted }}>{couleur.nom}</span>
          </div>

          <div style={{ display: 'grid', gap: 9 }}>
            {barresFiche.map(b => (
              <div key={b.id} style={{ display: 'grid', gridTemplateColumns: 'minmax(104px, 150px) 1fr', gap: 10, alignItems: 'center', fontSize: 13 }}>
                <span style={{ fontFamily: grotesk, fontWeight: 700 }}>{b.nom}</span>
                <div>
                  <div role="progressbar" aria-label={b.nom} aria-valuenow={Math.round(b.valeur * 100)} aria-valuemin={0} aria-valuemax={100} aria-valuetext={b.texte} style={{ height: 9, borderRadius: 5, background: T.border, overflow: 'hidden' }}><div style={{ width: `${Math.round(b.valeur * 100)}%`, height: '100%', background: `linear-gradient(90deg, ${OR}, ${ROUGE})`, transition: 'width .35s' }} /></div>
                  <div style={{ color: T.textMuted, fontSize: 12, marginTop: 3 }}>{b.texte}</div>
                </div>
              </div>
            ))}
            <div style={{ color: T.textMuted, fontSize: 12.5, marginTop: 2 }}>{Math.round(f.puissanceCh)} ch ({Math.round(f.puissanceKW)} kW) · {Math.round(f.couple)} N·m · {spec.masse} kg · valeurs mesurées avec la simulation du jeu</div>
          </div>
        </div>

        <h2 style={titre}>Course</h2>
        <div style={carte}>
          <div style={{ display: 'grid', gap: 14 }}>
            <div><div style={{ fontSize: 13, fontWeight: 700, marginBottom: 6 }}>Nombre de tours</div>{segment(TOURS, r.tours, v => changer({ tours: v }), v => v, 'Nombre de tours')}</div>
            <div><div style={{ fontSize: 13, fontWeight: 700, marginBottom: 6 }}>Adversaires</div>{segment(ADVERSAIRES, r.adversaires, v => changer({ adversaires: v }), v => (v === 0 ? 'Contre-la-montre' : v), 'Nombre d\'adversaires')}</div>
            <div>
              <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 6 }}>Niveau des adversaires</div>
              {segment(DIFFICULTÉS.map(d => d[0]), r.difficulté, v => changer({ difficulté: v }), v => DIFFICULTÉS.find(d => d[0] === v)[1], 'Niveau des adversaires')}
              <div style={{ color: T.textMuted, fontSize: 12.5, marginTop: 6 }}>{DIFFICULTÉS.find(d => d[0] === r.difficulté)[2]}</div>
            </div>
          </div>
        </div>

        <h2 style={titre}>Pilotage et affichage</h2>
        <div style={carte}>
          <div style={{ display: 'grid', gap: 10, marginBottom: 14 }}>
            {AIDES.map(([id, nom, aide]) => (
              <label key={id} style={{ display: 'flex', gap: 10, alignItems: 'center', fontSize: 14, minHeight: 32 }}>
                <input type="checkbox" checked={!!r.aides[id]} onChange={e => changer({ aides: { ...r.aides, [id]: e.target.checked } })} style={{ accentColor: ROUGE, width: 20, height: 20 }} />
                <span><strong>{nom}</strong> <span style={{ color: T.textMuted, fontSize: 13 }}>— {aide}</span></span>
              </label>
            ))}
            <label style={{ display: 'flex', gap: 10, alignItems: 'center', fontSize: 14, minHeight: 32 }}>
              <input type="checkbox" checked={r.autoGaz} onChange={e => changer({ autoGaz: e.target.checked })} style={{ accentColor: ROUGE, width: 20, height: 20 }} />
              <span><strong>Accélération automatique</strong> <span style={{ color: T.textMuted, fontSize: 13 }}>— sur téléphone, tu ne gères que le volant et le frein</span></span>
            </label>
          </div>
          <div style={{ display: 'grid', gap: 14 }}>
            <div><div style={{ fontSize: 13, fontWeight: 700, marginBottom: 6 }}>Caméra de départ</div>{segment(CAMÉRAS.map((_, i) => i), r.caméra, v => changer({ caméra: v }), v => CAMÉRAS[v], 'Caméra de départ')}</div>
            <div>
              <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 6 }}>Qualité graphique</div>
              {segment(QUALITÉS.map(q => q[0]), r.qualité, v => changer({ qualité: v }), v => QUALITÉS.find(q => q[0] === v)[1], 'Qualité graphique')}
              <div style={{ color: T.textMuted, fontSize: 12.5, marginTop: 6 }}>{r.qualité === 'auto' ? `Choisie pour cet appareil : ${qualitéEffective}. ` : ''}La définition s'adapte aussi toute seule pendant la course si l'appareil a du mal à suivre.</div>
            </div>
          </div>
        </div>

        <h2 style={titre}>Records</h2>
        <div style={carte}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: 10, marginBottom: 12, textAlign: 'center' }}>
            {[['Courses', stats.courses], ['Victoires', stats.victoires], ['Podiums', stats.podiums], ['Tours', stats.tours]].map(([nom, v]) => (
              <div key={nom} style={{ border: `1px solid ${T.border}`, borderRadius: 12, padding: '8px 4px' }}><div style={{ fontFamily: grotesk, fontWeight: 800, fontSize: 22 }}>{v}</div><div style={{ color: T.textMuted, fontSize: 12 }}>{nom}</div></div>
            ))}
          </div>
          <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 6 }}>Meilleur tour par voiture</div>
          <div style={{ display: 'grid', gap: 4 }}>
            {VOITURES.map(v => {
              const m = profil.meilleurs[v.id]
              return (
                <div key={v.id} data-record={v.id} style={{ display: 'flex', justifyContent: 'space-between', gap: 10, fontSize: 14, padding: '6px 0', borderBottom: `1px solid ${T.border}` }}>
                  <span>{v.nom}</span>
                  <span style={{ fontVariantNumeric: 'tabular-nums', color: m ? T.text : T.textMuted, fontWeight: m ? 700 : 400 }}>{m ? `${formaterTemps(m.temps)} · ${m.difficulté} · ${date(m.date)}` : 'Pas encore de temps'}</span>
                </div>
              )
            })}
          </div>
        </div>

        <h2 style={titre}>Commandes</h2>
        <div style={{ ...carte, fontSize: 13.5, lineHeight: 1.8 }}>
          <div><strong>Clavier</strong> : ← → (ou Q/D) volant · ↑ (ou W/Z) accélérer · ↓ (ou S) freiner · Espace frein à main · C caméra · R remettre sur la piste · P ou Échap pause · M son</div>
          <div><strong>Téléphone</strong> : glisse le doigt sur la barre pour tourner (plus tu vas loin, plus tu braques), GAZ et FREIN à droite, FM = frein à main pour les virages en dérapage. Le plein écran en mode paysage est conseillé.</div>
          <div><strong>Manette</strong> : stick gauche pour tourner, gâchette droite accélérer, gauche freiner, A frein à main, Y caméra, X replacer, Start pause</div>
          <div style={{ color: T.textMuted }}>Conseil : freine avant le virage, pas dedans. Les vibreurs (bandes rouges et blanches) sont roulables, l'herbe et le gravier te ralentissent beaucoup. Si tu restes bloqué, la voiture est remise sur la piste automatiquement.</div>
        </div>
      </div>

      {/* barre de lancement toujours visible */}
      <style>{'.barre-detail { display: none } @media (min-width: 600px) { .barre-detail { display: inline } }'}</style>
      <div style={{ position: 'fixed', left: 0, right: 0, bottom: 0, zIndex: 20, padding: '10px 16px max(12px, env(safe-area-inset-bottom))', background: `${T.bg}f2`, borderTop: `1px solid ${T.border}`, backdropFilter: 'blur(6px)', WebkitBackdropFilter: 'blur(6px)' }}>
        <div style={{ maxWidth: 880, margin: '0 auto', display: 'flex', alignItems: 'center', gap: 12, justifyContent: 'space-between' }}>
          <div style={{ fontSize: 13, color: T.textMuted, lineHeight: 1.4, flex: '1 1 0', minWidth: 0 }}>
            <strong style={{ color: T.text }}>{spec.nom}</strong><span className="barre-detail"> · {couleur.nom}</span><br />
            {r.tours} tour{r.tours > 1 ? 's' : ''} · {r.adversaires === 0 ? 'contre-la-montre' : `${r.adversaires} adversaire${r.adversaires > 1 ? 's' : ''}`}<span className="barre-detail">, {r.difficulté}{meilleur ? ` · record ${formaterTemps(meilleur.temps)}` : ''}</span>
          </div>
          <button type="button" data-action="lancer" onClick={lancer} style={{ flex: '0 0 auto', minHeight: 50, padding: '0 22px', borderRadius: 14, border: 'none', background: ROUGE, color: '#fff', fontFamily: grotesk, fontWeight: 800, fontSize: 16, cursor: 'pointer', boxShadow: '0 4px 14px rgba(224,48,30,.45)', whiteSpace: 'nowrap' }}>Lancer la course ▶</button>
        </div>
      </div>
    </div>
  )
}
