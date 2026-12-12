// Préparation de certification : programmes officiels (domaines, poids, sujets), génération et
// replanification automatique du plan selon les disponibilités, révisions espacées, examens blancs,
// préparation par domaine, trajectoire et export iCalendar. Fonctions pures (testées sans navigateur).

// ---------- programmes ----------
// Poids et domaines d'après les guides d'examen publics (à revérifier sur le site officiel avant l'examen).
// minutes : estimation de travail pour quelqu'un qui pratique déjà ; pratique : atelier sur un compte / un cluster.
const S = (id, titre, minutes, pratique = false) => ({ id, titre, minutes, pratique })
export const PROGRAMMES = {
  'aws-dop': {
    nom: 'AWS Certified DevOps Engineer – Professional', code: 'DOP-C02', court: 'AWS DevOps Pro', icône: '☁️', couleur: '#ff9900',
    examen: { minutes: 180, questions: 75, réussite: '750 / 1000' }, site: 'https://aws.amazon.com/certification/certified-devops-engineer-professional/',
    domaines: [
      { id: 'd1', nom: 'Automatisation du cycle de développement', poids: 22, sujets: [
        S('cp', 'CodePipeline : étapes, actions, approbation manuelle, multi-comptes', 120), S('cb', 'CodeBuild : buildspec, cache, rapports de tests', 90),
        S('cd', 'CodeDeploy : en place, blue/green (EC2, ECS), canary / linéaire (Lambda), hooks appspec', 150), S('ca', 'CodeArtifact, ECR, signature et cycle de vie des images', 60),
        S('lab1', 'Atelier : pipeline complet CodeCommit/GitHub → CodeBuild → CodeDeploy blue/green', 150, true), S('tests', 'Stratégies de tests et de déploiement (feature flags, rollback automatique)', 60) ] },
      { id: 'd2', nom: 'Configuration et infrastructure en code', poids: 17, sujets: [
        S('cfn', 'CloudFormation : change sets, nested stacks, DeletionPolicy, UpdatePolicy, cfn-init / cfn-signal', 150), S('ss', 'StackSets, détection de dérive, ressources personnalisées', 90),
        S('cdk', 'CDK et SAM : synthèse, déploiement, tests', 75), S('ssm', 'Systems Manager : Parameter Store, State Manager, Patch Manager, Automation', 120),
        S('org', 'Multi-comptes : Organizations, Control Tower, Service Catalog', 90), S('lab2', 'Atelier : StackSet sur deux comptes + dérive corrigée', 120, true) ] },
      { id: 'd3', nom: 'Solutions résilientes', poids: 15, sujets: [
        S('dr', 'Reprise après sinistre : sauvegarde, pilot light, warm standby, multi-site ; RTO / RPO', 90), S('r53', 'Route 53 : politiques de routage, contrôles de santé, bascule', 75),
        S('asg', 'Auto Scaling : hooks de cycle de vie, politiques, instances chaudes ; ELB', 90), S('data', 'Données résilientes : Aurora Global, DynamoDB global tables, réplication S3', 75),
        S('lab3', 'Atelier : bascule Route 53 entre deux régions', 90, true) ] },
      { id: 'd4', nom: 'Supervision et journalisation', poids: 15, sujets: [
        S('cw', 'CloudWatch : métriques, alarmes composites, tableaux de bord, agent', 90), S('logs', 'CloudWatch Logs : filtres de métriques, abonnements, Logs Insights, multi-comptes', 90),
        S('xray', 'X-Ray, traces et ServiceLens', 45), S('ct', 'CloudTrail, organisation et centralisation des journaux (Kinesis, OpenSearch, S3)', 75),
        S('lab4', 'Atelier : alarme sur filtre de métrique + Logs Insights', 60, true) ] },
      { id: 'd5', nom: 'Réponse aux incidents et événements', poids: 14, sujets: [
        S('eb', 'EventBridge : règles, bus inter-comptes, transformation', 75), S('runbook', 'SSM Automation et runbooks de remédiation, AWS Health', 75),
        S('remed', 'Remédiation automatique : Config + Lambda / SSM, rollback CodeDeploy', 75), S('dbg', 'Dépannage : déploiements en échec, ASG, ECS, Lambda', 60),
        S('lab5', 'Atelier : événement → EventBridge → remédiation automatique', 90, true) ] },
      { id: 'd6', nom: 'Sécurité et conformité', poids: 17, sujets: [
        S('iam', 'IAM à grande échelle : limites de permissions, SCP, Identity Center, rôles inter-comptes', 120), S('config', 'AWS Config : règles, packs de conformité, agrégateurs', 75),
        S('sec', 'Security Hub, GuardDuty, Inspector, Macie, Trusted Advisor', 90), S('kms', 'KMS, Secrets Manager (rotation), chiffrement des journaux et artefacts', 75),
        S('lab6', 'Atelier : SCP + règle Config + remédiation', 90, true) ] },
    ],
  },
  cka: {
    nom: 'Certified Kubernetes Administrator', code: 'CKA', court: 'CKA', icône: '☸️', couleur: '#326ce5',
    examen: { minutes: 120, questions: 17, réussite: '66 %' }, site: 'https://training.linuxfoundation.org/certification/certified-kubernetes-administrator-cka/',
    domaines: [
      { id: 'k1', nom: 'Dépannage', poids: 30, sujets: [S('kt1', 'Pods, nœuds et composants du plan de contrôle en panne', 120, true), S('kt2', 'Réseau des services et DNS du cluster', 90, true), S('kt3', 'Journaux, événements, métriques (kubectl logs, events, top)', 60)] },
      { id: 'k2', nom: 'Architecture, installation et configuration du cluster', poids: 25, sujets: [S('ka1', 'kubeadm : installation et mise à jour', 120, true), S('ka2', 'RBAC, comptes de service', 90, true), S('ka3', 'Sauvegarde et restauration d\'etcd', 60, true), S('ka4', 'Helm et Kustomize', 60)] },
      { id: 'k3', nom: 'Services et réseau', poids: 20, sujets: [S('kn1', 'Services, Ingress, Gateway API', 90, true), S('kn2', 'NetworkPolicies', 75, true), S('kn3', 'CoreDNS, CNI', 45)] },
      { id: 'k4', nom: 'Charges de travail et planification', poids: 15, sujets: [S('kw1', 'Déploiements, mises à jour, rollback', 60, true), S('kw2', 'ConfigMaps, Secrets, ressources, autoscaling', 60), S('kw3', 'Planification : affinités, taints, tolérances', 60, true)] },
      { id: 'k5', nom: 'Stockage', poids: 10, sujets: [S('ks1', 'StorageClass, PV, PVC, modes d\'accès', 75, true)] },
    ],
  },
  terraform: {
    nom: 'HashiCorp Certified: Terraform Associate', code: 'Terraform Associate', court: 'Terraform', icône: '🏗️', couleur: '#7b42bc',
    examen: { minutes: 60, questions: 57, réussite: 'environ 70 %' }, site: 'https://developer.hashicorp.com/certifications/infrastructure-automation',
    domaines: [
      { id: 't1', nom: 'Concepts IaC et rôle de Terraform', poids: 15, sujets: [S('tc', 'IaC, providers, plusieurs clouds', 45)] },
      { id: 't2', nom: 'Bases et flux de travail Terraform', poids: 25, sujets: [S('tw', 'init, plan, apply, destroy, fmt, validate', 60, true), S('tcli', 'Commandes avancées : import, state, taint/replace, workspaces', 60, true)] },
      { id: 't3', nom: 'Modules et configuration', poids: 25, sujets: [S('tm', 'Modules : sources, versions, entrées / sorties', 60, true), S('tl', 'Langage : variables, locals, expressions, fonctions, dépendances', 90, true)] },
      { id: 't4', nom: 'État et backends', poids: 20, sujets: [S('ts', 'État, backends distants, verrouillage, données sensibles', 75, true)] },
      { id: 't5', nom: 'HCP Terraform', poids: 15, sujets: [S('thcp', 'HCP Terraform : workspaces, exécutions distantes, politiques', 45)] },
    ],
  },
}

