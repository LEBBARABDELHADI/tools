// Génère, pour chaque outil DevOps, un projet autonome téléchargeable :
//   dist/telechargements/<dossier>.zip   projet Vite + React (npm install, npm run dev, tests, Dockerfile, README)
//   dist/telechargements/<dossier>.html  version « fichier unique » qui s'ouvre sans rien installer (si possible)
//   dist/telechargements/outils-devops.zip  tous les projets
//   dist/telechargements/manifeste.json  liste lue par l'onglet « 📦 Télécharger »
// Usage : node outils/telechargements/generer.mjs [--sortie dossier] [--sans-html] [--seulement id1,id2]
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { dirname, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { deflateRawSync } from 'node:zlib'
import { OUTILS_TÉLÉCHARGEABLES, DONNÉES_PAR_FICHIER } from '../../src/lib/telechargementsDevops.js'
import { GUIDES } from '../../src/lib/guidesDevops.js'

const RACINE = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
const arg = (nom, défaut) => { const i = process.argv.indexOf(nom); return i > 0 ? process.argv[i + 1] : défaut }
const SORTIE = resolve(RACINE, arg('--sortie', 'dist/telechargements'))
const SANS_HTML = process.argv.includes('--sans-html')
const SEULEMENT = arg('--seulement', '')?.split(',').filter(Boolean)
const TEMP = join(RACINE, '.telechargements-tmp')
const version = p => JSON.parse(readFileSync(join(RACINE, 'node_modules', p, 'package.json'), 'utf8')).version

// ---------- graphe des imports ----------
const RE_IMPORTS = [
  /\bimport\s+(?:[\w$À-ÿ*{}\s,]+\s+from\s+)?['"]([^'"]+)['"]/g,
  /\bexport\s+(?:\*|\{[^}]*\})\s+from\s+['"]([^'"]+)['"]/g,
  /\bimport\(\s*['"]([^'"]+)['"]\s*\)/g,
  /new URL\(\s*['"](\.[^'"]+)['"]\s*,\s*import\.meta\.url\s*\)/g,
]
function résoudre(depuis, spec) {
  const base = resolve(dirname(depuis), spec.split('?')[0])
  for (const s of ['', '.js', '.jsx', '.mjs', '.json', '/index.js', '/index.jsx']) if (existsSync(base + s) && statSync(base + s).isFile()) return base + s
  throw new Error(`Import introuvable : ${spec} (dans ${relative(RACINE, depuis)})`)
}
function fermeture(départs) {
  const fichiers = new Set(), paquets = new Set(), pile = départs.map(f => join(RACINE, f))
  while (pile.length) {
    const f = pile.pop(); if (fichiers.has(f)) continue
    fichiers.add(f)
    if (!/\.(m?jsx?)$/.test(f)) continue
    const code = readFileSync(f, 'utf8').replace(/^\s*\/\/.*$/gm, '')
    for (const re of RE_IMPORTS) for (const m of code.matchAll(re)) {
      const s = m[1]
      if (s.startsWith('.')) pile.push(résoudre(f, s))
      else if (!s.startsWith('node:')) paquets.add(s.startsWith('@') ? s.split('/').slice(0, 2).join('/') : s.split('/')[0])
    }
  }
  return { fichiers: [...fichiers].map(f => relative(RACINE, f).split('\\').join('/')).sort(), paquets: [...paquets].sort() }
}
function lister(dossier) { const r = []; for (const e of readdirSync(dossier, { withFileTypes: true })) { const p = join(dossier, e.name); if (e.isDirectory()) r.push(...lister(p)); else r.push(p) } return r }

