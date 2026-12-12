import { useEffect, useRef, useState } from 'react'
import { SANS_SÉLECTION, créerRefAntiAppuiLong } from '../../lib/jeux/tactile'
import { nouvelÉtat, pas, créerCaméra, majCaméra, recaler, critères, étoiles, nbBits, VUE_L, VUE_H, P } from '../../lib/tarzan/moteur'
import { NIVEAUX, COMPTE_NIVEAUX } from '../../lib/tarzan/niveaux'
import { dessiner, dessinerHUD } from '../../lib/tarzan/rendu'
import { créerRendu3D } from '../../lib/tarzan/rendu3d'
import { créerEffets } from '../../lib/tarzan/effets'
import { créerEntrées } from '../../lib/tarzan/entrees'
import * as son from '../../lib/tarzan/son'

const PAS = 1000 / 60
const COUL = { fond: '#16361f', bord: '#ffd24a', texte: '#fff6d8', vert: '#3fae4a' }
const AIDES = { clavier: '← → : COURIR   ESPACE : SAUTER   X : LANCER UN FRUIT   ↓ : PLONGEON', tactile: 'CROIX : COURIR   A : SAUTER   B : LANCER   ↓ : PLONGEON', manette: 'STICK : COURIR   A : SAUTER   X : LANCER   BAS : PLONGEON' }
const SONS = ['noix', 'coup_feu', 'saut', 'atterrit', 'pièce', 'banane', 'couteau', 'couteau_coup', 'fruit', 'régime', 'soin', 'lettre', 'croquis', 'lancer', 'coup', 'écrase', 'ennemi', 'touché', 'mort', 'caisse', 'impact', 'plongeon', 'ressort', 'liane', 'lâche', 'glisse', 'point', 'vie', 'mot', 'porte', 'boss', 'victoire', 'perdu', 'réapparition', 'plouf', 'croc', 'libère', 'trompe', 'parle', 'tyro']
const MÉLODIE = { marais: 3, captifs: 4 }   // mélodies propres aux niveaux du marais et de la nuit (les autres alternent entre les trois premières)
const pref = (k, d) => { try { const v = localStorage.getItem(k); return v === null ? d : v } catch { return d } }

function BoutonCoin({ lib, ico, onClick }) {
  return <button type="button" onClick={onClick} aria-label={lib} title={lib} style={{ width: 'max(30px, calc(var(--k, 1px) * 36))', height: 'max(28px, calc(var(--k, 1px) * 32))', padding: 0, border: `2px solid ${COUL.bord}`, borderRadius: 10, background: 'rgba(22,54,31,.72)', color: COUL.bord, fontSize: 'max(13px, calc(var(--k, 1px) * 15))', fontWeight: 800, cursor: 'pointer' }}>{ico}</button>
}

