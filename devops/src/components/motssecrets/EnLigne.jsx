import { useEffect, useState } from 'react'
import Icon from '../Icon'
import { grotesk, serif } from '../../lib/theme'
import { codeValide } from '../../lib/motssecrets/moteur'
import { RELAIS } from '../../lib/motssecrets/reseau'
import { bouton, panneau, titrePage } from './styles'

// Écrans du duo en ligne (chacun sur son téléphone) : création d'une partie, salle d'attente, jonction par code ou par lien.
// Ces composants n'affichent que ce qu'on leur donne ; la page « MotsSecrets » gère la liaison et la sauvegarde.

export function Retour({ T, onClick, libellé }) {
  return (
    <button type="button" onClick={onClick} data-action="retour" style={{ display: 'flex', alignItems: 'center', gap: 6, color: T.textMuted, fontSize: 13, fontFamily: grotesk, minHeight: 36, background: 'none', border: 'none', cursor: 'pointer', padding: 0, justifySelf: 'start' }}>
      <Icon nom="fleche" taille={13} style={{ transform: 'rotate(180deg)' }} /> {libellé}
    </button>
  )
}

// Où en est la liaison avec les relais publics
function EtatRelais({ T, liaison }) {
  const [tard, setTard] = useState(false)
  useEffect(() => { const t = setTimeout(() => setTard(true), 12000); return () => clearTimeout(t) }, [])
  const ok = liaison.relaisPrêts > 0
  return (
    <div data-liaison role="status" style={{ display: 'grid', gap: 4, fontSize: 13.5 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700 }}>
        <span aria-hidden="true" style={{ width: 10, height: 10, borderRadius: '50%', background: ok ? '#2f9e5e' : '#f0a839', flexShrink: 0 }} />
        {ok ? `Connecté (${liaison.relaisPrêts} relais sur ${liaison.relaisTotal})` : 'Connexion aux relais…'}
      </div>
      {!ok && tard && <div style={{ color: T.danger, lineHeight: 1.45 }}>Aucun relais ne répond. Vérifie ta connexion (Wi-Fi ou données mobiles) : certains réseaux d'entreprise ou d'école bloquent ces connexions.</div>}
    </div>
  )
}

// Réglage avancé : relais personnalisés (un par ligne). Renvoie { liste } ou { erreur }.
function lireRelais(texte) {
  const liste = texte.split('\n').map(l => l.trim()).filter(Boolean)
  if (!liste.length) return { liste: null }
  if (liste.length > 5) return { erreur: 'Cinq relais au plus.' }
  for (const u of liste) {
    if (!/^wss?:\/\/[^\s/]+(\/\S*)?$/.test(u)) return { erreur: `« ${u} » n'est pas une adresse de relais (elle doit commencer par wss://).` }
    if (u.startsWith('ws://') && typeof location !== 'undefined' && location.protocol === 'https:' && !/^ws:\/\/(localhost|127\.0\.0\.1)[:/]/.test(u)) return { erreur: `« ${u} » : ce site est en https, utilise une adresse wss://.` }
  }
  return { liste }
}