// ---------- zip (sans dépendance) ----------
const TABLE = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0 })
const crc32 = b => { let c = 0xffffffff; for (let i = 0; i < b.length; i++) c = TABLE[(c ^ b[i]) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0 }
function créerZip(entrées) { // [{ nom, données: Buffer }]
  const morceaux = [], central = []; let pos = 0
  const DATE = ((2026 - 1980) << 9) | (12 << 5) | 6, HEURE = 12 << 11
  for (const { nom, données } of entrées) {
    const n = Buffer.from(nom, 'utf8'), crc = crc32(données), comp = deflateRawSync(données, { level: 9 })
    const stocké = comp.length >= données.length, corps = stocké ? données : comp, méthode = stocké ? 0 : 8
    const loc = Buffer.alloc(30); loc.writeUInt32LE(0x04034b50, 0); loc.writeUInt16LE(20, 4); loc.writeUInt16LE(0x0800, 6); loc.writeUInt16LE(méthode, 8)
    loc.writeUInt16LE(HEURE, 10); loc.writeUInt16LE(DATE, 12); loc.writeUInt32LE(crc, 14); loc.writeUInt32LE(corps.length, 18); loc.writeUInt32LE(données.length, 22); loc.writeUInt16LE(n.length, 26)
    const cen = Buffer.alloc(46); cen.writeUInt32LE(0x02014b50, 0); cen.writeUInt16LE(0x031e, 4); cen.writeUInt16LE(20, 6); cen.writeUInt16LE(0x0800, 8); cen.writeUInt16LE(méthode, 10)
    cen.writeUInt16LE(HEURE, 12); cen.writeUInt16LE(DATE, 14); cen.writeUInt32LE(crc, 16); cen.writeUInt32LE(corps.length, 20); cen.writeUInt32LE(données.length, 24); cen.writeUInt16LE(n.length, 28)
    cen.writeUInt32LE((0o100644 << 16) >>> 0, 38); cen.writeUInt32LE(pos, 42)
    morceaux.push(loc, n, corps); central.push(cen, n); pos += 30 + n.length + corps.length
  }
  const c = Buffer.concat(central), fin = Buffer.alloc(22)
  fin.writeUInt32LE(0x06054b50, 0); fin.writeUInt16LE(entrées.length, 8); fin.writeUInt16LE(entrées.length, 10); fin.writeUInt32LE(c.length, 12); fin.writeUInt32LE(pos, 16)
  return Buffer.concat([...morceaux, c, fin])
}

// ---------- fichiers générés du projet ----------
const NOM_SANS_EMOJI = o => o.nom.replace(/^[^\p{L}\d]+/u, '').trim()
function mainJsx(o, avecRouteur, chemin) {
  return `// Point d'entrée de l'outil autonome « ${NOM_SANS_EMOJI(o)} » (extrait de la boîte à outils DevOps).
import { StrictMode, useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
${avecRouteur ? "import { HashRouter } from 'react-router-dom'\n" : ''}import { ThemeProvider, useTheme, useThemeMode, grotesk } from './lib/theme.jsx'
import { useStyles } from './components/devops/outils/styles.js'
import GuideOutil from './components/devops/GuideOutil.jsx'
import Outil from './${chemin}'
import guide from './guide.json'

function App() {
  const T = useTheme(), { mode, basculer } = useThemeMode(), S = useStyles(T)
  const [chargé, setChargé] = useState(0)
  useEffect(() => { document.body.style.background = T.bg; document.body.style.margin = '0' }, [T])
  return (
    <div style={{ minHeight: '100vh', background: T.bg, color: T.text, fontFamily: "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif" }}>
      <div style={{ maxWidth: 900, margin: '0 auto', padding: '16px 16px 48px' }}>
        <header style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: 4 }}>
          <h1 style={{ fontFamily: grotesk, fontSize: 26, margin: 0 }}>${o.nom.replace(/'/g, "\\'")}</h1>
          <button onClick={basculer} aria-label="Changer de thème" style={{ ...S.puce(false), minHeight: 40 }}>{mode === 'sombre' ? '☀️ Clair' : '🌙 Sombre'}</button>
        </header>
        <p style={{ color: T.textMuted, fontSize: 14, margin: '0 0 14px' }}>Outil autonome : tout est calculé dans ton navigateur, rien n'est envoyé.</p>
        <GuideOutil id="${o.id}" guide={guide} T={T} S={S} onCharger={() => setChargé(n => n + 1)} />
        <Outil key={chargé} T={T} S={S} exemple={chargé ? guide.valeurs : null} />
      </div>
    </div>
  )
}

createRoot(document.getElementById('root')).render(
  <StrictMode><ThemeProvider>${avecRouteur ? '<HashRouter><App /></HashRouter>' : '<App />'}</ThemeProvider></StrictMode>,
)
`
}
const indexHtml = o => `<!doctype html>
<html lang="fr">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${NOM_SANS_EMOJI(o)} · outil DevOps</title>
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="/src/main.jsx"></script>
  </body>
</html>
`
const VITE_CONFIG = `import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// base './' : le dossier dist/ fonctionne quel que soit l'endroit où il est servi.
export default defineConfig({
  plugins: [react()],
  base: './',
})
`
const DOCKERFILE = `# Construit l'outil puis le sert avec nginx sur le port 80.
FROM node:22-alpine AS construction
WORKDIR /app
COPY package.json ./
RUN npm install --no-audit --no-fund
COPY . .
RUN npm run build

FROM nginx:1.27-alpine
COPY --from=construction /app/dist /usr/share/nginx/html
EXPOSE 80
`
const DOCKERIGNORE = 'node_modules\ndist\n.git\n'
const GITIGNORE = 'node_modules\ndist\n'

function readme(o, info) {
  const g = GUIDES[o.id] || {}, d = o.dossier
  const L = [`# ${o.nom}`, '', g.but || '', '', 'Outil autonome extrait de la boîte à outils DevOps. Tout est calculé dans le navigateur : aucune donnée n\'est envoyée.', '']
  L.push('## Prérequis', '', '- **Node.js 20.19 ou plus récent** (22 conseillé) : https://nodejs.org (version LTS). Vérifie avec `node -v`.', '- Ou bien **Docker**, si tu préfères ne pas installer Node.js.', '')
  L.push('## Lancer en local (développement)', '', '1. Décompresse l\'archive, puis ouvre un terminal **dans le dossier** `' + d + '`.', '   - Windows : clic droit sur le dossier → « Ouvrir dans le Terminal ».', '   - macOS : clic droit → Services → « Nouveau terminal au dossier ».', '   - Linux : clic droit → « Ouvrir dans un terminal ».', '2. Installe les dépendances (une seule fois) :', '', '   ```bash', '   npm install', '   ```', '', '3. Démarre l\'outil :', '', '   ```bash', '   npm run dev', '   ```', '', '4. Ouvre http://localhost:5173 dans ton navigateur. Les modifications du code s\'affichent aussitôt.', '5. Pour arrêter : `Ctrl + C` dans le terminal.', '')
  if (info.tests) L.push('## Lancer les tests', '', '```bash', 'npm test', '```', '', 'Les tests utilisent le lanceur intégré à Node.js (`node --test`), sans autre outil.', '')
  L.push('## Version de production', '', '```bash', 'npm run build      # crée le dossier dist/', 'npm run preview    # sert dist/ sur http://localhost:4173', '```', '', 'Le dossier `dist/` peut être copié sur n\'importe quel serveur web statique (nginx, Apache, S3, GitHub Pages…).', '')
  L.push('## Avec Docker (sans installer Node.js)', '', '```bash', `docker build -t outil-${d} .`, `docker run --rm -p 8080:80 outil-${d}`, '```', '', 'Puis ouvre http://localhost:8080.', '')
  if (info.html) L.push('## Sans rien installer', '', `Télécharge aussi \`${d}.html\` depuis la page « 📦 Télécharger » : double-clique dessus, il s'ouvre dans le navigateur et fonctionne hors ligne.`, '')
  else if (info.données) L.push('## Remarque', '', 'Cet outil charge des données au démarrage (dossier `public/`) : il doit être servi par un serveur web (`npm run dev`, `npm run preview` ou Docker) ; ouvrir directement un fichier .html ne suffit pas.', '')
  L.push('## Problèmes fréquents', '', '- `npm` inconnu : Node.js n\'est pas installé, ou le terminal a été ouvert avant l\'installation (ferme-le et rouvre-le).', '- « Port 5173 is in use » : un autre serveur tourne déjà ; Vite propose alors un autre port, lis l\'adresse affichée.', '- Erreur de version de Node : installe la version LTS actuelle depuis nodejs.org.', '')
  L.push('## Contenu', '', '- `src/main.jsx` : point d\'entrée (thème clair / sombre, carte « Prise en main », l\'outil).', `- \`${info.composant}\` : l'outil.`, '- `src/guide.json` : l\'exemple guidé.', ...(info.données ? ['- `public/` : données chargées au démarrage.'] : []), ...(info.tests ? ['- `outils/` : tests automatiques.'] : []), '', `${info.nbFichiers} fichiers de code au total.`, '')
  return L.join('\n')
}

// ---------- version fichier unique ----------
async function fichierUnique(dossierProjet) {
  const { build } = await import('vite')
  const { default: react } = await import('@vitejs/plugin-react')
  const sortie = join(dossierProjet, 'dist-unique')
  await build({
    root: dossierProjet, configFile: false, logLevel: 'silent', base: './', plugins: [react()],
    build: { outDir: sortie, emptyOutDir: true, assetsInlineLimit: () => true, cssCodeSplit: false, modulePreload: false, rollupOptions: { output: { codeSplitting: false } } },
  })
  let html = readFileSync(join(sortie, 'index.html'), 'utf8')
  const fichiers = new Set(lister(join(sortie, 'assets')).map(f => relative(sortie, f).split('\\').join('/')))
  const utilisés = new Set()
  html = html.replace(/<link rel="stylesheet"[^>]*href="\.\/(assets\/[^"]+\.css)"[^>]*>/g, (_, f) => { utilisés.add(f); return `<style>${readFileSync(join(sortie, f), 'utf8')}</style>` })
  let js = ''
  html = html.replace(/<script type="module"[^>]*src="\.\/(assets\/[^"]+\.js)"[^>]*><\/script>/g, (_, f) => { utilisés.add(f); js = readFileSync(join(sortie, f), 'utf8'); return '' })
  if (!js) throw new Error('script principal introuvable')
  // Les autres fichiers ne doivent être que des workers (désactivés : les outils ont un repli sans worker).
  for (const f of fichiers) if (!utilisés.has(f) && !/worker/i.test(f)) throw new Error(`fichier séparé non intégrable : ${f}`)
  const sansWorker = '<script>try { Object.defineProperty(window, "Worker", { value: undefined, configurable: true }) } catch { window.Worker = undefined }</script>'
  html = html.replace('</head>', `${sansWorker}\n</head>`).replace('</body>', () => `<script type="module">${js.replace(/<\/script/gi, '<\\/script')}</script>\n</body>`)
  rmSync(sortie, { recursive: true, force: true })
  return html
}

