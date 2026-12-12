// Sortie de dig d'exemple (noms et adresses de documentation, fictifs) pour l'analyseur DNS
export const EXEMPLE_DIG = `; <<>> DiG 9.18.28 <<>> www.boutique-exemple.fr
;; global options: +cmd
;; Got answer:
;; ->>HEADER<<- opcode: QUERY, status: NOERROR, id: 41529
;; flags: qr rd ra; QUERY: 1, ANSWER: 4, AUTHORITY: 0, ADDITIONAL: 1

;; OPT PSEUDOSECTION:
; EDNS: version: 0, flags:; udp: 1232
;; QUESTION SECTION:
;www.boutique-exemple.fr.	IN	A

;; ANSWER SECTION:
www.boutique-exemple.fr. 3600	IN	CNAME	boutique-exemple.cdn-demo.net.
boutique-exemple.cdn-demo.net. 300 IN	CNAME	edge.cdn-demo.net.
edge.cdn-demo.net.	20	IN	A	203.0.113.10
edge.cdn-demo.net.	20	IN	A	203.0.113.11

;; Query time: 38 msec
;; SERVER: 1.1.1.1#53(1.1.1.1) (UDP)
;; WHEN: Sat Dec 05 10:12:44 CET 2026
;; MSG SIZE  rcvd: 142`

export const EXEMPLE_DIG_NX = `; <<>> DiG 9.18.28 <<>> api.boutique-exemple.fr
;; ->>HEADER<<- opcode: QUERY, status: NXDOMAIN, id: 2210
;; flags: qr rd ra; QUERY: 1, ANSWER: 0, AUTHORITY: 1, ADDITIONAL: 1

;; QUESTION SECTION:
;api.boutique-exemple.fr.	IN	A

;; AUTHORITY SECTION:
boutique-exemple.fr.	300	IN	SOA	ns1.hebergeur-demo.net. hostmaster.boutique-exemple.fr. 2026120501 10800 3600 604800 300

;; Query time: 22 msec
;; SERVER: 10.0.0.2#53(10.0.0.2) (UDP)
;; MSG SIZE  rcvd: 118`

export const EXEMPLE_DIG_MAIL = `$ dig +noall +answer boutique-exemple.fr MX boutique-exemple.fr TXT _dmarc.boutique-exemple.fr TXT
boutique-exemple.fr.	3600	IN	MX	10 mx1.mail-demo.net.
boutique-exemple.fr.	3600	IN	MX	20 mx2.mail-demo.net.
boutique-exemple.fr.	3600	IN	TXT	"v=spf1 include:_spf.mail-demo.net -all"
boutique-exemple.fr.	3600	IN	TXT	"v=spf1 ip4:198.51.100.25 ~all"
boutique-exemple.fr.	3600	IN	TXT	"google-site-verification=abc123"
_dmarc.boutique-exemple.fr. 3600 IN	TXT	"v=DMARC1; p=quarantine; rua=mailto:dmarc@boutique-exemple.fr"`
