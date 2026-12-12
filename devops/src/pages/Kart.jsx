import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import Icon from '../components/Icon'
import Kart from '../components/kart/Kart'
import Vitrine from '../components/kart/Vitrine'
import { BoutonIcone } from '../components/UI'
import { grotesk, serif, useTheme, useThemeMode } from '../lib/theme'
import { PERSOS, BOSS } from '../lib/kart/kart'
import { CIRCUITS } from '../lib/kart/pistes'
import { lire, écrire, appliquerBilan, donnerTrophée, circuitOuvert, bossOuvert } from '../lib/kart/progression'
import { créerSon } from '../lib/course/son'
import { portraitsDe } from '../lib/kart/persos3d'
import { lireFichier, écrireFichier, effacerFichier, listerFichiers, tailleLisible, TAILLE_MAX } from '../lib/kart/fichiers'
import { analyserGlb, animationParDéfaut } from '../lib/kart/modele'

// Page « Kart » : choix du pilote, mode Aventure (un trophée par circuit, puis le boss), coupe en 4 courses, course rapide,
// contre-la-montre, réglages, palmarès et explications des commandes.
const ROUGE = '#e0482a', OR = '#ffd23a'
const DIFFS = [['facile', 'Facile'], ['normal', 'Normal'], ['difficile', 'Difficile']], QUAL = [['auto', 'Auto'], ['basse', 'Basse'], ['moyenne', 'Moyenne'], ['haute', 'Haute']]
const TOURS = [2, 3, 5], ADV = [3, 5, 7], IDS = CIRCUITS.map(c => c.id)
const tactileAppareil = () => !!window.matchMedia?.('(pointer: coarse)').matches
function qualitéAuto() { const t = tactileAppareil(), c = navigator.hardwareConcurrency || 4, m = navigator.deviceMemory || 4; return !t ? (c >= 6 ? 'haute' : 'moyenne') : c <= 4 && m <= 2 ? 'basse' : 'moyenne' }
const réglagesDe = p => { const r = p.réglages || {}; return { perso: PERSOS.some(x => x.id === r.perso) ? r.perso : 'zephyr', tours: TOURS.includes(r.tours) ? r.tours : 3, adversaires: ADV.includes(r.adversaires) ? r.adversaires : 5, difficulté: DIFFS.some(d => d[0] === r.difficulté) ? r.difficulté : 'normal', qualité: QUAL.some(q => q[0] === r.qualité) ? r.qualité : 'auto', autoGaz: typeof r.autoGaz === 'boolean' ? r.autoGaz : null } }
const chrono = t => { if (!Number.isFinite(t)) return '–'; const m = Math.floor(t / 60), s = Math.floor(t % 60), c = Math.floor((t * 100) % 100); return `${m}:${String(s).padStart(2, '0')}:${String(c).padStart(2, '0')}` }
const couleurCircuit = c => `linear-gradient(120deg, ${c.déco.couleurRoute}, #${(c.déco.lave ? 0xff5a10 : c.déco.eau).toString(16).padStart(6, '0')})`
const AMBIANCE = { plage: '🏖️', canyon: '🌵', temple: '🗿', lave: '🌋' }


