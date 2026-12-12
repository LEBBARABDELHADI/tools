// Bac à sable Linux : un faux système (fichiers, droits, processus) et un interpréteur de commandes simplifié,
// pour s'entraîner sans risque. Tout est simulé dans le navigateur. Exercices vérifiés automatiquement.

const MOI = 'alice', MAISON = '/home/alice'
const lignesAppLog = [
  '2026-12-05 08:00:01 INFO  démarrage du service api',
  '2026-12-05 08:00:03 INFO  connexion à la base réussie',
  '2026-12-05 08:12:44 ERROR délai dépassé vers paiement.interne:443',
  '2026-12-05 08:13:02 WARN  file d\'attente pleine à 80 %',
  '2026-12-05 08:15:10 ERROR commande 4512 refusée : stock insuffisant',
  '2026-12-05 08:20:00 INFO  tâche de nettoyage terminée',
  '2026-12-05 08:31:27 ERROR connexion à la base perdue',
  '2026-12-05 08:31:30 INFO  reconnexion à la base réussie',
]
const IPS = ['203.0.113.7', '198.51.100.23', '203.0.113.7', '192.0.2.44', '203.0.113.7', '198.51.100.23', '203.0.113.7', '192.0.2.99', '198.51.100.23', '192.0.2.44', '203.0.113.7']
const accessLog = IPS.map((ip, i) => `${ip} - - [05/Dec/2026:08:${String(10 + i).padStart(2, '0')}:00 +0100] "GET /${['', 'panier', 'api/produits', 'connexion'][i % 4]} HTTP/1.1" ${[200, 200, 404, 200, 500][i % 5]} ${512 + i * 37}`)

function f(contenu, mode = 0o644, propriétaire = MOI, groupe = MOI, taille = null) { return { type: 'f', contenu, mode, propriétaire, groupe, taille } }
function d(enfants = {}, mode = 0o755, propriétaire = MOI, groupe = MOI) { return { type: 'd', mode, propriétaire, groupe, enfants } }

export function créerSystème() {
  const racine = d({
    home: d({ alice: d({
      '.bashrc': f('# ~/.bashrc\nexport PATH=$PATH:~/bin\nalias ll="ls -la"\n'),
      '.ssh': d({ id_ed25519: f('-----BEGIN OPENSSH PRIVATE KEY-----\n(clé fictive)\n-----END OPENSSH PRIVATE KEY-----\n', 0o600), 'id_ed25519.pub': f('ssh-ed25519 AAAAC3Nz... alice@lab\n') }, 0o700),
      'notes.txt': f('À faire :\n- vérifier les logs de l\'api\n- renouveler le certificat\n- sauvegarder la conf nginx\n'),
      'deploy.sh': f('#!/bin/bash\nset -e\necho "Déploiement de la version $1"\n'),
      'config.yml': f('base:\n  hote: db.interne\n  utilisateur: api\n  mot_de_passe: S3cret!\n', 0o666),
      projets: d({}),
    }) }, 0o755, 'root', 'root'),
    etc: d({
      hosts: f('127.0.0.1 localhost\n10.0.12.7 db.interne\n', 0o644, 'root', 'root'),
      nginx: d({ 'nginx.conf': f('user www-data;\nworker_processes auto;\nevents { worker_connections 1024; }\nhttp { include /etc/nginx/conf.d/*.conf; }\n', 0o644, 'root', 'root'), 'conf.d': d({ 'site.conf': f('server {\n  listen 80;\n  server_name boutique.exemple.fr;\n  location / { proxy_pass http://127.0.0.1:8080; }\n}\n', 0o644, 'root', 'root'), 'gzip.conf': f('gzip on;\n', 0o644, 'root', 'root') }, 0o755, 'root', 'root'), 'mime.types': f('types { text/html html; }\n', 0o644, 'root', 'root') }, 0o755, 'root', 'root'),
      ssh: d({ sshd_config: f('Port 22\nPermitRootLogin no\nPasswordAuthentication no\n', 0o644, 'root', 'root') }, 0o755, 'root', 'root'),
      'resolv.conf': f('nameserver 10.0.0.2\n', 0o644, 'root', 'root'),
    }, 0o755, 'root', 'root'),
    var: d({ log: d({
      'app.log': f(lignesAppLog.join('\n') + '\n', 0o644, MOI, MOI),
      nginx: d({ 'access.log': f(accessLog.join('\n') + '\n', 0o644, 'www-data', 'adm'), 'error.log': f('2026/12/05 08:31:27 [error] upstream timed out\n', 0o644, 'www-data', 'adm') }, 0o755, 'root', 'root'),
      ancien: d({ 'app-2026-11.log': f('(archive de novembre)\n', 0o644, MOI, MOI, 5 * 1024 * 1024), 'app-2026-10.log': f('(archive d\'octobre)\n', 0o644, MOI, MOI, 300 * 1024) }, 0o755, MOI, MOI),
    }, 0o755, 'root', 'root') }, 0o755, 'root', 'root'),
    tmp: d({ 'export-1.tmp': f('x\n'), 'export-2.tmp': f('y\n'), 'cache.tmp': f('z\n'), 'rapport.pdf': f('%PDF fictif\n'), 'session.lock': f('2001\n') }, 0o777, 'root', 'root'),
    opt: d({ app: d({ 'app.jar': f('(binaire)\n', 0o644, MOI, MOI, 48 * 1024 * 1024), 'start.sh': f('#!/bin/bash\njava -jar app.jar\n', 0o755) }) }, 0o755, 'root', 'root'),
  }, 0o755, 'root', 'root')
  const processus = [
    { pid: 1, user: 'root', cpu: 0.0, mem: 0.1, cmd: '/sbin/init' },
    { pid: 501, user: 'root', cpu: 0.0, mem: 0.2, cmd: '/usr/sbin/sshd -D' },
    { pid: 812, user: 'root', cpu: 0.1, mem: 0.3, cmd: 'nginx: master process /usr/sbin/nginx' },
    { pid: 813, user: 'www-data', cpu: 0.4, mem: 0.5, cmd: 'nginx: worker process' },
    { pid: 1550, user: MOI, cpu: 97.3, mem: 41.8, cmd: 'java -jar /opt/app/app.jar' },
    { pid: 1777, user: MOI, cpu: 0.0, mem: 0.1, cmd: '/bin/bash /home/alice/backup.sh' },
    { pid: 2001, user: MOI, cpu: 0.0, mem: 0.1, cmd: '-bash' },
  ]
  return { racine, cwd: MAISON, processus, historique: [], dernière: { commande: '', sortie: '', code: 0 } }
}

