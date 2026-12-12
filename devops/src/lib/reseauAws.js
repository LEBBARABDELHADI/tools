// 🛡️ Réseau AWS : analyse locale des sorties JSON de l'AWS CLI (rien n'est envoyé).
//   aws ec2 describe-security-groups      (obligatoire)
//   aws ec2 describe-network-interfaces   (qui utilise quel groupe, adresses IP)
//   aws ec2 describe-network-acls / describe-route-tables / describe-subnets / describe-instances (facultatifs)
// Constats (ports ouverts à Internet, groupes inutilisés, groupe default…) et simulation « A peut-il joindre B ? ».
import { NOMS_PORTS, PORTS_CRITIQUES, PORTS_WEB, dansCidr, lireCidr, ipPublique } from './portsConnus.js'

// ---------- lecture ----------
// Découpe un texte contenant un ou plusieurs documents JSON collés à la suite.
export function documentsJson(texte) {
  const t = String(texte), docs = [], erreurs = []
  let prof = 0, début = -1, chaîne = false, échappé = false
  for (let i = 0; i < t.length; i++) {
    const c = t[i]
    if (chaîne) { if (échappé) échappé = false; else if (c === '\\') échappé = true; else if (c === '"') chaîne = false; continue }
    if (c === '"') chaîne = true
    else if (c === '{' || c === '[') { if (prof === 0) début = i; prof++ }
    else if (c === '}' || c === ']') { prof--; if (prof === 0 && début >= 0) { try { docs.push(JSON.parse(t.slice(début, i + 1))) } catch (e) { erreurs.push(`JSON invalide vers le caractère ${début} : ${e.message}`) } début = -1 } }
  }
  if (prof > 0) erreurs.push('Un document JSON n\'est pas terminé (accolade manquante).')
  return { docs, erreurs }
}

const PROTO = { '-1': 'all', all: 'all', 6: 'tcp', tcp: 'tcp', 17: 'udp', udp: 'udp', 1: 'icmp', icmp: 'icmp', 58: 'icmpv6', icmpv6: 'icmpv6' }
const nomTag = tags => (tags || []).find(x => x.Key === 'Name')?.Value || ''

function lireRègles(perms = []) {
  const r = []
  for (const p of perms) {
    const proto = PROTO[String(p.IpProtocol).toLowerCase()] || String(p.IpProtocol)
    const toutPort = proto === 'all' || p.FromPort === undefined || p.FromPort === -1 || ((proto === 'tcp' || proto === 'udp') && p.FromPort === 0 && p.ToPort === 65535)
    const base = { proto, de: toutPort ? null : p.FromPort, à: toutPort ? null : p.ToPort }
    for (const x of p.IpRanges || []) r.push({ ...base, source: { type: 'cidr', valeur: x.CidrIp, description: x.Description || '' } })
    for (const x of p.Ipv6Ranges || []) r.push({ ...base, source: { type: 'cidr6', valeur: x.CidrIpv6, description: x.Description || '' } })
    for (const x of p.UserIdGroupPairs || []) r.push({ ...base, source: { type: 'sg', valeur: x.GroupId, compte: x.UserId, description: x.Description || '' } })
    for (const x of p.PrefixListIds || []) r.push({ ...base, source: { type: 'pl', valeur: x.PrefixListId, description: x.Description || '' } })
  }
  return r
}
function nomRessource(eni, instances) {
  const d = eni.Description || '', inst = eni.Attachment?.InstanceId
  if (inst) { const i = instances.get(inst); return i?.nom ? `${i.nom} (${inst})` : `instance ${inst}` }
  let m
  if ((m = /^ELB (app|net|gwy)\/([^/]+)/.exec(d))) return `${{ app: 'ALB', net: 'NLB', gwy: 'GWLB' }[m[1]]} ${m[2]}`
  if (/^ELB /.test(d)) return `Classic LB ${d.slice(4)}`
  if (/RDSNetworkInterface/.test(d) || eni.RequesterId === 'amazon-rds') return 'base RDS'
  if ((m = /^AWS Lambda VPC ENI-(.+?)(-[0-9a-f-]{36})?$/.exec(d))) return `Lambda ${m[1]}`
  if (eni.InterfaceType === 'nat_gateway') return 'passerelle NAT'
  if (eni.InterfaceType === 'vpc_endpoint') return `point de terminaison VPC${d ? ` (${d})` : ''}`
  if (/ecs|arn:aws:ecs/i.test(d) || eni.InterfaceType === 'branch') return 'tâche ECS'
  if (/EKS|Amazon EKS/i.test(d)) return 'EKS'
  if (/ElastiCache/i.test(d)) return 'ElastiCache'
  if (/EFS/i.test(d)) return 'EFS'
  return nomTag(eni.TagSet) || d || eni.NetworkInterfaceId
}

