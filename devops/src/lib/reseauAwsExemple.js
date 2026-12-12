// Exemple pour l'outil 🛡️ Réseau AWS : un VPC « boutique » (fictif) avec ALB public, application et base RDS privées,
// et quelques erreurs classiques (SSH et MySQL ouverts à Internet, vieux groupe inutilisé, groupe default avec règles).
const VPC = 'vpc-0a1b2c3d4e5f6a7b8', COMPTE = '123456789012'
const SG = { alb: 'sg-0a11b22c33d44e55f', app: 'sg-0b22c33d44e55f66a', db: 'sg-0c33d44e55f66a77b', mon: 'sg-0d44e55f66a77b88c', old: 'sg-0e55f66a77b88c99d', def: 'sg-0f66a77b88c99d00e' }
const SN = { pub: 'subnet-0a1b2c3d4e5f60001', app: 'subnet-0a1b2c3d4e5f60002', db: 'subnet-0a1b2c3d4e5f60003' }
const tout = [{ IpProtocol: '-1', IpRanges: [{ CidrIp: '0.0.0.0/0' }], Ipv6Ranges: [], PrefixListIds: [], UserIdGroupPairs: [] }]
const tcp = (port, sources) => ({ IpProtocol: 'tcp', FromPort: port, ToPort: port, IpRanges: sources.cidr || [], Ipv6Ranges: sources.cidr6 || [], PrefixListIds: [], UserIdGroupPairs: (sources.sg || []).map(g => ({ GroupId: g, UserId: COMPTE, Description: sources.desc })) })
const groupe = (id, nom, description, entrées, sorties = tout) => ({ Description: description, GroupName: nom, IpPermissions: entrées, OwnerId: COMPTE, GroupId: id, IpPermissionsEgress: sorties, VpcId: VPC })

const groupes = { SecurityGroups: [
  groupe(SG.alb, 'alb-public', 'Load balancer public', [tcp(443, { cidr: [{ CidrIp: '0.0.0.0/0', Description: 'HTTPS public' }], cidr6: [{ CidrIpv6: '::/0' }] }), tcp(80, { cidr: [{ CidrIp: '0.0.0.0/0', Description: 'Redirection vers HTTPS' }] })]),
  groupe(SG.app, 'app-boutique', 'Instances de l\'application', [tcp(8080, { sg: [SG.alb], desc: 'Depuis l\'ALB' }), tcp(22, { cidr: [{ CidrIp: '0.0.0.0/0', Description: 'debug temporaire' }] })]),
  groupe(SG.db, 'rds-boutique', 'Base PostgreSQL', [tcp(5432, { sg: [SG.app], desc: 'Depuis l\'application' }), tcp(3306, { cidr: [{ CidrIp: '0.0.0.0/0', Description: 'ancien MySQL' }] })]),
  groupe(SG.mon, 'monitoring', 'Exporteurs Prometheus', [tcp(9100, { cidr: [{ CidrIp: '10.0.0.0/16' }] })]),
  groupe(SG.old, 'test-2023', 'Ancien test, à supprimer', [{ IpProtocol: '-1', IpRanges: [{ CidrIp: '0.0.0.0/0' }], Ipv6Ranges: [], PrefixListIds: [], UserIdGroupPairs: [] }]),
  groupe(SG.def, 'default', 'default VPC security group', [{ IpProtocol: '-1', IpRanges: [], Ipv6Ranges: [], PrefixListIds: [], UserIdGroupPairs: [{ GroupId: SG.def, UserId: COMPTE }] }]),
] }

const eni = (id, desc, ip, pub, sn, sgs, extra = {}) => ({ ...(pub ? { Association: { IpOwnerId: 'amazon', PublicDnsName: '', PublicIp: pub } } : {}), AvailabilityZone: 'eu-west-3a', Description: desc, Groups: sgs.map(g => ({ GroupId: g, GroupName: groupes.SecurityGroups.find(x => x.GroupId === g).GroupName })), InterfaceType: 'interface', NetworkInterfaceId: id, OwnerId: COMPTE, PrivateIpAddress: ip, SubnetId: sn, VpcId: VPC, Status: 'in-use', TagSet: [], ...extra })
const interfaces = { NetworkInterfaces: [
  eni('eni-0a1b2c3d4e5f6a001', 'ELB app/boutique-alb/50dc6c495c0c9188', '10.0.1.20', '15.236.10.20', SN.pub, [SG.alb], { RequesterId: 'amazon-elb', RequesterManaged: true }),
  eni('eni-0a1b2c3d4e5f6a002', '', '10.0.2.17', null, SN.app, [SG.app, SG.mon], { Attachment: { InstanceId: 'i-0a1b2c3d4e5f60001', Status: 'attached' } }),
  eni('eni-0a1b2c3d4e5f6a003', 'RDSNetworkInterface', '10.0.3.12', null, SN.db, [SG.db], { RequesterId: 'amazon-rds', RequesterManaged: true }),
  eni('eni-0a1b2c3d4e5f6a004', 'Interface for NAT Gateway nat-0a1b2c3d4e5f6a7b8', '10.0.1.5', '15.236.10.99', SN.pub, [], { InterfaceType: 'nat_gateway' }),
] }

const instances = { Reservations: [{ Instances: [{ InstanceId: 'i-0a1b2c3d4e5f60001', InstanceType: 't3.medium', PrivateIpAddress: '10.0.2.17', SubnetId: SN.app, VpcId: VPC, State: { Name: 'running' }, SecurityGroups: [{ GroupId: SG.app, GroupName: 'app-boutique' }, { GroupId: SG.mon, GroupName: 'monitoring' }], Tags: [{ Key: 'Name', Value: 'app-boutique-1' }] }] }] }