// ---------- chemins ----------
export function normaliser(chemin, cwd) {
  let p = String(chemin)
  if (p === '~' || p.startsWith('~/')) p = MAISON + p.slice(1)
  if (!p.startsWith('/')) p = (cwd === '/' ? '' : cwd) + '/' + p
  const out = []
  for (const s of p.split('/')) { if (!s || s === '.') continue; if (s === '..') out.pop(); else out.push(s) }
  return '/' + out.join('/')
}
const parent = p => (p === '/' ? '/' : p.slice(0, p.lastIndexOf('/')) || '/')
const base = p => p.slice(p.lastIndexOf('/') + 1)
export function trouver(S, chemin) { let n = S.racine; if (chemin === '/') return n; for (const s of chemin.slice(1).split('/')) { if (!n || n.type !== 'd') return null; n = n.enfants[s] } return n || null }
const taille = n => (n.type === 'd' ? 4096 : n.taille ?? new TextEncoder().encode(n.contenu).length)
const droitsTexte = n => (n.type === 'd' ? 'd' : '-') + [6, 3, 0].map(s => ((n.mode >> s) & 4 ? 'r' : '-') + ((n.mode >> s) & 2 ? 'w' : '-') + ((n.mode >> s) & 1 ? 'x' : '-')).join('')
function peut(S, n, droit, root) { if (root) return true; const sh = n.propriétaire === MOI ? 6 : n.groupe === MOI ? 3 : 0; return !!((n.mode >> sh) & { r: 4, w: 2, x: 1 }[droit]) }
const lisible = o => (o >= 1024 * 1024 ? `${(o / 1048576).toFixed(1).replace(/\.0$/, '')}M` : o >= 1024 ? `${(o / 1024).toFixed(1).replace(/\.0$/, '')}K` : String(o))
function glob(motif) { return new RegExp('^' + motif.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\?/g, '.') + '$') }
function parcourir(S, chemin, fn) { const n = trouver(S, chemin); if (!n) return; fn(chemin, n); if (n.type === 'd') for (const k of Object.keys(n.enfants).sort()) parcourir(S, chemin === '/' ? '/' + k : chemin + '/' + k, fn) }

// ---------- découpe de la ligne ----------
function mots(ligne) {
  const out = []; let cur = '', q = null, a = false
  for (let i = 0; i < ligne.length; i++) {
    const c = ligne[i]
    if (q) { if (c === q) q = null; else cur += c; continue }
    if (c === '"' || c === '\'') { q = c; a = true; continue }
    if (c === '\\' && i + 1 < ligne.length) { cur += ligne[++i]; a = true; continue }
    if (/\s/.test(c)) { if (cur || a) out.push({ v: cur, cité: a }); cur = ''; a = false; continue }
    if ((c === '|' || c === ';' || c === '>' || c === '&') && !q) {
      if (cur || a) out.push({ v: cur, cité: a }); cur = ''; a = false
      if (c === '>' && ligne[i + 1] === '>') { out.push({ op: '>>' }); i++ } else if (c === '&' && ligne[i + 1] === '&') { out.push({ op: '&&' }); i++ } else if (c === '|' && ligne[i + 1] === '|') { out.push({ op: '||' }); i++ } else out.push({ op: c })
      continue
    }
    if (c === '#' && !cur) break
    cur += c
  }
  if (q) throw new Error('guillemet non fermé')
  if (cur || a) out.push({ v: cur, cité: a })
  return out
}
function développer(S, m) {
  if (m.cité || !/[*?]/.test(m.v)) return [m.v.replace(/^~(?=\/|$)/, MAISON)]
  const abs = normaliser(m.v, S.cwd), dossier = parent(abs), motif = glob(base(abs)), n = trouver(S, dossier)
  if (!n || n.type !== 'd') return [m.v]
  const r = Object.keys(n.enfants).filter(k => motif.test(k) && !k.startsWith('.')).sort().map(k => (m.v.startsWith('/') ? (dossier === '/' ? '' : dossier) + '/' + k : m.v.includes('/') ? m.v.slice(0, m.v.lastIndexOf('/') + 1) + k : k))
  return r.length ? r : [m.v]
}

// ---------- commandes ----------
const AIDE = `Commandes disponibles : pwd cd ls cat echo mkdir touch rm rmdir cp mv chmod chown grep find head tail wc sort uniq cut ps kill pgrep whoami id df du date history clear help
Tubes et redirections : cmd1 | cmd2, cmd > fichier, cmd >> fichier, cmd1 && cmd2, cmd1 ; cmd2. sudo devant une commande l'exécute en root.`