export function lireRéseau(texte) {
  const { docs, erreurs } = documentsJson(texte)
  const groupes = new Map(), interfaces = [], nacls = [], tables = [], sousRéseaux = new Map(), instances = new Map(), reconnus = []
  const brutesEni = []
  for (const d of docs) {
    if (Array.isArray(d?.SecurityGroups)) { reconnus.push(`describe-security-groups (${d.SecurityGroups.length})`); for (const g of d.SecurityGroups) groupes.set(g.GroupId, { id: g.GroupId, nom: g.GroupName, description: g.Description || '', vpc: g.VpcId, entrées: lireRègles(g.IpPermissions), sorties: lireRègles(g.IpPermissionsEgress), tags: nomTag(g.Tags) }) }
    if (Array.isArray(d?.NetworkInterfaces)) { reconnus.push(`describe-network-interfaces (${d.NetworkInterfaces.length})`); brutesEni.push(...d.NetworkInterfaces) }
    if (Array.isArray(d?.NetworkAcls)) { reconnus.push(`describe-network-acls (${d.NetworkAcls.length})`); nacls.push(...d.NetworkAcls.map(a => ({ id: a.NetworkAclId, vpc: a.VpcId, défaut: !!a.IsDefault, sousRéseaux: (a.Associations || []).map(x => x.SubnetId), entrées: (a.Entries || []).map(e => ({ n: e.RuleNumber, sortie: !!e.Egress, cidr: e.CidrBlock || e.Ipv6CidrBlock, proto: PROTO[String(e.Protocol)] || String(e.Protocol), de: e.PortRange?.From ?? null, à: e.PortRange?.To ?? null, action: e.RuleAction })).sort((a, b) => a.n - b.n), nom: nomTag(a.Tags) }))) }
    if (Array.isArray(d?.RouteTables)) { reconnus.push(`describe-route-tables (${d.RouteTables.length})`); tables.push(...d.RouteTables.map(t => ({ id: t.RouteTableId, vpc: t.VpcId, principale: (t.Associations || []).some(a => a.Main), sousRéseaux: (t.Associations || []).filter(a => a.SubnetId).map(a => a.SubnetId), routes: (t.Routes || []).filter(x => x.DestinationCidrBlock).map(x => ({ cidr: x.DestinationCidrBlock, cible: x.GatewayId || x.NatGatewayId || x.TransitGatewayId || x.VpcPeeringConnectionId || x.NetworkInterfaceId || x.InstanceId || x.VpcEndpointId || '?', état: x.State || 'active' })), nom: nomTag(t.Tags) }))) }
    if (Array.isArray(d?.Subnets)) { reconnus.push(`describe-subnets (${d.Subnets.length})`); for (const s of d.Subnets) sousRéseaux.set(s.SubnetId, { id: s.SubnetId, cidr: s.CidrBlock, vpc: s.VpcId, zone: s.AvailabilityZone, nom: nomTag(s.Tags), ipPublique: !!s.MapPublicIpOnLaunch }) }
    if (Array.isArray(d?.Reservations)) {
      const liste = d.Reservations.flatMap(r => r.Instances || []); reconnus.push(`describe-instances (${liste.length})`)
      for (const i of liste) {
        instances.set(i.InstanceId, { id: i.InstanceId, nom: nomTag(i.Tags), état: i.State?.Name })
        // sans describe-network-interfaces, on reconstruit les interfaces depuis les instances
        for (const n of i.NetworkInterfaces || []) brutesEni.push({ ...n, Attachment: { ...(n.Attachment || {}), InstanceId: i.InstanceId }, SubnetId: n.SubnetId || i.SubnetId, VpcId: n.VpcId || i.VpcId })
      }
    }
  }
  const vus = new Set()
  for (const e of brutesEni) {
    if (vus.has(e.NetworkInterfaceId)) continue; vus.add(e.NetworkInterfaceId)
    interfaces.push({ id: e.NetworkInterfaceId, nom: nomRessource(e, instances), ip: e.PrivateIpAddress, ipPublique: e.Association?.PublicIp || null, sousRéseau: e.SubnetId, vpc: e.VpcId, groupes: (e.Groups || []).map(g => g.GroupId), type: e.InterfaceType || 'interface' })
  }
  if (!docs.length && String(texte).trim()) erreurs.push('Aucun JSON reconnu : colle la sortie brute de la commande AWS CLI (format JSON, pas --output table).')
  return { groupes, interfaces, nacls, tables, sousRéseaux, instances, reconnus, erreurs }
}