// ---------- dates ----------
export const jour = d => { const x = new Date(d); x.setHours(12, 0, 0, 0); return x }
export const iso = d => { const x = jour(d); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}` }
export const ajouter = (d, n) => { const x = jour(d); x.setDate(x.getDate() + n); return x }
export const écart = (a, b) => Math.round((jour(b) - jour(a)) / 86400000)
export const JOURS = ['Dim', 'Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam']

// ---------- réglages par défaut ----------
export function réglagesParDéfaut(aujourdhui = new Date(), cert = 'aws-dop') {
  return {
    cert, début: iso(aujourdhui), examen: iso(ajouter(aujourdhui, 98)),
    dispo: [90, 45, 45, 45, 45, 0, 120],          // minutes par jour de la semaine, dimanche d'abord (vendredi : repos)
    séanceMax: 40, heure: '19:30', marge: 10,      // durée max d'une séance, heure de début (export), % de marge
    confiance: {},                                   // id de domaine → 1 à 5
    indispo: [], ajustements: {},                    // dates indisponibles ; date → minutes disponibles ce jour-là
    faites: {},                                      // id de tâche → { date, minutes, note (1-5) }
    épinglées: {},                                   // id de tâche → date choisie à la main
    blancs: [],                                      // examens blancs : { date, score, domaines: { id: % } }
    remédiations: [],                                // domaines à retravailler (créées par les examens blancs)
  }
}
export function compléter(r, aujourdhui = new Date()) {
  const d = réglagesParDéfaut(aujourdhui, r?.cert || 'aws-dop')
  return { ...d, ...(r || {}), dispo: Array.isArray(r?.dispo) && r.dispo.length === 7 ? r.dispo : d.dispo }
}

// ---------- tâches ----------
// Découpe chaque sujet en séances ≤ séanceMax, ordonne par priorité de domaine (poids × faiblesse) en alternant
// les domaines (apprentissage entrelacé), ajoute les examens blancs, leurs analyses, les remédiations et la révision finale.
// Confiance d'un domaine (1 à 5) : celle choisie à la main, sinon la moyenne des notes données en finissant ses séances.
export function confianceDe(r, id) {
  if (r.confiance?.[id]) return r.confiance[id]
  const notes = Object.entries(r.faites || {}).filter(([k, v]) => (k.startsWith(`${id}-`) || k.startsWith(`rev-${id}-`) || k.startsWith(`remed-${id}-`)) && v.note).map(([, v]) => v.note)
  return notes.length ? Math.round((notes.reduce((s, x) => s + x, 0) / notes.length) * 10) / 10 : 3
}
export function tâches(r) {
  const prog = PROGRAMMES[r.cert]
  const prio = d => d.poids * (6 - confianceDe(r, d.id))
  const domaines = [...prog.domaines].sort((a, b) => prio(b) - prio(a))
  const files = domaines.map(d => d.sujets.flatMap(s => {
    const n = Math.max(1, Math.ceil(s.minutes / r.séanceMax)), m = Math.ceil(s.minutes / n)
    return Array.from({ length: n }, (_, k) => ({ id: `${d.id}-${s.id}-${k + 1}`, type: s.pratique ? 'pratique' : 'étude', domaine: d.id, sujet: s.id, titre: n > 1 ? `${s.titre} (${k + 1}/${n})` : s.titre, minutes: m }))
  }))
  const étude = []
  // entrelacement pondéré : le domaine le plus prioritaire revient plus souvent
  const pas = files.map(() => 0), poids = domaines.map(prio)
  while (files.some(f => f.length)) {
    let meilleur = -1
    files.forEach((f, i) => { if (f.length && (meilleur < 0 || pas[i] / poids[i] < pas[meilleur] / poids[meilleur])) meilleur = i })
    étude.push(files[meilleur].shift()); pas[meilleur]++
  }
  // Si aucun jour habituel n'est assez long pour l'examen complet, il est coupé en parties sur des jours proches.
  const plusLongJour = Math.max(1, ...r.dispo)
  const parts = Math.min(3, Math.max(1, Math.ceil(prog.examen.minutes / plusLongJour)))
  const blancs = [0.5, 0.72, 0.86].flatMap((f, k) => Array.from({ length: parts }, (_, p) => ({
    id: parts > 1 ? `blanc-${k + 1}-p${p + 1}` : `blanc-${k + 1}`, groupe: `blanc-${k + 1}`, type: 'blanc', fraction: f,
    titre: parts > 1 ? `Examen blanc n°${k + 1}, partie ${p + 1}/${parts} (${Math.ceil(prog.examen.questions / parts)} questions, ${Math.ceil(prog.examen.minutes / parts)} min)` : `Examen blanc n°${k + 1} (${prog.examen.questions} questions, ${prog.examen.minutes} min)`,
    minutes: Math.ceil(prog.examen.minutes / parts),
  })))
  const analyses = [1, 2, 3].map(k => ({ id: `analyse-${k}`, type: 'analyse', titre: `Analyse de l'examen blanc n°${k} : relire chaque erreur`, minutes: Math.min(45, r.séanceMax), après: `blanc-${k}` }))
  const remédiations = (r.remédiations || []).map(x => ({ id: `remed-${x.domaine}-${x.n}`, type: 'remédiation', domaine: x.domaine, titre: `Rattrapage : ${prog.domaines.find(d => d.id === x.domaine)?.nom}`, minutes: Math.min(60, r.séanceMax), prioritaire: true }))
  const finale = [{ id: 'final-1', type: 'final', titre: 'Révision finale : fiches et pièges', minutes: Math.min(60, r.séanceMax), fin: 2 }, { id: 'final-2', type: 'final', titre: 'Révision légère, logistique de l\'examen (pièce d\'identité, salle ou PC)', minutes: Math.min(30, r.séanceMax), fin: 1 }]
  return { étude, blancs, analyses, remédiations, finale }
}