function options(args, avecValeur = []) {
  const o = {}, reste = []
  for (let i = 0; i < args.length; i++) {
    const a = args[i]
    if (/^-\d+$/.test(a)) { o.n = a.slice(1); continue }
    if (a.startsWith('--') && a.length > 2) { const [k, v] = a.slice(2).split('='); o[k] = v ?? true; continue }
    if (a.startsWith('-') && a.length > 1) {
      for (let j = 1; j < a.length; j++) { const c = a[j]; if (avecValeur.includes(c)) { o[c] = a.slice(j + 1) || args[++i]; break } o[c] = true }
      continue
    }
    reste.push(a)
  }
  return { o, reste }
}

function exécuter1(S, nom, args, entrée, root) {
  const err = t => ({ sortie: '', erreur: `${nom}: ${t}`, code: 1 })
  const lire = c => { const p = normaliser(c, S.cwd), n = trouver(S, p); if (!n) throw new Error(`${c}: Aucun fichier ou dossier de ce type`); if (n.type === 'd') throw new Error(`${c}: est un dossier`); if (!peut(S, n, 'r', root)) throw new Error(`${c}: Permission refusée`); return n.contenu }
  const texteEntrée = (fichiers) => (fichiers.length ? fichiers.map(lire).join('') : entrée ?? '')
  const lignes = t => t.replace(/\n$/, '').split('\n').filter((l, i, a) => !(a.length === 1 && l === ''))
  try {
    switch (nom) {
      case 'pwd': return { sortie: S.cwd + '\n' }
      case 'cd': { const c = normaliser(args[0] ?? '~', S.cwd), n = trouver(S, c); if (!n) return err(`${args[0]}: Aucun fichier ou dossier de ce type`); if (n.type !== 'd') return err(`${args[0]}: N'est pas un dossier`); if (!peut(S, n, 'x', root)) return err(`${args[0]}: Permission refusée`); S.cwd = c; return { sortie: '' } }
      case 'ls': {
        const { o, reste } = options(args), cibles = reste.length ? reste : ['.']; let out = ''
        for (const c of cibles) {
          const p = normaliser(c, S.cwd), n = trouver(S, p); if (!n) { out += `ls: impossible d'accéder à '${c}': Aucun fichier ou dossier de ce type\n`; continue }
          const entrées = n.type === 'd' ? [...(o.a ? [['.', n], ['..', trouver(S, parent(p))]] : []), ...Object.keys(n.enfants).sort().filter(k => o.a || o.A || !k.startsWith('.')).map(k => [k, n.enfants[k]])] : [[c, n]]
          if (n.type === 'd' && !peut(S, n, 'r', root)) { out += `ls: impossible d'ouvrir le répertoire '${c}': Permission refusée\n`; continue }
          if (cibles.length > 1 && n.type === 'd') out += `${c}:\n`
          if (o.l) { if (n.type === 'd') out += `total ${entrées.length * 4}\n`; out += entrées.map(([k, x]) => `${droitsTexte(x)} 1 ${x.propriétaire.padEnd(8)} ${x.groupe.padEnd(8)} ${(o.h ? lisible(taille(x)) : String(taille(x))).padStart(8)} déc.  5 08:00 ${k}${x.type === 'd' && !o.h ? '' : ''}`).join('\n') + (entrées.length ? '\n' : '') }
          else out += entrées.map(([k]) => k).join(o['1'] ? '\n' : '  ') + (entrées.length ? '\n' : '')
        }
        return { sortie: out }
      }
      case 'cat': return { sortie: texteEntrée(args.filter(a => !a.startsWith('-'))) }
      case 'echo': { const { o, reste } = options(args); return { sortie: reste.join(' ') + (o.n ? '' : '\n') } }
      case 'mkdir': {
        const { o, reste } = options(args); if (!reste.length) return err('opérande manquant')
        for (const c of reste) {
          const p = normaliser(c, S.cwd)
          if (trouver(S, p)) { if (!o.p) return err(`impossible de créer le répertoire « ${c} »: Le fichier existe`); continue }
          if (!trouver(S, parent(p))) { if (!o.p) return err(`impossible de créer le répertoire « ${c} »: Aucun fichier ou dossier de ce type (ajoute -p)`); let cur = ''; for (const s of p.slice(1).split('/')) { cur += '/' + s; if (!trouver(S, cur)) { const par = trouver(S, parent(cur)); if (!peut(S, par, 'w', root)) return err(`impossible de créer « ${cur} »: Permission refusée`); par.enfants[s] = d({}, 0o755, root ? 'root' : MOI, root ? 'root' : MOI) } } continue }
          const par = trouver(S, parent(p)); if (!peut(S, par, 'w', root)) return err(`impossible de créer le répertoire « ${c} »: Permission refusée`)
          par.enfants[base(p)] = d({}, 0o755, root ? 'root' : MOI, root ? 'root' : MOI)
        }
        return { sortie: '' }
      }
      case 'touch': for (const c of args.filter(a => !a.startsWith('-'))) { const p = normaliser(c, S.cwd); if (trouver(S, p)) continue; const par = trouver(S, parent(p)); if (!par) return err(`impossible de faire un touch « ${c} »: Aucun fichier ou dossier de ce type`); if (!peut(S, par, 'w', root)) return err(`impossible de faire un touch « ${c} »: Permission refusée`); par.enfants[base(p)] = f('', 0o644, root ? 'root' : MOI, root ? 'root' : MOI) } return { sortie: '' }
      case 'rm': case 'rmdir': {
        const { o, reste } = options(args); if (!reste.length) return err('opérande manquant')
        for (const c of reste) {
          const p = normaliser(c, S.cwd), n = trouver(S, p)
          if (!n) { if (o.f) continue; return err(`impossible de supprimer '${c}': Aucun fichier ou dossier de ce type`) }
          if (p === '/' || p === MAISON && !root) return err(`refus de supprimer '${c}'`)
          if (n.type === 'd' && nom === 'rm' && !o.r && !o.R) return err(`impossible de supprimer '${c}': est un dossier (utilise -r)`)
          if (nom === 'rmdir' && Object.keys(n.enfants || {}).length) return err(`impossible de supprimer '${c}': Le dossier n'est pas vide`)
          const par = trouver(S, parent(p)); if (!peut(S, par, 'w', root)) return err(`impossible de supprimer '${c}': Permission refusée`)
          delete par.enfants[base(p)]
        }
        return { sortie: '' }
      }
      case 'cp': case 'mv': {
        const { o, reste } = options(args); if (reste.length < 2) return err('opérande manquant')
        const dest = reste.pop(), pd = normaliser(dest, S.cwd), nd = trouver(S, pd)
        if (reste.length > 1 && (!nd || nd.type !== 'd')) return err(`la cible '${dest}' n'est pas un dossier`)
        for (const c of reste) {
          const ps = normaliser(c, S.cwd), ns = trouver(S, ps); if (!ns) return err(`impossible d'évaluer '${c}': Aucun fichier ou dossier de ce type`)
          if (ns.type === 'd' && nom === 'cp' && !o.r && !o.R && !o.a) return err(`-r non spécifié ; omission du répertoire '${c}'`)
          if (ns.type === 'f' && !peut(S, ns, 'r', root)) return err(`impossible d'ouvrir '${c}' en lecture: Permission refusée`)
          const cible = nd && nd.type === 'd' ? (pd === '/' ? '' : pd) + '/' + base(ps) : pd, par = trouver(S, parent(cible))
          if (!par) return err(`impossible de créer '${dest}': Aucun fichier ou dossier de ce type (crée d'abord le dossier)`)
          if (!peut(S, par, 'w', root)) return err(`impossible de créer '${cible}': Permission refusée`)
          par.enfants[base(cible)] = nom === 'cp' ? { ...structuredClone(ns), propriétaire: root ? 'root' : MOI, groupe: root ? 'root' : MOI } : ns
          if (nom === 'mv') delete trouver(S, parent(ps)).enfants[base(ps)]
        }
        return { sortie: '' }
      }
      case 'chmod': {
        const o = { R: args.includes('-R') }, [mode, ...cibles] = args.filter(a => a !== '-R')
        if (!mode || !cibles.length) return err('opérande manquant (ex. chmod 640 fichier, chmod u+x fichier)')
        for (const c of cibles) {
          const p = normaliser(c, S.cwd), n = trouver(S, p); if (!n) return err(`impossible d'accéder à '${c}': Aucun fichier ou dossier de ce type`)
          if (!root && n.propriétaire !== MOI) return err(`modification des droits de '${c}': Opération non permise`)
          const appliquer = x => {
            if (/^[0-7]{3,4}$/.test(mode)) x.mode = parseInt(mode, 8) & 0o777
            else for (const part of mode.split(',')) {
              const m = /^([ugoa]*)([-+=])([rwx]*)$/.exec(part); if (!m) throw new Error(`mode invalide : « ${mode} »`)
              const qui = (m[1] || 'a').replace('a', 'ugo'), bits = [...m[3]].reduce((s, c) => s | { r: 4, w: 2, x: 1 }[c], 0)
              for (const q of new Set(qui)) { const sh = { u: 6, g: 3, o: 0 }[q], b = bits << sh; if (m[2] === '+') x.mode |= b; else if (m[2] === '-') x.mode &= ~b; else x.mode = (x.mode & ~(7 << sh)) | b }
            }
          }
          if (o.R) parcourir(S, p, (_, x) => appliquer(x)); else appliquer(n)
        }
        return { sortie: '' }
      }
      case 'chown': { if (!root) return err('Opération non permise (il faut sudo)'); const { reste } = options(args); const [qui, ...cibles] = reste; const [u, g] = qui.split(':'); for (const c of cibles) { const n = trouver(S, normaliser(c, S.cwd)); if (!n) return err(`'${c}' introuvable`); if (u) n.propriétaire = u; if (g) n.groupe = g } return { sortie: '' } }
      case 'grep': {
        const { o, reste } = options(args, ['e', 'm']); const motif = o.e ?? reste.shift(); if (motif === undefined) return err('motif manquant')
        let re; try { re = new RegExp(o.w ? `\\b(?:${motif})\\b` : motif, o.i ? 'i' : '') } catch { return err(`motif invalide : ${motif}`) }
        const sources = []
        if (!reste.length) sources.push({ nom: null, t: entrée ?? '' })
        for (const c of reste) { const p = normaliser(c, S.cwd), n = trouver(S, p); if (!n) { return err(`${c}: Aucun fichier ou dossier de ce type`) } if (n.type === 'd') { if (!o.r && !o.R) return err(`${c}: est un dossier (ajoute -r)`); parcourir(S, p, (q, x) => { if (x.type === 'f' && peut(S, x, 'r', root)) sources.push({ nom: c.endsWith('/') ? c + q.slice(p.length + 1) : q.startsWith(S.cwd + '/') && !c.startsWith('/') ? q.slice(S.cwd.length + 1) : q, t: x.contenu }) }) } else sources.push({ nom: c, t: lire(c) }) }
        let out = '', trouvé = false; const plusieurs = sources.length > 1 || o.r
        for (const s of sources) {
          const ls = lignes(s.t).map((l, i) => [l, i + 1]).filter(([l]) => re.test(l) !== !!o.v); if (ls.length) trouvé = true
          if (o.l) { if (ls.length) out += s.nom + '\n'; continue }
          if (o.c) { out += (plusieurs ? s.nom + ':' : '') + ls.length + '\n'; continue }
          out += ls.map(([l, n]) => (plusieurs ? s.nom + ':' : '') + (o.n ? n + ':' : '') + l).join('\n') + (ls.length ? '\n' : '')
        }
        return { sortie: out, code: trouvé ? 0 : 1 }
      }
      case 'find': {
        const chemins = []; let i = 0; while (i < args.length && !args[i].startsWith('-')) chemins.push(args[i++])
        if (!chemins.length) chemins.push('.')
        const crit = []; let supprimer = false
        for (; i < args.length; i++) {
          const a = args[i], v = args[i + 1]
          if (a === '-name' || a === '-iname') { const re = new RegExp(glob(v).source, a === '-iname' ? 'i' : ''); crit.push((p) => re.test(base(p) || '/')); i++ }
          else if (a === '-type') { crit.push((p, n) => (v === 'd' ? n.type === 'd' : n.type === 'f')); i++ }
          else if (a === '-size') { const m = /^([+-]?)(\d+)([ckMG]?)$/.exec(v || ''); if (!m) return err(`taille invalide : ${v}`); const u = { c: 1, k: 1024, M: 1048576, G: 1073741824, '': 512 }[m[3]], lim = +m[2] * u; crit.push((p, n) => n.type === 'f' && (m[1] === '+' ? taille(n) > lim : m[1] === '-' ? taille(n) < lim : Math.ceil(taille(n) / u) === +m[2])); i++ }
          else if (a === '-perm') { const m = parseInt(v, 8); crit.push((p, n) => (n.mode & 0o777) === m); i++ }
          else if (a === '-user') { crit.push((p, n) => n.propriétaire === v); i++ }
          else if (a === '-maxdepth') { const max = +v; crit.max = max; i++ }
          else if (a === '-delete') supprimer = true
          else return err(`option inconnue ou non simulée : ${a}`)
        }
        let out = ''; const àSuppr = []
        for (const c of chemins) {
          const p = normaliser(c, S.cwd); if (!trouver(S, p)) return err(`'${c}': Aucun fichier ou dossier de ce type`)
          parcourir(S, p, (q, n) => {
            const prof = q === p ? 0 : q.slice(p.length).split('/').length - 1; if (crit.max !== undefined && prof > crit.max) return
            if (!crit.every(fn => fn(q, n))) return
            const aff = c.startsWith('/') ? q : (c === '.' ? '.' : c.replace(/\/$/, '')) + q.slice(p.length)
            if (supprimer) àSuppr.push(q); else out += aff + '\n'
          })
        }
        for (const q of àSuppr) { const par = trouver(S, parent(q)); if (par && peut(S, par, 'w', root)) delete par.enfants[base(q)] }
        return { sortie: out }
      }
      case 'head': case 'tail': { const { o, reste } = options(args, ['n']); const n = +(o.n ?? 10); const ls = lignes(texteEntrée(reste)); const r = nom === 'head' ? ls.slice(0, n) : ls.slice(-n); return { sortie: r.length ? r.join('\n') + '\n' : '' } }
      case 'wc': { const { o, reste } = options(args); const t = texteEntrée(reste), l = (t.match(/\n/g) || []).length, w = t.split(/\s+/).filter(Boolean).length, c = new TextEncoder().encode(t).length; const vals = o.l || o.w || o.c ? [o.l && l, o.w && w, o.c && c].filter(x => x !== false && x !== undefined) : [l, w, c]; return { sortie: vals.join(' ') + (reste.length ? ' ' + reste[0] : '') + '\n' } }
      case 'sort': {
        const { o, reste } = options(args, ['k', 't']); let ls = lignes(texteEntrée(reste))
        const clé = l => { if (!o.k) return l; const champs = o.t ? l.split(o.t) : l.trim().split(/\s+/); return champs[+o.k - 1] ?? '' }
        ls.sort((a, b) => (o.n ? (parseFloat(clé(a)) || 0) - (parseFloat(clé(b)) || 0) : clé(a).localeCompare(clé(b))))
        if (o.r) ls.reverse(); if (o.u) ls = [...new Set(ls)]
        return { sortie: ls.length ? ls.join('\n') + '\n' : '' }
      }
      case 'uniq': { const { o, reste } = options(args); const ls = lignes(texteEntrée(reste)), out = []; for (const l of ls) { const der = out[out.length - 1]; if (der && der.l === l) der.n++; else out.push({ l, n: 1 }) } return { sortie: out.map(x => (o.c ? `${String(x.n).padStart(7)} ${x.l}` : x.l)).join('\n') + (out.length ? '\n' : '') } }
      case 'cut': { const { o, reste } = options(args, ['d', 'f', 'c']); const sep = o.d ?? '\t'; const champs = String(o.f || '1').split(',').flatMap(x => { const [a, b] = x.split('-').map(Number); return b ? Array.from({ length: b - a + 1 }, (_, i) => a + i) : [a] }); return { sortie: lignes(texteEntrée(reste)).map(l => { const p = l.split(sep); return champs.map(c => p[c - 1]).filter(x => x !== undefined).join(sep) }).join('\n') + '\n' } }
      case 'ps': return { sortie: 'USER         PID %CPU %MEM COMMAND\n' + S.processus.map(p => `${p.user.padEnd(10)} ${String(p.pid).padStart(5)} ${p.cpu.toFixed(1).padStart(4)} ${p.mem.toFixed(1).padStart(4)} ${p.cmd}`).join('\n') + '\n' }
      case 'pgrep': { const { o, reste } = options(args); const re = new RegExp(reste[0] || '.'); return { sortie: S.processus.filter(p => re.test(o.f ? p.cmd : p.cmd.split(/[\s/:]+/).filter(Boolean).find(x => !x.startsWith('-')) || p.cmd)).map(p => p.pid + '\n').join('') } }
      case 'kill': {
        const pids = args.filter(a => /^\d+$/.test(a)).map(Number); if (!pids.length) return err('usage : kill [-9] PID')
        for (const pid of pids) { const p = S.processus.find(x => x.pid === pid); if (!p) return err(`(${pid}) - Aucun processus de ce type`); if (p.user !== MOI && !root) return err(`(${pid}) - Opération non permise (processus de ${p.user} : il faut sudo)`); if (pid === 1) return err('(1) - refusé'); S.processus = S.processus.filter(x => x.pid !== pid) }
        return { sortie: '' }
      }
      case 'whoami': return { sortie: (root ? 'root' : MOI) + '\n' }
      case 'id': return { sortie: root ? 'uid=0(root) gid=0(root) groupes=0(root)\n' : 'uid=1000(alice) gid=1000(alice) groupes=1000(alice),27(sudo),998(docker)\n' }
      case 'date': return { sortie: 'sam. 05 déc. 2026 09:41:00 CET\n' }
      case 'df': return { sortie: 'Sys. de fichiers Taille Utilisé Dispo Uti% Monté sur\n/dev/sda1           40G     31G  7,1G  82% /\ntmpfs              2,0G       0  2,0G   0% /tmp\n' }
      case 'du': { const { reste } = options(args); const out = (reste.length ? reste : ['.']).map(c => { let t = 0; parcourir(S, normaliser(c, S.cwd), (_, n) => { if (n.type === 'f') t += taille(n) }); return `${lisible(t)}\t${c}` }); return { sortie: out.join('\n') + '\n' } }
      case 'history': return { sortie: S.historique.map((h, i) => `${String(i + 1).padStart(5)}  ${h}`).join('\n') + '\n' }
      case 'help': case 'man': return { sortie: AIDE + '\n' }
      case 'clear': return { sortie: '', effacer: true }
      default: return { sortie: '', erreur: `${nom}: commande introuvable (tape help pour la liste)`, code: 127 }
    }
  } catch (e) { return err(e.message) }
}