// ---------- génération ----------
const t0 = Date.now()
rmSync(TEMP, { recursive: true, force: true }); mkdirSync(TEMP, { recursive: true }); mkdirSync(SORTIE, { recursive: true })
const COQUE = ['src/lib/theme.jsx', 'src/components/devops/outils/styles.js', 'src/components/devops/GuideOutil.jsx']
const manifeste = { généré: new Date().toISOString(), outils: [] }, tout = []
for (const o of OUTILS_TÉLÉCHARGEABLES) {
  if (SEULEMENT?.length && !SEULEMENT.includes(o.id)) continue
  const { fichiers, paquets } = fermeture([o.composant, ...COQUE, ...o.tests])
  const projet = join(TEMP, o.dossier), entrées = []
  const ajouter = (nom, contenu) => { const b = Buffer.isBuffer(contenu) ? contenu : Buffer.from(contenu, 'utf8'); entrées.push({ nom: `${o.dossier}/${nom}`, données: b }); const p = join(projet, nom); mkdirSync(dirname(p), { recursive: true }); writeFileSync(p, b) }
  for (const f of fichiers) {
    let contenu = readFileSync(join(RACINE, f))
    for (const [de, vers] of o.remplacements?.[f] || []) { const t = contenu.toString('utf8'); if (!t.includes(de)) throw new Error(`remplacement introuvable dans ${f}`); contenu = Buffer.from(t.replace(de, () => vers), 'utf8') }
    ajouter(f, contenu)
  }
  for (const [source, cible] of o.copies || []) for (const f of lister(join(RACINE, source))) ajouter(join(cible, relative(join(RACINE, source), f)).split('\\').join('/'), readFileSync(f))
  const données = [...new Set(fichiers.map(f => DONNÉES_PAR_FICHIER[f]).filter(Boolean))]
  for (const d of données) for (const f of lister(join(RACINE, d))) ajouter(relative(RACINE, f).split('\\').join('/'), readFileSync(f))
  const avecRouteur = paquets.includes('react-router-dom')
  const chemin = o.composant.replace(/^src\//, '')
  const guide = GUIDES[o.id] || { but: '', étapes: [] }
  if (JSON.stringify(JSON.parse(JSON.stringify(guide))) !== JSON.stringify(guide)) throw new Error(`guide ${o.id} non sérialisable`)
  ajouter('src/guide.json', JSON.stringify(guide, null, 2) + '\n')
  ajouter('src/main.jsx', mainJsx(o, avecRouteur, chemin))
  ajouter('index.html', indexHtml(o))
  ajouter('vite.config.js', VITE_CONFIG)
  const dépendances = Object.fromEntries(['react', 'react-dom', ...paquets.filter(p => p !== 'react' && p !== 'react-dom')].sort().map(p => [p, version(p)]))
  const pkg = { name: `outil-devops-${o.dossier}`, private: true, version: '1.0.0', type: 'module', description: (GUIDES[o.id]?.but || o.nom).slice(0, 200), engines: { node: '>=20.19' },
    scripts: { dev: 'vite', build: 'vite build', preview: 'vite preview', ...(o.tests.length ? { test: `node --test ${o.tests.join(' ')}` } : {}) },
    dependencies: dépendances, devDependencies: { '@vitejs/plugin-react': version('@vitejs/plugin-react'), vite: version('vite') } }
  ajouter('package.json', JSON.stringify(pkg, null, 2) + '\n')
  ajouter('Dockerfile', DOCKERFILE); ajouter('.dockerignore', DOCKERIGNORE); ajouter('.gitignore', GITIGNORE)
  // fichier unique
  let html = null, raisonHtml = null
  if (données.length) raisonHtml = 'données à charger au démarrage : il faut un petit serveur web'
  else if (!SANS_HTML) { try { html = await fichierUnique(projet) } catch (e) { raisonHtml = e.message } }
  const info = { tests: o.tests.length > 0, html: !!html, données: données.length > 0, composant: o.composant, nbFichiers: fichiers.length }
  ajouter('README.md', readme(o, info))
  const zip = créerZip(entrées)
  writeFileSync(join(SORTIE, `${o.dossier}.zip`), zip)
  if (html) writeFileSync(join(SORTIE, `${o.dossier}.html`), html)
  tout.push(...entrées.map(e => ({ nom: `outils-devops/${e.nom}`, données: e.données })))
  manifeste.outils.push({ id: o.id, nom: o.nom, dossier: o.dossier, but: GUIDES[o.id]?.but || '', zip: { fichier: `${o.dossier}.zip`, taille: zip.length }, html: html ? { fichier: `${o.dossier}.html`, taille: Buffer.byteLength(html) } : null, raisonSansHtml: raisonHtml,
    tests: o.tests.length ? `npm test (${o.tests.length} fichier${o.tests.length > 1 ? 's' : ''})` : null, données: données.length > 0, dépendances: Object.keys(dépendances), nbFichiers: fichiers.length })
  console.log(`✓ ${o.dossier.padEnd(18)} zip ${(zip.length / 1024).toFixed(0).padStart(5)} Ko · ${html ? `html ${(Buffer.byteLength(html) / 1024).toFixed(0)} Ko` : `pas de html (${raisonHtml || 'désactivé'})`} · ${fichiers.length} fichiers · ${Object.keys(dépendances).join(', ')}`)
}
if (!SEULEMENT?.length) {
  const z = créerZip([{ nom: 'outils-devops/LISEZMOI.md', données: Buffer.from(`# Outils DevOps\n\nUn dossier par outil. Dans chacun : \`npm install\` puis \`npm run dev\` (voir son README.md).\n\n${manifeste.outils.map(o => `- \`${o.dossier}/\` : ${o.nom}`).join('\n')}\n`, 'utf8') }, ...tout])
  writeFileSync(join(SORTIE, 'outils-devops.zip'), z)
  manifeste.tout = { fichier: 'outils-devops.zip', taille: z.length }
}
writeFileSync(join(SORTIE, 'manifeste.json'), JSON.stringify(manifeste, null, 2))
rmSync(TEMP, { recursive: true, force: true })
console.log(`Téléchargements générés dans ${relative(RACINE, SORTIE)} en ${((Date.now() - t0) / 1000).toFixed(1)} s`)
