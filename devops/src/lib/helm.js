// Rendu d'un chart Helm simple dans le navigateur (équivalent de `helm template`), sans Helm ni Go.
// Moteur : sous-ensemble du langage des templates Go + fonctions Sprig courantes. Suivi des valeurs
// utilisées / absentes pour aider à relire le chart. Aucune donnée n'est envoyée.
import yaml from 'js-yaml'

// ---------- découpe d'un texte de templates en fichiers ----------
// Lignes séparatrices acceptées : « # fichier: templates/x.yaml » ou « # Source: chart/templates/x.yaml »
export function découperFichiers(texte) {
  const fichiers = []; let cur = null
  for (const ligne of texte.split('\n')) {
    const m = /^#\s*(?:fichier|file|source)\s*:\s*(\S+)\s*$/i.exec(ligne)
    if (m) { cur = { nom: m[1].replace(/^[^/]+\/(templates\/)/, '$1'), lignes: [] }; fichiers.push(cur); continue }
    if (!cur) { if (!ligne.trim()) continue; cur = { nom: 'templates/manifeste.yaml', lignes: [] }; fichiers.push(cur) }
    cur.lignes.push(ligne)
  }
  return fichiers.map(f => ({ nom: f.nom, contenu: f.lignes.join('\n').replace(/\s+$/, '') + '\n' }))
}

// ---------- lecture du template en nœuds ----------
class ErreurTemplate extends Error {}
function lexer(src, nom) {
  const morceaux = []; let i = 0
  const ligneDe = p => src.slice(0, p).split('\n').length
  while (i < src.length) {
    const a = src.indexOf('{{', i)
    if (a < 0) { morceaux.push({ t: 'texte', v: src.slice(i) }); break }
    if (a > i) morceaux.push({ t: 'texte', v: src.slice(i, a) })
    const b = src.indexOf('}}', a + 2)
    if (b < 0) throw new ErreurTemplate(`${nom}:${ligneDe(a)} : « {{ » sans « }} »`)
    let corps = src.slice(a + 2, b), gauche = false, droite = false
    if (/^-\s/.test(corps) || corps === '-') { gauche = true; corps = corps.slice(1) }
    if (/\s-$/.test(corps)) { droite = true; corps = corps.slice(0, -1) }
    morceaux.push({ t: 'action', v: corps.trim(), gauche, droite, ligne: ligneDe(a) })
    i = b + 2
  }
  // suppression des blancs demandée par {{- et -}}
  for (let k = 0; k < morceaux.length; k++) {
    const m = morceaux[k]; if (m.t !== 'action') continue
    if (m.gauche && morceaux[k - 1]?.t === 'texte') morceaux[k - 1].v = morceaux[k - 1].v.replace(/\s+$/, '')
    if (m.droite && morceaux[k + 1]?.t === 'texte') morceaux[k + 1].v = morceaux[k + 1].v.replace(/^\s+/, '')
  }
  return morceaux.filter(m => !(m.t === 'action' && /^\/\*[\s\S]*\*\/$/.test(m.v)))
}