// exécute une ligne complète ; renvoie { sortie, erreur, effacer }
export function exécuter(S, ligne) {
  const l = ligne.trim(); if (!l) return { sortie: '' }
  S.historique.push(l)
  let ms; try { ms = mots(l) } catch (e) { return { sortie: '', erreur: `bash: ${e.message}` } }
  // séquences séparées par ; && ||
  const séquences = []; let cur = [], lien = null
  for (const m of ms) { if (m.op === ';' || m.op === '&&' || m.op === '||') { séquences.push({ jetons: cur, lien }); cur = []; lien = m.op } else cur.push(m) }
  séquences.push({ jetons: cur, lien })
  let sortie = '', erreur = '', code = 0, effacer = false
  for (const s of séquences) {
    if (s.lien === '&&' && code !== 0) continue
    if (s.lien === '||' && code === 0) continue
    if (!s.jetons.length) continue
    // tubes
    const étapes = [[]]; for (const m of s.jetons) { if (m.op === '|') étapes.push([]); else étapes[étapes.length - 1].push(m) }
    let entrée = null, out = '', redirection = null
    for (let i = 0; i < étapes.length; i++) {
      let toks = étapes[i], root = false
      const k = toks.findIndex(m => m.op === '>' || m.op === '>>')
      if (k >= 0) { if (!toks[k + 1]) { erreur += 'bash: erreur de syntaxe près de la redirection\n'; code = 2; break } redirection = { ajout: toks[k].op === '>>', cible: toks[k + 1].v }; toks = toks.slice(0, k) }
      if (toks.some(m => m.op === '&')) { erreur += 'bash: l\'arrière-plan (&) n\'est pas simulé\n'; code = 1; break }
      let args = toks.flatMap(m => développer(S, m))
      if (args[0] === 'sudo') { root = true; args = args.slice(1) }
      if (!args.length) continue
      const r = exécuter1(S, args[0], args.slice(1), entrée, root)
      if (r.effacer) effacer = true
      if (r.erreur) erreur += r.erreur + '\n'
      code = r.code ?? (r.erreur ? 1 : 0); entrée = r.sortie; out = r.sortie
    }
    if (redirection) {
      const p = normaliser(redirection.cible, S.cwd), n = trouver(S, p), par = trouver(S, parent(p))
      if (!par) { erreur += `bash: ${redirection.cible}: Aucun fichier ou dossier de ce type\n`; code = 1 }
      else if (n && n.type === 'd') { erreur += `bash: ${redirection.cible}: est un dossier\n`; code = 1 }
      else if (n ? !peut(S, n, 'w', false) : !peut(S, par, 'w', false)) { erreur += `bash: ${redirection.cible}: Permission refusée\n`; code = 1 }
      else if (n) n.contenu = redirection.ajout ? n.contenu + out : out
      else par.enfants[base(p)] = f(out)
      out = ''
    }
    sortie += out
  }
  S.dernière = { commande: l, sortie, code }
  return { sortie, erreur: erreur.replace(/\n$/, ''), effacer }
}

