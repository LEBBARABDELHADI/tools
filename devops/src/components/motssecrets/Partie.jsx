import { useEffect, useMemo, useRef, useState } from 'react'
import Icon from '../Icon'
import { grotesk, serif } from '../../lib/theme'
import { compteurs, rejouer, vérifierIndice, vueCartes } from '../../lib/motssecrets/moteur'
import Plateau, { BoutonSecret } from './Plateau'
import { bloc, bouton } from './styles'

// Écran de partie de « Mots secrets ».
//  • Un seul téléphone (moi = null) : le téléphone passe de main en main. Un écran de passage cache tout avant chaque rôle, la carte
//    secrète de l'espion ne s'affiche que tant qu'il la maintient appuyée, et elle n'existe pas dans la page pour celui qui devine.
//  • Chacun son téléphone (moi = 'A' | 'B', duo) : on ne voit que sa propre carte secrète, en permanence, et on n'agit qu'à son tour.
const ÉQUIPE = { R: { nom: 'Rouge', couleur: '#c8402f', sym: '▲', clair: '#f6cfc8' }, B: { nom: 'Bleu', couleur: '#2f6fc8', sym: '●', clair: '#cddff6' } }
const autreJoueur = j => (j === 'A' ? 'B' : 'A')
const autreÉquipe = é => (é === 'R' ? 'B' : 'R')
const SYMBOLE_RÉSULTAT = { ok: '✓', gagné: '✓', passant: '✕', autre: '✕', piège: '☠', fin: '⏹' }
const nomÉquipe = é => `l'équipe ${ÉQUIPE[é].nom.toLowerCase()}`

// Phrase décrivant le dernier événement (résultat d'une tentative) : { ton: 'bien' | 'mal' | 'neutre', texte }
function résultat(s) {
  const d = s.dernier
  if (!d) return null
  const mot = d.i != null ? `« ${s.mots[d.i].toUpperCase()} »` : ''
  if (s.mode === 'duo') {
    if (d.res === 'ok') return { ton: 'bien', texte: `✓ ${mot} : un agent de plus !` }
    if (d.res === 'gagné') return { ton: 'bien', texte: `🎉 ${mot} : c'était le dernier agent !` }
    if (d.res === 'passant') return { ton: 'mal', texte: `✕ ${mot} : un passant innocent. Fin du tour, un jeton de temps en moins.` }
    if (d.res === 'piège') return { ton: 'mal', texte: `☠ ${mot} : c'était le piège !` }
    return { ton: 'neutre', texte: 'Tour terminé : un jeton de temps en moins.' }
  }
  if (d.res === 'ok') return { ton: 'bien', texte: `✓ ${mot} : une cible de ${nomÉquipe(d.qui)} !` }
  if (d.res === 'gagné') return { ton: 'bien', texte: `🎉 ${mot} : la dernière cible de ${nomÉquipe(d.qui)} !` }
  if (d.res === 'autre') return { ton: 'mal', texte: `✕ ${mot} : une cible de l'équipe adverse (${ÉQUIPE[autreÉquipe(d.qui)].nom.toLowerCase()}). Fin du tour.` }
  if (d.res === 'passant') return { ton: 'mal', texte: `✕ ${mot} : un passant innocent. Fin du tour.` }
  if (d.res === 'piège') return { ton: 'mal', texte: `☠ ${mot} : c'était le piège !` }
  return { ton: 'neutre', texte: 'Tour terminé.' }
}
const COULEUR_TON = (T, ton) => (ton === 'bien' ? { fond: '#d4f0de', texte: '#14532d' } : ton === 'mal' ? { fond: '#f9d9d3', texte: '#7a1d10' } : { fond: T.surface2, texte: T.text })

// Garde l'écran allumé pendant la partie (si le navigateur le permet)
function useVeille(actif) {
  useEffect(() => {
    if (!actif || typeof navigator === 'undefined' || !navigator.wakeLock) return undefined
    let verrou = null, annulé = false
    const demander = async () => { try { const v = await navigator.wakeLock.request('screen'); if (annulé) v.release().catch(() => {}); else verrou = v } catch { /* refusé ou non pris en charge */ } }
    const visibilité = () => { if (document.visibilityState === 'visible') demander() }
    demander(); document.addEventListener('visibilitychange', visibilité)
    return () => { annulé = true; document.removeEventListener('visibilitychange', visibilité); verrou?.release().catch(() => {}) }
  }, [actif])
}

