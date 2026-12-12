import { useEffect, useRef, useState } from 'react'
import BlocCode from '../BlocCode'
import { grotesk } from '../../lib/theme'

// 📦 Télécharger : chaque outil DevOps en projet autonome (.zip) ou en fichier unique (.html),
// avec les étapes pour le lancer en local. Les fichiers sont produits par outils/telechargements/generer.mjs (npm run build).

const BASE = `${import.meta.env.BASE_URL}telechargements/`
const taille = o => (o < 1024 * 1024 ? `${Math.max(1, Math.round(o / 1024))} Ko` : `${(o / 1024 / 1024).toFixed(1).replace('.', ',')} Mo`)
const SYSTÈMES = [['windows', '🪟 Windows'], ['mac', '🍎 macOS'], ['linux', '🐧 Linux']]
const MÉTHODES = [['node', '🟩 Avec Node.js'], ['docker', '🐳 Avec Docker'], ['html', '📄 Sans installation']]
const devinerSystème = () => { const u = typeof navigator === 'undefined' ? '' : navigator.userAgent; return /Windows/i.test(u) ? 'windows' : /Mac OS|iPhone|iPad/i.test(u) ? 'mac' : 'linux' }

function Étape({ T, n, titre, children }) {
  return (
    <li style={{ display: 'flex', gap: 10, padding: '10px 0', borderBottom: `1px dashed ${T.border}` }}>
      <span style={{ flex: '0 0 26px', height: 26, borderRadius: 13, background: T.accent, color: T.accentText, fontFamily: grotesk, fontWeight: 800, fontSize: 13, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>{n}</span>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontFamily: grotesk, fontWeight: 700, fontSize: 14.5, marginBottom: 4 }}>{titre}</div>
        <div style={{ fontSize: 14, lineHeight: 1.55 }}>{children}</div>
      </div>
    </li>
  )
}
const Code = ({ code, l = 'bash' }) => <div style={{ margin: '6px 0' }}><BlocCode code={code} langage={l} numéros={false} taille={13} /></div>