// ---------- planification ----------
// Renvoie { jours: { date: { capacité, tâches: [...] } }, débordement: [...], stats }.
// Les tâches faites restent à leur date ; le reste est placé à partir d'aujourd'hui (une tâche manquée est donc
// automatiquement replanifiée). Les révisions (J+2, J+7, plus tôt si la note est basse) suivent la date réelle
// ou prévue de l'étude.
export function planifier(r, aujourdhui = new Date()) {
  const prog = PROGRAMMES[r.cert]
  const t = tâches(r)
  const début = jour(r.début), examen = jour(r.examen), auj = jour(aujourdhui)
  const nbJours = Math.max(1, écart(début, examen))
  const jours = {}
  const capacitéDe = d => { const k = iso(d); if (r.indispo.includes(k)) return 0; if (r.ajustements[k] != null) return r.ajustements[k]; return r.dispo[jour(d).getDay()] || 0 }
  for (let i = 0; i <= nbJours; i++) { const d = ajouter(début, i), k = iso(d); jours[k] = { date: k, capacité: i === nbJours ? 0 : capacitéDe(d), tâches: [], examen: i === nbJours } }
  const charge = k => jours[k].tâches.reduce((s, x) => s + x.minutes, 0)
  const toutes = [...t.étude, ...t.blancs, ...t.analyses, ...t.remédiations, ...t.finale]
  const faitesSet = new Set(Object.keys(r.faites))
  // 1. tâches faites : à leur date
  for (const x of toutes) if (r.faites[x.id] && jours[r.faites[x.id].date]) jours[r.faites[x.id].date].tâches.push({ ...x, fait: true, minutesRéelles: r.faites[x.id].minutes })
  // 2. tâches épinglées à la main (si la date est encore à venir)
  for (const x of toutes) { const p = r.épinglées[x.id]; if (!faitesSet.has(x.id) && p && jours[p] && écart(auj, p) >= 0) jours[p].tâches.push({ ...x, épinglée: true }) }
  const placées = new Set([...faitesSet, ...Object.keys(r.épinglées).filter(id => jours[r.épinglées[id]] && écart(auj, r.épinglées[id]) >= 0)])
  const départ = écart(début, auj) > 0 ? auj : début
  const dates = Object.keys(jours).filter(k => écart(départ, k) >= 0 && !jours[k].examen)
  const capUtile = k => Math.round(jours[k].capacité * (1 - r.marge / 100))
  const placer = (x, àPartirDe = 0, jusquA = dates.length - 1) => {
    for (let i = Math.max(0, àPartirDe); i <= jusquA; i++) { const k = dates[i]; if (capUtile(k) - charge(k) >= x.minutes) { jours[k].tâches.push(x); return k } }
    return null
  }
  const indexDe = k => Math.max(0, dates.indexOf(k))
  const débordement = []
  const totalCap = dates.reduce((s, k) => s + capUtile(k), 0)
  // 3. finale : les derniers jours
  for (const x of t.finale.filter(x => !placées.has(x.id))) { const cible = dates.length - x.fin; let k = null; for (let i = cible; i >= 0 && !k; i--) if (capUtile(dates[i]) - charge(dates[i]) >= x.minutes) { jours[dates[i]].tâches.push(x); k = dates[i] } if (!k) débordement.push(x) }
  // 4. remédiations : au plus tôt
  for (const x of t.remédiations.filter(x => !placées.has(x.id))) if (!placer(x)) débordement.push(x)
  // 5. examens blancs : à leur fraction du calendrier (pas avant qu'assez d'étude ait eu lieu), puis leur analyse le lendemain
  const indexBlanc = {}
  const libre = (i, m) => i >= 0 && i < dates.length && jours[dates[i]].capacité - charge(dates[i]) >= m   // un examen blanc peut prendre tout le créneau
  const groupes = [...new Set(t.blancs.map(x => x.groupe))]
  for (const g of groupes) {
    const parts = t.blancs.filter(x => x.groupe === g)
    const déjà = parts.filter(x => placées.has(x.id)).map(x => indexDe(r.faites[x.id]?.date || r.épinglées[x.id]))
    const reste = parts.filter(x => !placées.has(x.id))
    if (déjà.length) indexBlanc[g] = Math.max(...déjà)
    if (!reste.length) continue
    // essaie de caser toutes les parties restantes, chacune sur le premier jour libre après la précédente
    const essai = i0 => { const pris = []; let j = i0; for (const x of reste) { while (j < dates.length && !libre(j, x.minutes)) j++; if (j >= dates.length) return null; pris.push(j); j++ } return pris }
    const àIndex = f => Math.floor(écart(début, examen) * f) - écart(début, départ)
    const précédent = groupes.slice(0, groupes.indexOf(g)).reduce((m, h) => Math.max(m, indexBlanc[h] ?? -1), -1)
    const min = déjà.length ? Math.max(...déjà) + 1 : Math.max(précédent + 2, àIndex(reste[0].fraction - 0.15))
    const visé = Math.max(min, àIndex(reste[0].fraction))
    let pris = null
    for (let d = 0; d < dates.length && !pris; d++) for (const i0 of [visé - d, visé + d]) if (!pris && i0 >= min && i0 < dates.length) pris = essai(i0)
    if (!pris) { débordement.push(...reste); continue }
    reste.forEach((x, n) => jours[dates[pris[n]]].tâches.push(x))
    indexBlanc[g] = pris.at(-1)
  }
  for (const x of t.analyses.filter(x => !placées.has(x.id))) if (!placer(x, (indexBlanc[x.après] ?? 0) + 1)) débordement.push(x)
  // 6. étude et pratique, dans l'ordre entrelacé, + révisions espacées
  let curseur = 0
  const révisions = []
  for (const x of t.étude) {
    let dateÉtude = r.faites[x.id]?.date || (placées.has(x.id) ? r.épinglées[x.id] : null)
    if (!dateÉtude) { dateÉtude = placer(x, curseur); if (!dateÉtude) { débordement.push(x); continue } curseur = indexDe(dateÉtude) }
    if (x.type === 'étude' && x.id.endsWith('-1')) {
      const note = r.faites[x.id]?.note ?? 3
      const délais = note <= 2 ? [1, 3, 7] : note >= 5 ? [7] : [2, 7]
      délais.forEach((dl, n) => révisions.push({ id: `rev-${x.id}-${n + 1}`, type: 'révision', domaine: x.domaine, titre: `Révision : ${x.titre.replace(/ \(1\/\d+\)$/, '')}`, minutes: 15, dû: iso(ajouter(dateÉtude, dl)) }))
    }
  }
  for (const x of révisions) {
    if (r.faites[x.id]) { if (jours[r.faites[x.id].date] && !jours[r.faites[x.id].date].tâches.some(y => y.id === x.id)) jours[r.faites[x.id].date].tâches.push({ ...x, fait: true }); continue }
    if (placées.has(x.id)) { jours[r.épinglées[x.id]].tâches.push({ ...x, épinglée: true }); continue }
    const i0 = dates.indexOf(x.dû) >= 0 ? dates.indexOf(x.dû) : écart(départ, x.dû) < 0 ? 0 : -1
    if (i0 < 0) continue                                   // révision prévue après l'examen : inutile
    let k = null
    for (let i = i0; i < dates.length && !k; i++) { const c = dates[i]; if (capUtile(c) > 0 && capUtile(c) - charge(c) >= x.minutes) { jours[c].tâches.push(x); k = c } else if (jours[c].capacité > 0 && charge(c) + x.minutes <= jours[c].capacité) { jours[c].tâches.push(x); k = c } }
  }
  const ordre = { remédiation: 0, révision: 1, analyse: 2, étude: 3, pratique: 4, blanc: 5, final: 6 }
  for (const k of Object.keys(jours)) jours[k].tâches.sort((a, b) => (a.fait === b.fait ? 0 : a.fait ? 1 : -1) || ordre[a.type] - ordre[b.type])
  // 7. statistiques
  const listes = Object.values(jours).flatMap(j => j.tâches)
  const resteMin = listes.filter(x => !x.fait).reduce((s, x) => s + x.minutes, 0) + débordement.reduce((s, x) => s + x.minutes, 0)
  const faitMin = Object.values(r.faites).reduce((s, x) => s + (x.minutes || 0), 0)
  const totalPrévu = listes.reduce((s, x) => s + x.minutes, 0) + débordement.reduce((s, x) => s + x.minutes, 0)
  const capRestante = dates.reduce((s, k) => s + jours[k].capacité, 0)
  const dernière = Object.keys(jours).filter(k => jours[k].tâches.some(x => !x.fait)).sort().pop() || null
  // marge = temps libre restant exprimé en jours de travail moyens (négative s'il manque du temps)
  const libreMin = dates.reduce((s, k) => s + Math.max(0, capUtile(k) - charge(k)), 0) - débordement.reduce((s, x) => s + x.minutes, 0)
  const parJour = totalCap / Math.max(1, dates.length)
  return { prog, jours, débordement, stats: { resteMin, faitMin, totalPrévu, capRestante, capUtile: totalCap, libreMin, joursAvantExamen: écart(auj, examen), margeJours: parJour ? Math.floor(libreMin / parJour) : 0, dernière } }
}