// ---------- affichage d'une règle ----------
export const nomPort = p => (NOMS_PORTS[p] ? `${p} (${NOMS_PORTS[p]})` : String(p))
export function portsTexte(r) {
  if (r.proto === 'all') return 'tout le trafic'
  if (r.proto === 'icmp' || r.proto === 'icmpv6') return r.de == null || r.de === -1 ? `${r.proto.toUpperCase()} (tout)` : `${r.proto.toUpperCase()} type ${r.de}`
  if (r.de == null) return `${r.proto.toUpperCase()} tous les ports`
  return `${r.proto.toUpperCase()} ${r.de === r.à ? nomPort(r.de) : `${r.de}-${r.à}`}`
}
export function sourceTexte(s, groupes) {
  if (s.type === 'sg') { const g = groupes.get(s.valeur); return `groupe ${s.valeur}${g ? ` (${g.nom})` : ''}` }
  if (s.type === 'pl') return `liste de préfixes ${s.valeur}`
  if (s.valeur === '0.0.0.0/0' || s.valeur === '::/0') return `${s.valeur} (tout Internet)`
  return s.valeur
}
const estMonde = s => (s.type === 'cidr' && s.valeur === '0.0.0.0/0') || (s.type === 'cidr6' && s.valeur === '::/0')
const couvre = (r, port) => r.de == null || (port >= r.de && port <= r.à)
const portsCritiquesDans = r => (r.de == null ? [...PORTS_CRITIQUES] : [...PORTS_CRITIQUES].filter(p => p >= r.de && p <= r.à))