// complétion : renvoie la ligne complétée (Tab)
export function compléter(S, ligne) {
  const m = /(\S*)$/.exec(ligne), mot = m[1]; if (!mot && !ligne) return ligne
  const avant = ligne.slice(0, ligne.length - mot.length)
  if (!avant.trim()) { const cmds = ['pwd', 'cd', 'ls', 'cat', 'echo', 'mkdir', 'touch', 'rm', 'rmdir', 'cp', 'mv', 'chmod', 'chown', 'grep', 'find', 'head', 'tail', 'wc', 'sort', 'uniq', 'cut', 'ps', 'kill', 'pgrep', 'whoami', 'id', 'df', 'du', 'date', 'history', 'clear', 'help', 'sudo'].filter(c => c.startsWith(mot)); return cmds.length === 1 ? avant + cmds[0] + ' ' : ligne }
  const abs = normaliser(mot.endsWith('/') ? mot + 'x' : mot || 'x', S.cwd), dossier = mot.endsWith('/') ? abs.slice(0, -2) || '/' : parent(abs), préfixe = mot.endsWith('/') ? '' : base(mot), n = trouver(S, dossier)
  if (!n || n.type !== 'd') return ligne
  const c = Object.keys(n.enfants).filter(k => k.startsWith(préfixe) && (préfixe.startsWith('.') || !k.startsWith('.')))
  if (c.length !== 1) return ligne
  const nœud = n.enfants[c[0]]
  return avant + mot.slice(0, mot.length - préfixe.length) + c[0] + (nœud.type === 'd' ? '/' : ' ')
}
export const invite = S => `alice@lab:${S.cwd === MAISON ? '~' : S.cwd.startsWith(MAISON + '/') ? '~' + S.cwd.slice(MAISON.length) : S.cwd}$`

