import { useEffect, useMemo, useRef, useState } from 'react'
import { grotesk } from '../../lib/theme'

// Palette de commandes : Ctrl+K (ou Cmd+K, ou « / ») → taper quelques lettres
// (« cidr », « jwt », « k8s »…) → Entrée ouvre l'outil.
const sansAccents = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

// Mots-clés en plus du nom affiché, pour retrouver un outil par ce qu'on cherche.
const ALIAS = {
  k8s: 'kubernetes kubectl deployment pod yaml manifeste',
  helm: 'chart values helm template',
  tfplan: 'terraform plan apply destroy',
  tfpv: 'terraform tflint validation lint',
  query: 'jq jmespath json requete filtre',
  iam: 'aws policy politique permission role',
  reseau: 'aws vpc security group sg subnet nacl',
  docker: 'dockerfile image conteneur container',
  gitlab: 'gitlab ci pipeline gitlab-ci.yml',
  analyse: 'logs erreurs pics cause incident',
  insights: 'cloudwatch logs insights requete',
  logs: 'regex grok expression reguliere',
  dns: 'dig nslookup enregistrement a cname mx',
  cidr: 'ip reseau masque sous-reseau subnet',
  cron: 'crontab planification horaire schedule',
  chmod: 'permissions fichiers droits unix',
  base64: 'encoder decoder b64',
  jwt: 'token jeton decode',
  temps: 'timestamp epoch date unix horodatage',
  json: 'yaml convertir formater',
}

export default function Palette({ T, S, outils, onglets, onChoisir }) {
  const [ouverte, setOuverte] = useState(false)
  const [q, setQ] = useState('')
  const [i, setI] = useState(0)
  const champ = useRef(null)
  const liste = useRef(null)

  const entrées = useMemo(() => [
    ...outils.map(([id, nom]) => ({ type: 'outil', id, nom, mots: sansAccents(`${nom} ${id} ${ALIAS[id] || ''}`) })),
    ...onglets.map(([id, nom]) => ({ type: 'onglet', id, nom, mots: sansAccents(`${nom} ${id}`) })),
  ], [outils, onglets])

  const résultats = useMemo(() => {
    const termes = sansAccents(q).split(/\s+/).filter(Boolean)
    if (!termes.length) return entrées
    return entrées
      .map(e => {
        if (!termes.every(t => e.mots.includes(t))) return null
        const nom = sansAccents(e.nom)
        // Plus haut dans la liste : identifiant exact, puis début du nom.
        const score = termes.reduce((s, t) => s + (e.id === t ? 0 : nom.includes(` ${t}`) || nom.startsWith(t) ? 1 : 2), 0)
        return { e, score }
      })
      .filter(Boolean)
      .sort((a, b) => a.score - b.score)
      .map(x => x.e)
  }, [q, entrées])

  const fermer = () => { setOuverte(false); setQ(''); setI(0) }
  const choisir = e => { if (!e) return; fermer(); onChoisir(e.type, e.id) }

  useEffect(() => {
    const touche = ev => {
      const dansChamp = /^(INPUT|TEXTAREA|SELECT)$/.test(ev.target?.tagName) || ev.target?.isContentEditable
      if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 'k') { ev.preventDefault(); setOuverte(o => !o); return }
      if (ev.key === '/' && !dansChamp && !ev.ctrlKey && !ev.metaKey && !ev.altKey) { ev.preventDefault(); setOuverte(true) }
    }
    window.addEventListener('keydown', touche)
    return () => window.removeEventListener('keydown', touche)
  }, [])
  useEffect(() => { if (ouverte) champ.current?.focus() }, [ouverte])
  useEffect(() => { liste.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' }) }, [i, résultats])

  const surTouche = ev => {
    if (ev.key === 'Escape') { ev.preventDefault(); fermer() }
    else if (ev.key === 'ArrowDown') { ev.preventDefault(); setI(x => Math.min(x + 1, résultats.length - 1)) }
    else if (ev.key === 'ArrowUp') { ev.preventDefault(); setI(x => Math.max(x - 1, 0)) }
    else if (ev.key === 'Enter') { ev.preventDefault(); choisir(résultats[i]) }
  }

  return (
    <>
      <button type="button" onClick={() => setOuverte(true)} aria-label="Rechercher un outil (Ctrl+K)" style={{ ...S.puce(false), display: 'inline-flex', alignItems: 'center', gap: 8, minHeight: 40 }}>
        🔍 Rechercher <kbd style={{ fontFamily: 'monospace', fontSize: 11, padding: '1px 6px', borderRadius: 5, border: `1px solid ${T.border}`, color: T.textMuted }}>Ctrl K</kbd>
      </button>
      {ouverte && (
        <div onMouseDown={ev => { if (ev.target === ev.currentTarget) fermer() }} style={{ position: 'fixed', inset: 0, zIndex: 3000, background: 'rgba(0,0,0,.55)', display: 'flex', alignItems: 'flex-start', justifyContent: 'center', padding: '12vh 12px 0' }}>
          <div role="dialog" aria-modal="true" aria-label="Rechercher un outil" style={{ width: '100%', maxWidth: 560, background: T.surface, border: `1px solid ${T.border}`, borderRadius: 14, boxShadow: '0 20px 60px rgba(0,0,0,.5)', overflow: 'hidden', fontFamily: grotesk }}>
            <input ref={champ} value={q} onChange={ev => { setQ(ev.target.value); setI(0) }} onKeyDown={surTouche} placeholder="Taper un outil : cidr, jwt, k8s, cron…" aria-label="Rechercher" role="combobox" aria-expanded="true" aria-controls="palette-liste" aria-activedescendant={résultats[i] ? `palette-${résultats[i].type}-${résultats[i].id}` : undefined}
              style={{ width: '100%', boxSizing: 'border-box', padding: '16px 18px', fontSize: 16, background: 'transparent', color: T.text, border: 'none', borderBottom: `1px solid ${T.border}`, outline: 'none', fontFamily: grotesk }} />
            <div ref={liste} id="palette-liste" role="listbox" style={{ maxHeight: '50vh', overflowY: 'auto', padding: 6 }}>
              {résultats.length === 0 && <div style={{ padding: 16, color: T.textMuted, fontSize: 14 }}>Aucun outil ne correspond à « {q} ».</div>}
              {résultats.map((e, n) => (
                <div key={`${e.type}-${e.id}`} id={`palette-${e.type}-${e.id}`} role="option" aria-selected={n === i} onMouseEnter={() => setI(n)} onClick={() => choisir(e)}
                  style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, padding: '11px 12px', minHeight: 44, boxSizing: 'border-box', borderRadius: 9, cursor: 'pointer', fontSize: 15, background: n === i ? T.accentSoft : 'transparent', color: T.text }}>
                  <span>{e.nom}</span>
                  <span style={{ fontSize: 11, color: T.textMuted }}>{e.type === 'outil' ? 'Outil' : 'Section'}</span>
                </div>
              ))}
            </div>
            <div style={{ padding: '8px 14px', borderTop: `1px solid ${T.border}`, fontSize: 11, color: T.textMuted }}>↑↓ naviguer · Entrée ouvrir · Échap fermer · Ctrl+K ou / pour rouvrir</div>
          </div>
        </div>
      )}
    </>
  )
}