// Carte du monde de l'Aventure : un chemin qui serpente d'un circuit à l'autre jusqu'au repaire du boss (décor : les nœuds se touchent ou se tapent)
const POS_CARTE = [[70, 150], [200, 70], [330, 140], [450, 70], [548, 150]]
function CarteMonde({ noeuds, surChoix }) {
  const chemin = `M${POS_CARTE[0].join(' ')} ` + POS_CARTE.slice(1).map((q, i) => { const a = POS_CARTE[i], mx = (a[0] + q[0]) / 2; return `C${mx} ${a[1]} ${mx} ${q[1]} ${q[0]} ${q[1]}` }).join(' ')
  return (
    <svg viewBox="0 0 620 215" role="img" aria-label="Carte du monde de l'Aventure : quatre circuits puis le repaire du boss" data-carte-monde style={{ width: '100%', height: 'auto', display: 'block', borderRadius: 14, marginBottom: 12, background: 'linear-gradient(180deg, #2b6f9c 0%, #6fb5c9 38%, #2f7a42 39%, #1d4a2a 100%)' }}>
      <circle cx="560" cy="34" r="20" fill="#ffe08a" opacity=".9" /><path d="M0 92 L60 58 L110 92 L170 44 L240 92 L310 52 L380 92 L450 40 L520 92 L620 60 V110 H0Z" fill="#244f66" opacity=".55" />
      <path d={chemin} fill="none" stroke="#3a2410" strokeWidth="19" strokeLinecap="round" opacity=".55" /><path d={chemin} fill="none" stroke="#e8c98a" strokeWidth="13" strokeLinecap="round" /><path d={chemin} fill="none" stroke="#fff6dc" strokeWidth="3" strokeDasharray="2 12" strokeLinecap="round" />
      {noeuds.map((n, i) => {
        const [x, y] = POS_CARTE[i], r = n.boss ? 33 : 27, bord = n.gagné ? '#ffd23a' : n.ouvert ? '#ffffff' : '#6b7280'
        return (
          <g key={n.id} data-carte-noeud={n.id} onClick={() => n.ouvert && surChoix(n)} style={{ cursor: n.ouvert ? 'pointer' : 'not-allowed' }} opacity={n.ouvert ? 1 : 0.6}>
            <ellipse cx={x} cy={y + r - 2} rx={r + 4} ry="7" fill="#000" opacity=".3" />
            <circle cx={x} cy={y} r={r} fill={n.boss ? '#8a1a1a' : n.couleur} stroke={bord} strokeWidth={n.gagné ? 5 : 4} />
            <text x={x} y={y + 9} textAnchor="middle" fontSize={n.boss ? 30 : 26}>{n.ouvert ? n.emoji : '🔒'}</text>
            {n.gagné && <text x={x + r - 4} y={y - r + 8} textAnchor="middle" fontSize="20">🏆</text>}
            <text x={x} y={y + r + 17} textAnchor="middle" fontSize="12.5" fontWeight="800" fill="#fff" stroke="#0a1a10" strokeWidth="3" paintOrder="stroke" style={{ fontFamily: 'system-ui, sans-serif' }}>{n.nom}</text>
          </g>
        )
      })}
    </svg>
  )
}

