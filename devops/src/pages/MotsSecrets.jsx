import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import Icon from '../components/Icon'
import { Jonction, MenuEnLigne, Retour, SalonAttente } from '../components/motssecrets/EnLigne'
import Partie from '../components/motssecrets/Partie'
import Regles from '../components/motssecrets/Regles'
import { bouton, page as stylePage, panneau, titrePage } from '../components/motssecrets/styles'
import { useSalon } from '../components/motssecrets/useSalon'
import { BoutonIcone } from '../components/UI'
import { grotesk, serif, useTheme, useThemeMode } from '../lib/theme'
import { JETONS, ajouter, codeValide, débutDePartie, rejouer } from '../lib/motssecrets/moteur'
import { lire, terminerPartie, écrire } from '../lib/motssecrets/sauvegarde'

// « Mots secrets » : jeu d'indices et de déduction. Un espion connaît les mots à faire trouver, il donne un indice d'un seul mot, son équipier devine.
// Cette page gère les écrans (accueil, réglages, règles, partie), la sauvegarde locale, le passage d'un événement au moteur
// et, pour le duo en ligne (chacun son téléphone), la liaison avec le partenaire.
const DIFFICULTÉS = [['facile', 'Facile', JETONS.facile], ['normal', 'Normal', JETONS.normal], ['difficile', 'Difficile', JETONS.difficile]]
const autreJoueur = j => (j === 'A' ? 'B' : 'A')

// Nettoie un prénom saisi : espaces propres, 14 caractères au plus, valeur par défaut si vide
const nettoyer = (texte, défaut) => (String(texte ?? '').replace(/\s+/g, ' ').trim().slice(0, 14) || défaut)

function vibrer(s) {
  const d = s.dernier
  if (!d) return
  try {
    if (d.res === 'piège') navigator.vibrate?.([60, 40, 120])
    else if (s.fin && (s.mode === 'classique' || s.fin.victoire)) navigator.vibrate?.([30, 40, 60])
    else if (d.res === 'passant' || d.res === 'autre') navigator.vibrate?.([25, 30, 25])
    else if (d.res === 'ok') navigator.vibrate?.(15)
  } catch { /* vibration non prise en charge */ }
}

// Résumé d'une partie sauvegardée pour la carte « Reprendre » (renvoie null si la sauvegarde est inutilisable)
function résumé(partie) {
  try {
    const s = rejouer(partie.journal).état
    if (s.mode === 'duo') {
      const suivi = `Tour ${s.tour} · ${s.vertes.filter(Boolean).length}/${s.agentsTotal} agents · ${s.jetons} jeton${s.jetons > 1 ? 's' : ''}`
      return partie.enLigne ? { titre: 'Duo en ligne', détail: `Code ${partie.enLigne.code} · ${suivi}` } : { titre: 'Duo coopératif', détail: suivi }
    }
    return { titre: 'Rouge contre Bleu', détail: `Tour ${s.tour} · Rouge ${s.reste.R} · Bleu ${s.reste.B}` }
  } catch { return null }
}

