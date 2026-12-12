import { useEffect, useRef, useState } from 'react'
import { créerRefAntiAppuiLong, SANS_SÉLECTION } from '../../lib/jeux/tactile'

// Couleurs des cartes révélées ; un symbole accompagne chaque couleur (lisible sans distinguer les couleurs)
const FOND = { R: '#c8402f', B: '#2f6fc8', verte: '#2f9e5e', N: '#cdbf9a', X: '#17171c' }
const SYMBOLE = { R: '▲', B: '●', verte: '✓', N: '✕', X: '☠' }
const NOM_ÉTAT = { R: 'cible rouge', B: 'cible bleue', verte: 'agent trouvé', N: 'passant innocent', X: 'piège' }
// Carte secrète affichée (clé de l'espion) : teinte claire + bordure, pour ne pas la confondre avec une carte déjà trouvée (couleur pleine)
const TEINTE = {
  V: { fond: '#c6ecd3', bord: '#2f9e5e', texte: '#12452a', sym: '✓', nom: 'agent' },
  R: { fond: '#f6cfc8', bord: '#c8402f', texte: '#5a1710', sym: '▲', nom: 'cible rouge' },
  B: { fond: '#cddff6', bord: '#2f6fc8', texte: '#10345f', sym: '●', nom: 'cible bleue' },
  X: { fond: '#3b3b46', bord: '#17171c', texte: '#ffffff', sym: '☠', nom: 'piège' },
  N: { fond: '#f3ead2', bord: '#cdbf9a', texte: '#2b2418', sym: '', nom: 'passant' },
}
const PUCE_DUO = { V: '✓', N: '·', X: '☠' }
const FAMILLE = 'ui-rounded, system-ui, sans-serif'

// Largeur d'un mot en « em » (majuscules, graisse 800, espacement des lettres compris), mesurée avec la vraie police puis mémorisée.
// Elle sert à régler la taille du mot pour qu'il tienne exactement dans sa carte (un « M » est bien plus large qu'un « I »).
const largeurs = new Map()
let toile = null
function largeurEm(mot) {
  const M = mot.toUpperCase()
  let w = largeurs.get(M)
  if (w == null) {
    try {
      toile ||= document.createElement('canvas').getContext('2d')
      toile.font = `800 100px ${FAMILLE}`
      w = toile.measureText(M).width / 100
    } catch { w = 0 }
    if (!(w > 0)) w = M.length * 0.84
    w = (w + M.length * 0.01) * 1.04
    largeurs.set(M, w)
  }
  return w
}

function Carte({ c, mode, choisie, actif, onChoisir }) {
  const révélée = c.état !== 'cachée'
  const { indice } = c
  const duoDouble = mode === 'duo' && indice && indice.length === 2     // fin de partie : les deux clés
  let teinte = null
  if (!révélée && indice) {
    if (duoDouble) teinte = indice.includes('X') ? TEINTE.X : indice.includes('V') ? TEINTE.V : TEINTE.N
    else teinte = TEINTE[indice] || null
  }
  const fond = révélée ? FOND[c.état] : teinte ? teinte.fond : '#f3ead2'
  const texte = révélée ? (c.état === 'N' ? '#4a4128' : '#fff') : teinte ? teinte.texte : '#2b2418'
  const bord = révélée ? 'rgba(0,0,0,.25)' : teinte ? teinte.bord : '#cdbf9a'
  let étiquette = révélée ? `${c.mot}, ${NOM_ÉTAT[c.état]}` : c.mot
  if (!révélée && indice) {
    if (duoDouble) étiquette += `, joueur 1 : ${TEINTE[indice[0]].nom}, joueur 2 : ${TEINTE[indice[1]].nom}`
    else étiquette += `, ${teinte.nom}${mode === 'duo' ? ' pour toi' : ''}`
  }
  if (c.marques.length) étiquette += `, passant pour le joueur ${c.marques.map(m => (m === 'A' ? 1 : 2)).join(' et ')}`
  if (c.bloquée) étiquette += ', déjà essayé : impossible de le choisir'
  return (
    <button type="button" className="ms-carte" disabled={!actif} onClick={() => onChoisir?.(c.i)} aria-label={étiquette} aria-pressed={choisie || undefined} data-carte={c.i} data-etat={c.état}
      style={{
        position: 'relative', minHeight: 56, padding: '16px 3px 5px', borderRadius: 10, border: `2px solid ${bord}`, background: fond, color: texte,
        boxShadow: révélée ? 'inset 0 0 0 1px rgba(255,255,255,.12)' : '0 2px 0 #cdbf9a', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '.01em', lineHeight: 1.1,
        overflowWrap: 'anywhere',
        cursor: actif ? 'pointer' : 'default', transform: choisie ? 'translateY(-3px) scale(1.04)' : révélée ? 'scale(.97)' : 'none', transition: 'transform .12s', opacity: c.bloquée ? 0.55 : révélée && c.état === 'N' ? 0.88 : 1,
        zIndex: choisie ? 2 : 'auto', fontFamily: FAMILLE, WebkitTapHighlightColor: 'transparent', touchAction: 'manipulation',
        ...(choisie ? { boxShadow: '0 6px 14px rgba(0,0,0,.35), 0 0 0 3px #f0a839' } : null),
      }}>
      {révélée && <span aria-hidden="true" style={{ position: 'absolute', top: 2, left: 4, fontSize: 11, opacity: 0.9 }}>{SYMBOLE[c.état]}</span>}
      {teinte && !duoDouble && teinte.sym && <span aria-hidden="true" style={{ position: 'absolute', top: 2, right: 4, fontSize: 11, fontWeight: 800 }}>{teinte.sym}</span>}
      {duoDouble && <span aria-hidden="true" style={{ position: 'absolute', top: 1, left: 4, right: 4, display: 'flex', justifyContent: 'space-between', fontSize: 9.5, fontWeight: 800, opacity: 0.9 }}><span>1{PUCE_DUO[indice[0]]}</span><span>2{PUCE_DUO[indice[1]]}</span></span>}
      {c.marques.length > 0 && !révélée && (
        <span aria-hidden="true" style={{ position: 'absolute', left: 3, bottom: 2, fontSize: 9, fontWeight: 800, color: '#4a4128', background: '#cdbf9a', borderRadius: 6, padding: '0 4px' }}>✕{c.marques.map(m => (m === 'A' ? 1 : 2)).join('')}</span>
      )}
      <span className="ms-mot" style={{ position: 'relative', '--w': Math.max(2.4, largeurEm(c.mot)).toFixed(3) }}>{c.mot}</span>
    </button>
  )
}