// ---------- préparation par domaine ----------
export function préparation(r, plan) {
  const prog = PROGRAMMES[r.cert]
  const dernier = [...(r.blancs || [])].sort((a, b) => (a.date < b.date ? 1 : -1))[0]
  const parDomaine = prog.domaines.map(d => {
    const étude = tâches(r).étude.filter(x => x.domaine === d.id)
    const total = étude.reduce((s, x) => s + x.minutes, 0), fait = étude.filter(x => r.faites[x.id]).reduce((s, x) => s + x.minutes, 0)
    const progrès = total ? fait / total : 0
    const blanc = dernier?.domaines?.[d.id] != null ? dernier.domaines[d.id] / 100 : null
    const conf = confianceDe(r, d.id) / 5
    // la confiance ne compte que si elle a été donnée (à la main ou par les notes de fin de séance)
    const connue = !!r.confiance[d.id] || Object.entries(r.faites).some(([k, v]) => v.note && (k.startsWith(`${d.id}-`) || k.startsWith(`rev-${d.id}-`)))
    const score = blanc == null ? (connue ? 0.7 * progrès + 0.3 * conf : progrès) : connue ? 0.45 * progrès + 0.4 * blanc + 0.15 * conf : 0.5 * progrès + 0.5 * blanc
    return { ...d, progrès, blanc, confiance: confianceDe(r, d.id), manuelle: !!r.confiance[d.id], fait, total, score: Math.round(score * 100) }
  })
  const global = Math.round(parDomaine.reduce((s, d) => s + d.score * d.poids, 0) / parDomaine.reduce((s, d) => s + d.poids, 0))
  const faible = [...parDomaine].sort((a, b) => a.score - b.score || b.poids - a.poids)[0]
  const données = Object.keys(r.faites).length > 0 || (r.blancs || []).length > 0 || Object.keys(r.confiance).length > 0
  return { parDomaine, global, faible: données ? faible : null, dernierBlanc: dernier || null, plan }
}