export default function MotsSecrets() {
  const { espace } = useParams()
  const [params] = useSearchParams()
  const T = useTheme()
  const { mode, basculer } = useThemeMode()
  // Lien d'invitation : …/mots?code=K7M2Q ouvre directement la jonction à cette partie
  const codeLien = (() => { const c = (params.get('code') || '').toUpperCase(); return codeValide(c) ? c : null })()

  const [sauv, setSauv] = useState(() => lire())
  const sauvRef = useRef(sauv)                                  // dernière sauvegarde, lisible par les rappels de la liaison
  const [écran, setÉcran] = useState(codeLien ? 'jonction' : 'accueil')   // 'accueil' | 'duo' | 'classique' | 'enligne' | 'salon' | 'jonction' | 'règles' | 'partie'
  const écranRef = useRef(écran)
  const [retourRègles, setRetourRègles] = useState('accueil')
  const [jonction, setJonction] = useState(codeLien ? { code: codeLien, expiré: false, essai: 0 } : null)    // partie en ligne qu'on essaie de rejoindre
  const jonctionRef = useRef(jonction)
  const [suite, setSuite] = useState(null)                      // code d'une nouvelle partie lancée par le partenaire
  const [noms, setNoms] = useState(() => ({ A: sauv.préférences?.noms?.A || '', B: sauv.préférences?.noms?.B || '' }))
  const [difficulté, setDifficulté] = useState(() => (DIFFICULTÉS.some(d => d[0] === sauv.préférences?.difficulté) ? sauv.préférences.difficulté : 'normal'))
  const [abandon, setAbandon] = useState(false)

  const aller = useCallback(é => { écranRef.current = é; setÉcran(é) }, [])
  const changerJonction = useCallback(j => { jonctionRef.current = j; setJonction(j) }, [])
  const enregistrer = p => { sauvRef.current = p; écrire(p); setSauv(p) }
  const partie = sauv.partie && !sauv.partie.finie ? sauv.partie : null
  const reprise = partie ? résumé(partie) : null
  const enLigne = sauv.partie?.enLigne || null

  // ----- duo en ligne : ce qui arrive du partenaire -----
  // Un journal plus long (déjà vérifié par la liaison) : on l'adopte. Pour un invité, c'est le journal de la partie qu'il rejoint.
  const appliquerJournal = j => {
    const cur = sauvRef.current, jo = jonctionRef.current
    let nouvelle, première = false
    if (jo) {
      if (j[0].code !== jo.code) return
      nouvelle = { journal: j, finie: false, enLigne: { code: jo.code, moi: 'B' } }; première = true
    } else if (cur.partie?.enLigne && j[0].code === cur.partie.journal[0].code) nouvelle = { ...cur.partie, journal: j }
    else return
    const état = rejouer(j).état
    let suivant = { ...cur, partie: nouvelle }
    if (état.fin) {
      if (première) suivant = { ...suivant, partie: { ...nouvelle, finie: true } }          // partie déjà terminée à l'arrivée : rien à compter
      else if (!nouvelle.finie) suivant = terminerPartie(suivant, état.fin.victoire)
    }
    enregistrer(suivant)
    if (!première) vibrer(état)
    if (jo) { changerJonction(null); setSuite(null); aller('partie') }
  }
  const surSuite = c => { const cur = sauvRef.current; if (cur.partie?.enLigne?.moi === 'B' && cur.partie.finie) setSuite(c) }
  const surPartenaire = () => { if (écranRef.current === 'salon') aller('partie') }

  const session = jonction ? { code: jonction.code, moi: 'B' } : enLigne
  const salonActif = !!session && (écran === 'partie' || écran === 'salon' || écran === 'jonction' || (écran === 'règles' && retourRègles === 'partie'))
  const { liaison, publier, annoncerSuite } = useSalon({
    actif: salonActif, code: session?.code, moi: session?.moi, rouvrir: jonction?.essai || 0, journal: jonction || !enLigne ? null : sauv.partie.journal,
    relais: sauv.préférences?.relais, onJournal: appliquerJournal, onSuite: surSuite, onPartenaire: surPartenaire,
  })
  // Une jonction qui ne trouve rien au bout de 20 s l'indique (la recherche continue, la partie s'ouvrira toute seule si elle apparaît)
  useEffect(() => {
    if (!jonction || jonction.expiré) return undefined
    const t = setTimeout(() => { if (jonctionRef.current?.code === jonction.code) changerJonction({ ...jonctionRef.current, expiré: true }) }, 20000)
    return () => clearTimeout(t)
  }, [jonction, changerJonction])

  // ----- actions -----
  const lancer = réglages => {
    const début = débutDePartie(réglages)
    enregistrer({ ...sauv, partie: { journal: [début], finie: false } })
    setAbandon(false); setSuite(null); aller('partie')
  }
  const lancerDuo = () => {
    const A = nettoyer(noms.A, 'Joueur 1')
    let B = nettoyer(noms.B, 'Joueur 2')
    if (B.toLowerCase() === A.toLowerCase()) B = `${B.slice(0, 12)} 2`          // deux prénoms identiques seraient confondus
    const début = débutDePartie({ mode: 'duo', jetons: JETONS[difficulté], noms: { A, B } })
    enregistrer({ ...sauv, préférences: { ...sauv.préférences, noms: { A: noms.A.trim(), B: noms.B.trim() }, difficulté }, partie: { journal: [début], finie: false } })
    aller('partie')
  }
  const relancer = () => {
    const d = sauv.partie?.journal?.[0]
    if (!d) { aller('accueil'); return }
    lancer(d.mode === 'duo' ? { mode: 'duo', jetons: d.jetons, noms: d.noms } : { mode: 'classique', noms: d.noms })
  }
  // Duo en ligne : créer une partie (on est Joueur 1), puis attendre que le partenaire arrive
  const créerEnLigne = () => {
    const début = débutDePartie({ mode: 'duo', jetons: JETONS[difficulté] })        // noms neutres : rien de personnel ne circule
    enregistrer({ ...sauv, préférences: { ...sauv.préférences, difficulté }, partie: { journal: [début], finie: false, enLigne: { code: début.code, moi: 'A' } } })
    setSuite(null); aller('salon')
  }
  const rejoindre = code => { changerJonction({ code, expiré: false, essai: 0 }); aller('jonction') }
  const quitterJonction = () => { changerJonction(null); aller('accueil') }
  const relancerEnLigne = () => {                                                   // « Rejouer » en ligne (Joueur 1) : nouvelle grille, le partenaire est prévenu
    const d = sauv.partie.journal[0]
    const début = débutDePartie({ mode: 'duo', jetons: d.jetons })
    annoncerSuite(début.code)
    enregistrer({ ...sauv, partie: { journal: [début], finie: false, enLigne: { code: début.code, moi: 'A' } } })
    aller('salon')
  }
  const suivre = () => { if (suite) { changerJonction({ code: suite, expiré: false, essai: 0 }); setSuite(null); aller('jonction') } }
  const surÉvénement = e => {
    const cur = sauvRef.current
    if (!cur.partie) return false
    if (cur.partie.enLigne) {                                                       // en ligne, chacun ne joue que son rôle (l'indice : l'espion, les devinettes : l'autre)
      const s = rejouer(cur.partie.journal).état
      if ((e[0] === 'i' ? s.donneur : autreJoueur(s.donneur)) !== cur.partie.enLigne.moi) return false
    }
    const r = ajouter(cur.partie.journal, e)
    if (!r) return false
    let suivant = { ...cur, partie: { ...cur.partie, journal: r.journal } }
    if (r.état.fin && !cur.partie.finie) suivant = terminerPartie(suivant, r.état.mode === 'duo' ? r.état.fin.victoire : null)
    enregistrer(suivant)
    vibrer(r.état)
    if (cur.partie.enLigne) publier(r.journal)
    return true
  }
  const définirRelais = liste => enregistrer({ ...sauv, préférences: { ...sauv.préférences, relais: liste || undefined } })
  const abandonner = () => {
    if (!abandon) { setAbandon(true); return }
    enregistrer({ ...sauv, partie: null }); setAbandon(false)
  }
  const ouvrirRègles = depuis => { setRetourRègles(depuis); aller('règles') }
  const lienInvitation = enLigne ? `${window.location.href.split('#')[0]}#/jeux/${espace}/mots?code=${enLigne.code}` : ''

  // ----- écrans -----
  // Les règles ouvertes depuis la partie s'affichent à sa place sans la démonter : un indice en cours de saisie et l'écran de passage déjà validé sont conservés
  if (sauv.partie && (écran === 'partie' || (écran === 'règles' && retourRègles === 'partie'))) {
    return (
      <>
        <div style={{ display: écran === 'partie' ? 'block' : 'none' }}>
          <Partie key={sauv.partie.journal[0].code} journal={sauv.partie.journal} T={T} moi={enLigne?.moi ?? null} liaison={enLigne ? liaison : null} suite={enLigne ? suite : null}
            onÉvénement={surÉvénement} onQuitter={() => aller('accueil')} onRejouer={enLigne ? relancerEnLigne : relancer} onSuivre={suivre} onRègles={() => ouvrirRègles('partie')} />
        </div>
        {écran === 'règles' && <Regles T={T} onFermer={() => aller('partie')} />}
      </>
    )
  }
  if (écran === 'règles') return <Regles T={T} onFermer={() => aller(retourRègles)} />
  if (écran === 'salon' && enLigne) {
    return <div style={stylePage(T)}><SalonAttente T={T} code={enLigne.code} lien={lienInvitation} liaison={liaison} onAnnuler={() => { enregistrer({ ...sauv, partie: null }); aller('accueil') }} /></div>
  }
  if (écran === 'jonction' && jonction) {
    return (
      <div style={stylePage(T)}>
        <Jonction T={T} code={jonction.code} liaison={liaison} expiré={jonction.expiré} remplace={!!partie}
          onRéessayer={() => changerJonction({ code: jonction.code, expiré: false, essai: (jonction.essai || 0) + 1 })} onRetour={quitterJonction} />
      </div>
    )
  }
  if (écran === 'enligne') {
    return (
      <div style={stylePage(T)}>
        <MenuEnLigne T={T} difficultés={DIFFICULTÉS} difficulté={difficulté} onDifficulté={setDifficulté} relais={sauv.préférences?.relais || null} onRelais={définirRelais} onCréer={créerEnLigne} onRejoindre={rejoindre} onRetour={() => aller('accueil')} onRègles={() => ouvrirRègles('enligne')} />
      </div>
    )
  }

  // ----- réglages du duo (un téléphone) -----
  if (écran === 'duo') {
    return (
      <div style={stylePage(T)}>
        <div style={{ maxWidth: 560, margin: '0 auto', display: 'grid', gap: 14 }}>
          <Retour T={T} onClick={() => aller('accueil')} libellé="Mots secrets" />
          <h1 style={titrePage}>🤝 Duo coopératif</h1>
          <p style={{ margin: 0, color: T.textMuted, fontSize: 15, lineHeight: 1.55 }}>Vous êtes deux espions : retrouvez les 15 agents cachés avant la fin du temps, sans toucher un piège. Vous vous passez le téléphone à chaque indice.</p>
          <div style={panneau(T)}>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              {[['A', 'Joueur 1'], ['B', 'Joueur 2']].map(([j, défaut]) => (
                <label key={j} style={{ display: 'grid', gap: 6, fontSize: 13, fontWeight: 700 }}>
                  {défaut}
                  <input name={`nom-${j}`} value={noms[j]} onChange={e => setNoms({ ...noms, [j]: e.target.value })} maxLength={14} placeholder={défaut} autoComplete="off" autoCorrect="off" spellCheck={false}
                    style={{ minHeight: 48, padding: '0 12px', borderRadius: 12, border: `1.5px solid ${T.border}`, background: T.bg, color: T.text, fontSize: 16, fontFamily: grotesk, boxSizing: 'border-box', width: '100%' }} />
                </label>
              ))}
            </div>
            <div role="radiogroup" aria-label="Difficulté" style={{ display: 'grid', gap: 6 }}>
              <span style={{ fontSize: 13, fontWeight: 700 }}>Temps disponible</span>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
                {DIFFICULTÉS.map(([id, nom, n]) => (
                  <button key={id} type="button" role="radio" aria-checked={difficulté === id} data-difficulté={id} onClick={() => setDifficulté(id)}
                    style={{ minHeight: 58, borderRadius: 12, cursor: 'pointer', fontFamily: grotesk, border: `1.5px solid ${difficulté === id ? T.accent : T.border}`, background: difficulté === id ? T.accent : T.bg, color: difficulté === id ? T.accentText : T.text, display: 'grid', placeItems: 'center', gap: 0, padding: '4px 2px' }}>
                    <b style={{ fontSize: 15 }}>{nom}</b><span style={{ fontSize: 12, opacity: 0.85 }}>{n} jetons</span>
                  </button>
                ))}
              </div>
            </div>
            <button type="button" data-action="lancer" onClick={lancerDuo} style={bouton(T)}>Lancer la partie</button>
          </div>
          <button type="button" onClick={() => ouvrirRègles('duo')} style={bouton(T, false)}>Lire les règles</button>
        </div>
      </div>
    )
  }

  // ----- réglages des équipes -----
  if (écran === 'classique') {
    return (
      <div style={stylePage(T)}>
        <div style={{ maxWidth: 560, margin: '0 auto', display: 'grid', gap: 14 }}>
          <Retour T={T} onClick={() => aller('accueil')} libellé="Mots secrets" />
          <h1 style={titrePage}>⚔️ Rouge contre Bleu</h1>
          <p style={{ margin: 0, color: T.textMuted, fontSize: 15, lineHeight: 1.55 }}>À quatre ou plus : formez deux équipes, <b style={{ color: '#c8402f' }}>Rouge</b> et <b style={{ color: '#2f6fc8' }}>Bleu</b>. Chaque équipe choisit un espion ; l'espion donne les indices, les autres devinent.</p>
          <div style={panneau(T)}>
            <ul style={{ margin: 0, paddingLeft: 20, fontSize: 14.5, lineHeight: 1.6 }}>
              <li>Le téléphone circule : l'espion de l'équipe qui joue le prend pour voir la clé et donner un indice.</li>
              <li>Puis il le passe à ses équipiers, qui choisissent les mots.</li>
              <li>L'équipe qui commence est tirée au sort : elle a 9 cibles, l'autre 8.</li>
            </ul>
            <button type="button" data-action="lancer" onClick={() => lancer({ mode: 'classique' })} style={bouton(T)}>Lancer la partie</button>
          </div>
          <button type="button" onClick={() => ouvrirRègles('classique')} style={bouton(T, false)}>Lire les règles</button>
        </div>
      </div>
    )
  }

  // ----- accueil -----
  const modes = [
    { id: 'duo', emoji: '🤝', nom: 'Duo coopératif', accroche: 'À deux, sur le même téléphone', détail: 'Deux espions, une seule grille : trouvez les 15 agents avant d\'être à court de temps.', fond: 'linear-gradient(135deg, #1f6a54, #2f9e5e)' },
    { id: 'enligne', emoji: '📱', nom: 'Duo en ligne', accroche: 'Chacun sur son téléphone', détail: 'Même jeu à distance : un code à partager, et chacun voit sa carte secrète sur son propre écran.', fond: 'linear-gradient(135deg, #5b3fa8, #2f6fc8)' },
    { id: 'classique', emoji: '⚔️', nom: 'Rouge contre Bleu', accroche: 'À quatre ou plus, en équipes', détail: 'Un espion par équipe donne les indices : la première équipe qui trouve toutes ses cibles gagne.', fond: 'linear-gradient(135deg, #c8402f, #2f6fc8)' },
  ]
  const { parties, victoires } = sauv.stats
  return (
    <div style={stylePage(T)}>
      <div style={{ maxWidth: 880, margin: '0 auto' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 10 }}>
          <Link to={`/jeux/${espace}`} style={{ display: 'flex', alignItems: 'center', gap: 6, color: T.textMuted, fontSize: 13, fontFamily: grotesk, minHeight: 36, textDecoration: 'none' }}><Icon nom="fleche" taille={13} style={{ transform: 'rotate(180deg)' }} /> Jeux</Link>
          <BoutonIcone icon={mode === 'sombre' ? 'soleil' : 'lune'} title={mode === 'sombre' ? 'Thème clair' : 'Thème sombre'} onClick={basculer} />
        </div>
        <h1 style={{ fontFamily: serif, fontStyle: 'italic', fontWeight: 500, fontSize: 'clamp(28px, 6vw, 38px)', margin: '0 0 6px', lineHeight: 1.1 }}>🕵️ Mots secrets</h1>
        <p style={{ margin: '0 0 18px', color: T.textMuted, fontSize: 15, lineHeight: 1.5 }}>Un mot pour en faire trouver plusieurs : donne le bon indice sans toucher le piège.</p>

        {partie && reprise && (
          <section data-reprise aria-label="Partie en cours" style={{ ...panneau(T), marginBottom: 16, borderColor: T.accent }}>
            <div>
              <div style={{ fontSize: 12, fontWeight: 800, color: T.accent, textTransform: 'uppercase', letterSpacing: '.05em' }}>Partie en cours</div>
              <div style={{ fontWeight: 800, fontSize: 18, marginTop: 2 }}>{reprise.titre}</div>
              <div style={{ color: T.textMuted, fontSize: 14, marginTop: 2 }}>{reprise.détail}</div>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: 10 }}>
              <button type="button" data-action="reprendre" onClick={() => aller('partie')} style={bouton(T)}>Reprendre ▶</button>
              <button type="button" data-action="abandonner" onClick={abandonner} style={{ ...bouton(T, false), color: abandon ? T.danger : T.text, borderColor: abandon ? T.danger : T.border, fontSize: 14 }}>{abandon ? 'Confirmer ?' : 'Abandonner'}</button>
            </div>
          </section>
        )}

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(270px, 1fr))', gap: 16 }}>
          {modes.map(m => (
            <button key={m.id} type="button" data-mode={m.id} aria-label={`${m.nom} : ${m.accroche}`} onClick={() => aller(m.id)}
              style={{ display: 'flex', flexDirection: 'column', gap: 10, padding: 18, minHeight: 190, borderRadius: 20, border: '3px solid rgba(255,255,255,.22)', background: m.fond, color: '#fff', textAlign: 'left', cursor: 'pointer', boxShadow: '0 6px 20px rgba(0,0,0,.18)', boxSizing: 'border-box', fontFamily: 'inherit' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                <span aria-hidden="true" style={{ fontSize: 46, lineHeight: 1 }}>{m.emoji}</span>
                <div>
                  <div style={{ fontWeight: 800, fontSize: 22, lineHeight: 1.15, fontFamily: grotesk }}>{m.nom}</div>
                  <div style={{ fontSize: 13.5, opacity: 0.95, marginTop: 2 }}>{m.accroche}</div>
                </div>
              </div>
              <p style={{ margin: 0, fontSize: 13.5, lineHeight: 1.55, opacity: 0.95 }}>{m.détail}</p>
              <span style={{ marginTop: 'auto', alignSelf: 'flex-end', padding: '9px 18px', borderRadius: 999, fontWeight: 800, fontSize: 14, background: '#ffd24a', color: '#3a2410' }}>Jouer ▶</span>
            </button>
          ))}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap', marginTop: 18 }}>
          <button type="button" data-action="règles" onClick={() => ouvrirRègles('accueil')} style={{ ...bouton(T, false), minHeight: 44, fontSize: 14 }}>📖 Règles du jeu</button>
          {parties > 0 && <span data-stats style={{ color: T.textMuted, fontSize: 13.5 }}>🏆 {victoires} victoire{victoires > 1 ? 's' : ''} en duo · {parties} partie{parties > 1 ? 's' : ''} jouée{parties > 1 ? 's' : ''}</span>}
        </div>
      </div>
    </div>
  )
}