// Le mot s'adapte à la largeur de sa carte (unités de conteneur) : les longs mots rétrécissent au lieu d'être coupés ; repli en vw pour les anciens navigateurs
const STYLE = `
.ms-carte { display: block }
.ms-mot { display: block; font-size: clamp(8px, 2.4vw, 13px) }
@supports (width: 1cqw) {
  .ms-carte { container-type: inline-size }
  .ms-mot { font-size: min(14px, calc(100cqw / var(--w))) }
}`

// La grille de 25 mots (5 × 5). cartes : résultat de vueCartes ; onChoisir(i) : toucher une carte (sinon la grille est en lecture seule).
export default function Plateau({ cartes, mode, sélection = null, onChoisir = null, désactivées = false }) {
  return (
    <div role="group" aria-label="Grille de 25 mots" style={{ display: 'grid', gridTemplateColumns: 'repeat(5, minmax(0, 1fr))', gap: 6, maxWidth: 560, margin: '0 auto', width: '100%' }}>
      <style>{STYLE}</style>
      {cartes.map(c => <Carte key={c.i} c={c} mode={mode} choisie={sélection === c.i} actif={!!onChoisir && !désactivées && c.état === 'cachée' && !c.bloquée} onChoisir={onChoisir} />)}
    </div>
  )
}

// Bouton « maintiens pour voir » : la carte secrète n'est visible que pendant l'appui (se cache seule si on quitte l'application)
export function BoutonSecret({ voir, onVoir, T, libellé = 'Maintiens pour voir ta carte secrète' }) {
  const [antiAppuiLong] = useState(() => créerRefAntiAppuiLong(true))
  const actif = useRef(false)
  useEffect(() => {
    const cacher = () => { if (actif.current) { actif.current = false; onVoir(false) } }
    const visibilité = () => { if (document.hidden) cacher() }
    document.addEventListener('visibilitychange', visibilité); window.addEventListener('blur', cacher)
    return () => { document.removeEventListener('visibilitychange', visibilité); window.removeEventListener('blur', cacher) }
  }, [onVoir])
  const montrer = e => { e.preventDefault(); e.currentTarget.setPointerCapture?.(e.pointerId); actif.current = true; onVoir(true) }
  const cacher = () => { actif.current = false; onVoir(false) }
  return (
    <div ref={antiAppuiLong} style={{ ...SANS_SÉLECTION }}>
      <button type="button" data-secret="bouton" aria-pressed={voir} onPointerDown={montrer} onPointerUp={cacher} onPointerCancel={cacher} onLostPointerCapture={cacher} onContextMenu={e => e.preventDefault()}
        onKeyDown={e => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); onVoir(!voir) } }}
        style={{ width: '100%', minHeight: 56, borderRadius: 14, border: `2px solid ${T.accent}`, background: voir ? T.accent : 'transparent', color: voir ? T.accentText : T.accent, fontWeight: 800, fontSize: 15, cursor: 'pointer', ...SANS_SÉLECTION }}>
        {voir ? '👁️ Relâche pour cacher' : `👁️ ${libellé}`}
      </button>
    </div>
  )
}