// ---------- trajectoire et conseils ----------
export function trajectoire(r, plan, aujourdhui = new Date()) {
  const { stats, débordement, jours } = plan
  const conseils = []
  const déficit = débordement.reduce((s, x) => s + x.minutes, 0)
  // rythme réel des 14 derniers jours
  const depuis = iso(ajouter(aujourdhui, -14))
  const réelles = Object.values(r.faites).filter(x => x.date >= depuis && x.date <= iso(aujourdhui)).reduce((s, x) => s + (x.minutes || 0), 0)
  const prévues = Object.values(jours).filter(j => j.date >= depuis && j.date < iso(aujourdhui)).reduce((s, j) => s + j.tâches.reduce((t, x) => t + x.minutes, 0), 0)
  const rythme = prévues ? réelles / prévues : null
  let état = 'ok'
  if (déficit > 0) {
    état = 'retard'
    const semaines = Math.max(1, stats.joursAvantExamen / 7), parSemaine = Math.ceil(déficit / semaines / 5) * 5
    conseils.push(`Il manque ${heures(déficit)} avant l'examen : ajoute environ ${parSemaine} min par semaine (par ex. un créneau le dimanche), ou décale l'examen d'environ ${Math.ceil(déficit / Math.max(1, moyenneJour(r)) * 1.15)} jours.`)
  } else if (stats.margeJours < 3) { état = 'juste'; conseils.push(`Plan tenable mais serré : ${stats.margeJours < 0 ? 'aucune' : stats.margeJours} journée(s) de marge avant l'examen.`) }
  else conseils.push(`Dans les temps : ${stats.margeJours} jours de marge avant l'examen.`)
  if (rythme != null && rythme < 0.7) { conseils.push(`Ces 14 derniers jours, tu as fait ${Math.round(rythme * 100)} % de ce qui était prévu : le plan a été recalculé, mais vise des séances plus courtes et régulières.`); if (état === 'ok') état = 'juste' }
  if (tâches(r).blancs.length > 3) conseils.push(`Aucun jour n'a ${plan.prog.examen.minutes} min libres : les examens blancs sont coupés en parties. Pour t'entraîner à l'endurance, prévois au moins une fois un créneau de ${heures(plan.prog.examen.minutes)} (touche un jour du calendrier pour l'ajuster).`)
  if (rythme != null && rythme >= 1) conseils.push(`Rythme excellent : ${Math.round(rythme * 100)} % du prévu sur 14 jours.`)
  return { état, conseils, rythme, déficit }
}
// Première date d'examen (semaine entière, même jour de la semaine qu'aujourd'hui + 2) laissant ~15 % de marge.
export function dateConseillée(r, aujourdhui = new Date()) {
  for (let semaines = 3; semaines <= 40; semaines++) {
    const examen = iso(ajouter(aujourdhui, semaines * 7))
    const p = planifier({ ...r, examen }, aujourdhui)
    if (!p.débordement.length && p.stats.libreMin >= 0.15 * p.stats.resteMin) return examen
  }
  return iso(ajouter(aujourdhui, 40 * 7))
}
const moyenneJour = r => r.dispo.reduce((s, x) => s + x, 0) / 7
export const heures = m => (m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${String(m % 60).padStart(2, '0')}` : ''}`)

