// Ports réseau courants et utilitaires d'adresses IPv4 (partagés par l'analyse de logs et l'outil Réseau AWS).

export const NOMS_PORTS = {
  20: 'FTP données', 21: 'FTP', 22: 'SSH', 23: 'Telnet', 25: 'SMTP', 53: 'DNS', 80: 'HTTP', 110: 'POP3', 123: 'NTP', 143: 'IMAP', 389: 'LDAP', 443: 'HTTPS', 445: 'SMB',
  465: 'SMTPS', 587: 'SMTP (envoi)', 636: 'LDAPS', 993: 'IMAPS', 1433: 'SQL Server', 1521: 'Oracle', 2049: 'NFS / EFS', 2375: 'API Docker', 2376: 'API Docker (TLS)', 2379: 'etcd',
  3000: 'appli (3000)', 3306: 'MySQL / Aurora', 3389: 'RDP (bureau à distance)', 5432: 'PostgreSQL', 5439: 'Redshift', 5601: 'Kibana', 5672: 'RabbitMQ', 5984: 'CouchDB',
  6379: 'Redis', 6443: 'API Kubernetes', 8080: 'HTTP alternatif', 8443: 'HTTPS alternatif', 9042: 'Cassandra', 9092: 'Kafka', 9200: 'Elasticsearch / OpenSearch',
  10250: 'kubelet', 11211: 'Memcached', 27017: 'MongoDB',
}
// Ports qu'il ne faut jamais ouvrir à tout Internet (administration, bases de données, services internes)
export const PORTS_CRITIQUES = new Set([21, 22, 23, 445, 1433, 1521, 2049, 2375, 2376, 2379, 3306, 3389, 5432, 5439, 5601, 5672, 5984, 6379, 6443, 9042, 9092, 9200, 10250, 11211, 27017])
export const PORTS_WEB = new Set([80, 443])

export function ipEnNombre(ip) {
  const p = String(ip).split('.'); if (p.length !== 4) return null
  let n = 0; for (const x of p) { if (!/^\d{1,3}$/.test(x) || +x > 255) return null; n = n * 256 + +x }
  return n
}
export function lireCidr(c) {
  if (!c || c.includes(':')) return null
  const [ip, l = '32'] = String(c).split('/'), n = ipEnNombre(ip), longueur = +l
  if (n == null || !(longueur >= 0 && longueur <= 32)) return null
  const taille = 2 ** (32 - longueur), début = Math.floor(n / taille) * taille
  return { début, fin: début + taille - 1, longueur }
}
export const dansCidr = (ip, cidr) => { const n = ipEnNombre(ip), c = lireCidr(cidr); return n != null && c != null && n >= c.début && n <= c.fin }
const PRIVÉES = ['10.0.0.0/8', '172.16.0.0/12', '192.168.0.0/16', '100.64.0.0/10', '127.0.0.0/8', '169.254.0.0/16']
export const ipPublique = ip => ipEnNombre(ip) != null && !PRIVÉES.some(c => dansCidr(ip, c))