// ---------- écran de passage du téléphone ----------
function Portail({ T, emoji, titre, texte, résumé, indice, bouton: libellé, onContinuer }) {
  const réf = useRef(null)
  const [prêt, setPrêt] = useState(false)
  useEffect(() => { réf.current?.focus({ preventScroll: true }); const t = setTimeout(() => setPrêt(true), 500); return () => clearTimeout(t) }, [])   // délai : évite un double toucher involontaire
  const c = résumé ? COULEUR_TON(T, résumé.ton) : null
  return (
    <section data-portail aria-label="Passage du téléphone" style={{ ...bloc(T), padding: '26px 18px 22px', textAlign: 'center', display: 'grid', gap: 14, marginTop: 8 }}>
      <div aria-hidden="true" style={{ fontSize: 54, lineHeight: 1 }}>{emoji}</div>
      <h2 style={{ margin: 0, fontFamily: serif, fontStyle: 'italic', fontWeight: 500, fontSize: 'clamp(24px, 6.5vw, 32px)', lineHeight: 1.15 }}>{titre}</h2>
      {résumé && <p data-résumé style={{ margin: 0, padding: '9px 12px', borderRadius: 10, background: c.fond, color: c.texte, fontSize: 14, fontWeight: 700, lineHeight: 1.4 }}>{résumé.texte}</p>}
      {indice && (
        <div style={{ padding: '10px 12px', borderRadius: 12, background: T.accentSoft, color: T.text }}>
          <div style={{ fontSize: 12, color: T.textMuted }}>Indice donné</div>
          <div data-indice style={{ fontSize: 26, fontWeight: 900, letterSpacing: '.04em', fontFamily: grotesk }}>{indice.mot} · {indice.n || '∞'}</div>
        </div>
      )}
      <p style={{ margin: 0, color: T.textMuted, fontSize: 15, lineHeight: 1.5 }}>{texte}</p>
      <button ref={réf} type="button" data-action="portail" disabled={!prêt} onClick={onContinuer} style={{ ...bouton(T), opacity: prêt ? 1 : 0.5 }}>{libellé}</button>
    </section>
  )
}