export default function Jungle({ niveau, diff = 1, pièces0 = 0, apparence = 'normal', aSuivant, meilleur, onFin, onSuivant, onMenu, onFinale }) {
  const zone = useRef(null), cv = useRef(null), cv3 = useRef(null), jeu = useRef(null)
  const [mode3d, setMode3d] = useState(() => pref('react-blocs-tarzan-3d', '1') === '1')
  const [fin, setFin] = useState(null), [pause, setPause] = useState(false), [prêt, setPrêt] = useState(false)
  const [plein, setPlein] = useState(() => pref('react-blocs-tarzan-grand', '0') === '1')
  const [portrait, setPortrait] = useState(() => !!window.matchMedia?.('(orientation: portrait)').matches)
  const [tactile] = useState(() => !!window.matchMedia?.('(pointer: coarse)').matches)
  const [vol, setVol] = useState(() => ({ musique: son.volume('musique'), effets: son.volume('effets'), muet: son.estMuet() }))
  const [toast, setToast] = useState(''), [appareil, setAppareil] = useState('clavier')
  const pleinRef = useRef(plein), pauseRef = useRef(false), finRef = useRef(null), prêtRef = useRef(false), réel = useRef(false)
  const apparenceRef = useRef(apparence)
  const surFin = useRef(onFin), basculerRef = useRef(() => {}), pauseFnRef = useRef(() => {}), démarrerRef = useRef(() => {})

  const montrer = t => { setToast(t); clearTimeout(montrer.id); montrer.id = setTimeout(() => setToast(''), 2600) }
  const entrerPlein = async () => {
    const el = document.documentElement, f = el.requestFullscreen || el.webkitRequestFullscreen
    if (!f || document.fullscreenElement) return
    try { réel.current = true; await f.call(el); try { await screen.orientation?.lock?.('landscape') } catch { /* non supporté */ } } catch { réel.current = false }
  }
  const basculerPlein = async () => {
    const v = !pleinRef.current
    setPlein(v); try { localStorage.setItem('react-blocs-tarzan-grand', v ? '1' : '0') } catch { /* ignore */ }
    if (v) await entrerPlein(); else { réel.current = false; if (document.fullscreenElement) await document.exitFullscreen().catch(() => {}) }
  }
  const définirPause = v => {
    if (finRef.current || pauseRef.current === v || !prêtRef.current) return
    pauseRef.current = v; setPause(v); jeu.current?.entrées.vider()
    if (v) { son.suspendre(); son.sfx('pause') } else { son.reprendre() }
  }
  useEffect(() => { apparenceRef.current = apparence; jeu.current?.r3?.régler({ apparence }) })
  useEffect(() => { surFin.current = onFin; pleinRef.current = plein; basculerRef.current = basculerPlein; pauseFnRef.current = définirPause })

  const recommencer = () => {
    const J = jeu.current; if (!J) return
    J.s = nouvelÉtat(niveau, { diff, pièces: pièces0 }); J.fx.vider(); recaler(J.cam, J.s); J.musiqueOn = false
    finRef.current = null; setFin(null); pauseRef.current = false; setPause(false); son.reprendre()
  }

  useEffect(() => {
    const s0 = nouvelÉtat(niveau, { diff, pièces: pièces0 })
    const entrées = créerEntrées({
      pause: () => pauseFnRef.current(!pauseRef.current),
      plein: () => basculerRef.current(),
      muet: () => { const v = !son.estMuet(); son.régler(v); setVol(x => ({ ...x, muet: v })) },
      geste: () => { son.activer(); démarrerRef.current() },
      caché: () => pauseFnRef.current(true),
      bloqué: () => pauseRef.current || !!finRef.current || !prêtRef.current,
      manette: (ok) => { montrer(ok ? 'Manette connectée' : 'Manette déconnectée — jeu en pause'); if (!ok) pauseFnRef.current(true) },
    })
    const J = jeu.current = { compte: 0, s: s0, cam: créerCaméra(s0), fx: créerEffets(), entrées, musiqueOn: false, reste: 0, dernier: performance.now(), id: 0, sonOk: false, appareil: 'clavier', cible: 1 }
    démarrerRef.current = () => { if (!prêtRef.current) { prêtRef.current = true; setPrêt(true); J.dernier = performance.now(); J.reste = 0 } }
    if (import.meta.env.DEV) window.__tarzan = { get état() { return J.s }, entrées, J, son }
    entrées.attacher()
    const g = cv.current.getContext('2d')

    const ajuster = () => {
      const dpr = Math.min(2.5, window.devicePixelRatio || 1), wrap = zone.current; if (!wrap) return
      const dispoL = wrap.clientWidth, dispoH = pleinRef.current ? window.innerHeight : Math.max(160, window.innerHeight - 200)
      const cssL = Math.floor(Math.min(dispoL, (dispoH * VUE_L) / VUE_H))
      const cssH = Math.round((cssL * VUE_H) / VUE_L)
      cv.current.style.width = cssL + 'px'; cv.current.style.height = cssH + 'px'
      cv.current.width = Math.round(cssL * dpr); cv.current.height = Math.round(cssH * dpr)
      J.cible = (cssL * dpr) / VUE_L
      const q = Math.min(dpr, 1.25, 800 / cssL) * (J.échelle3d || 1); J.taille3d = [Math.max(160, Math.round(cssL * q)), Math.max(90, Math.round(cssH * q))]   // définition interne plafonnée (rendu « console » et fluidité); J.r3?.taille(...J.taille3d)
      cv.current.parentElement.style.setProperty('--k', cssL / VUE_L + 'px')
    }
    J.ajuster = ajuster
    const obs = new ResizeObserver(ajuster); obs.observe(zone.current); window.addEventListener('resize', ajuster); ajuster()

    const orient = window.matchMedia?.('(orientation: portrait)')
    const surOrient = e => { setPortrait(e.matches); if (e.matches && tactile && pleinRef.current) pauseFnRef.current(true) }
    orient?.addEventListener?.('change', surOrient)
    const changerPlein = () => { if (!document.fullscreenElement && réel.current) { réel.current = false; setPlein(false); try { localStorage.setItem('react-blocs-tarzan-grand', '0') } catch { /* ignore */ } } ajuster() }
    document.addEventListener('fullscreenchange', changerPlein)
    const déverrouiller = () => { son.activer(); if (son.actif()) for (const t of ['pointerup', 'touchend', 'click', 'keydown']) window.removeEventListener(t, déverrouiller, true) }
    for (const t of ['pointerup', 'touchend', 'click', 'keydown']) window.addEventListener(t, déverrouiller, true)
    const sonde = setInterval(() => { J.sonOk = son.actif() }, 300)

    const surÉvénements = s => {
      const px = s.x + P.w / 2, py = s.y + P.h
      for (const ev of s.ev) {
        if (SONS.includes(ev)) son.sfx(ev)
        switch (ev) {
          case 'saut': J.fx.émettre(px, py, 2, { angle: -Math.PI / 2, dispersion: 1.6, vitesse: 1.2, c: '#f4fff4', vie: 20, r: 6, g: 0, étoile: true }); break
          case 'atterrit': J.fx.émettre(px, py - 2, 3, { dispersion: Math.PI, vitesse: 1.4, c: '#f4fff4', vie: 22, largeur: 22, r: 7, g: 0, étoile: true }); break
          case 'pièce': J.fx.émettre(px, py - 20, 4, { dispersion: 6.28, vitesse: 2, c: '#ffd92a', vie: 22, g: 0 }); break
          case 'cachette': J.fx.émettre(px, py - 6, 6, { dispersion: Math.PI, vitesse: 1.6, c: '#e8ecdc', vie: 34, r: 9, g: -0.03 }); break
          case 'coup': case 'couteau_coup': J.fx.émettre(px + s.face * 22, py - 24, 4, { dispersion: 6.28, vitesse: 1.2, c: '#eef2e4', vie: 30, r: 8, g: -0.02 }); break
          case 'lettre': case 'croquis': J.fx.émettre(px, py - 22, 14, { dispersion: 6.28, vitesse: 3, c: '#fff3a0', vie: 36, g: 0.02, r: 3 }); break
          case 'caisse': J.fx.émettre(px + s.face * 20, py - 14, 14, { dispersion: Math.PI, vitesse: 3.2, c: '#a8742f', vie: 34, g: 0.3, r: 3 }); break
          case 'impact': J.fx.émettre(px, py, 16, { dispersion: Math.PI, vitesse: 3.5, c: '#e8d8a8', vie: 28, largeur: 40 }); navigator.vibrate?.(20); break
          case 'touché': navigator.vibrate?.(40); J.fx.émettre(px, py - 24, 8, { dispersion: 6.28, vitesse: 2.5, c: '#ff6a4a', vie: 24 }); break
          case 'ennemi': for (const c of ['#9ad0ff', '#f0a0e8', '#a8f0c0']) J.fx.émettre(px + s.face * 30, py - 20, 3, { dispersion: 6.28, vitesse: 1.4, c, vie: 40, r: 10, g: -0.025 }); J.fx.émettre(px, py, 4, { dispersion: Math.PI, vitesse: 2.2, c: '#fff', vie: 26, r: 8, g: 0, étoile: true }); break
          case 'écrase': J.fx.émettre(px, py, 5, { dispersion: Math.PI, vitesse: 2.2, c: '#fff', vie: 26, r: 8, g: 0, étoile: true }); break
          case 'plouf': J.fx.émettre(px, s.eau ?? py, 14, { angle: -Math.PI / 2, dispersion: 1.2, vitesse: 3.4, c: '#d8fff6', vie: 40, g: 0.16, r: 4 }); navigator.vibrate?.(30); break
          case 'libère': J.fx.émettre(px + s.face * 30, py - 24, 16, { dispersion: 6.28, vitesse: 3, c: '#ffe08a', vie: 40, g: 0.02, r: 4 }); navigator.vibrate?.([30, 30, 60]); break
          case 'trompe': J.fx.émettre(px, py, 14, { angle: -Math.PI / 2, dispersion: 1.4, vitesse: 3.2, c: '#cfe4ff', vie: 34, g: 0.05, r: 5 }); break
          case 'mort': son.musique(false); J.musiqueOn = false; navigator.vibrate?.([40, 30, 40]); break
          case 'réapparition': recaler(J.cam, s); J.musiqueOn = false; break
          case 'victoire': son.musique(false); J.musiqueOn = false; navigator.vibrate?.([30, 40, 60]); break
          default: break
        }
      }
      if (s.état === 'court' && s.sol && s.t % 8 === 0 && Math.abs(s.vx) > 3) J.fx.émettre(px - s.face * 6, py, 1, { dispersion: 1, vitesse: 0.6, c: '#d8c89a', vie: 14, g: -0.01 })
      if (s.nage && s.t % 14 === 0) J.fx.émettre(px + s.face * 8, py - s.h + 8, 2, { angle: -Math.PI / 2, dispersion: 0.8, vitesse: 0.7, c: '#e0fffa', vie: 44, g: -0.025, r: 2.5 })
      if (s.état === 'glisse' && s.t % 2 === 0) J.fx.émettre(px - s.face * 8, py - 2, 1, { dispersion: 1.4, vitesse: 1.2, c: '#f4fff4', vie: 24, r: 8, g: -0.02, étoile: true })
    }

    const logique = () => {
      const s = J.s
      if (!prêtRef.current) return
      if (!J.musiqueOn && s.statut === 'jeu') { J.musiqueOn = true; son.musique(true, MÉLODIE[NIVEAUX[niveau].id] ?? niveau, { eau: !!NIVEAUX[niveau].nage }) }
      const e = entrées.lire()
      if (e.appareil !== J.appareil) { J.appareil = e.appareil; setAppareil(e.appareil) }
      const avantL = s.lettres
      pas(s, e); surÉvénements(s)
      if (s.lettres !== avantL) { const nouv = s.lettres & ~avantL; J.lettreFx = { i: Math.log2(nouv & -nouv), t0: s.t } }
      J.fx.maj(); majCaméra(J.cam, s)
      if ((s.statut === 'gagné' || s.statut === 'perdu') && !finRef.current) {
        const bilan = { statut: s.statut, score: s.score, lettres: s.lettres, croquis: s.croquis, nbLettres: nbBits(s.lettres), nbCroquis: nbBits(s.croquis), croquisTot: s.stats.croquisTot, bananes: s.bananes, pièces: s.pièces, diff, temps: s.t, étoiles: étoiles(s), critères: critères(s), morts: s.morts, ennemis: s.ennemisTués, niveau, niveauId: NIVEAUX[niveau].id }
        finRef.current = bilan
        setTimeout(() => { setFin(bilan); surFin.current?.(bilan) }, s.statut === 'gagné' ? 900 : 700)
      }
    }
    const boucle = now => {
      J.id = requestAnimationFrame(boucle)
      // résolution dynamique du rendu 3D : baisse la définition interne si l'appareil peine, la remonte s'il est à l'aise
      if (J.r3) {
        const dt = now - (J.préc || now); J.préc = now; J.moy = (J.moy || 16.7) * 0.95 + Math.min(100, dt) * 0.05
        if (++J.compte % 45 === 0) {
          const e = J.échelle3d || 1
          if (J.moy > 19 && e > 0.45) { J.échelle3d = Math.max(0.45, e * 0.82); ajuster() } else if (J.moy < 15.5 && e < 1) { J.échelle3d = Math.min(1, e * 1.1); ajuster() }
        }
      }
      J.reste += Math.min(100, now - J.dernier); J.dernier = now
      if (!pauseRef.current) { while (J.reste >= PAS) { J.reste -= PAS; logique() } } else { J.reste = 0; entrées.sonder() }
      const s = J.s
      const aide = niveau === 0 && prêtRef.current && s.statut === 'jeu' && s.t < 480 ? AIDES[J.appareil || 'clavier'] : null
      const avert = prêtRef.current && s.statut === 'jeu' && !son.estMuet() && !J.sonOk ? "SON INACTIF : TOUCHE L'ÉCRAN" : (prêtRef.current && s.t < 240 && son.estMuet() ? 'SON COUPÉ : TOUCHE M' : null)
      g.setTransform(J.cible, 0, 0, J.cible, 0, 0)
      const lettre = J.lettreFx && s.t - J.lettreFx.t0 < 170 ? { i: J.lettreFx.i, âge: s.t - J.lettreFx.t0 } : null
      if (J.r3) { J.r3.dessiner(s, J.cam, J.fx, s.t); dessinerHUD(g, s, { aide, avert, lettre, vignette: true }) }
      else dessiner(g, s, J.cam, { aide, avert, lettre }, J.fx)
    }
    J.id = requestAnimationFrame(boucle)
    return () => {
      cancelAnimationFrame(J.id); clearInterval(sonde)
      for (const t of ['pointerup', 'touchend', 'click', 'keydown']) window.removeEventListener(t, déverrouiller, true)
      obs.disconnect(); window.removeEventListener('resize', ajuster); entrées.détacher(); son.musique(false)
      orient?.removeEventListener?.('change', surOrient); document.removeEventListener('fullscreenchange', changerPlein)
      prêtRef.current = false; démarrerRef.current = () => {}; jeu.current = null; if (import.meta.env.DEV) delete window.__tarzan
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [niveau])

  // rendu 3D (three.js) : créé à la demande, repli automatique en 2D si WebGL est indisponible
  useEffect(() => {
    const J = jeu.current; if (!J || !mode3d) return
    const r = créerRendu3D(cv3.current)
    if (!r) { setMode3d(false); montrer('WebGL indisponible : affichage 2D'); return }
    J.r3 = r; r.régler({ apparence: apparenceRef.current }); if (J.taille3d) r.taille(...J.taille3d); else J.ajuster?.()
    return () => { J.r3 = null; r.détruire() }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode3d, niveau])
  const basculer3d = () => { const v = !mode3d; setMode3d(v); try { localStorage.setItem('react-blocs-tarzan-3d', v ? '1' : '0') } catch { /* ignore */ } }

  useEffect(() => {
    if (!plein) return
    const a = document.body.style.overflow
    document.body.style.overflow = 'hidden'; window.dispatchEvent(new Event('resize'))
    return () => { document.body.style.overflow = a; window.dispatchEvent(new Event('resize')) }
  }, [plein])

  const croix = useRef(null)
  const [antiAppuiLong] = useState(créerRefAntiAppuiLong), [antiAppuiLongJeu] = useState(() => créerRefAntiAppuiLong(false))
  const surCroix = e => {
    const J = jeu.current; if (!J) return
    if (e.type === 'pointerup' || e.type === 'pointercancel' || e.type === 'lostpointercapture') { J.entrées.toucherTactile('gauche', false); J.entrées.toucherTactile('droite', false); return }
    const r = croix.current.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - 0.5
    J.entrées.toucherTactile('gauche', x < -0.08); J.entrées.toucherTactile('droite', x > 0.08)
  }
  const bouton = (k, lib, nom, taille, extra = {}) => (
    <button type="button" aria-label={nom} onContextMenu={e => e.preventDefault()}
      onPointerDown={e => { e.preventDefault(); e.currentTarget.setPointerCapture?.(e.pointerId); jeu.current?.entrées.toucherTactile(k, true); navigator.vibrate?.(8) }}
      onPointerUp={() => jeu.current?.entrées.toucherTactile(k, false)} onPointerCancel={() => jeu.current?.entrées.toucherTactile(k, false)}
      style={{ width: taille, height: taille, borderRadius: taille / 2, border: `3px solid ${COUL.bord}`, background: 'rgba(22,54,31,.6)', color: COUL.bord, fontSize: taille / 3, fontWeight: 900, touchAction: 'none', userSelect: 'none', WebkitUserSelect: 'none', ...SANS_SÉLECTION, ...extra }}>{lib}</button>
  )

  const changerVolume = (type, v) => { son.régler_volume(type, v); setVol(x => ({ ...x, [type]: v })) }
  const btn = (p = false) => ({ minHeight: 44, minWidth: 140, padding: '0 16px', border: `2px solid ${COUL.bord}`, borderRadius: 12, background: p ? COUL.bord : COUL.fond, color: p ? '#3a2410' : COUL.bord, fontWeight: 800, fontSize: 15, cursor: 'pointer' })
  const panneau = { position: 'absolute', inset: 0, lineHeight: 1.45, background: 'rgba(14,38,22,.88)', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8, color: COUL.texte, textAlign: 'center', padding: 10, zIndex: 20, overflowY: 'auto' }
  const centré = { margin: 'auto 0', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8, maxWidth: '100%' }   // marges automatiques : centré s'il y a de la place, sinon le panneau défile depuis le haut
  const finale = fin?.statut === 'gagné' && !aSuivant && !NIVEAUX[niveau].bonus   // la fin de l'histoire : après « Face à Clayton » (pas après le niveau bonus)
  const rec = fin && meilleur ? { score: fin.score > (meilleur.meilleur || 0), étoiles: fin.étoiles > (meilleur.étoiles || 0) } : {}
  const ligne = (ok, txt) => <div style={{ display: 'flex', gap: 8, justifyContent: 'center', opacity: ok ? 1 : 0.7 }}><span aria-hidden="true">{ok ? '★' : '☆'}</span><span>{txt}</span><span style={{ position: 'absolute', left: -9999 }}>{ok ? 'obtenue' : 'manquante'}</span></div>
  const lancerJeu = () => { son.activer(); démarrerRef.current(); if (pleinRef.current) entrerPlein() }

  return (
    <div ref={antiAppuiLongJeu} onPointerDown={() => son.activer()} style={{ ...SANS_SÉLECTION, touchAction: plein ? 'none' : 'manipulation', ...(plein ? { position: 'fixed', inset: 0, zIndex: 1000, background: '#000', display: 'flex', alignItems: 'center', justifyContent: 'center', touchAction: 'none' } : {}) }}>
      <div ref={zone} style={{ position: 'relative', width: plein ? '100vw' : '100%', display: 'flex', justifyContent: 'center', alignItems: 'center', height: plein ? '100dvh' : 'auto' }}>
        <div style={{ position: 'relative', lineHeight: 0, borderRadius: plein ? 0 : 14, overflow: 'hidden', background: '#000', boxShadow: plein ? 'none' : '0 8px 30px rgba(0,0,0,.35)' }}>
          <canvas ref={cv3} aria-hidden="true" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', display: mode3d ? 'block' : 'none' }} />
          <canvas ref={cv} width={VUE_L} height={VUE_H} onDoubleClick={basculerPlein} role="img" aria-label={`Tarzan, niveau ${niveau + 1} : ${NIVEAUX[niveau].nom}${mode3d ? ' (3D)' : ''}`} style={{ display: 'block', position: 'relative' }} />
          <div style={{ position: 'absolute', top: 'calc(var(--k, 1px) * 70)', right: 'calc(var(--k, 1px) * 6)', display: 'flex', gap: 'calc(var(--k, 1px) * 5)', lineHeight: 1 }}>
            <BoutonCoin lib={mode3d ? 'Passer en 2D' : 'Passer en 3D'} ico={mode3d ? '2D' : '3D'} onClick={basculer3d} />
            <BoutonCoin lib="Pause" ico={pause ? '▶' : 'II'} onClick={() => définirPause(!pause)} />
            <BoutonCoin lib={vol.muet ? 'Activer le son' : 'Couper le son'} ico={vol.muet ? '×' : '♪'} onClick={() => { const v = !son.estMuet(); son.activer(); son.régler(v); setVol(x => ({ ...x, muet: v })) }} />
            <BoutonCoin lib={plein ? 'Quitter le grand écran' : 'Grand écran'} ico={plein ? '▭' : '⛶'} onClick={basculerPlein} />
          </div>
          {toast && <div role="status" style={{ position: 'absolute', bottom: 8, left: '50%', transform: 'translateX(-50%)', background: COUL.fond, color: COUL.texte, border: `2px solid ${COUL.bord}`, borderRadius: 10, padding: '4px 10px', fontSize: 13, lineHeight: 1.4, zIndex: 30, whiteSpace: 'nowrap' }}>{toast}</div>}
          {tactile && prêt && !fin && !pause && (
            <div ref={antiAppuiLong} style={{ position: 'absolute', left: 10, right: 10, bottom: 10, display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', pointerEvents: 'none', lineHeight: 1, ...SANS_SÉLECTION }}>
              <div ref={croix} onPointerDown={e => { e.preventDefault(); e.currentTarget.setPointerCapture?.(e.pointerId); surCroix(e) }} onPointerMove={e => { if (e.buttons || e.pointerType === 'touch') surCroix(e) }} onPointerUp={surCroix} onPointerCancel={surCroix} onLostPointerCapture={surCroix} onContextMenu={e => e.preventDefault()}
                style={{ pointerEvents: 'auto', width: 160, height: 72, borderRadius: 36, border: `3px solid ${COUL.bord}`, background: 'rgba(22,54,31,.55)', color: COUL.bord, display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0 20px', fontSize: 24, fontWeight: 900, touchAction: 'none', userSelect: 'none', WebkitUserSelect: 'none' }} aria-label="Croix directionnelle gauche et droite" role="group"><span style={{ pointerEvents: 'none' }}>◀</span><span style={{ pointerEvents: 'none' }}>▶</span></div>
              <div style={{ display: 'flex', gap: 10, alignItems: 'flex-end', pointerEvents: 'auto' }}>{bouton('bas', '↓', 'Plongeon', 50)}{bouton('tir', 'B', 'Lancer un fruit', 58)}{bouton('saut', 'A', 'Sauter', 76, { background: 'rgba(255,210,74,.35)' })}</div>
            </div>
          )}
          {!prêt && !fin && (
            <div style={{ ...panneau, background: 'linear-gradient(180deg, rgba(14,38,22,.55), rgba(14,38,22,.9))', cursor: 'pointer', zIndex: 25 }} role="dialog" aria-label="Début du niveau" onClick={lancerJeu}>
              <div style={centré}>
                <div style={{ fontSize: 13, letterSpacing: 4, opacity: 0.85 }}>{NIVEAUX[niveau].bonus ? 'NIVEAU BONUS' : `NIVEAU ${niveau + 1}`}{NIVEAUX[niveau].jeune ? ' · TARZAN ENFANT' : ''}</div>
                <div style={{ fontFamily: 'Georgia, serif', fontStyle: 'italic', fontSize: 'clamp(24px, 6vw, 40px)', fontWeight: 700, color: COUL.bord }}>{NIVEAUX[niveau].nom}</div>
                <div style={{ fontSize: 14, opacity: 0.9 }}>{NIVEAUX[niveau].sous}</div>
                {NIVEAUX[niveau].récit && <div style={{ fontSize: 13, fontStyle: 'italic', opacity: 0.85, maxWidth: 460, lineHeight: 1.5 }}>{NIVEAUX[niveau].récit}</div>}
                <button type="button" autoFocus onClick={e => { e.stopPropagation(); lancerJeu() }} style={{ ...btn(true), marginTop: 10 }}>Jouer</button>
                <div style={{ fontSize: 12, opacity: 0.75 }}>Touche l'écran ou une touche pour activer le son</div>
              </div>
            </div>
          )}
          {tactile && plein && portrait && !fin && (
            <div style={{ ...panneau, zIndex: 40 }}><div style={centré}><div style={{ fontSize: 40 }}>↻ 📱</div><div style={{ fontWeight: 800 }}>Tourne ton téléphone en paysage</div><div style={{ fontSize: 12, opacity: 0.8 }}>Le jeu est en pause</div></div></div>
          )}
          {pause && !fin && (
            <div style={panneau} role="dialog" aria-label="Pause">
              <div style={centré}>
                <div style={{ fontSize: 24, fontWeight: 800 }}>Pause</div>
                <div style={{ display: 'grid', gap: 6, fontSize: 13, textAlign: 'left' }}>
                  <label style={{ display: 'flex', gap: 8, alignItems: 'center', justifyContent: 'space-between' }}>Musique <input type="range" min="0" max="1" step="0.05" value={vol.musique} onChange={e => changerVolume('musique', +e.target.value)} style={{ accentColor: COUL.bord, width: 130 }} aria-label="Volume de la musique" /></label>
                  <label style={{ display: 'flex', gap: 8, alignItems: 'center', justifyContent: 'space-between' }}>Effets <input type="range" min="0" max="1" step="0.05" value={vol.effets} onChange={e => changerVolume('effets', +e.target.value)} style={{ accentColor: COUL.bord, width: 130 }} aria-label="Volume des effets" /></label>
                  <label style={{ display: 'flex', gap: 8, alignItems: 'center' }}><input type="checkbox" checked={vol.muet} onChange={e => { son.régler(e.target.checked); setVol(x => ({ ...x, muet: e.target.checked })) }} style={{ accentColor: COUL.bord, width: 18, height: 18 }} /> Couper tout le son (M)</label>
                </div>
                <button type="button" autoFocus onClick={() => définirPause(false)} style={btn(true)}>Reprendre</button>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'center' }}>
                  <button type="button" onClick={recommencer} style={btn()}>Recommencer</button>
                  <button type="button" onClick={onMenu} style={btn()}>Menu</button>
                </div>
                <div style={{ fontSize: 12, opacity: 0.8, maxWidth: 360, lineHeight: 1.5 }}>{appareil === 'manette' ? 'Manette : stick bouger · A sauter · X lancer · bas plongeon · Start pause' : appareil === 'tactile' ? 'Croix, A sauter, B lancer, ↓ plongeon' : '← → ou Q/D · Espace sauter (maintiens pour sauter plus haut) · X lancer un fruit · ↓ plongeon / descendre d\'une branche · P pause · F grand écran · M son'}</div>
              </div>
            </div>
          )}
          {fin && (
            <div style={panneau} role="dialog" aria-label="Résultats">
              <div style={centré}>
                <div style={{ fontSize: 'clamp(18px, 4vw, 26px)', fontWeight: 800, color: COUL.bord }}>{fin.statut === 'gagné' ? (finale ? '★ La jungle est à toi ! ★' : 'Niveau terminé !') : 'Plus de vies'}</div>
                {fin.statut === 'gagné' && <div style={{ fontSize: 32, letterSpacing: 6 }} aria-label={`${fin.étoiles} étoiles sur 3`}>{[1, 2, 3].map(i => <span key={i} style={{ color: i <= fin.étoiles ? COUL.bord : 'rgba(255,255,255,.25)' }}>★</span>)}</div>}
                <div style={{ fontSize: 14 }}>Score {fin.score}{rec.score ? ' — nouveau record !' : ''} · Pièces {fin.bananes} · {Math.floor(fin.temps / 60)} s</div>
                {fin.statut === 'gagné' ? (
                  <div style={{ fontSize: 14, lineHeight: 1.7 }}>
                    {ligne(fin.critères.terminé, 'Terminer le niveau')}
                    {ligne(fin.critères.lettres, `Trouver les lettres T-A-R-Z-A-N (${fin.nbLettres}/6)`)}
                    {ligne(fin.critères.croquis, `Retrouver les 4 morceaux du croquis de Jane (${fin.nbCroquis}/${fin.croquisTot})${fin.croquisTot === 4 ? ' : débloque le niveau bonus' : ''}`)}
                    {ligne(fin.critères.secrets, 'Ouvrir tous les trous cachés (plongeon)')}
                    {ligne(fin.critères.pièces, 'Ramasser 90 % des pièces')}
                  </div>
                ) : <div style={{ fontSize: 14 }}>Tu y es presque : les totems te ramènent plus près à chaque essai.</div>}
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'center', marginTop: 4 }}>
                  {fin.statut === 'gagné' && aSuivant && <button type="button" autoFocus onClick={onSuivant} style={btn(true)}>Niveau suivant</button>}
                  {finale && onFinale && <button type="button" autoFocus onClick={onFinale} style={btn(true)}>Voir la fin</button>}
                  <button type="button" autoFocus={(fin.statut !== 'gagné' || !aSuivant) && !(finale && onFinale)} onClick={recommencer} style={btn((fin.statut !== 'gagné' || !aSuivant) && !(finale && onFinale))}>Rejouer</button>
                  <button type="button" onClick={onMenu} style={btn()}>Menu</button>
                </div>
                {finale && <div style={{ fontSize: 12, opacity: 0.8 }}>{COMPTE_NIVEAUX - 1} niveaux d'histoire terminés — rejoue-les pour réussir tous les critères (100 %).</div>}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
