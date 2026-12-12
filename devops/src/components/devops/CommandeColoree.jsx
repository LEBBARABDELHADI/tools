import { colorerCode, COULEURS_CODE } from '../../lib/coloration'

// Commande sur fond noir, colorée selon sa syntaxe (bash par défaut). Les lignes longues passent à la ligne
// (lisible sur téléphone) ; les variables à remplir <nom> ressortent en jaune.
export default function CommandeColoree({ code, langage = 'bash', taille = 12.5, style }) {
  const lignes = colorerCode(String(code ?? ''), langage)
  return (
    <pre style={{ margin: 0, padding: '8px 10px', borderRadius: 8, background: '#0d0f14', border: '1px solid #1f2433', color: COULEURS_CODE.texte, fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace', fontSize: taille, lineHeight: 1.5, whiteSpace: 'pre-wrap', wordBreak: 'break-word', overflowWrap: 'anywhere', ...style }}>
      <code>
        {lignes.map((l, i) => (
          <div key={i}>
            {l.length ? l.map((m, j) => (
              <span key={j} style={{ color: COULEURS_CODE[m.type], fontStyle: m.type === 'commentaire' ? 'italic' : 'normal', whiteSpace: m.type === 'option' || m.type === 'attribut' || m.type === 'variable' ? 'nowrap' : 'pre-wrap', ...(m.type === 'attribut' ? { fontWeight: 700, background: '#ffcb6b1f', borderRadius: 3 } : {}) }}>{m.texte}</span>
            )) : ' '}
          </div>
        ))}
      </code>
    </pre>
  )
}