// ---------- éléments d'interface ----------
function Statut({ s, T }) {
  if (s.mode === 'duo') {
    const c = compteurs(s)
    return (
      <div data-statut style={{ ...bloc(T), display: 'grid', gap: 7 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <span style={{ fontSize: 13, fontWeight: 800, minWidth: 64 }}>Tour {s.tour}</span>
          <span style={{ fontSize: 13, fontWeight: 700, whiteSpace: 'nowrap' }}>Agents {c.trouvés}/{c.total}</span>
          <div role="progressbar" aria-label="Agents trouvés" aria-valuemin={0} aria-valuemax={c.total} aria-valuenow={c.trouvés} style={{ flex: 1, height: 10, borderRadius: 6, background: T.surface2, overflow: 'hidden' }}>
            <div style={{ width: `${(c.trouvés / c.total) * 100}%`, height: '100%', background: '#2f9e5e', transition: 'width .3s' }} />
          </div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <span style={{ fontSize: 13, fontWeight: 800, minWidth: 64 }}>⏳ Temps</span>
          <div role="img" aria-label={`Jetons de temps restants : ${c.jetons} sur ${c.jetonsMax}`} style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
            {Array.from({ length: c.jetonsMax }, (_, i) => <span key={i} aria-hidden="true" style={{ width: 14, height: 14, borderRadius: '50%', boxSizing: 'border-box', background: i < c.jetons ? '#f0a839' : 'transparent', border: `2px solid ${i < c.jetons ? '#f0a839' : T.border}` }} />)}
          </div>
        </div>
      </div>
    )
  }
  return (
    <div data-statut style={{ ...bloc(T), display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
      <span style={{ fontSize: 13, fontWeight: 800, marginRight: 2 }}>Tour {s.tour}</span>
      {['R', 'B'].map(é => {
        const actif = !s.fin && s.équipe === é
        return (
          <span key={é} data-équipe={é} aria-label={`Équipe ${ÉQUIPE[é].nom} : ${s.reste[é]} cible${s.reste[é] > 1 ? 's' : ''} à trouver${actif ? ', à jouer' : ''}`}
            style={{ flex: '1 1 110px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, padding: '7px 8px', borderRadius: 10, fontWeight: 800, fontSize: 14,
              background: actif ? ÉQUIPE[é].couleur : ÉQUIPE[é].clair, color: actif ? '#fff' : '#3b1a14', outline: actif ? `2px solid ${ÉQUIPE[é].couleur}` : 'none', outlineOffset: 2 }}>
            <span aria-hidden="true">{ÉQUIPE[é].sym}</span> {ÉQUIPE[é].nom} <b style={{ fontSize: 17 }}>{s.reste[é]}</b>
          </span>
        )
      })}
    </div>
  )
}

function Consigne({ T, emoji, titre, détail }) {
  return (
    <div style={{ ...bloc(T), display: 'flex', alignItems: 'center', gap: 12 }}>
      <span aria-hidden="true" style={{ fontSize: 28 }}>{emoji}</span>
      <div style={{ minWidth: 0 }}>
        <div data-consigne style={{ fontWeight: 800, fontSize: 16, lineHeight: 1.25 }}>{titre}</div>
        {détail && <div style={{ fontSize: 13, color: T.textMuted, lineHeight: 1.4, marginTop: 2 }}>{détail}</div>}
      </div>
    </div>
  )
}

function BandeauRésultat({ T, r }) {
  const c = COULEUR_TON(T, r.ton)
  return <div data-dernier role="status" style={{ padding: '8px 12px', borderRadius: 10, background: c.fond, color: c.texte, fontSize: 14, fontWeight: 700 }}>{r.texte}</div>
}

// État de la liaison en ligne (relais joignables, partenaire présent)
function Liaison({ T, liaison, rôle, fin }) {
  const hors = liaison.relaisPrêts === 0
  if (fin && !hors) return null
  const texte = hors ? 'Hors ligne : reconnexion en cours…' : liaison.partenaire ? 'En ligne avec ton partenaire' : 'Ton partenaire n\'est pas connecté pour le moment'
  const couleur = hors ? T.danger : liaison.partenaire ? '#2f9e5e' : '#f0a839'
  return (
    <div data-liaison role="status" style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', padding: '6px 12px', borderRadius: 10, border: `1px solid ${T.border}`, background: T.surface, fontSize: 13 }}>
      <span aria-hidden="true" style={{ width: 10, height: 10, borderRadius: '50%', background: couleur, flexShrink: 0 }} />
      <span style={{ fontWeight: 700 }}>{texte}</span>
      <span style={{ color: T.textMuted, marginLeft: 'auto' }}>{rôle} · relais {liaison.relaisPrêts}/{liaison.relaisTotal}</span>
    </div>
  )
}

function BandeauIndice({ s, T, libellé }) {
  return (
    <div data-bandeau style={{ ...bloc(T), display: 'flex', alignItems: 'center', gap: 12, background: T.accentSoft }}>
      <div style={{ minWidth: 0, flex: 1 }}>
        <div style={{ fontSize: 12, color: T.textMuted }}>{libellé}</div>
        <div data-indice style={{ fontSize: 'clamp(22px, 7vw, 30px)', fontWeight: 900, letterSpacing: '.04em', fontFamily: grotesk, overflowWrap: 'anywhere', lineHeight: 1.1 }}>{s.indice.mot}</div>
      </div>
      <div aria-label={s.indice.n ? `${s.indice.n} mot${s.indice.n > 1 ? 's' : ''} visé${s.indice.n > 1 ? 's' : ''}` : 'Nombre de mots illimité'} style={{ minWidth: 52, textAlign: 'center', padding: '6px 10px', borderRadius: 12, background: T.accent, color: T.accentText, fontWeight: 900, fontSize: 24, fontFamily: grotesk }}>{s.indice.n || '∞'}</div>
    </div>
  )
}

function FormulaireIndice({ s, T, onDonner }) {
  const [texte, setTexte] = useState('')
  const [n, setN] = useState(2)
  const [erreur, setErreur] = useState('')
  const envoyer = e => {
    e.preventDefault()
    const v = vérifierIndice(s, texte)
    if (!v.ok) { setErreur(v.erreur); return }
    setErreur(''); onDonner(v.mot, n)
  }
  const choixN = [1, 2, 3, 4, 5, 6, 7, 8, 9, 0]
  return (
    <form onSubmit={envoyer} noValidate style={{ ...bloc(T), display: 'grid', gap: 12 }} aria-label="Donner un indice">
      <label style={{ display: 'grid', gap: 6, fontSize: 14, fontWeight: 700 }}>
        Ton indice (un seul mot)
        <input name="indice" value={texte} onChange={e => { setTexte(e.target.value); setErreur('') }} maxLength={24} autoCapitalize="none" autoCorrect="off" autoComplete="off" spellCheck={false} enterKeyHint="send"
          aria-invalid={erreur ? true : undefined} aria-describedby="erreur-indice" placeholder="Ex. : voyage"
          style={{ minHeight: 50, padding: '0 14px', borderRadius: 12, border: `1.5px solid ${erreur ? T.danger : T.border}`, background: T.bg, color: T.text, fontSize: 18, fontFamily: grotesk, boxSizing: 'border-box', width: '100%', textTransform: 'uppercase', letterSpacing: '.04em' }} />
      </label>
      <div id="erreur-indice" role="alert" style={{ color: T.danger, fontSize: 13, fontWeight: 700, minHeight: erreur ? 'auto' : 0 }}>{erreur}</div>
      <div role="radiogroup" aria-label="Nombre de mots visés" style={{ display: 'grid', gap: 6 }}>
        <span style={{ fontSize: 14, fontWeight: 700 }}>Combien de mots vises-tu ? <span style={{ fontWeight: 400, color: T.textMuted, fontSize: 12.5 }}>(∞ : sans limite)</span></span>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 6 }}>
          {choixN.map(v => (
            <button key={v} type="button" role="radio" aria-checked={n === v} aria-label={v ? String(v) : 'Illimité'} data-nombre={v} onClick={() => setN(v)}
              style={{ minHeight: 44, borderRadius: 10, fontSize: 17, fontWeight: 800, cursor: 'pointer', fontFamily: grotesk, border: `1.5px solid ${n === v ? T.accent : T.border}`, background: n === v ? T.accent : T.bg, color: n === v ? T.accentText : T.text }}>{v || '∞'}</button>
          ))}
        </div>
      </div>
      <button type="submit" data-action="donner" style={bouton(T)}>Donner l'indice</button>
    </form>
  )
}

function Historique({ s, T, nom }) {
  const tours = []
  for (const h of s.historique) {
    if (h.t === 'i') tours.push({ tour: h.tour, qui: h.qui, mot: h.mot, n: h.n, actions: [] })
    else if (tours.length) tours[tours.length - 1].actions.push(h)
  }
  if (!tours.length) return null
  return (
    <details data-historique style={{ ...bloc(T), fontSize: 14 }}>
      <summary style={{ cursor: 'pointer', fontWeight: 700, minHeight: 28, display: 'flex', alignItems: 'center' }}>Historique ({tours.length} tour{tours.length > 1 ? 's' : ''})</summary>
      <ol reversed style={{ margin: '10px 0 0', padding: 0, listStyle: 'none', display: 'grid', gap: 8 }}>
        {tours.slice().reverse().map(t => (
          <li key={t.tour} style={{ lineHeight: 1.45 }}>
            <b>{t.tour}.</b> {nom(t.qui)} : <b>{t.mot}</b> · {t.n || '∞'}
            <div style={{ color: T.textMuted, fontSize: 13 }}>
              {t.actions.length ? t.actions.map((a, k) => <span key={k} style={{ marginRight: 8, whiteSpace: 'nowrap' }}>{SYMBOLE_RÉSULTAT[a.res || 'fin']} {a.i != null ? s.mots[a.i].toUpperCase() : 'fin du tour'}</span>) : 'pas encore de réponse'}
            </div>
          </li>
        ))}
      </ol>
    </details>
  )
}

function PanneauFin({ s, T, moi, suite, onRejouer, onSuivre, onQuitter }) {
  let titre, détail, emoji, ok
  const piègeMot = s.dernier?.res === 'piège' ? s.mots[s.dernier.i].toUpperCase() : ''
  if (s.mode === 'duo') {
    ok = s.fin.victoire
    if (ok) { emoji = '🎉'; titre = 'Victoire !'; détail = `Vous avez trouvé les ${s.agentsTotal} agents en ${s.tour} tour${s.tour > 1 ? 's' : ''}. Il restait ${s.jetons} jeton${s.jetons > 1 ? 's' : ''} de temps.` }
    else if (s.fin.raison === 'piège') { emoji = '☠️'; titre = 'Perdu : le piège !'; détail = `Le mot « ${piègeMot} » était un piège. Vous aviez trouvé ${s.vertes.filter(Boolean).length} agent${s.vertes.filter(Boolean).length > 1 ? 's' : ''} sur ${s.agentsTotal}.` }
    else { emoji = '⏳'; titre = 'Perdu : plus de temps'; détail = `Il restait ${s.agentsTotal - s.vertes.filter(Boolean).length} agent${s.agentsTotal - s.vertes.filter(Boolean).length > 1 ? 's' : ''} à trouver. Voici la carte de chacun.` }
  } else {
    const g = s.fin.gagnant
    ok = true; emoji = g === 'R' ? '🔴' : '🔵'; titre = `${nomÉquipe(g)[0].toUpperCase()}${nomÉquipe(g).slice(1)} gagne !`
    détail = s.fin.raison === 'piège' ? `${nomÉquipe(autreÉquipe(g))[0].toUpperCase()}${nomÉquipe(autreÉquipe(g)).slice(1)} a touché le piège « ${piègeMot} » ☠` : 'Toutes ses cibles sont trouvées.'
  }
  return (
    <section data-fin aria-live="polite" style={{ ...bloc(T), textAlign: 'center', display: 'grid', gap: 10, padding: '18px 14px', background: ok ? '#d4f0de' : '#f9d9d3', color: ok ? '#14532d' : '#7a1d10', border: 'none' }}>
      <div aria-hidden="true" style={{ fontSize: 44, lineHeight: 1 }}>{emoji}</div>
      <h2 style={{ margin: 0, fontFamily: serif, fontStyle: 'italic', fontWeight: 600, fontSize: 'clamp(24px, 6.5vw, 30px)' }}>{titre}</h2>
      <p style={{ margin: 0, fontSize: 14.5, lineHeight: 1.5 }}>{détail}</p>
      <p style={{ margin: 0, fontSize: 12.5, opacity: 0.85 }}>La grille montre maintenant toutes les cartes secrètes.</p>
      {moi === 'B' && !suite && <p data-attente style={{ margin: 0, fontSize: 13.5, fontWeight: 700 }}>Ton partenaire peut lancer une nouvelle partie : elle t'attendra ici.</p>}
      <div style={{ display: 'grid', gridTemplateColumns: moi === 'B' && !suite ? '1fr' : '1fr 1fr', gap: 10, marginTop: 4 }}>
        {moi !== 'B' && <button type="button" data-action="rejouer" onClick={onRejouer} style={bouton(T)}>Rejouer</button>}
        {moi === 'B' && suite && <button type="button" data-action="suivre" onClick={onSuivre} style={bouton(T)}>Rejoindre la nouvelle partie</button>}
        <button type="button" data-action="menu" onClick={onQuitter} style={bouton(T, false)}>Menu</button>
      </div>
    </section>
  )
}

// ---------- écran de jeu (une phase) ----------
// Remonté à chaque changement de tour, de phase ou de tentative : la sélection et la carte maintenue repartent de zéro.
function EcranJeu({ s, T, moi, suite, onÉvénement, onRejouer, onSuivre, onQuitter }) {
  const [tenu, setTenu] = useState(false)
  const [cléVisible, setCléVisible] = useState(() => !!moi && moi === s.donneur)       // en ligne : on voit sa carte quand on donne l'indice, on peut l'afficher sinon
  const [sélection, setSélection] = useState(null)
  const duo = s.mode === 'duo'
  const espion = duo ? s.donneur : s.équipe
  const devineur = duo ? autreJoueur(s.donneur) : s.équipe
  const peutAgir = !moi || (s.phase === 'indice' ? moi === espion : moi === devineur)
  const nom = j => (!duo ? `L'équipe ${ÉQUIPE[j].nom.toLowerCase()}` : moi ? (j === moi ? 'Toi' : 'Ton partenaire') : s.noms[j])

  let voir = null
  if (s.fin) voir = 'tout'
  else if (moi) voir = cléVisible ? moi : null
  else if (s.phase === 'indice' && tenu) voir = duo ? s.donneur : 'équipes'
  const cartes = vueCartes(s, voir).map(c => (duo && !s.fin && s.phase === 'devine' && c.marques.includes(s.donneur) ? { ...c, bloquée: true } : c))
  const choisir = i => setSélection(p => (p === i ? null : i))
  const dernier = résultat(s)

  return (
    <div style={{ display: 'grid', gap: 10 }}>
      <Statut s={s} T={T} />
      {s.fin ? <PanneauFin s={s} T={T} moi={moi} suite={suite} onRejouer={onRejouer} onSuivre={onSuivre} onQuitter={onQuitter} /> : s.phase === 'indice' ? (
        <>
          {moi && dernier && <BandeauRésultat T={T} r={dernier} />}
          <Consigne T={T} emoji="🕵️" titre={moi ? (peutAgir ? 'À toi : donne un indice' : 'Ton partenaire cherche un indice…') : peutAgir ? `${nom(espion)} : donne un indice` : `${nom(espion)} cherche un indice…`}
            détail={!peutAgir ? 'Patiente un instant : l\'indice arrive.' : moi ? 'Ta carte secrète est affichée sur la grille.' : duo ? `${nom(devineur)}, détourne le regard.` : 'Les autres joueurs ne regardent pas l\'écran.'} />
        </>
      ) : (
        <>
          <BandeauIndice s={s} T={T} libellé={moi ? (moi === espion ? 'Ton indice' : 'Indice de ton partenaire') : `Indice de ${duo ? nom(espion) : nom(espion).replace(/^L'/, 'l\'')}`} />
          {s.dernier && s.dernier.res !== 'fin' && dernier && <BandeauRésultat T={T} r={dernier} />}
          <Consigne T={T} emoji="🔎" titre={moi ? (peutAgir ? 'À toi : touche un mot' : 'Ton partenaire cherche…') : peutAgir ? `${nom(devineur)} : touche un mot` : `${nom(devineur)} cherche…`}
            détail={peutAgir ? (!duo && s.indice.n ? `Il reste ${s.indice.n + 1 - s.essais} essai${s.indice.n + 1 - s.essais > 1 ? 's' : ''} au plus. Touche un mot, puis valide.` : 'Touche un mot, puis valide ton choix.') : 'Tu vois les mots se révéler en direct.'} />
        </>
      )}
      <Plateau cartes={cartes} mode={s.mode} sélection={sélection} onChoisir={!s.fin && s.phase === 'devine' && peutAgir ? choisir : null} />
      {moi && !s.fin && (
        <button type="button" data-action="basculer-clé" aria-pressed={cléVisible} onClick={() => setCléVisible(v => !v)} style={{ ...bouton(T, false), minHeight: 46, fontSize: 14 }}>{cléVisible ? '🙈 Masquer ma carte secrète' : '👁️ Voir ma carte secrète'}</button>
      )}
      {!s.fin && s.phase === 'indice' && peutAgir && (
        <>
          {!moi && <BoutonSecret voir={tenu} onVoir={setTenu} T={T} libellé={duo ? 'Maintiens pour voir ta carte secrète' : 'Maintiens pour voir la clé'} />}
          <FormulaireIndice s={s} T={T} onDonner={(mot, n) => onÉvénement(['i', mot, n])} />
        </>
      )}
      {!s.fin && s.phase === 'devine' && peutAgir && (
        <div data-barre style={{ position: 'sticky', bottom: 0, zIndex: 5, background: T.bg, padding: '8px 0 max(6px, env(safe-area-inset-bottom))', display: 'grid', gap: 6, borderTop: `1px solid ${T.border}` }}>
          {sélection != null ? (
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: 10 }}>
              <button type="button" data-action="annuler" onClick={() => setSélection(null)} style={bouton(T, false)}>Annuler</button>
              <button type="button" data-action="révéler" onClick={() => onÉvénement(['d', sélection])} style={bouton(T)}>Révéler « {s.mots[sélection].toUpperCase()} »</button>
            </div>
          ) : (
            <>
              <button type="button" data-action="fin-tour" disabled={s.essais < 1} onClick={() => onÉvénement(['f'])} style={{ ...bouton(T, false), opacity: s.essais < 1 ? 0.45 : 1, cursor: s.essais < 1 ? 'default' : 'pointer' }}>Terminer le tour</button>
              <span style={{ fontSize: 12.5, color: T.textMuted, textAlign: 'center' }}>{s.essais < 1 ? 'Touche un mot pour le choisir : il faut deviner au moins une fois.' : duo ? 'Tu peux continuer ou t\'arrêter ici (un jeton de temps sera utilisé).' : 'Tu peux continuer ou t\'arrêter ici.'}</span>
            </>
          )}
        </div>
      )}
      <Historique s={s} T={T} nom={j => (s.mode === 'duo' ? nom(j) : `Équipe ${ÉQUIPE[j].nom.toLowerCase()}`)} />
    </div>
  )
}

export default function Partie({ journal, T, onÉvénement, onQuitter, onRejouer, onSuivre, onRègles, moi = null, liaison = null, suite = null }) {
  const s = useMemo(() => rejouer(journal).état, [journal])
  const [passé, setPassé] = useState(null)        // dernier écran de passage validé (« tour-phase ») : après un rechargement, on repasse par l'écran de passage
  const clé = `${s.tour}-${s.phase}`
  useVeille(!s.fin)
  const portail = !moi && !s.fin && passé !== clé
  const duo = s.mode === 'duo'
  const espion = duo ? s.donneur : s.équipe
  const devineur = duo ? autreJoueur(s.donneur) : s.équipe
  const nom = j => (duo ? s.noms[j] : ÉQUIPE[j].nom.toLowerCase())

  let contenu
  if (portail && s.phase === 'indice') {
    contenu = duo
      ? <Portail T={T} emoji="📱" titre={s.tour === 1 && !s.dernier ? `${nom(espion)}, à toi !` : `${nom(espion)}, à toi de donner l'indice`} résumé={résultat(s)}
          texte={`Prends le téléphone : tu vas voir ta carte secrète et choisir un indice. ${nom(devineur)}, détourne le regard !`} bouton={`Je suis ${nom(espion)} — voir ma carte`} onContinuer={() => setPassé(clé)} />
      : <Portail T={T} emoji="🕵️" titre={`Espion ${nom(espion)}, à toi !`} résumé={résultat(s)}
          texte="Prends le téléphone : tu vas voir la clé de la grille. Les autres joueurs ne regardent pas l'écran !" bouton="Voir la clé" onContinuer={() => setPassé(clé)} />
  } else if (portail) {
    contenu = duo
      ? <Portail T={T} emoji="🤝" titre={`Passe le téléphone à ${nom(devineur)}`} indice={s.indice}
          texte={`${nom(devineur)} devine les mots de ${nom(espion)}. ${nom(espion)}, ne touche plus à rien !`} bouton={`Je suis ${nom(devineur)} — voir la grille`} onContinuer={() => setPassé(clé)} />
      : <Portail T={T} emoji="🧑‍🤝‍🧑" titre={`Passe le téléphone à l'équipe ${nom(devineur)}`} indice={s.indice}
          texte="Discutez ensemble, puis choisissez un mot. L'espion ne dit plus rien !" bouton="Voir la grille" onContinuer={() => setPassé(clé)} />
  } else {
    contenu = <EcranJeu key={`${s.tour}-${s.phase}-${s.essais}-${s.fin ? 'fin' : ''}`} s={s} T={T} moi={moi} suite={suite} onÉvénement={onÉvénement} onRejouer={onRejouer} onSuivre={onSuivre} onQuitter={onQuitter} />
  }

  return (
    <div style={{ background: T.bg, minHeight: '100dvh', color: T.text, padding: 'max(12px, env(safe-area-inset-top)) 10px max(16px, env(safe-area-inset-bottom))', boxSizing: 'border-box' }}>
      <div style={{ maxWidth: 560, margin: '0 auto', display: 'grid', gap: 10 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
          <button type="button" data-action="quitter" onClick={onQuitter} style={{ display: 'flex', alignItems: 'center', gap: 6, color: T.textMuted, fontSize: 13, fontFamily: grotesk, minHeight: 36, background: 'none', border: 'none', cursor: 'pointer', padding: 0 }}><Icon nom="fleche" taille={13} style={{ transform: 'rotate(180deg)' }} /> Menu</button>
          <span style={{ fontFamily: serif, fontStyle: 'italic', fontSize: 18 }}>🕵️ Mots secrets</span>
          <button type="button" data-action="règles" onClick={onRègles} aria-label="Règles du jeu" style={{ minWidth: 36, minHeight: 36, borderRadius: 18, border: `1.5px solid ${T.border}`, background: T.surface, color: T.text, fontWeight: 800, fontSize: 16, cursor: 'pointer' }}>?</button>
        </div>
        {moi && liaison && <Liaison T={T} liaison={liaison} rôle={`Tu es ${s.noms[moi]}`} fin={!!s.fin} />}
        {contenu}
      </div>
    </div>
  )
}