export function MenuEnLigne({ T, difficultés, difficulté, onDifficulté, codeInitial = '', relais = null, onRelais, onCréer, onRejoindre, onRetour, onRègles }) {
  const [code, setCode] = useState(codeInitial)
  const [texteRelais, setTexteRelais] = useState((relais || []).join('\n'))
  const [retourRelais, setRetourRelais] = useState('')
  const valide = codeValide(code)
  const enregistrerRelais = () => {
    const r = lireRelais(texteRelais)
    if (r.erreur) { setRetourRelais(r.erreur); return }
    onRelais(r.liste); setRetourRelais(r.liste ? `${r.liste.length} relais personnalisé${r.liste.length > 1 ? 's' : ''} enregistré${r.liste.length > 1 ? 's' : ''}.` : 'Relais publics rétablis.')
  }
  return (
    <div style={{ maxWidth: 560, margin: '0 auto', display: 'grid', gap: 14 }}>
      <Retour T={T} onClick={onRetour} libellé="Mots secrets" />
      <h1 style={titrePage}>📱 Duo en ligne</h1>
      <p style={{ margin: 0, color: T.textMuted, fontSize: 15, lineHeight: 1.55 }}>Chacun sur son téléphone, où que vous soyez : l'un crée la partie et partage le code, l'autre le saisit. Vous voyez chacun votre carte secrète.</p>

      <section style={panneau(T)} aria-label="Créer une partie">
        <h2 style={{ margin: 0, fontFamily: serif, fontStyle: 'italic', fontWeight: 500, fontSize: 22 }}>Créer une partie</h2>
        <div role="radiogroup" aria-label="Difficulté" style={{ display: 'grid', gap: 6 }}>
          <span style={{ fontSize: 13, fontWeight: 700 }}>Temps disponible</span>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
            {difficultés.map(([id, nom, n]) => (
              <button key={id} type="button" role="radio" aria-checked={difficulté === id} data-difficulté={id} onClick={() => onDifficulté(id)}
                style={{ minHeight: 58, borderRadius: 12, cursor: 'pointer', fontFamily: grotesk, border: `1.5px solid ${difficulté === id ? T.accent : T.border}`, background: difficulté === id ? T.accent : T.bg, color: difficulté === id ? T.accentText : T.text, display: 'grid', placeItems: 'center', padding: '4px 2px' }}>
                <b style={{ fontSize: 15 }}>{nom}</b><span style={{ fontSize: 12, opacity: 0.85 }}>{n} jetons</span>
              </button>
            ))}
          </div>
        </div>
        <button type="button" data-action="créer" onClick={onCréer} style={bouton(T)}>Créer la partie</button>
      </section>

      <section style={panneau(T)} aria-label="Rejoindre une partie">
        <h2 style={{ margin: 0, fontFamily: serif, fontStyle: 'italic', fontWeight: 500, fontSize: 22 }}>Rejoindre une partie</h2>
        <form onSubmit={e => { e.preventDefault(); if (valide) onRejoindre(code) }} style={{ display: 'grid', gap: 12 }}>
          <label style={{ display: 'grid', gap: 6, fontSize: 13, fontWeight: 700 }}>
            Code de la partie (5 caractères)
            <input name="code" value={code} onChange={e => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5))} inputMode="text" autoCapitalize="characters" autoComplete="off" autoCorrect="off" spellCheck={false} maxLength={5} placeholder="K7M2Q" enterKeyHint="go"
              style={{ minHeight: 58, padding: '0 14px', borderRadius: 12, border: `1.5px solid ${T.border}`, background: T.bg, color: T.text, fontSize: 28, fontWeight: 800, letterSpacing: '.3em', textAlign: 'center', fontFamily: 'ui-monospace, "Courier New", monospace', boxSizing: 'border-box', width: '100%' }} />
          </label>
          <button type="submit" data-action="rejoindre" disabled={!valide} style={{ ...bouton(T), opacity: valide ? 1 : 0.45, cursor: valide ? 'pointer' : 'default' }}>Rejoindre</button>
        </form>
      </section>

      <details data-relais style={{ ...panneau(T), padding: '10px 14px', gap: 8 }}>
        <summary style={{ cursor: 'pointer', fontWeight: 700, fontSize: 14, minHeight: 28, display: 'flex', alignItems: 'center' }}>Réglages avancés : relais {relais ? '(personnalisés)' : ''}</summary>
        <div style={{ display: 'grid', gap: 10, marginTop: 8 }}>
          <p style={{ margin: 0, color: T.textMuted, fontSize: 13, lineHeight: 1.55 }}>Par défaut, ces relais publics gratuits sont utilisés (un seul suffit) : {RELAIS.map(u => u.replace(/^wss?:\/\//, '').replace(/\/mqtt$/, '')).join(', ')}. Tu peux indiquer les tiens (un broker MQTT avec WebSocket), un par ligne. <b>Les deux téléphones doivent avoir au moins un relais en commun.</b></p>
          <textarea name="relais" value={texteRelais} onChange={e => { setTexteRelais(e.target.value); setRetourRelais('') }} rows={3} spellCheck={false} autoCapitalize="none" autoCorrect="off" placeholder="wss://mon-relais.exemple.org:8884/mqtt"
            style={{ padding: 10, borderRadius: 10, border: `1.5px solid ${T.border}`, background: T.bg, color: T.text, fontSize: 14, fontFamily: 'ui-monospace, "Courier New", monospace', boxSizing: 'border-box', width: '100%', resize: 'vertical' }} />
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
            <button type="button" data-action="relais-enregistrer" onClick={enregistrerRelais} style={{ ...bouton(T), minHeight: 44, fontSize: 14 }}>Enregistrer</button>
            <button type="button" data-action="relais-défaut" onClick={() => { setTexteRelais(''); onRelais(null); setRetourRelais('Relais publics rétablis.') }} style={{ ...bouton(T, false), minHeight: 44, fontSize: 14 }}>Relais publics</button>
          </div>
          <div role="status" data-retour-relais style={{ fontSize: 13, fontWeight: 700, color: /enregistré|rétablis/.test(retourRelais) ? T.accent : T.danger, minHeight: 18 }}>{retourRelais}</div>
        </div>
      </details>

      <p style={{ margin: 0, color: T.textMuted, fontSize: 12.5, lineHeight: 1.55 }}>
        Comment ça marche : les deux téléphones s'échangent les coups par des relais publics gratuits. Tout est chiffré avec le code de la partie : les relais ne voient ni les mots ni les cartes secrètes.
        Ton partenaire doit pouvoir ouvrir cette application sur son téléphone (avec le mot de passe, s'il y en a un).
      </p>
      <button type="button" onClick={onRègles} style={{ ...bouton(T, false), minHeight: 44, fontSize: 14 }}>Lire les règles</button>
    </div>
  )
}

export function SalonAttente({ T, code, lien, liaison, onAnnuler }) {
  const [message, setMessage] = useState('')
  const dire = texte => { setMessage(texte); setTimeout(() => setMessage(''), 2800) }
  const copier = async (texte, quoi) => { try { await navigator.clipboard.writeText(texte); dire(`${quoi} copié`) } catch { dire('Copie impossible : recopie le code à la main') } }
  const partager = async () => { try { await navigator.share({ title: 'Mots secrets', text: `Rejoins ma partie de Mots secrets : code ${code}`, url: lien }) } catch { /* partage annulé */ } }
  return (
    <div style={{ maxWidth: 560, margin: '0 auto', display: 'grid', gap: 14 }}>
      <Retour T={T} onClick={onAnnuler} libellé="Annuler la partie" />
      <h1 style={titrePage}>📱 Partie créée</h1>
      <section style={{ ...panneau(T), textAlign: 'center' }} aria-label="Code de la partie">
        <div style={{ fontSize: 13, color: T.textMuted }}>Code de la partie</div>
        <div data-code aria-label={`Code : ${code.split('').join(' ')}`} style={{ fontSize: 'clamp(40px, 13vw, 56px)', fontWeight: 900, letterSpacing: '.2em', paddingLeft: '.2em', fontFamily: 'ui-monospace, "Courier New", monospace', userSelect: 'all', lineHeight: 1.1 }}>{code}</div>
        <div style={{ display: 'grid', gridTemplateColumns: typeof navigator !== 'undefined' && navigator.share ? '1fr 1fr' : '1fr', gap: 10 }}>
          <button type="button" data-action="copier-code" onClick={() => copier(code, 'Code')} style={bouton(T, false)}>Copier le code</button>
          {typeof navigator !== 'undefined' && navigator.share && <button type="button" data-action="partager" onClick={partager} style={bouton(T)}>Partager</button>}
        </div>
        <button type="button" data-action="copier-lien" onClick={() => copier(lien, 'Lien')} style={{ ...bouton(T, false), minHeight: 44, fontSize: 14 }}>🔗 Copier le lien d'invitation</button>
        <div role="status" style={{ minHeight: 20, fontSize: 13, fontWeight: 700, color: T.accent }}>{message}</div>
      </section>
      <section style={panneau(T)} aria-label="Attente du partenaire">
        <p data-attente style={{ margin: 0, fontSize: 16, fontWeight: 700 }}>⏳ En attente de ton partenaire…</p>
        <p style={{ margin: 0, color: T.textMuted, fontSize: 14, lineHeight: 1.5 }}>Il ouvre « Mots secrets » sur son téléphone, choisit « Duo en ligne » puis « Rejoindre une partie » et saisit ce code (ou ouvre le lien). Garde cet écran ouvert : la partie démarre toute seule.</p>
        <EtatRelais T={T} liaison={liaison} />
      </section>
    </div>
  )
}

export function Jonction({ T, code, liaison, expiré, remplace, onRéessayer, onRetour }) {
  return (
    <div style={{ maxWidth: 560, margin: '0 auto', display: 'grid', gap: 14 }}>
      <Retour T={T} onClick={onRetour} libellé="Retour" />
      <h1 style={titrePage}>📱 Rejoindre la partie</h1>
      <section style={panneau(T)} aria-label="Connexion à la partie">
        <div style={{ textAlign: 'center' }}>
          <div style={{ fontSize: 13, color: T.textMuted }}>Code de la partie</div>
          <div data-code style={{ fontSize: 'clamp(34px, 11vw, 48px)', fontWeight: 900, letterSpacing: '.2em', paddingLeft: '.2em', fontFamily: 'ui-monospace, "Courier New", monospace', lineHeight: 1.15 }}>{code}</div>
        </div>
        {!expiré ? <p data-recherche style={{ margin: 0, textAlign: 'center', fontSize: 15, fontWeight: 700 }}>🔎 Recherche de la partie…</p> : (
          <div data-introuvable role="alert" style={{ display: 'grid', gap: 10 }}>
            <p style={{ margin: 0, color: T.danger, fontSize: 15, fontWeight: 700, lineHeight: 1.45 }}>Aucune partie trouvée avec ce code.</p>
            <p style={{ margin: 0, color: T.textMuted, fontSize: 14, lineHeight: 1.5 }}>Vérifie le code, et que ton partenaire a bien créé la partie et laissé son écran ouvert. La recherche continue : si la partie apparaît, elle s'ouvrira toute seule.</p>
            <button type="button" data-action="réessayer" onClick={onRéessayer} style={bouton(T, false)}>Réessayer</button>
          </div>
        )}
        {remplace && <p style={{ margin: 0, color: T.textMuted, fontSize: 13, lineHeight: 1.5 }}>⚠️ Ta partie en cours sur ce téléphone sera remplacée par celle-ci.</p>}
        <EtatRelais T={T} liaison={liaison} />
      </section>
    </div>
  )
}