export default function KartPage() {
  const { espace } = useParams(), T = useTheme(), { mode, basculer } = useThemeMode(), [params, setParams] = useSearchParams()
  const [profil, setProfil] = useState(lire), [r, setR] = useState(() => réglagesDe(lire()))
  const [course, setCourse] = useState(null), [sonCourse, setSonCourse] = useState(null), sonRef = useRef(null), totauxRef = useRef({})
  const jouer = params.get('jeu') === 'kart'
  const [portraits, setPortraits] = useState({})
  useEffect(() => { const id = setTimeout(() => setPortraits(portraitsDe([...PERSOS, BOSS])), 200); return () => clearTimeout(id) }, [])
  const autoGaz = r.autoGaz === null ? tactileAppareil() : r.autoGaz
  // fichiers personnels : musiques (une par circuit, ou pour toutes les courses) et modèle 3D du pilote
  const [fichiers, setFichiers] = useState({}), [modèle, setModèle] = useState(null), [avisFichier, setAvisFichier] = useState(null), [occupé, setOccupé] = useState(false)
  const entréeMusique = useRef(null), entréeModèle = useRef(null), emplacement = useRef('toutes')
  const pp = { quarts: 0, taille: 1, hauteur: 0, animation: null, actif: true, ...(profil.réglages.pilotePerso || {}) }
  const réglerPilote = ch => setProfil(p => { const q = { ...p, réglages: { ...p.réglages, pilotePerso: { ...pp, ...(p.réglages.pilotePerso || {}), ...ch } } }; écrire(q); return q })
  const rafraîchir = useCallback(() => listerFichiers().then(setFichiers), [])
  useEffect(() => {
    let vivant = true
    rafraîchir()
    lireFichier('pilote').then(f => { if (f?.données && vivant) analyserGlb(f.données).then(m => { if (vivant) setModèle({ ...m, nom: f.nom }) }).catch(() => {}) })
    return () => { vivant = false }
  }, [rafraîchir])
  const réglagesModèle = { quarts: pp.quarts, taille: pp.taille, hauteur: pp.hauteur, animation: pp.animation }
  const persoVitrine = modèle && pp.actif ? { modèle, réglages: réglagesModèle, version: `${pp.quarts}|${pp.taille}|${pp.hauteur}|${pp.animation}|${modèle.nom}` } : null
  const choisirMusique = async e => {
    const f = e.target.files?.[0]; e.target.value = ''; if (!f) return
    if (f.size > TAILLE_MAX.musique) { setAvisFichier(`« ${f.name} » est trop lourd (${tailleLisible(f.size)}, maximum ${tailleLisible(TAILLE_MAX.musique)}).`); return }
    setOccupé(true); setAvisFichier(null)
    try {
      const données = await f.arrayBuffer()
      let durée = null
      try { const OC = window.OfflineAudioContext || window.webkitOfflineAudioContext; const b = await new OC(1, 1, 44100).decodeAudioData(données.slice(0)); durée = b.duration } catch { throw new Error('format audio non lu par ce navigateur (essaie un MP3 ou un M4A)') }
      await écrireFichier('musique:' + emplacement.current, { nom: f.name, type: f.type, taille: f.size, date: new Date().toISOString().slice(0, 10), données, durée })
      await rafraîchir(); setAvisFichier(`Musique « ${f.name} » enregistrée (${Math.floor(durée / 60)} min ${String(Math.round(durée % 60)).padStart(2, '0')} s).`)
    } catch (err) { setAvisFichier(`Impossible d'utiliser « ${f.name} » : ${err.message || err}.`) }
    setOccupé(false)
  }
  const choisirModèle = async e => {
    const f = e.target.files?.[0]; e.target.value = ''; if (!f) return
    if (f.size > TAILLE_MAX.modèle) { setAvisFichier(`« ${f.name} » est trop lourd (${tailleLisible(f.size)}, maximum ${tailleLisible(TAILLE_MAX.modèle)}).`); return }
    setOccupé(true); setAvisFichier(null)
    try {
      const données = await f.arrayBuffer(), m = await analyserGlb(données)
      await écrireFichier('pilote', { nom: f.name, type: f.type, taille: f.size, date: new Date().toISOString().slice(0, 10), données })
      setModèle({ ...m, nom: f.name }); réglerPilote({ actif: true, quarts: 0, taille: 1, hauteur: 0, animation: null }); await rafraîchir()
      setAvisFichier(`Modèle « ${f.name} » chargé : ${m.triangles.toLocaleString('fr-FR')} triangles${m.animations.length ? `, ${m.animations.length} animation${m.animations.length > 1 ? 's' : ''}` : ''}. Regarde l'aperçu en haut et ajuste l'orientation et la taille.`)
    } catch (err) { setAvisFichier(`Impossible d'utiliser « ${f.name} » : ${err.message || err}.`) }
    setOccupé(false)
  }
  const retirer = async clé => { await effacerFichier(clé).catch(() => {}); if (clé === 'pilote') setModèle(null); await rafraîchir() }
  // musique de la course : celle du circuit, sinon celle « pour toutes les courses »
  const musiqueDe = async (modeJeu, circuitId) => { const f = (await lireFichier('musique:' + (modeJeu === 'boss' ? 'boss' : circuitId))) || (await lireFichier('musique:toutes')); return f?.données || null }
  const changer = useCallback(ch => setR(av => { const nv = { ...av, ...ch }; setProfil(p => { const q = { ...p, réglages: nv }; écrire(q); return q }); return nv }), [])

  // modes : 'aventure' (trophée du circuit), 'boss', 'coupe', 'rapide', 'clm' (contre-la-montre)
  const lancer = (modeJeu, circuitId) => {
    let son; try { sonRef.current?.détruire(); son = créerSon(); son.activer() } catch { son = null }
    sonRef.current = son; setSonCourse(son); totauxRef.current = {}
    if (tactileAppareil() && document.documentElement.requestFullscreen && !document.fullscreenElement) document.documentElement.requestFullscreen().then(() => screen.orientation?.lock?.('landscape').catch(() => {})).catch(() => {})
    musiqueDe(modeJeu, circuitId).catch(() => null).then(musiquePerso => {
      setCourse({ mode: modeJeu, circuitId, musiquePerso, coupe: modeJeu === 'coupe' ? { titre: 'Coupe des 4 circuits', numéro: 1, total: CIRCUITS.length, totaux: {} } : null, recordAvant: profil.records[circuitId]?.temps ?? null })
      setParams({ jeu: 'kart' })
    })
  }
  const menu = useCallback(() => { if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {}); try { screen.orientation?.unlock?.() } catch { /* non supporté */ } setParams({}, { replace: true }) }, [setParams])
  const fin = useCallback(b => {
    setProfil(p => {
      let q = appliquerBilan(p, { ...b, mode: course?.mode })
      if (course?.coupe) {
        const tot = { ...course.coupe.totaux }; for (const x of b.résultats) tot[x.id] = (tot[x.id] || 0) + x.points; totauxRef.current = tot
        if (course.coupe.numéro === course.coupe.total) { const rang = Object.entries(tot).sort((a, c) => c[1] - a[1]).findIndex(([id]) => id === 'joueur') + 1; q = donnerTrophée(q, rang) }
      }
      écrire(q); return q
    })
  }, [course])
  const suivant = useCallback(() => {
    const c0 = course; if (!c0 || !c0.coupe) return
    const id = CIRCUITS[c0.coupe.numéro % CIRCUITS.length].id
    musiqueDe('coupe', id).catch(() => null).then(musiquePerso => setCourse(c => (c && c.coupe ? { ...c, circuitId: id, musiquePerso, coupe: { ...c.coupe, numéro: c.coupe.numéro + 1, totaux: totauxRef.current }, recordAvant: null } : c)))
  }, [course])
  useEffect(() => { if (!jouer && sonRef.current) { sonRef.current.détruire(); sonRef.current = null } }, [jouer])
  useEffect(() => () => { sonRef.current?.détruire(); sonRef.current = null }, [])

  const carte = { background: T.surface, border: `1px solid ${T.border}`, borderRadius: 16, padding: 16, marginBottom: 14 }
  const titre = { fontFamily: grotesk, fontSize: 11.5, fontWeight: 800, letterSpacing: '.1em', textTransform: 'uppercase', color: T.textMuted, margin: '18px 0 10px' }
  const choix = a => ({ minHeight: 42, padding: '0 14px', borderRadius: 12, border: `2px solid ${a ? ROUGE : T.border}`, background: a ? ROUGE : 'transparent', color: a ? '#fff' : T.text, fontFamily: grotesk, fontWeight: 700, fontSize: 14, cursor: 'pointer' })
  const seg = (vals, val, f, lib = v => v, aria) => <div role="radiogroup" aria-label={aria} style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>{vals.map(v => <button key={String(v)} type="button" role="radio" aria-checked={v === val} onClick={() => f(v)} style={choix(v === val)}>{lib(v)}</button>)}</div>
  const perso = PERSOS.find(p => p.id === r.perso) || PERSOS[0], st = profil.stats, tr = profil.trophées, av = profil.aventure
  const barre = (nom, v) => <div style={{ display: 'grid', gridTemplateColumns: '92px 1fr', gap: 8, alignItems: 'center', fontSize: 12 }}><span>{nom}</span><div style={{ height: 7, borderRadius: 4, background: T.border, overflow: 'hidden' }}><div style={{ width: `${Math.round(Math.max(0.1, Math.min(1, (v - 0.75) / 0.55)) * 100)}%`, height: '100%', background: `linear-gradient(90deg, ${OR}, ${ROUGE})` }} /></div></div>
  const gros = (primaire = true) => ({ ...choix(primaire), minHeight: 46, padding: '0 20px', fontSize: 15 })
  const nbTrophées = IDS.filter(id => av.trophées[id]).length

  if (jouer && course) {
    const clm = course.mode === 'clm', boss = course.mode === 'boss'
    const réglagesCourse = { mode: course.mode, circuitId: course.circuitId, persoId: r.perso, adversaires: clm ? 0 : course.mode === 'aventure' ? 5 : r.adversaires, tours: boss || course.mode === 'aventure' ? 3 : r.tours, difficulté: course.mode === 'aventure' ? ['facile', 'normal', 'normal', 'difficile'][IDS.indexOf(course.circuitId)] || 'normal' : r.difficulté, qualité: r.qualité === 'auto' ? qualitéAuto() : r.qualité, autoGaz, recordAvant: course.recordAvant, boss, objets: !clm, musiquePerso: course.musiquePerso || null, pilotePerso: modèle && pp.actif ? { modèle, réglages: réglagesModèle } : null }
    return <div style={{ position: 'fixed', inset: 0, zIndex: 1000, background: '#000' }}><Kart key={`${course.mode}-${course.circuitId}-${course.coupe?.numéro || 0}`} réglages={réglagesCourse} son={sonCourse} coupe={course.coupe} onFin={fin} onSuivant={suivant} onMenu={menu} /></div>
  }
  return (
    <div style={{ background: T.bg, minHeight: '100dvh', color: T.text, padding: 'max(18px, env(safe-area-inset-top)) 16px 40px' }}>
      <div style={{ maxWidth: 880, margin: '0 auto' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 10 }}>
          <Link to={`/jeux/${espace}`} style={{ display: 'flex', alignItems: 'center', gap: 6, color: T.textMuted, fontSize: 13, fontFamily: grotesk, minHeight: 36, textDecoration: 'none' }}><Icon nom="fleche" taille={13} style={{ transform: 'rotate(180deg)' }} /> Jeux</Link>
          <BoutonIcone icon={mode === 'sombre' ? 'soleil' : 'lune'} title={mode === 'sombre' ? 'Thème clair' : 'Thème sombre'} onClick={basculer} />
        </div>
        <h1 style={{ fontFamily: serif, fontStyle: 'italic', fontWeight: 500, fontSize: 'clamp(28px, 6vw, 38px)', margin: '0 0 6px', lineHeight: 1.1 }}>🏁 Kart</h1>
        <p style={{ margin: '0 0 14px', color: T.textMuted, fontSize: 14.5, lineHeight: 1.55 }}>Course de karts façon jeux de kart des années 1990 : saute et glisse dans les virages, tape TURBO quand la jauge passe au rouge (jusqu'à 3 turbos par glissade), ramasse les fruits et les caisses « ? », et gagne les 4 trophées pour défier le boss. Personnages, circuits, musique et sons 100 % originaux.</p>
        {profil.avertissement && <div role="alert" style={{ ...carte, borderColor: '#d97706', fontSize: 13 }}>Ta sauvegarde n'a pas pu être lue ; une copie est conservée dans ce navigateur.</div>}

        <h2 style={{ ...titre, marginTop: 4 }}>Ton pilote</h2>
        <div style={carte}>
          <Vitrine persoId={r.perso} perso={persoVitrine} />
          <div role="radiogroup" aria-label="Personnage" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(110px, 1fr))', gap: 8, marginBottom: 12 }}>
            {PERSOS.map(p => <button key={p.id} type="button" role="radio" aria-checked={p.id === r.perso} data-perso={p.id} onClick={() => changer({ perso: p.id })} style={{ ...choix(p.id === r.perso), minHeight: 78, display: 'grid', gap: 2, padding: '6px 8px', textAlign: 'center' }}>{portraits[p.id] ? <img src={portraits[p.id]} alt="" style={{ width: 46, height: 46, margin: '0 auto' }} /> : <span style={{ fontSize: 32 }}>{p.emoji}</span>}<span>{p.nom}</span></button>)}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 6 }}><span style={{ width: 22, height: 22, borderRadius: 11, background: `#${perso.kart.toString(16).padStart(6, '0')}`, border: `2px solid ${T.border}` }} /><strong data-perso-nom>{perso.nom}</strong><span style={{ color: T.textMuted, fontSize: 13 }}>{perso.espèce}</span></div>
          <div style={{ color: T.textMuted, fontSize: 13, marginBottom: 8 }}>{perso.desc}</div>
          <div style={{ display: 'grid', gap: 5 }}>{barre('Vitesse', perso.vitesse)}{barre('Accélération', perso.accél)}{barre('Maniabilité', perso.adhérence)}{barre('Poids', perso.poids)}</div>
        </div>

        <h2 style={titre}>Aventure</h2>
        <div style={carte} data-aventure>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 10, flexWrap: 'wrap', marginBottom: 10 }}>
            <strong style={{ fontFamily: grotesk, fontSize: 16 }}>Gagne un trophée sur chaque circuit</strong>
            <span style={{ fontFamily: grotesk, fontWeight: 800 }}>🏆 {nbTrophées}/{IDS.length}{av.boss ? ' · 👑 boss battu' : ''}</span>
          </div>
          <CarteMonde surChoix={n => (n.boss ? lancer('boss', 'lave') : lancer('aventure', n.id))} noeuds={[...CIRCUITS.map((c, i) => ({ id: c.id, nom: { plage: 'Plage', canyon: 'Canyon', temple: 'Temple', lave: 'Lave' }[c.id] || c.nom, emoji: AMBIANCE[c.id], couleur: `#${(c.déco.lave ? 0xff5a10 : c.déco.eau).toString(16).padStart(6, '0')}`, ouvert: circuitOuvert(profil, IDS, i), gagné: !!av.trophées[c.id] })), { id: 'boss', nom: 'Vorax', emoji: BOSS.emoji, boss: true, ouvert: bossOuvert(profil, IDS), gagné: !!av.boss }]} />
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: 10 }}>
            {CIRCUITS.map((c, i) => {
              const ouvert = circuitOuvert(profil, IDS, i), gagné = !!av.trophées[c.id]
              return (
                <button key={c.id} type="button" disabled={!ouvert} data-aventure-circuit={c.id} onClick={() => lancer('aventure', c.id)} aria-label={ouvert ? `Aventure : ${c.nom}` : `${c.nom} verrouillé : gagne d'abord le trophée précédent`}
                  style={{ textAlign: 'left', padding: 12, borderRadius: 14, border: `2px solid ${gagné ? OR : T.border}`, background: T.bg, color: T.text, opacity: ouvert ? 1 : 0.5, cursor: ouvert ? 'pointer' : 'not-allowed', display: 'grid', gap: 4 }}>
                  <div style={{ height: 8, borderRadius: 4, background: couleurCircuit(c) }} />
                  <span style={{ fontFamily: grotesk, fontWeight: 800 }}>{AMBIANCE[c.id]} {c.nom}</span>
                  <span style={{ fontSize: 12.5, color: T.textMuted }}>{gagné ? '🏆 Trophée gagné — rejouer' : ouvert ? 'Finis 1er pour gagner le trophée' : '🔒 Gagne le trophée précédent'}</span>
                </button>
              )
            })}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginTop: 12, padding: 12, borderRadius: 14, border: `2px solid ${bossOuvert(profil, IDS) ? '#ff3a3a' : T.border}`, flexWrap: 'wrap', opacity: bossOuvert(profil, IDS) ? 1 : 0.55 }}>
            {portraits[BOSS.id] ? <img src={portraits[BOSS.id]} alt="" style={{ width: 54, height: 54 }} /> : <span style={{ fontSize: 36 }}>{BOSS.emoji}</span>}
            <div style={{ flex: '1 1 200px' }}><strong>Défier {BOSS.nom}</strong><div style={{ fontSize: 12.5, color: T.textMuted }}>{bossOuvert(profil, IDS) ? 'Course en duel sur la Grotte de Lave. Il sème des caisses et des fioles derrière lui.' : 'Gagne les 4 trophées pour l\'affronter.'}</div></div>
            <button type="button" data-action="boss" disabled={!bossOuvert(profil, IDS)} onClick={() => lancer('boss', 'lave')} style={{ ...gros(true), background: '#c81a1a', borderColor: '#c81a1a', cursor: bossOuvert(profil, IDS) ? 'pointer' : 'not-allowed' }}>{av.boss ? 'Revanche ▶' : 'Défier ▶'}</button>
          </div>
        </div>

        <h2 style={titre}>Coupe et course rapide</h2>
        <div style={{ ...carte, display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
          <div style={{ flex: '1 1 230px' }}><strong>🏆 Coupe des 4 circuits</strong><div style={{ color: T.textMuted, fontSize: 13 }}>4 courses à la suite, des points à chaque course (10 au premier) et un trophée d'or, d'argent ou de bronze au classement final.</div></div>
          <button type="button" data-action="coupe" onClick={() => lancer('coupe', CIRCUITS[0].id)} style={gros(true)}>Lancer la coupe ▶</button>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 12, marginBottom: 14 }}>
          {CIRCUITS.map(c => { const rec = profil.records[c.id], clm = profil.recordsClm[c.id]; return (
            <div key={c.id} style={{ ...carte, margin: 0, display: 'grid', gap: 6 }}>
              <div style={{ height: 8, borderRadius: 4, background: couleurCircuit(c) }} />
              <strong style={{ fontFamily: grotesk, fontSize: 15.5 }}>{AMBIANCE[c.id]} {c.nom}</strong><span style={{ color: T.textMuted, fontSize: 12.5 }}>{c.description}</span>
              <span style={{ fontSize: 12 }}>{rec ? `Meilleur tour : ${chrono(rec.temps)}` : 'Pas encore de record'}{clm ? ` · chrono : ${chrono(clm.temps)}` : ''}</span>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}><button type="button" data-circuit={c.id} onClick={() => lancer('rapide', c.id)} style={{ ...choix(true), minHeight: 38 }}>Course ▶</button><button type="button" data-clm={c.id} onClick={() => lancer('clm', c.id)} style={{ ...choix(false), minHeight: 38 }}>⏱️ Contre-la-montre</button></div>
            </div>) })}
        </div>

        <h2 style={titre}>Ta musique et ton pilote 3D</h2>
        <div style={{ ...carte, display: 'grid', gap: 12 }} data-fichiers>
          <div style={{ fontSize: 13, color: T.textMuted, lineHeight: 1.5 }}>Charge tes propres fichiers depuis ton téléphone ou ton ordinateur : ils restent dans ce navigateur, rien n'est envoyé ailleurs. Utilise des fichiers que tu as le droit d'utiliser.</div>
          <input ref={entréeMusique} type="file" accept="audio/*,.mp3,.m4a,.aac,.wav,.ogg" onChange={choisirMusique} style={{ display: 'none' }} data-entree-musique />
          <input ref={entréeModèle} type="file" accept=".glb,model/gltf-binary" onChange={choisirModèle} style={{ display: 'none' }} data-entree-modele />
          <div>
            <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 6 }}>🎵 Musiques des courses</div>
            <div style={{ display: 'grid', gap: 6 }}>
              {[['toutes', 'Toutes les courses'], ...CIRCUITS.map(c => [c.id, `${AMBIANCE[c.id]} ${c.nom}`]), ['boss', `${BOSS.emoji} Course du boss`]].map(([id, lib]) => { const f = fichiers['musique:' + id]; return (
                <div key={id} data-musique={id} style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', padding: '6px 0', borderBottom: `1px solid ${T.border}` }}>
                  <span style={{ flex: '1 1 150px', fontSize: 13.5 }}>{lib}<br /><span style={{ color: T.textMuted, fontSize: 12 }}>{f ? `${f.nom} · ${tailleLisible(f.taille)}` : id === 'toutes' ? 'Musiques du jeu' : 'Comme « Toutes les courses »'}</span></span>
                  <button type="button" disabled={occupé} onClick={() => { emplacement.current = id; entréeMusique.current?.click() }} style={{ ...choix(false), minHeight: 36 }}>{f ? 'Changer…' : 'Choisir…'}</button>
                  {f && <button type="button" onClick={() => retirer('musique:' + id)} style={{ ...choix(false), minHeight: 36 }}>Retirer</button>}
                </div>) })}
            </div>
          </div>
          <div>
            <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 6 }}>🧍 Ton pilote en 3D (fichier .glb)</div>
            {modèle ? (
              <div style={{ display: 'grid', gap: 10 }}>
                <div style={{ fontSize: 13 }}><strong>{modèle.nom}</strong> <span style={{ color: T.textMuted }}>· {modèle.triangles.toLocaleString('fr-FR')} triangles{modèle.animations.length ? ` · ${modèle.animations.length} animation${modèle.animations.length > 1 ? 's' : ''}` : ''}</span></div>
                <label style={{ display: 'flex', gap: 10, alignItems: 'center', fontSize: 14 }}><input type="checkbox" checked={pp.actif} onChange={e => réglerPilote({ actif: e.target.checked })} style={{ accentColor: ROUGE, width: 20, height: 20 }} /> Utiliser mon modèle à la place du pilote</label>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                  <button type="button" onClick={() => réglerPilote({ quarts: (pp.quarts + 1) % 4 })} style={{ ...choix(false), minHeight: 38 }}>↻ Tourner d'un quart</button>
                  <button type="button" onClick={() => document.querySelector('[data-vitrine]')?.scrollIntoView({ behavior: 'smooth', block: 'center' })} style={{ ...choix(false), minHeight: 38 }}>Voir l'aperçu ↑</button>
                  <label style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 13 }}>Taille <input type="range" min="0.4" max="2" step="0.05" value={pp.taille} onChange={e => réglerPilote({ taille: +e.target.value })} style={{ accentColor: ROUGE, width: 120 }} aria-label="Taille du modèle" /></label>
                  <label style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 13 }}>Hauteur <input type="range" min="-0.8" max="0.8" step="0.05" value={pp.hauteur} onChange={e => réglerPilote({ hauteur: +e.target.value })} style={{ accentColor: ROUGE, width: 120 }} aria-label="Hauteur du modèle" /></label>
                  {modèle.animations.length > 0 && (
                    <label style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 13 }}>Animation
                      <select data-animation value={pp.animation === '' || modèle.animations.some(a => a.name === pp.animation) ? pp.animation : animationParDéfaut(modèle.animations)} onChange={e => réglerPilote({ animation: e.target.value })} style={{ minHeight: 36, maxWidth: 200, borderRadius: 10, border: `1px solid ${T.border}`, background: T.surface, color: T.text, fontSize: 14, padding: '0 8px' }}>
                        {modèle.animations.map((a, i) => <option key={i} value={a.name}>{a.name}</option>)}
                        <option value="">Aucune</option>
                      </select>
                    </label>
                  )}
                </div>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}><button type="button" disabled={occupé} onClick={() => entréeModèle.current?.click()} style={{ ...choix(false), minHeight: 38 }}>Changer de modèle…</button><button type="button" onClick={() => retirer('pilote')} style={{ ...choix(false), minHeight: 38 }}>Retirer</button></div>
              </div>
            ) : (
              <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
                <span style={{ flex: '1 1 220px', fontSize: 12.5, color: T.textMuted }}>Un fichier .glb (modèle 3D en un seul fichier, non compressé). Il remplace le pilote dans ton kart, en course et dans l'aperçu ; s'il contient des animations, tu choisis laquelle est jouée (le personnage reste sur place dans le kart).</span>
                <button type="button" disabled={occupé} data-action="modele" onClick={() => entréeModèle.current?.click()} style={{ ...choix(true), minHeight: 40 }}>Choisir un modèle .glb…</button>
              </div>
            )}
          </div>
          {occupé && <div role="status" style={{ fontSize: 13 }}>Lecture du fichier…</div>}
          {avisFichier && <div role="status" data-avis style={{ fontSize: 13, padding: '8px 10px', borderRadius: 10, background: T.bg, border: `1px solid ${T.border}` }}>{avisFichier}</div>}
        </div>

        <h2 style={titre}>Réglages</h2>
        <div style={{ ...carte, display: 'grid', gap: 14 }}>
          <div><div style={{ fontSize: 13, fontWeight: 700, marginBottom: 6 }}>Tours (coupe, course rapide, contre-la-montre)</div>{seg(TOURS, r.tours, v => changer({ tours: v }), v => v, 'Tours')}</div>
          <div><div style={{ fontSize: 13, fontWeight: 700, marginBottom: 6 }}>Adversaires (coupe, course rapide)</div>{seg(ADV, r.adversaires, v => changer({ adversaires: v }), v => v, 'Adversaires')}</div>
          <div><div style={{ fontSize: 13, fontWeight: 700, marginBottom: 6 }}>Niveau (coupe, course rapide)</div>{seg(DIFFS.map(d => d[0]), r.difficulté, v => changer({ difficulté: v }), v => DIFFS.find(d => d[0] === v)[1], 'Niveau')}</div>
          <label style={{ display: 'flex', gap: 10, alignItems: 'center', fontSize: 14, minHeight: 32 }}><input type="checkbox" checked={autoGaz} onChange={e => changer({ autoGaz: e.target.checked })} style={{ accentColor: ROUGE, width: 20, height: 20 }} /><span><strong>Accélération automatique</strong> <span style={{ color: T.textMuted, fontSize: 13 }}>— conseillée sur téléphone</span></span></label>
          <div><div style={{ fontSize: 13, fontWeight: 700, marginBottom: 6 }}>Qualité graphique</div>{seg(QUAL.map(q => q[0]), r.qualité, v => changer({ qualité: v }), v => QUAL.find(q => q[0] === v)[1], 'Qualité')}</div>
        </div>

        <h2 style={titre}>Palmarès</h2>
        <div style={{ ...carte, display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(100px, 1fr))', gap: 10, textAlign: 'center' }}>
          {[['🏆 Aventure', `${nbTrophées}/${IDS.length}`], ['👑 Boss', av.boss ? 'battu' : '–'], ['🥇 Or', tr.or], ['🥈 Argent', tr.argent], ['🥉 Bronze', tr.bronze], ['Courses', st.courses], ['Victoires', st.victoires], ['Podiums', st.podiums]].map(([n, v]) => <div key={n} style={{ border: `1px solid ${T.border}`, borderRadius: 12, padding: '8px 4px' }}><div style={{ fontFamily: grotesk, fontWeight: 800, fontSize: 20 }}>{v}</div><div style={{ color: T.textMuted, fontSize: 12 }}>{n}</div></div>)}
        </div>

        <h2 style={titre}>Comment jouer</h2>
        <div style={{ ...carte, fontSize: 13.5, lineHeight: 1.8 }}>
          <div><strong>Glissade et turbo</strong> : maintiens SAUT en tournant pour partir en glissade. La jauge sous le compteur se remplit : quand elle passe dans le rouge (et que la fumée devient noire, le bouton TURBO s'allume), tape TURBO. Jusqu'à 3 turbos par glissade, de plus en plus forts. Trop tard, le moteur pétarade.</div>
          <div><strong>Objets</strong> : 🚀 fusée à tête chercheuse · 💣 bombe qui roule (ré-appuie pour la faire exploser) · 🧨 caisse TNT : posée derrière toi, elle se colle sur la tête de celui qui la touche (il doit sauter 4 fois avant qu'elle explose) · 🧪 fiole · 🛡️ bouclier · ⚡ turbo · ⏰ horloge (ralentit tout le monde) · 🗿 masque (invincible et rapide) · ☄️ comète (file droit sur le premier, où qu'il soit : réservée à ceux qui sont derrière). Avec 10 fruits, les objets sont plus puissants (cadre rouge). Frein tenu : l'objet part derrière.</div>
          <div><strong>Caisses sur la piste</strong> : 🧨 TNT rouges (elles se collent sur ta tête : saute 4 fois pour t'en débarrasser) et 💥 Nitro vertes (elles explosent au contact). Évite-les ou fais-les subir aux autres : elles réapparaissent après quelques secondes. <strong>Départ turbo</strong> : accélère pile au feu vert (trop tôt, le moteur se noie). <strong>Tremplins</strong> : un long saut donne un turbo à l'atterrissage. <strong>Plaques vertes</strong> : turbo.</div>
          <div><strong>Téléphone</strong> : volant à gauche (pose le doigt et glisse), SAUT, TURBO, OBJET et FREIN à droite. <strong>Clavier</strong> : ← → volant · ↑ gaz · ↓ frein · Espace saut/glissade · Maj turbo · E objet · P pause · M son. <strong>Manette</strong> : stick, RT gaz, LT frein, R1 glissade, L1 turbo, B objet.</div>
        </div>
      </div>
    </div>
  )
}