const assoc = (rtb, sn) => ({ Main: false, RouteTableAssociationId: `rtbassoc-${sn.slice(-6)}`, RouteTableId: rtb, SubnetId: sn, AssociationState: { State: 'associated' } })
const local = { DestinationCidrBlock: '10.0.0.0/16', GatewayId: 'local', Origin: 'CreateRouteTable', State: 'active' }
const tables = { RouteTables: [
  { Associations: [{ Main: true, RouteTableAssociationId: 'rtbassoc-main', RouteTableId: 'rtb-0main000000000000', AssociationState: { State: 'associated' } }], RouteTableId: 'rtb-0main000000000000', Routes: [local], VpcId: VPC, Tags: [{ Key: 'Name', Value: 'principale' }] },
  { Associations: [assoc('rtb-0public0000000000', SN.pub)], RouteTableId: 'rtb-0public0000000000', Routes: [local, { DestinationCidrBlock: '0.0.0.0/0', GatewayId: 'igw-0a1b2c3d4e5f6a7b8', Origin: 'CreateRoute', State: 'active' }], VpcId: VPC, Tags: [{ Key: 'Name', Value: 'public' }] },
  { Associations: [assoc('rtb-0prive00000000000', SN.app), assoc('rtb-0prive00000000000', SN.db)], RouteTableId: 'rtb-0prive00000000000', Routes: [local, { DestinationCidrBlock: '0.0.0.0/0', NatGatewayId: 'nat-0a1b2c3d4e5f6a7b8', Origin: 'CreateRoute', State: 'active' }], VpcId: VPC, Tags: [{ Key: 'Name', Value: 'privee' }] },
] }

const entrée = (n, sortie, cidr, proto, de, à, action) => ({ CidrBlock: cidr, Egress: sortie, Protocol: proto, RuleAction: action, RuleNumber: n, ...(de != null ? { PortRange: { From: de, To: à } } : {}) })
const nacls = { NetworkAcls: [
  { Associations: [{ NetworkAclId: 'acl-0default000000000', SubnetId: SN.pub }, { NetworkAclId: 'acl-0default000000000', SubnetId: SN.app }], Entries: [entrée(100, true, '0.0.0.0/0', '-1', null, null, 'allow'), entrée(32767, true, '0.0.0.0/0', '-1', null, null, 'deny'), entrée(100, false, '0.0.0.0/0', '-1', null, null, 'allow'), entrée(32767, false, '0.0.0.0/0', '-1', null, null, 'deny')], IsDefault: true, NetworkAclId: 'acl-0default000000000', VpcId: VPC },
  { Associations: [{ NetworkAclId: 'acl-0db0000000000000a', SubnetId: SN.db }], Entries: [
    entrée(100, false, '10.0.2.0/24', '6', 5432, 5432, 'allow'), entrée(110, false, '0.0.0.0/0', '6', 1024, 65535, 'allow'), entrée(32767, false, '0.0.0.0/0', '-1', null, null, 'deny'),
    entrée(100, true, '10.0.2.0/24', '6', 1024, 65535, 'allow'), entrée(110, true, '0.0.0.0/0', '6', 443, 443, 'allow'), entrée(32767, true, '0.0.0.0/0', '-1', null, null, 'deny'),
  ], IsDefault: false, NetworkAclId: 'acl-0db0000000000000a', VpcId: VPC, Tags: [{ Key: 'Name', Value: 'bases-de-donnees' }] },
] }

const sousRéseaux = { Subnets: [
  { SubnetId: SN.pub, CidrBlock: '10.0.1.0/24', VpcId: VPC, AvailabilityZone: 'eu-west-3a', MapPublicIpOnLaunch: true, Tags: [{ Key: 'Name', Value: 'public-a' }] },
  { SubnetId: SN.app, CidrBlock: '10.0.2.0/24', VpcId: VPC, AvailabilityZone: 'eu-west-3a', MapPublicIpOnLaunch: false, Tags: [{ Key: 'Name', Value: 'prive-app-a' }] },
  { SubnetId: SN.db, CidrBlock: '10.0.3.0/24', VpcId: VPC, AvailabilityZone: 'eu-west-3a', MapPublicIpOnLaunch: false, Tags: [{ Key: 'Name', Value: 'prive-db-a' }] },
] }

const j = o => JSON.stringify(o, null, 2)
export const EXEMPLE_RESEAU = [j(groupes), j(interfaces), j(instances), j(tables), j(nacls), j(sousRéseaux)].join('\n')
export const EXEMPLE_GROUPES_SEULS = j(groupes)
export const QUESTIONS_EXEMPLE = [
  { source: 'eni-0a1b2c3d4e5f6a002', cible: 'eni-0a1b2c3d4e5f6a003', port: 5432, proto: 'tcp', titre: 'L\'application joint-elle la base (5432) ?' },
  { source: 'eni-0a1b2c3d4e5f6a001', cible: 'eni-0a1b2c3d4e5f6a003', port: 5432, proto: 'tcp', titre: 'L\'ALB joint-il la base ?' },
  { source: 'internet', cible: 'eni-0a1b2c3d4e5f6a001', port: 443, proto: 'tcp', titre: 'Internet joint-il l\'ALB en HTTPS ?' },
  { source: 'internet', cible: 'eni-0a1b2c3d4e5f6a002', port: 22, proto: 'tcp', titre: 'Internet peut-il se connecter en SSH à l\'appli ?' },
  { source: 'eni-0a1b2c3d4e5f6a001', cible: 'eni-0a1b2c3d4e5f6a002', port: 8080, proto: 'tcp', titre: 'L\'ALB joint-il l\'application (8080) ?' },
]