function analyser(morceaux, nom, définitions) {
  let k = 0
  const bloc = fins => {
    const nœuds = []
    while (k < morceaux.length) {
      const m = morceaux[k]
      if (m.t === 'texte') { nœuds.push({ t: 'texte', v: m.v }); k++; continue }
      const mot = /^(\w+)\b/.exec(m.v)?.[1]
      if (fins.includes(mot)) return { nœuds, fin: m }
      k++
      if (mot === 'if' || mot === 'with' || mot === 'range') {
        const branches = [{ expr: m.v.slice(mot.length).trim(), ligne: m.ligne }]; let sinon = null, courant = branches[0]
        for (;;) {
          const r = bloc(['else', 'end']); courant.corps = r.nœuds
          if (!r.fin) throw new ErreurTemplate(`${nom}:${m.ligne} : « ${mot} » sans « end »`)
          k++
          if (r.fin.v.startsWith('end')) break
          const reste = r.fin.v.slice(4).trim()
          if (reste.startsWith('if') && mot !== 'range') { courant = { expr: reste.slice(2).trim(), ligne: r.fin.ligne }; branches.push(courant) }
          else { const r2 = bloc(['end']); if (!r2.fin) throw new ErreurTemplate(`${nom}:${m.ligne} : « ${mot} » sans « end »`); k++; sinon = r2.nœuds; break }
        }
        nœuds.push({ t: mot, branches, sinon, ligne: m.ligne })
      } else if (mot === 'define') {
        const n = /^define\s+"([^"]+)"/.exec(m.v)?.[1]; if (!n) throw new ErreurTemplate(`${nom}:${m.ligne} : define sans nom`)
        const r = bloc(['end']); if (!r.fin) throw new ErreurTemplate(`${nom}:${m.ligne} : define « ${n} » sans « end »`); k++
        définitions.set(n, r.nœuds)
      } else if (mot === 'end' || mot === 'else') throw new ErreurTemplate(`${nom}:${m.ligne} : « ${mot} » inattendu`)
      else if (mot === 'template') {
        const mm = /^template\s+"([^"]+)"\s*(.*)$/.exec(m.v); if (!mm) throw new ErreurTemplate(`${nom}:${m.ligne} : template mal écrit`)
        nœuds.push({ t: 'action', expr: `include "${mm[1]}" ${mm[2] || '.'}`, ligne: m.ligne })
      } else nœuds.push({ t: 'action', expr: m.v, ligne: m.ligne })
    }
    return { nœuds, fin: null }
  }
  const r = bloc([])
  return r.nœuds
}

// ---------- expressions ----------
function jetons(s, où) {
  const out = []; let i = 0
  while (i < s.length) {
    const c = s[i]
    if (/\s/.test(c)) { i++; continue }
    if (c === '"') { let j = i + 1, v = ''; while (j < s.length && s[j] !== '"') { if (s[j] === '\\') { const e = s[++j]; v += e === 'n' ? '\n' : e === 't' ? '\t' : e } else v += s[j]; j++ } if (j >= s.length) throw new ErreurTemplate(`${où} : guillemet non fermé`); out.push({ t: 'lit', v }); i = j + 1; continue }
    if (c === '`') { const j = s.indexOf('`', i + 1); if (j < 0) throw new ErreurTemplate(`${où} : accent grave non fermé`); out.push({ t: 'lit', v: s.slice(i + 1, j) }); i = j + 1; continue }
    if (c === '(' || c === ')' || c === '|' || c === ',') { out.push({ t: c }); i++; continue }
    if (s.startsWith(':=', i)) { out.push({ t: ':=' }); i += 2; continue }
    if (c === '=') { out.push({ t: ':=' }); i++; continue }
    const m = /^-?\d+(\.\d+)?/.exec(s.slice(i))
    if (m && (c !== '-' || /\d/.test(s[i + 1]))) { out.push({ t: 'lit', v: Number(m[0]) }); i += m[0].length; continue }
    const id = /^(\$?\w*(?:\.\w+)+|\$\w*|\w+|\.)/.exec(s.slice(i))
    if (id && id[0]) {
      const v = id[0]; i += v.length
      if (v === 'true' || v === 'false') out.push({ t: 'lit', v: v === 'true' })
      else if (v === 'nil') out.push({ t: 'lit', v: null })
      else if (v.startsWith('.') || v.startsWith('$')) out.push({ t: 'ref', v })
      else out.push({ t: 'fn', v })
      continue
    }
    throw new ErreurTemplate(`${où} : caractère inattendu « ${c} »`)
  }
  return out
}
function lirePipeline(js, où) {
  let p = 0
  const pipeline = () => {
    const cmds = []; let cmd = []
    while (p < js.length && js[p].t !== ')') {
      const j = js[p]
      if (j.t === '|') { cmds.push(cmd); cmd = []; p++; continue }
      if (j.t === '(') { p++; const sous = pipeline(); if (js[p]?.t !== ')') throw new ErreurTemplate(`${où} : parenthèse non fermée`); p++; cmd.push({ t: 'sous', v: sous }); continue }
      cmd.push(j); p++
    }
    cmds.push(cmd)
    if (cmds.some(c => !c.length)) throw new ErreurTemplate(`${où} : expression vide`)
    return cmds
  }
  const r = pipeline(); if (p < js.length) throw new ErreurTemplate(`${où} : parenthèse en trop`)
  return r
}