// ---------- exercices ----------
const ligneS = s => s.trim().split('\n').map(x => x.trim()).filter(Boolean)
const ERREURS = lignesAppLog.filter(l => l.includes('ERROR'))
export const EXERCICES = [
  { id: 'pwd', thème: 'Se repérer', titre: 'Où suis-je ?', consigne: 'Affiche le chemin complet du dossier dans lequel tu te trouves.', indice: 'La commande s\'appelle « print working directory ».', solution: 'pwd', explication: 'pwd affiche le dossier courant. Ici /home/alice, ton dossier personnel, aussi noté ~.', ok: S => S.dernière.commande.startsWith('pwd') && S.dernière.sortie.trim() === S.cwd },
  { id: 'caches', thème: 'Se repérer', titre: 'Les fichiers cachés', consigne: 'Liste le contenu de ton dossier personnel, y compris les fichiers cachés (ceux qui commencent par un point).', indice: 'ls a une option pour « all ».', solution: 'ls -la ~', explication: '-a montre les fichiers cachés (.bashrc, .ssh) et -l ajoute les droits, le propriétaire et la taille.', ok: S => /^ls\b/.test(S.dernière.commande) && S.dernière.sortie.includes('.bashrc') },
  { id: 'arbo', thème: 'Fichiers', titre: 'Créer une arborescence', consigne: 'Crée en une seule commande les dossiers ~/projets/api/src (les dossiers intermédiaires n\'existent pas encore).', indice: 'mkdir a une option pour créer aussi les parents.', solution: 'mkdir -p ~/projets/api/src', explication: '-p (parents) crée tous les dossiers manquants du chemin, sans erreur s\'ils existent déjà.', ok: S => trouver(S, '/home/alice/projets/api/src')?.type === 'd' },
  { id: 'exec', thème: 'Droits', titre: 'Rendre un script exécutable', consigne: 'Le script ~/deploy.sh ne peut pas être lancé. Rends-le exécutable pour toi (son propriétaire).', indice: 'chmod accepte une forme symbolique : u (user) + x (exécution).', solution: 'chmod u+x ~/deploy.sh', explication: 'u+x ajoute le droit d\'exécution au propriétaire. Vérifie avec ls -l : -rwxr--r--. Ensuite ./deploy.sh peut être lancé.', ok: S => !!(trouver(S, '/home/alice/deploy.sh')?.mode & 0o100) },
  { id: 'secret', thème: 'Droits', titre: 'Protéger un fichier sensible', consigne: '~/config.yml contient un mot de passe mais tout le monde peut le lire et l\'écrire (666). Donne-lui les droits lecture et écriture pour toi seule, rien pour les autres.', indice: 'En chiffres : lecture 4 + écriture 2 = 6 pour toi, 0 pour le groupe et les autres.', solution: 'chmod 600 ~/config.yml', explication: '600 = rw------- : seule la propriétaire lit et écrit. C\'est le réglage attendu pour une clé SSH ou un fichier de secrets.', ok: S => (trouver(S, '/home/alice/config.yml')?.mode & 0o777) === 0o600 },
  { id: 'grep', thème: 'Chercher', titre: 'Trouver les erreurs dans un log', consigne: 'Affiche seulement les lignes contenant ERROR dans /var/log/app.log.', indice: 'grep MOTIF fichier.', solution: 'grep ERROR /var/log/app.log', explication: 'grep affiche les lignes qui contiennent le motif. Ajoute -n pour les numéros de ligne, -i pour ignorer la casse.', ok: S => /^grep\b/.test(S.dernière.commande) && ligneS(S.dernière.sortie).map(l => l.replace(/^\d+:/, '')).join('\n') === ERREURS.join('\n') },
  { id: 'compter', thème: 'Chercher', titre: 'Compter les erreurs', consigne: 'Affiche uniquement le nombre de lignes ERROR de /var/log/app.log (un seul nombre).', indice: 'grep a une option « count », ou enchaîne grep avec wc -l.', solution: 'grep -c ERROR /var/log/app.log', explication: 'grep -c compte les lignes trouvées. Équivalent : grep ERROR /var/log/app.log | wc -l.', ok: S => S.dernière.sortie.trim() === String(ERREURS.length) },
  { id: 'find', thème: 'Chercher', titre: 'Trouver des fichiers de configuration', consigne: 'Liste tous les fichiers dont le nom finit par .conf sous /etc (sous-dossiers compris).', indice: 'find DOSSIER -name "motif". Mets le motif entre guillemets.', solution: 'find /etc -name "*.conf"', explication: 'find parcourt toute l\'arborescence. Les guillemets empêchent le shell de remplacer *.conf avant que find le reçoive.', ok: S => { const s = ligneS(S.dernière.sortie).sort(); return s.join() === ['/etc/nginx/conf.d/gzip.conf', '/etc/nginx/conf.d/site.conf', '/etc/nginx/nginx.conf', '/etc/resolv.conf'].join() } },
  { id: 'gros', thème: 'Chercher', titre: 'Les gros fichiers', consigne: 'Le disque se remplit. Trouve les fichiers de plus de 1 Mo dans /var/log.', indice: 'find a un critère -size ; +1M signifie « plus de 1 Mo ».', solution: 'find /var/log -size +1M', explication: '-size +1M : plus de 1 Mo (k = Ko, G = Go). Avec -type f on ne garde que les fichiers. du -sh dossier donne la taille d\'un dossier.', ok: S => { const s = ligneS(S.dernière.sortie); return s.length === 1 && s[0] === '/var/log/ancien/app-2026-11.log' } },
  { id: 'tmp', thème: 'Fichiers', titre: 'Faire le ménage', consigne: 'Supprime tous les fichiers .tmp de /tmp, sans toucher aux autres fichiers.', indice: 'Le joker * remplace n\'importe quelle suite de caractères.', solution: 'rm /tmp/*.tmp', explication: '*.tmp est remplacé par la liste des fichiers correspondants. Avant de supprimer, vérifie avec ls /tmp/*.tmp. Alternative : find /tmp -name "*.tmp" -delete.', ok: S => { const t = Object.keys(trouver(S, '/tmp').enfants); return !t.some(k => k.endsWith('.tmp')) && t.includes('rapport.pdf') && t.includes('session.lock') } },
  { id: 'ip', thème: 'Chercher', titre: 'Qui visite le plus le site ?', consigne: 'Dans /var/log/nginx/access.log, la première colonne est l\'adresse IP. Affiche les 3 IP les plus fréquentes avec leur nombre de visites, de la plus fréquente à la moins fréquente.', indice: 'Enchaîne : cut (1re colonne, séparateur espace) | sort | uniq -c | sort -nr | head -3.', solution: 'cut -d " " -f 1 /var/log/nginx/access.log | sort | uniq -c | sort -nr | head -3', explication: 'Chaque commande transforme la sortie de la précédente : on extrait les IP, on les trie pour regrouper les identiques, uniq -c compte chaque groupe, sort -nr trie par nombre décroissant, head garde les 3 premières.', ok: S => { const s = ligneS(S.dernière.sortie); return s.length === 3 && /^5\s+203\.0\.113\.7$/.test(s[0]) && /^3\s+198\.51\.100\.23$/.test(s[1]) && /^2\s+192\.0\.2\.44$/.test(s[2]) } },
  { id: 'kill', thème: 'Processus', titre: 'Arrêter un processus qui s\'emballe', consigne: 'La machine rame : un processus java consomme presque tout le processeur. Trouve son PID puis arrête-le.', indice: 'ps aux montre tous les processus avec %CPU. Ensuite kill PID.', solution: 'ps aux   puis   kill 1550', explication: 'ps aux (ou top) montre la consommation. kill envoie le signal TERM (arrêt propre) ; kill -9 force l\'arrêt si le processus ne répond pas. pgrep java donne directement le PID.', ok: S => !S.processus.some(p => p.pid === 1550) && S.processus.some(p => p.pid === 812) },
  { id: 'sauvegarde', thème: 'Fichiers', titre: 'Sauvegarder une configuration', consigne: 'Avant de modifier nginx, copie /etc/nginx/nginx.conf dans un nouveau dossier ~/sauvegardes sous le nom nginx.conf.bak.', indice: 'Deux commandes enchaînées avec && : mkdir puis cp SOURCE DESTINATION.', solution: 'mkdir -p ~/sauvegardes && cp /etc/nginx/nginx.conf ~/sauvegardes/nginx.conf.bak', explication: '&& lance la deuxième commande seulement si la première a réussi. cp copie en gardant l\'original ; mv déplacerait.', ok: S => trouver(S, '/home/alice/sauvegardes/nginx.conf.bak')?.contenu === trouver(S, '/etc/nginx/nginx.conf')?.contenu },
  { id: 'env', thème: 'Fichiers', titre: 'Écrire dans un fichier', consigne: 'Crée le fichier ~/.env contenant la ligne PORT=8080, puis ajoute à la fin une deuxième ligne MODE=prod.', indice: 'echo … > fichier écrit (et remplace), echo … >> fichier ajoute à la fin.', solution: 'echo PORT=8080 > ~/.env && echo MODE=prod >> ~/.env', explication: '> crée ou écrase le fichier ; >> ajoute à la fin. Confondre les deux efface le contenu : attention en production !', ok: S => trouver(S, '/home/alice/.env')?.contenu === 'PORT=8080\nMODE=prod\n' },
]