function Étapes({ T, outil, système, méthode }) {
  const d = outil?.dossier || 'cidr', zip = `${d}.zip`, sh = système === 'windows' ? 'PowerShell' : 'bash'
  const dézip = système === 'windows' ? `Expand-Archive .\\${zip} -DestinationPath .` : `unzip ${zip}`
  const dossierTéléch = système === 'windows' ? 'cd $HOME\\Downloads' : 'cd ~/Downloads'
  const terminal = { windows: 'Menu Démarrer → tape « Terminal » (ou « PowerShell ») → Entrée.', mac: 'Cmd + Espace → tape « Terminal » → Entrée.', linux: 'Ctrl + Alt + T (ou cherche « Terminal » dans les applications).' }[système]
  if (méthode === 'html') {
    if (!outil?.html) return <p style={{ fontSize: 14, color: '#b07400', margin: 0 }}>⚠️ {outil?.nom} n'existe pas en fichier unique : {outil?.raisonSansHtml || 'indisponible'}. Utilise « Avec Node.js » ou « Avec Docker ».</p>
    return (
      <ol style={{ listStyle: 'none', margin: 0, padding: 0 }}>
        <Étape T={T} n={1} titre="Télécharge le fichier">Touche <a href={BASE + outil.html.fichier} download style={{ color: T.accent, fontWeight: 700 }}>⬇️ {outil.html.fichier}</a> ({taille(outil.html.taille)}).</Étape>
        <Étape T={T} n={2} titre="Ouvre-le dans ton navigateur">Double-clique sur le fichier (ou glisse-le dans Chrome, Firefox, Edge ou Safari). Rien à installer, et ça marche sans Internet.</Étape>
        <Étape T={T} n={3} titre="Utilise l'outil">« ▶ Charger l'exemple » pour le prendre en main, puis colle tes propres données. Tout reste sur ton appareil.</Étape>
        <p style={{ fontSize: 12.5, color: T.textMuted, margin: '8px 0 0', lineHeight: 1.5 }}>Sur téléphone, l'ouverture d'un fichier .html téléchargé dépend de l'appli Fichiers et du navigateur : si ça ne marche pas, utilise plutôt ce site ou un ordinateur.</p>
      </ol>
    )
  }
  if (méthode === 'docker') return (
    <ol style={{ listStyle: 'none', margin: 0, padding: 0 }}>
      <Étape T={T} n={1} titre="Installe Docker">{système === 'linux' ? <>Docker Engine : <Code l={sh} code={'curl -fsSL https://get.docker.com | sh\nsudo usermod -aG docker $USER   # puis déconnecte-toi / reconnecte-toi'} /></> : <>Docker Desktop : https://www.docker.com/products/docker-desktop, puis lance-le.</>}</Étape>
      <Étape T={T} n={2} titre="Télécharge et décompresse le projet">Touche <a href={BASE + zip} download style={{ color: T.accent, fontWeight: 700 }}>⬇️ {zip}</a>, ouvre un terminal ({terminal}) puis : <Code l={sh} code={`${dossierTéléch}\n${dézip}\ncd ${d}`} /></Étape>
      <Étape T={T} n={3} titre="Construis l'image">Le Dockerfile installe tout, construit l'outil et le met dans un serveur nginx : <Code l={sh} code={`docker build -t outil-${d} .`} /></Étape>
      <Étape T={T} n={4} titre="Lance le conteneur"><Code l={sh} code={`docker run --rm -p 8080:80 outil-${d}`} />Ouvre <strong>http://localhost:8080</strong>. Pour arrêter : Ctrl + C.</Étape>
    </ol>
  )
  return (
    <ol style={{ listStyle: 'none', margin: 0, padding: 0 }}>
      <Étape T={T} n={1} titre="Installe Node.js (une seule fois)">
        Version LTS (20.19 ou plus récente) depuis https://nodejs.org, ou en ligne de commande :
        <Code l={sh} code={{ windows: 'winget install OpenJS.NodeJS.LTS', mac: 'brew install node', linux: 'curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.40.1/install.sh | bash\n# ferme et rouvre le terminal, puis :\nnvm install --lts' }[système]} />
        Vérifie (ferme et rouvre d'abord le terminal) : <Code l={sh} code={'node -v\nnpm -v'} />
      </Étape>
      <Étape T={T} n={2} titre="Télécharge et décompresse le projet">
        Touche <a href={BASE + zip} download style={{ color: T.accent, fontWeight: 700 }}>⬇️ {zip}</a>{outil?.zip ? ` (${taille(outil.zip.taille)})` : ''}, ouvre un terminal ({terminal}) puis :
        <Code l={sh} code={`${dossierTéléch}\n${dézip}\ncd ${d}`} />
      </Étape>
      <Étape T={T} n={3} titre="Installe les dépendances">Télécharge React et Vite dans le dossier node_modules (une minute environ, une seule fois) : <Code l={sh} code="npm install" /></Étape>
      <Étape T={T} n={4} titre="Lance l'outil"><Code l={sh} code="npm run dev" />Ouvre <strong>http://localhost:5173</strong> dans ton navigateur. Si tu modifies le code dans src/, la page se met à jour toute seule. Pour arrêter : Ctrl + C.</Étape>
      {outil?.tests && <Étape T={T} n={5} titre="Lance les tests (facultatif)"><Code l={sh} code="npm test" />Les tests tournent avec Node.js seul ({outil.tests}).</Étape>}
      <Étape T={T} n={outil?.tests ? 6 : 5} titre="Version de production (facultatif)"><Code l={sh} code={'npm run build\nnpm run preview'} />build crée le dossier dist/ (site statique à copier sur n'importe quel serveur web) ; preview le sert sur <strong>http://localhost:4173</strong>.</Étape>
      <p style={{ fontSize: 12.5, color: T.textMuted, margin: '8px 0 0', lineHeight: 1.5 }}>Le fichier README.md du projet reprend ces étapes. En cas de souci : « npm n'est pas reconnu » = Node.js pas installé ou terminal à rouvrir ; « Port 5173 is in use » = Vite choisit un autre port, lis l'adresse affichée.</p>
    </ol>
  )
}

export default function Telechargements({ T, S }) {
  const [manifeste, setManifeste] = useState(null)
  const [erreur, setErreur] = useState('')
  const [choisi, setChoisi] = useState('')
  const [système, setSystème] = useState(devinerSystème)
  const [méthode, setMéthode] = useState('node')
  const zoneÉtapes = useRef(null)
  useEffect(() => {
    let actif = true
    fetch(`${BASE}manifeste.json`, { cache: 'no-store' })
      .then(r => { if (!r.ok) throw new Error(String(r.status)); return r.json() })
      .then(m => { if (actif) setManifeste(m) })
      .catch(() => { if (actif) setErreur('Les fichiers à télécharger sont créés lors de la publication du site (npm run build). En développement, lance d\'abord : npm run telechargements') })
    return () => { actif = false }
  }, [])
  const outils = manifeste?.outils || []
  const outil = outils.find(o => o.id === choisi) || outils[0]
  const voirÉtapes = (id, m) => { setChoisi(id); setMéthode(m); setTimeout(() => zoneÉtapes.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 30) }
  const bouton = { ...S.puce(false), minHeight: 36, fontSize: 13, display: 'inline-flex', alignItems: 'center', textDecoration: 'none' }

  return (
    <>
      <section style={{ ...S.carte, borderLeft: `4px solid ${T.accent}` }}>
        <p style={{ fontFamily: grotesk, fontWeight: 800, fontSize: 17, margin: '0 0 6px' }}>📦 Emporte chaque outil chez toi</p>
        <p style={{ fontSize: 14.5, lineHeight: 1.55, margin: '0 0 10px' }}>Chaque outil existe en deux versions :</p>
        <ul style={{ margin: '0 0 10px', paddingLeft: 20, fontSize: 14, lineHeight: 1.6 }}>
          <li><strong>Projet (.zip)</strong> : le code source complet (React + Vite), prêt à lancer avec <code>npm install</code> puis <code>npm run dev</code>. Avec ses tests, un Dockerfile et un README.</li>
          <li><strong>Fichier unique (.html)</strong> : s'ouvre d'un double-clic, sans rien installer et sans Internet.</li>
        </ul>
        {manifeste?.tout && <a href={BASE + manifeste.tout.fichier} download style={{ ...S.puce(true), minHeight: 42, display: 'inline-flex', alignItems: 'center', textDecoration: 'none' }}>⬇️ Tout télécharger ({outils.length} projets, {taille(manifeste.tout.taille)})</a>}
      </section>

      {erreur && <div style={S.carte}><p style={{ margin: 0, fontSize: 14, color: '#b07400' }}>⚠️ {erreur}</p></div>}
      {!manifeste && !erreur && <div style={S.carte}>Chargement de la liste…</div>}

      {manifeste && (
        <>
          <section ref={zoneÉtapes} style={{ ...S.carte, scrollMarginTop: 12 }} aria-label="Étapes pour lancer en local">
            <p style={{ ...S.étiquette }}>🚀 Lancer un outil en local</p>
            <label style={{ fontSize: 13, color: T.textMuted, display: 'block', marginBottom: 8 }}>Outil
              <select value={outil?.id} onChange={e => setChoisi(e.target.value)} style={{ ...S.champ, fontFamily: grotesk, marginTop: 4 }}>
                {outils.map(o => <option key={o.id} value={o.id}>{o.nom}</option>)}
              </select>
            </label>
            <div role="tablist" aria-label="Méthode" style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 8 }}>
              {MÉTHODES.map(([id, nom]) => <button key={id} role="tab" aria-selected={méthode === id} onClick={() => setMéthode(id)} style={S.puce(méthode === id)}>{nom}</button>)}
            </div>
            {méthode !== 'html' && <div role="tablist" aria-label="Système" style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 4 }}>
              {SYSTÈMES.map(([id, nom]) => <button key={id} role="tab" aria-selected={système === id} onClick={() => setSystème(id)} style={{ ...S.puce(système === id), minHeight: 32, fontSize: 12.5 }}>{nom}</button>)}
            </div>}
            <Étapes T={T} outil={outil} système={système} méthode={méthode} />
          </section>

          <p style={{ ...S.étiquette, margin: '4px 0 8px' }}>Les {outils.length} outils</p>
          {outils.map(o => (
            <section key={o.id} style={S.carte} aria-label={o.nom}>
              <div style={{ fontFamily: grotesk, fontWeight: 800, fontSize: 16 }}>{o.nom}</div>
              {o.but && <p style={{ fontSize: 13.5, color: T.textMuted, lineHeight: 1.5, margin: '4px 0 8px' }}>{o.but}</p>}
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, fontSize: 12, marginBottom: 10 }}>
                {[`📁 ${o.nbFichiers} fichiers de code`, o.tests && `🧪 tests inclus`, o.données && '💾 données incluses', `📦 ${o.dépendances.join(', ')}`].filter(Boolean).map(x => <span key={x} style={{ padding: '3px 8px', borderRadius: 999, background: T.bg, border: `1px solid ${T.border}` }}>{x}</span>)}
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                <a href={BASE + o.zip.fichier} download style={{ ...bouton, background: T.accent, color: T.accentText, borderColor: T.accent }}>⬇️ Projet .zip · {taille(o.zip.taille)}</a>
                {o.html ? <a href={BASE + o.html.fichier} download style={bouton}>⬇️ Fichier .html · {taille(o.html.taille)}</a>
                  : <span title={o.raisonSansHtml || ''} style={{ ...bouton, cursor: 'default', color: T.textMuted }}>Pas de .html : serveur nécessaire</span>}
                <button onClick={() => voirÉtapes(o.id, 'node')} style={bouton}>🚀 Étapes</button>
              </div>
            </section>
          ))}
          <p style={{ fontSize: 12, color: T.textMuted, lineHeight: 1.5 }}>Fichiers générés le {new Date(manifeste.généré).toLocaleString('fr-FR')}, à partir du même code que cette page : un outil téléchargé est identique à celui du site au moment de la publication.</p>
        </>
      )}
    </>
  )
}
