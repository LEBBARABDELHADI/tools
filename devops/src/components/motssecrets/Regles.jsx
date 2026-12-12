import Icon from '../Icon'
import { grotesk, serif } from '../../lib/theme'

// Règles de « Mots secrets » (jeu de déduction à indices, règles propres à cette application)
export default function Regles({ T, onFermer }) {
  const titre = { margin: '22px 0 6px', fontFamily: grotesk, fontSize: 17, fontWeight: 800 }
  const p = { margin: '0 0 8px', color: T.text, fontSize: 15, lineHeight: 1.6 }
  const liste = { margin: '0 0 8px', paddingLeft: 20, color: T.text, fontSize: 15, lineHeight: 1.6 }
  return (
    <div style={{ background: T.bg, minHeight: '100dvh', color: T.text, padding: 'max(14px, env(safe-area-inset-top)) 16px 60px', boxSizing: 'border-box' }}>
      <div style={{ maxWidth: 640, margin: '0 auto' }}>
        <button type="button" onClick={onFermer} data-action="fermer-règles" style={{ display: 'flex', alignItems: 'center', gap: 6, color: T.textMuted, fontSize: 13, fontFamily: grotesk, minHeight: 36, background: 'none', border: 'none', cursor: 'pointer', padding: 0 }}>
          <Icon nom="fleche" taille={13} style={{ transform: 'rotate(180deg)' }} /> Retour
        </button>
        <h1 style={{ fontFamily: serif, fontStyle: 'italic', fontWeight: 500, fontSize: 'clamp(28px, 6vw, 36px)', margin: '6px 0 4px', lineHeight: 1.1 }}>Règles du jeu</h1>
        <p style={{ ...p, color: T.textMuted }}>Un espion connaît les mots à faire trouver ; il donne un indice d'un seul mot, et son équipier doit deviner de quels mots il parle.</p>

        <h2 style={titre}>🤝 Duo coopératif (2 joueurs)</h2>
        <p style={p}>Vous êtes deux espions et vous jouez ensemble. La grille compte 25 mots dont <b>15 agents</b> cachés. Chacun a sa propre <b>carte secrète</b> (l'autre ne la voit jamais) :</p>
        <ul style={liste}>
          <li><b>✓ Agent</b> : un mot que ton équipier doit trouver ;</li>
          <li><b>· Passant innocent</b> : sans danger, mais le tour s'arrête ;</li>
          <li><b>☠ Piège</b> : le toucher fait perdre la partie sur-le-champ.</li>
        </ul>
        <p style={p}><b>Un tour.</b> L'espion donne un indice d'un seul mot et un nombre (combien de mots il vise). Son équipier touche des mots :</p>
        <ul style={liste}>
          <li>agent : il est trouvé, on peut continuer à deviner ;</li>
          <li>passant : le tour s'arrête et vous perdez <b>un jeton de temps</b> ;</li>
          <li>piège : perdu.</li>
        </ul>
        <p style={p}>Le devineur peut s'arrêter quand il veut (cela coûte aussi un jeton). Ensuite, on <b>échange les rôles</b> : celui qui devinait donne l'indice, avec sa propre carte secrète.</p>
        <p style={p}><b>Victoire</b> : les 15 agents sont trouvés. <b>Défaite</b> : un piège est touché, ou il ne reste plus de jeton de temps (11 en facile, 9 en normal, 7 en difficile).</p>
        <p style={p}>Un mot est parfois un agent pour l'un et un piège pour l'autre : c'est là que la confiance se joue.</p>

        <h2 style={titre}>⚔️ Rouge contre Bleu (4 joueurs ou plus)</h2>
        <p style={p}>Deux équipes, <b>Rouge</b> et <b>Bleu</b>. Chacune désigne un <b>espion</b> ; les autres sont les équipiers qui devinent. La grille cache 9 cibles pour l'équipe qui commence, 8 pour l'autre, 7 passants innocents et <b>1 piège</b>.</p>
        <ul style={liste}>
          <li>L'espion de l'équipe qui joue donne un indice (un mot + un nombre). Ses équipiers en discutent et choisissent un mot.</li>
          <li>Une cible de son équipe : bravo, on continue (jusqu'à nombre + 1 essais ; avec « ∞ », sans limite).</li>
          <li>Un passant ou une cible adverse : le tour s'arrête.</li>
          <li>Le piège : l'équipe qui le touche perd tout de suite.</li>
        </ul>
        <p style={p}>La première équipe qui trouve <b>toutes ses cibles</b> gagne.</p>

        <h2 style={titre}>📱 Avec un seul téléphone</h2>
        <ul style={liste}>
          <li>Le téléphone passe de main en main : un écran « Passe le téléphone à… » s'affiche à chaque changement de rôle.</li>
          <li>L'espion <b>maintient le doigt</b> sur « Voir ma carte secrète » : la carte n'apparaît que tant qu'il appuie, puis disparaît.</li>
          <li>Pour deviner, on touche un mot puis on <b>valide</b> : impossible de se tromper d'un coup de doigt.</li>
        </ul>

        <h2 style={titre}>📱 Chacun son téléphone (duo en ligne)</h2>
        <ul style={liste}>
          <li>Joueur 1 crée la partie et partage le <b>code</b> (ou le lien d'invitation) ; Joueur 2 le saisit dans « Rejoindre une partie ».</li>
          <li>Chacun voit <b>sa propre carte secrète</b> sur son écran, en permanence quand c'est à lui de donner l'indice ; elle reste cachée pour l'autre.</li>
          <li>Les coups de l'un apparaissent tout de suite chez l'autre. Si la connexion coupe, la partie reprend toute seule au retour du réseau.</li>
          <li>Les échanges passent par des relais publics gratuits et sont chiffrés avec le code de la partie.</li>
        </ul>

        <h2 style={titre}>✍️ Donner un bon indice</h2>
        <ul style={liste}>
          <li>Un seul mot, sans espace.</li>
          <li>L'indice ne peut ni être, ni contenir, ni faire partie d'un mot encore visible sur la grille.</li>
          <li>Pas de gestes, pas d'initiales, pas de « chaud / froid » : seul l'indice compte.</li>
        </ul>
      </div>
    </div>
  )
}