const vrai = v => !(v === undefined || v === null || v === false || v === 0 || v === '' || (Array.isArray(v) && !v.length) || (typeof v === 'object' && !Array.isArray(v) && !Object.keys(v).length))
const enTexte = v => {
  if (v === undefined || v === null) return ''
  if (typeof v === 'number') return Number.isInteger(v) ? String(v) : String(v)
  if (Array.isArray(v)) return `[${v.map(enTexte).join(' ')}]`
  if (typeof v === 'object') return `map[${Object.keys(v).sort().map(k => `${k}:${enTexte(v[k])}`).join(' ')}]`
  return String(v)
}
const indenter = (n, s) => String(s ?? '').split('\n').map(l => ' '.repeat(n) + l).join('\n')
const versYaml = v => (v === undefined || v === null ? 'null' : yaml.dump(v, { lineWidth: -1, noRefs: true, sortKeys: true }).replace(/\n$/, ''))
function printf(fmt, ...args) {
  let i = 0
  return String(fmt).replace(/%([-+ 0#]*\d*(?:\.\d+)?)([svdqfTt%])/g, (m, f, c) => {
    if (c === '%') return '%'
    const a = args[i++]
    if (c === 'd') return String(Math.trunc(Number(a)))
    if (c === 'q') return JSON.stringify(enTexte(a))
    if (c === 'f') { const p = /\.(\d+)/.exec(f); return Number(a).toFixed(p ? +p[1] : 6) }
    return enTexte(a)
  })
}

// ---------- rendu ----------
export function rendreChart({ chartYaml = '', valuesYaml = '', templates = '', release = 'demo', namespace = 'default', surcharges = '' } = {}) {
  const avertissements = [], erreurs = []
  let chart = {}, values = {}
  try { chart = yaml.load(chartYaml || '') || {} } catch (e) { erreurs.push(`Chart.yaml : ${e.message.split('\n')[0]}`) }
  try { values = yaml.load(valuesYaml || '') || {} } catch (e) { erreurs.push(`values.yaml : ${e.message.split('\n')[0]}`) }
  if (typeof values !== 'object' || Array.isArray(values)) { erreurs.push('values.yaml doit être un dictionnaire (clé: valeur)'); values = {} }
  // --set clé.sous=valeur
  for (const l of String(surcharges).split('\n').map(x => x.trim()).filter(Boolean)) {
    const m = /^([\w.-]+)\s*=\s*(.*)$/.exec(l); if (!m) { erreurs.push(`--set illisible : « ${l} » (attendu clé.sous=valeur)`); continue }
    let v = m[2]; try { v = yaml.load(m[2]) } catch { /* texte brut */ }
    const ch = m[1].split('.'); let o = values; ch.slice(0, -1).forEach(c => { if (typeof o[c] !== 'object' || o[c] === null) o[c] = {}; o = o[c] }); o[ch[ch.length - 1]] = v ?? ''
  }
  // chemins des objets de values (pour savoir quelles valeurs sont utilisées)
  const chemins = new WeakMap(), utilisées = new Set()
  const marquer = (o, ch) => { if (o && typeof o === 'object') { chemins.set(o, ch); for (const k of Object.keys(o)) marquer(o[k], ch ? `${ch}.${k}` : k) } }
  marquer(values, '')
  const absentes = new Map()
  const nomChart = chart.name || 'chart'
  const racine = {
    Values: values,
    Release: { Name: release, Namespace: namespace, Service: 'Helm', IsInstall: true, IsUpgrade: false, Revision: 1 },
    Chart: { Name: nomChart, Version: chart.version || '0.1.0', AppVersion: chart.appVersion ?? '', Description: chart.description || '', ApiVersion: chart.apiVersion || 'v2' },
    Capabilities: { KubeVersion: { Version: 'v1.30.0', Major: '1', Minor: '30' }, APIVersions: { Has: () => true } },
    Files: {},
  }
  const fichiers = découperFichiers(templates)
  const définitions = new Map(), arbres = []
  for (const f of fichiers) {
    try { arbres.push({ f, nœuds: analyser(lexer(f.contenu, f.nom), f.nom, définitions) }) } catch (e) { erreurs.push(e.message) }
  }

  let fichierCourant = '', profondeur = 0
  const où = l => `${fichierCourant}:${l}`
  function champ(base, chemin, l, nomRéf) {
    let v = base, ch = chemins.get(base)
    for (const k of chemin) {
      if (v === undefined || v === null) { if (nomRéf.includes('Values')) absentes.set(nomRéf, où(l)); return undefined }
      if (typeof v !== 'object') throw new ErreurTemplate(`${où(l)} : « ${nomRéf} » : impossible de lire « ${k} » dans une valeur simple`)
      const suiv = v[k]
      if (ch !== undefined) utilisées.add(ch ? `${ch}.${k}` : k)
      ch = suiv && typeof suiv === 'object' ? chemins.get(suiv) : undefined
      v = suiv
    }
    if (v === undefined && nomRéf.includes('Values')) absentes.set(nomRéf, où(l))
    return v
  }
  const toutUtiliser = o => { const ch = chemins.get(o); if (ch !== undefined) utilisées.add(ch || '*') }

  function évaluer(cmds, ctx, l) {
    let préc, aPréc = false
    for (const cmd of cmds) {
      const args = (a, i) => (a.t === 'lit' ? a.v : a.t === 'sous' ? évaluer(a.v, ctx, l) : a.t === 'ref' ? réf(a.v, ctx, l) : a.t === 'fn' && i > 0 ? appeler(a.v, [], ctx, l) : undefined)
      const [tête, ...reste] = cmd
      let r
      if (tête.t === 'fn') { const as = reste.map((a, i) => args(a, i + 1)); if (aPréc) as.push(préc); r = appeler(tête.v, as, ctx, l) }
      else { if (reste.length) throw new ErreurTemplate(`${où(l)} : « ${tête.v ?? '…'} » n'est pas une fonction`); r = args(tête, 0); if (aPréc) throw new ErreurTemplate(`${où(l)} : un « | » doit être suivi d'une fonction`) }
      préc = r; aPréc = true
    }
    return préc
  }
  function réf(s, ctx, l) {
    if (s === '.') return ctx.dot
    if (s.startsWith('$')) {
      const [n, ...ch] = s.split('.'); const base = n === '$' ? racine : ctx.vars[n]
      if (!(n === '$' || n in ctx.vars)) throw new ErreurTemplate(`${où(l)} : variable ${n} non définie`)
      return champ(base, ch, l, s)
    }
    return champ(ctx.dot, s.slice(1).split('.'), l, s)
  }
  const FONCTIONS = {
    default: (d, v) => (vrai(v) ? v : d), quote: (...a) => a.filter(x => x !== undefined && x !== null).map(x => JSON.stringify(enTexte(x))).join(' '), squote: (...a) => a.filter(x => x != null).map(x => `'${enTexte(x)}'`).join(' '),
    upper: s => enTexte(s).toUpperCase(), lower: s => enTexte(s).toLowerCase(), title: s => enTexte(s).replace(/\b\w/g, c => c.toUpperCase()),
    trim: s => enTexte(s).trim(), trimSuffix: (x, s) => (enTexte(s).endsWith(x) ? enTexte(s).slice(0, -x.length) : enTexte(s)), trimPrefix: (x, s) => (enTexte(s).startsWith(x) ? enTexte(s).slice(x.length) : enTexte(s)),
    trunc: (n, s) => (n >= 0 ? enTexte(s).slice(0, n) : enTexte(s).slice(n)), replace: (a, b, s) => enTexte(s).split(a).join(b),
    contains: (a, s) => enTexte(s).includes(a), hasPrefix: (a, s) => enTexte(s).startsWith(a), hasSuffix: (a, s) => enTexte(s).endsWith(a),
    nindent: (n, s) => '\n' + indenter(n, s), indent: (n, s) => indenter(n, s),
    toYaml: v => { toutUtiliser(v); return versYaml(v) }, toJson: v => { toutUtiliser(v); return JSON.stringify(v ?? null) }, fromYaml: s => yaml.load(s) || {},
    b64enc: s => btoa(unescape(encodeURIComponent(enTexte(s)))), b64dec: s => decodeURIComponent(escape(atob(enTexte(s)))),
    int: v => Math.trunc(Number(v) || 0), int64: v => Math.trunc(Number(v) || 0), float64: v => Number(v) || 0, toString: v => enTexte(v), toStrings: l => (l || []).map(enTexte),
    printf, print: (...a) => a.map(enTexte).join(''), println: (...a) => a.map(enTexte).join(' ') + '\n',
    eq: (a, ...b) => b.some(x => x === a || (x != null && a != null && String(x) === String(a) && typeof x === typeof a)), ne: (a, b) => a !== b,
    lt: (a, b) => a < b, le: (a, b) => a <= b, gt: (a, b) => a > b, ge: (a, b) => a >= b,
    and: (...a) => { for (const x of a) if (!vrai(x)) return x; return a[a.length - 1] }, or: (...a) => { for (const x of a) if (vrai(x)) return x; return a[a.length - 1] }, not: v => !vrai(v),
    empty: v => !vrai(v), len: v => (v == null ? 0 : typeof v === 'object' ? (Array.isArray(v) ? v.length : Object.keys(v).length) : String(v).length),
    list: (...a) => a, dict: (...a) => { const o = {}; for (let i = 0; i + 1 < a.length; i += 2) o[a[i]] = a[i + 1]; return o }, hasKey: (o, k) => !!o && Object.prototype.hasOwnProperty.call(o, k),
    keys: o => Object.keys(o || {}).sort(), join: (s, l) => (l || []).map(enTexte).join(s), splitList: (s, t) => enTexte(t).split(s), first: l => (l || [])[0], last: l => (l || [])[(l || []).length - 1],
    ternary: (a, b, c) => (vrai(c) ? a : b), coalesce: (...a) => a.find(vrai), kindIs: (k, v) => (k === 'map' ? !!v && typeof v === 'object' && !Array.isArray(v) : k === 'slice' ? Array.isArray(v) : k === 'string' ? typeof v === 'string' : k === 'bool' ? typeof v === 'boolean' : k === 'int' || k === 'float64' ? typeof v === 'number' : false),
    sha256sum: s => { let h = 0; for (const c of enTexte(s)) h = (Math.imul(h, 31) + c.charCodeAt(0)) >>> 0; return h.toString(16).padStart(8, '0').repeat(8) },
  }
  function appeler(n, args, ctx, l) {
    if (n === 'include') {
      const [nom, dot] = args, def = définitions.get(nom)
      if (!def) throw new ErreurTemplate(`${où(l)} : include « ${nom} » : template introuvable (ajoute son define, souvent dans _helpers.tpl)`)
      if (++profondeur > 50) throw new ErreurTemplate(`${où(l)} : include « ${nom} » s'appelle sans fin`)
      try { return exécuter(def, { dot, vars: { $: racine } }) } finally { profondeur-- }
    }
    if (n === 'tpl') { const [s, dot] = args; return exécuter(analyser(lexer(enTexte(s), fichierCourant + ' (tpl)'), fichierCourant, définitions), { dot, vars: { $: racine } }) }
    if (n === 'required') { const [msg, v] = args; if (!vrai(v) && v !== false && v !== 0) throw new ErreurTemplate(`${où(l)} : required : ${msg}`); return v }
    if (n === 'fail') throw new ErreurTemplate(`${où(l)} : fail : ${args[0]}`)
    if (n === 'lookup') { avertissements.push(`${où(l)} : lookup interroge le cluster ; ici il renvoie un résultat vide.`); return {} }
    if (n === 'randAlphaNum' || n === 'randAlpha' || n === 'uuidv4' || n === 'now') { avertissements.push(`${où(l)} : ${n} donne une valeur différente à chaque rendu (valeur fictive ici).`); return n === 'now' ? new Date().toISOString() : 'aleatoire' }
    const f = FONCTIONS[n]; if (!f) throw new ErreurTemplate(`${où(l)} : fonction « ${n} » inconnue ou non prise en charge`)
    return f(...args)
  }
  function exécuter(nœuds, ctx) {
    let out = ''
    for (const n of nœuds) {
      if (n.t === 'texte') { out += n.v; continue }
      if (n.t === 'action') {
        const js = jetons(n.expr, où(n.ligne))
        if (js[0]?.t === 'ref' && js[0].v.startsWith('$') && js[1]?.t === ':=') { ctx.vars[js[0].v] = évaluer(lirePipeline(js.slice(2), où(n.ligne)), ctx, n.ligne); continue }
        const v = évaluer(lirePipeline(js, où(n.ligne)), ctx, n.ligne)
        if (v && typeof v === 'object') toutUtiliser(v)
        out += enTexte(v)
        continue
      }
      if (n.t === 'if' || n.t === 'with') {
        let fait = false
        for (const b of n.branches) {
          const v = évaluer(lirePipeline(jetons(b.expr, où(b.ligne)), où(b.ligne)), ctx, b.ligne)
          if (vrai(v)) { out += exécuter(b.corps, n.t === 'with' && b === n.branches[0] ? { dot: v, vars: { ...ctx.vars } } : { dot: ctx.dot, vars: { ...ctx.vars } }); fait = true; break }
        }
        if (!fait && n.sinon) out += exécuter(n.sinon, { dot: ctx.dot, vars: { ...ctx.vars } })
        continue
      }
      if (n.t === 'range') {
        const b = n.branches[0], js = jetons(b.expr, où(b.ligne))
        let nk = null, nv = null, reste = js
        const d = js.findIndex(j => j.t === ':=')
        if (d >= 0) { const vs = js.slice(0, d).filter(j => j.t === 'ref').map(j => j.v); if (vs.length === 2) [nk, nv] = vs; else nv = vs[0]; reste = js.slice(d + 1) }
        const coll = évaluer(lirePipeline(reste, où(b.ligne)), ctx, b.ligne)
        if (coll && typeof coll === 'object') toutUtiliser(coll)
        const entrées = Array.isArray(coll) ? coll.map((v, i) => [i, v]) : coll && typeof coll === 'object' ? Object.keys(coll).sort().map(k => [k, coll[k]]) : typeof coll === 'number' ? Array.from({ length: coll }, (_, i) => [i, i]) : []
        if (!entrées.length) { if (n.sinon) out += exécuter(n.sinon, { dot: ctx.dot, vars: { ...ctx.vars } }); continue }
        for (const [k, v] of entrées) { const vars = { ...ctx.vars }; if (nk) vars[nk] = k; if (nv) vars[nv] = v; out += exécuter(b.corps, { dot: v, vars }) }
      }
    }
    return out
  }

  const documents = []
  for (const { f, nœuds } of arbres) {
    if (/(^|\/)_[^/]*$/.test(f.nom) || /\.txt$/i.test(f.nom)) continue
    fichierCourant = f.nom
    try {
      const sortie = exécuter(nœuds, { dot: racine, vars: { $: racine } })
      for (const morceau of sortie.split(/^---\s*$/m)) if (morceau.replace(/#.*$/gm, '').trim()) documents.push({ source: `${nomChart}/${f.nom}`, texte: morceau.replace(/^\n+/, '').replace(/\s+$/, '') + '\n' })
    } catch (e) { erreurs.push(e instanceof ErreurTemplate ? e.message : `${f.nom} : ${e.message}`) }
  }
  // valeurs du values.yaml jamais utilisées (feuilles)
  const feuilles = []
  const parcourir = (o, ch) => { if (o && typeof o === 'object' && !Array.isArray(o) && Object.keys(o).length) for (const k of Object.keys(o)) parcourir(o[k], ch ? `${ch}.${k}` : k); else if (ch) feuilles.push(ch) }
  parcourir(values, '')
  const inutilisées = utilisées.has('*') ? [] : feuilles.filter(f => ![...utilisées].some(u => f === u || f.startsWith(u + '.')))
  const manquantes = [...absentes].map(([réf, lieu]) => ({ réf, lieu }))
  const texte = documents.map(d => `---\n# Source: ${d.source}\n${d.texte}`).join('')
  return { documents, texte, erreurs, avertissements, inutilisées, manquantes, fichiers: fichiers.map(f => f.nom), nomChart }
}

// ---------- import d'un chart (dossier ou archive .tgz) ----------
// fichiers : [{ chemin, texte }] ; renvoie { chartYaml, valuesYaml, templates, ignorés }
export function assemblerChart(fichiers) {
  const norm = fichiers.map(f => ({ ...f, chemin: f.chemin.replace(/\\/g, '/') }))
  const chartF = norm.find(f => /(^|\/)Chart\.yaml$/.test(f.chemin))
  const base = chartF ? chartF.chemin.replace(/Chart\.yaml$/, '') : ''
  const rel = f => f.chemin.slice(base.length)
  const dans = norm.filter(f => f.chemin.startsWith(base))
  const values = dans.find(f => rel(f) === 'values.yaml')
  const tpl = dans.filter(f => /^templates\/.+\.(ya?ml|tpl)$/.test(rel(f)) && !/^templates\/tests\//.test(rel(f)))
  const ignorés = dans.filter(f => /^charts\//.test(rel(f))).length ? ['charts/ (sous-charts) : non rendus ici'] : []
  return {
    chartYaml: chartF?.texte || '', valuesYaml: values?.texte || '', ignorés,
    templates: tpl.sort((a, b) => (rel(a).includes('/_') ? -1 : 0) - (rel(b).includes('/_') ? -1 : 0) || rel(a).localeCompare(rel(b))).map(f => `# fichier: ${rel(f)}\n${f.texte.replace(/\s+$/, '')}\n`).join('\n'),
  }
}
// lecture d'une archive tar (après décompression gzip) : renvoie [{ chemin, texte }]
export function lireTar(octets) {
  const out = [], dec = new TextDecoder()
  for (let p = 0; p + 512 <= octets.length;) {
    const tête = octets.subarray(p, p + 512); if (tête.every(b => b === 0)) break
    const nom = dec.decode(tête.subarray(0, 100)).replace(/\0.*$/s, ''), préfixe = dec.decode(tête.subarray(345, 500)).replace(/\0.*$/s, '')
    const taille = parseInt(dec.decode(tête.subarray(124, 136)).replace(/\0.*$/s, '').trim() || '0', 8), type = String.fromCharCode(tête[156] || 48)
    if (type === '0' || type === '\0') out.push({ chemin: (préfixe ? préfixe + '/' : '') + nom, texte: dec.decode(octets.subarray(p + 512, p + 512 + taille)) })
    p += 512 + Math.ceil(taille / 512) * 512
  }
  return out
}