// ---------- examens blancs : rattrapage automatique des domaines faibles ----------
export function ajouterBlanc(r, blanc) {
  const faibles = Object.entries(blanc.domaines || {}).filter(([, v]) => v < 70).sort((a, b) => a[1] - b[1]).map(([d]) => d)
  const n = (r.blancs || []).length + 1
  return { ...r, blancs: [...(r.blancs || []), blanc], remédiations: [...(r.remédiations || []), ...faibles.slice(0, 3).map(d => ({ domaine: d, n }))] }
}

// ---------- export iCalendar ----------
export function versIcs(r, plan) {
  const [h, m] = (r.heure || '19:30').split(':').map(Number)
  const deux = n => String(n).padStart(2, '0')
  const horo = (date, minutes) => { const [a, mo, j] = date.split('-').map(Number); const d = new Date(a, mo - 1, j, h, m + minutes); return `${d.getFullYear()}${deux(d.getMonth() + 1)}${deux(d.getDate())}T${deux(d.getHours())}${deux(d.getMinutes())}00` }
  const échap = t => t.replace(/[\\;,]/g, x => `\\${x}`).replace(/\n/g, '\\n')
  const L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//React Blocs//Preparation certification//FR', 'CALSCALE:GREGORIAN', `X-WR-CALNAME:${échap(plan.prog.court)} – préparation`]
  const stamp = horo(iso(new Date()), 0)
  for (const j of Object.values(plan.jours)) {
    let décalage = 0
    for (const x of j.tâches.filter(x => !x.fait)) {
      L.push('BEGIN:VEVENT', `UID:${x.id}-${j.date}@react-blocs`, `DTSTAMP:${stamp}`, `DTSTART:${horo(j.date, décalage)}`, `DTEND:${horo(j.date, décalage + x.minutes)}`, `SUMMARY:${échap(`${ICÔNES_TYPE[x.type]} ${x.titre}`)}`, `CATEGORIES:${échap(plan.prog.court)}`, 'END:VEVENT')
      décalage += x.minutes + 5
    }
    if (j.examen) L.push('BEGIN:VEVENT', `UID:examen-${r.cert}@react-blocs`, `DTSTAMP:${stamp}`, `DTSTART;VALUE=DATE:${j.date.replace(/-/g, '')}`, `SUMMARY:${échap(`🎯 Examen ${plan.prog.code}`)}`, 'END:VEVENT')
  }
  L.push('END:VCALENDAR')
  return L.join('\r\n') + '\r\n'
}
export const ICÔNES_TYPE = { étude: '📘', pratique: '🛠️', révision: '🔁', blanc: '📝', analyse: '🔎', remédiation: '🩹', final: '🏁' }