// ---------- constats ----------
function commandeRévocation(g, r) {
  const plage = r.proto === 'all' ? 'IpProtocol=-1' : `IpProtocol=${r.proto},FromPort=${r.de ?? 0},ToPort=${r.à ?? 65535}`
  const src = r.source.type === 'cidr6' ? `Ipv6Ranges='[{CidrIpv6=${r.source.valeur}}]'` : `IpRanges='[{CidrIp=${r.source.valeur}}]'`
  return `aws ec2 revoke-security-group-ingress --group-id ${g.id} --ip-permissions ${plage},${src}`
}
export function analyserGroupes(réseau) {
  const { groupes, interfaces } = réseau, constats = []
  const utilisation = new Map([...groupes.keys()].map(id => [id, []]))
  for (const e of interfaces) for (const g of e.groupes) { if (!utilisation.has(g)) utilisation.set(g, []); utilisation.get(g).push(e) }
  const référencés = new Map()
  for (const g of groupes.values()) for (const r of [...g.entrées, ...g.sorties]) if (r.source.type === 'sg' && r.source.valeur !== g.id) { if (!référencés.has(r.source.valeur)) référencés.set(r.source.valeur, new Set()); référencés.get(r.source.valeur).add(g.id) }
  for (const g of groupes.values()) {
    for (const r of g.entrées) {
      const s = r.source
      if (estMonde(s)) {
        const crit = portsCritiquesDans(r)
        if (r.proto === 'all' || r.de == null) constats.push({ gravité: 'critique', groupe: g.id, règle: r, titre: `Tout le trafic${r.proto === 'all' ? '' : ` ${r.proto.toUpperCase()}`} est ouvert à Internet`, explication: `${portsTexte(r)} depuis ${s.valeur} : n'importe qui peut atteindre tous les ports des ressources de ce groupe.`, correction: commandeRévocation(g, r) })
        else if (crit.length) constats.push({ gravité: 'critique', groupe: g.id, règle: r, titre: `${crit.slice(0, 3).map(nomPort).join(', ')} ouvert${crit.length > 1 ? 's' : ''} à tout Internet`, explication: `${r.de === r.à ? 'Ce port' : 'Cette plage'} d'administration ou de base de données est accessible depuis ${s.valeur}. Les robots le testent en permanence (mots de passe, failles).${crit.includes(22) || crit.includes(3389) ? ' Pour administrer une machine, préfère SSM Session Manager (aucun port à ouvrir) ou limite la source à ton IP.' : ' Une base de données doit rester dans un sous-réseau privé, accessible seulement depuis le groupe de l\'application.'}`, correction: commandeRévocation(g, r) })
        else if (r.de === r.à && PORTS_WEB.has(r.de)) constats.push({ gravité: 'info', groupe: g.id, règle: r, titre: `${nomPort(r.de)} ouvert à Internet`, explication: 'Normal pour un load balancer ou un serveur web public. Ailleurs (instance derrière un ALB), limite la source au groupe du load balancer.' })
        else if (r.à - r.de >= 100) constats.push({ gravité: 'élevée', groupe: g.id, règle: r, titre: `Large plage de ports ouverte à Internet (${r.de}-${r.à})`, explication: 'Une plage aussi large expose des services que tu n\'as peut-être pas prévu de publier.', correction: commandeRévocation(g, r) })
        else constats.push({ gravité: 'moyenne', groupe: g.id, règle: r, titre: `${portsTexte(r)} ouvert à Internet`, explication: 'Vérifie que ce service doit vraiment être public ; sinon limite la source.', correction: commandeRévocation(g, r) })
      } else if (s.type === 'cidr' && ipPublique(s.valeur.split('/')[0]) && (lireCidr(s.valeur)?.longueur ?? 32) < 16) {
        constats.push({ gravité: 'moyenne', groupe: g.id, règle: r, titre: `Source publique très large (${s.valeur})`, explication: `${s.valeur} représente ${(2 ** (32 - lireCidr(s.valeur).longueur)).toLocaleString('fr-FR')} adresses publiques : c'est presque tout Internet.` })
      } else if (s.type === 'sg' && !groupes.has(s.valeur)) {
        constats.push({ gravité: 'info', groupe: g.id, règle: r, titre: `Référence à un groupe absent des données (${s.valeur})`, explication: 'Le groupe source n\'est pas dans ce que tu as collé (autre compte, VPC appairé, ou groupe supprimé). S\'il n\'existe plus, la règle est inutile.' })
      }
    }
    if (g.nom === 'default' && (g.entrées.length || g.sorties.length)) constats.push({ gravité: 'moyenne', groupe: g.id, titre: 'Le groupe « default » a des règles', explication: 'Bonne pratique (CIS) : le groupe default ne devrait autoriser aucun trafic, pour qu\'une ressource créée sans groupe explicite soit isolée. Crée des groupes dédiés et vide celui-ci.', correction: `aws ec2 describe-security-group-rules --filters Name=group-id,Values=${g.id}` })
  }
  const inutilisés = interfaces.length ? [...groupes.values()].filter(g => g.nom !== 'default' && !(utilisation.get(g.id) || []).length) : []
  for (const g of inutilisés) {
    const réf = [...(référencés.get(g.id) || [])]
    constats.push({ gravité: 'info', groupe: g.id, titre: `Groupe inutilisé : ${g.nom}`, explication: `Attaché à aucune interface réseau.${réf.length ? ` Il est encore cité par ${réf.join(', ')} : retire d'abord ces règles.` : ' Tu peux le supprimer s\'il n\'est plus prévu.'}${g.entrées.some(r => estMonde(r.source)) ? ' Il contient des règles ouvertes à Internet : à supprimer avant qu\'on l\'attache par erreur.' : ''}`, correction: `aws ec2 delete-security-group --group-id ${g.id}` })
  }
  const ordre = ['critique', 'élevée', 'moyenne', 'info'], vus = new Set()
  for (let k = constats.length - 1; k >= 0; k--) { const cle = `${constats[k].groupe}|${constats[k].titre}`; if (vus.has(cle)) constats.splice(k, 1); else vus.add(cle) }
  constats.sort((a, b) => ordre.indexOf(a.gravité) - ordre.indexOf(b.gravité))
  return { constats, utilisation, inutilisés: inutilisés.map(g => g.id), référencés, sansDonnéesEni: !interfaces.length }
}

// ---------- simulation : A peut-il joindre B ? ----------
const IP_INTERNET = '198.51.100.1'   // adresse publique représentative (bloc réservé à la documentation)
function tableDe(réseau, sousRéseau, vpc) {
  return réseau.tables.find(t => t.sousRéseaux.includes(sousRéseau)) || réseau.tables.find(t => t.vpc === vpc && t.principale) || null
}
function naclDe(réseau, sousRéseau, vpc) {
  return réseau.nacls.find(a => a.sousRéseaux.includes(sousRéseau)) || réseau.nacls.find(a => a.vpc === vpc && a.défaut) || null
}
function routePour(table, ip) {
  let meilleure = null
  for (const r of table.routes) if (dansCidr(ip, r.cidr) && (!meilleure || lireCidr(r.cidr).longueur > lireCidr(meilleure.cidr).longueur)) meilleure = r
  return meilleure
}
const protoCorrespond = (règleProto, proto) => règleProto === 'all' || règleProto === proto
export function évaluerNacl(acl, sortie, ip, proto, port) {
  for (const e of acl.entrées) {
    if (e.sortie !== sortie || !e.cidr || e.cidr.includes(':')) continue
    if (!dansCidr(ip, e.cidr) || !protoCorrespond(e.proto, proto)) continue
    if ((proto === 'tcp' || proto === 'udp') && e.proto !== 'all' && e.de != null && (port < e.de || port > e.à)) continue
    return { action: e.action, entrée: e }
  }
  return { action: 'deny', entrée: { n: '*', action: 'deny', cidr: '0.0.0.0/0', proto: 'all' } }
}
const texteEntréeNacl = e => `règle ${e.n} : ${e.action === 'allow' ? 'ALLOW' : 'DENY'} ${e.proto === 'all' ? 'tout' : e.proto.toUpperCase()}${e.de != null && e.proto !== 'all' ? ` ${e.de === e.à ? e.de : `${e.de}-${e.à}`}` : ''} ${e.sortie ? 'vers' : 'depuis'} ${e.cidr}`

function règleSg(groupesIds, réseau, sens, ipAutre, groupesAutre, proto, port) {
  for (const id of groupesIds) {
    const g = réseau.groupes.get(id); if (!g) continue
    for (const r of sens === 'entrée' ? g.entrées : g.sorties) {
      if (!protoCorrespond(r.proto, proto) || (proto !== 'icmp' && !couvre(r, port))) continue
      const s = r.source
      if ((s.type === 'cidr' && ipAutre && dansCidr(ipAutre, s.valeur)) || (s.type === 'sg' && groupesAutre.includes(s.valeur))) return { groupe: g, règle: r }
    }
  }
  return null
}

export function pointsDeTerminaison(réseau) {
  return [{ id: 'internet', nom: '🌐 Internet (adresse publique quelconque)' }, ...réseau.interfaces.map(e => ({ id: e.id, nom: `${e.nom} · ${e.ip}${e.ipPublique ? ` / ${e.ipPublique}` : ''}`, eni: e }))]
}

// source : 'internet' | id d'interface | adresse IP ; cible : id d'interface
export function peutJoindre(réseau, { source, cible, port, proto = 'tcp' }) {
  const étapes = []
  const B = réseau.interfaces.find(e => e.id === cible)
  if (!B) return { verdict: 'inconnu', étapes, message: 'Choisis une ressource cible (interface réseau).' }
  const A = réseau.interfaces.find(e => e.id === source) || null
  const ipSaisie = !A && source !== 'internet' ? source : null
  const internet = source === 'internet' || (ipSaisie && ipPublique(ipSaisie))
  const ipA = A ? A.ip : ipSaisie || IP_INTERNET
  const nomA = A ? A.nom : source === 'internet' ? 'Internet' : ipSaisie
  const ipB = internet ? B.ipPublique : B.ip
  const ajouter = (titre, statut, détail) => étapes.push({ titre, statut, détail })
  const mêmeSousRéseau = A && A.sousRéseau === B.sousRéseau
  const tPort = proto === 'icmp' ? 'ICMP' : `${proto.toUpperCase()} ${nomPort(port)}`

  // 1. sortie de A (groupes de sécurité, avec état : le retour est automatique)
  if (A) {
    const m = règleSg(A.groupes, réseau, 'sortie', B.ip, B.groupes, proto, port)
    ajouter(`Sortie de ${A.nom} (groupes de sécurité)`, m ? 'ok' : 'bloqué', m ? `Autorisé par ${m.groupe.id} (${m.groupe.nom}) : ${portsTexte(m.règle)} vers ${sourceTexte(m.règle.source, réseau.groupes)}.` : `Aucune règle de sortie des groupes ${A.groupes.join(', ')} n'autorise ${tPort} vers ${B.ip}.`)
  } else ajouter(`Sortie de ${nomA}`, 'sans objet', 'La source est hors de tes données : on suppose qu\'elle peut émettre.')

  // 2. routage
  if (internet) {
    const tB = tableDe(réseau, B.sousRéseau, B.vpc)
    if (!B.ipPublique) ajouter('Adresse publique de la cible', 'bloqué', `${B.nom} n'a pas d'adresse IP publique : elle est injoignable directement depuis Internet (il faut passer par un load balancer, ou lui associer une IP élastique dans un sous-réseau public).`)
    else if (!tB) ajouter('Route vers Internet du sous-réseau de la cible', 'inconnu', 'Colle aussi aws ec2 describe-route-tables pour vérifier la passerelle Internet.')
    else {
      const r = routePour(tB, IP_INTERNET)
      if (r && r.cible.startsWith('igw-') && r.état === 'active') ajouter('Route vers Internet du sous-réseau de la cible', 'ok', `Table ${tB.id} : ${r.cidr} → ${r.cible} (passerelle Internet) : sous-réseau public, le retour vers Internet est possible.`)
      else ajouter('Route vers Internet du sous-réseau de la cible', 'bloqué', `Table ${tB.id} : ${r ? `${r.cidr} → ${r.cible}${r.cible.startsWith('nat-') ? ' (passerelle NAT : sortie seulement, pas d\'entrée)' : ''}` : 'aucune route par défaut'}. Sans route vers une passerelle Internet (igw-…), le sous-réseau est privé.`)
    }
  } else if (A && !mêmeSousRéseau) {
    const tA = tableDe(réseau, A.sousRéseau, A.vpc)
    if (!tA) ajouter(`Route de ${A.nom} vers ${B.ip}`, 'inconnu', 'Colle aws ec2 describe-route-tables pour vérifier le routage.')
    else { const r = routePour(tA, B.ip); ajouter(`Route de ${A.nom} vers ${B.ip}`, r && r.état === 'active' ? 'ok' : 'bloqué', r ? `Table ${tA.id} : ${r.cidr} → ${r.cible}${r.cible === 'local' ? ' (même VPC)' : ''}${r.état !== 'active' ? ` (route ${r.état})` : ''}.` : `Table ${tA.id} : aucune route ne couvre ${B.ip} (autre VPC sans appairage ni Transit Gateway ?).`) }
  } else if (mêmeSousRéseau) ajouter('Routage', 'sans objet', 'Même sous-réseau : pas de routage ni de NACL entre les deux.')

  // 3. NACL (sans état : l'aller ET le retour doivent être autorisés)
  if (!mêmeSousRéseau) {
    const aclB = naclDe(réseau, B.sousRéseau, B.vpc)
    const aclA = A ? naclDe(réseau, A.sousRéseau, A.vpc) : null
    if (!réseau.nacls.length) ajouter('NACL (listes de contrôle des sous-réseaux)', 'inconnu', 'Colle aws ec2 describe-network-acls pour vérifier les NACL (sans elles, on suppose la NACL par défaut, qui autorise tout).')
    else {
      if (aclA) { const v = évaluerNacl(aclA, true, B.ip, proto, port); ajouter(`NACL ${aclA.id} en sortie du sous-réseau de ${A.nom}`, v.action === 'allow' ? 'ok' : 'bloqué', `${texteEntréeNacl(v.entrée)} (première règle qui correspond, dans l'ordre des numéros).`) }
      if (aclB) {
        const v = évaluerNacl(aclB, false, ipA, proto, port); ajouter(`NACL ${aclB.id} en entrée du sous-réseau de ${B.nom}`, v.action === 'allow' ? 'ok' : 'bloqué', `${texteEntréeNacl(v.entrée)}${internet && !ipSaisie ? ` (évalué pour une IP publique quelconque, ${IP_INTERNET})` : ''}.`)
        if (proto === 'tcp' || proto === 'udp') {
          const r = évaluerNacl(aclB, true, ipA, proto, 49152)
          ajouter(`Retour : NACL ${aclB.id} en sortie vers ${nomA} (ports éphémères)`, r.action === 'allow' ? 'ok' : 'bloqué', `La réponse part vers un port éphémère du client (1024-65535). ${texteEntréeNacl(r.entrée)}.${r.action !== 'allow' ? ' Oubli classique : ajoute une règle de sortie ALLOW 1024-65535.' : ''}`)
        }
      }
      if (aclA && (proto === 'tcp' || proto === 'udp')) { const r = évaluerNacl(aclA, false, B.ip, proto, 49152); ajouter(`Retour : NACL ${aclA.id} en entrée vers ${A.nom} (ports éphémères)`, r.action === 'allow' ? 'ok' : 'bloqué', `${texteEntréeNacl(r.entrée)}.`) }
    }
  }

  // 4. entrée de B (groupes de sécurité)
  let m = null
  if (internet && !ipSaisie) {
    // « Internet » : seule une règle ouverte à tous (0.0.0.0/0) laisse passer n'importe quelle adresse publique
    for (const id of B.groupes) { const g = réseau.groupes.get(id); const r = g?.entrées.find(x => x.source.type === 'cidr' && x.source.valeur === '0.0.0.0/0' && protoCorrespond(x.proto, proto) && (proto === 'icmp' || couvre(x, port))); if (r) { m = { groupe: g, règle: r }; break } }
  } else m = règleSg(B.groupes, réseau, 'entrée', ipA, A && !internet ? A.groupes : [], proto, port)   // les références de groupe ne valent que pour le trafic privé
  const partielles = !m && internet ? B.groupes.flatMap(id => (réseau.groupes.get(id)?.entrées || []).filter(x => x.source.type === 'cidr' && ipPublique(x.source.valeur.split('/')[0]) && protoCorrespond(x.proto, proto) && couvre(x, port)).map(x => x.source.valeur)) : []
  ajouter(`Entrée de ${B.nom} (groupes de sécurité)`, m ? 'ok' : 'bloqué', m ? `Autorisé par ${m.groupe.id} (${m.groupe.nom}) : ${portsTexte(m.règle)} depuis ${sourceTexte(m.règle.source, réseau.groupes)}. Les groupes de sécurité gardent l'état : la réponse repart automatiquement.` : `Aucune règle d'entrée des groupes ${B.groupes.join(', ') || '(aucun)'} n'autorise ${tPort} depuis ${nomA}${A && !internet ? ` (${A.ip}, groupes ${A.groupes.join(', ')})` : ''}.${partielles.length ? ` Autorisé seulement depuis : ${partielles.join(', ')}.` : ''}`)

  const bloquées = étapes.filter(e => e.statut === 'bloqué'), inconnues = étapes.filter(e => e.statut === 'inconnu')
  const verdict = bloquées.length ? 'bloqué' : inconnues.length ? 'probable' : 'autorisé'
  const message = verdict === 'autorisé' ? `✅ ${nomA} peut joindre ${B.nom} en ${tPort}.` : verdict === 'bloqué' ? `⛔ Bloqué à ${bloquées.length > 1 ? `${bloquées.length} endroits` : '1 endroit'} : ${bloquées.map(e => e.titre).join(' ; ')}.${internet && étapes[étapes.length - 1].statut === 'ok' ? ' Attention : le groupe de sécurité, lui, laisse passer : si la cible devient publique, ce port sera exposé.' : ''}` : `❓ Rien ne bloque dans les données fournies, mais ${inconnues.length} vérification(s) manquent.`
  return { verdict, étapes, message, ipCible: ipB }
}

export function résuméRéseau(réseau, analyse) {
  const c = g => analyse.constats.filter(x => x.gravité === g).length
  const R = [`${réseau.groupes.size} groupe(s) de sécurité, ${[...réseau.groupes.values()].reduce((s, g) => s + g.entrées.length, 0)} règle(s) d'entrée${réseau.interfaces.length ? `, ${réseau.interfaces.length} interface(s) réseau` : ''}.`]
  if (c('critique')) R.push(`${c('critique')} problème(s) critique(s) : ${analyse.constats.filter(x => x.gravité === 'critique').slice(0, 3).map(x => `${x.titre} (${réseau.groupes.get(x.groupe)?.nom})`).join(' ; ')}.`)
  if (c('élevée') + c('moyenne')) R.push(`${c('élevée') + c('moyenne')} point(s) à revoir.`)
  if (analyse.inutilisés.length) R.push(`${analyse.inutilisés.length} groupe(s) inutilisé(s) : ${analyse.inutilisés.map(id => réseau.groupes.get(id).nom).join(', ')}.`)
  if (analyse.sansDonnéesEni) R.push('Colle aussi aws ec2 describe-network-interfaces pour savoir qui utilise chaque groupe et simuler les connexions.')
  return R
}
