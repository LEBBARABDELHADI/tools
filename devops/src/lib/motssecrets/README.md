# Mots secrets

Jeu d'indices et de déduction (un espion donne un indice d'un seul mot, son équipier devine). Règles propres à cette application, noms, mots et visuels originaux.

## Deux façons de jouer

- **Duo coopératif** (2 joueurs) : 25 mots, 15 agents. Chaque joueur a sa **carte secrète** (✓ agent, · passant, ☠ piège) ; on alterne les rôles d'un tour à l'autre. Un passant ou un arrêt volontaire coûte un jeton de temps (11 / 9 / 7), un piège fait perdre sur-le-champ.
- **Duo en ligne** : le même duo, chacun sur son téléphone (code de partie ou lien d'invitation), voir plus bas.
- **Rouge contre Bleu** (4 joueurs et plus) : 9 cibles pour l'équipe qui commence, 8 pour l'autre, 7 passants, 1 piège ; un espion par équipe, une clé commune.

## Fichiers

| Fichier | Rôle |
| --- | --- |
| `mots.js` | Liste de mots (3 à 8 lettres : au-delà, un mot ne tient plus lisiblement dans une carte sur un téléphone étroit) |
| `moteur.js` | Moteur pur (sans DOM) : tirage déterministe de la grille et des clés, règles, validation des indices, vues des cartes |
| `sauvegarde.js` | Sauvegarde locale (`react-blocs-motssecrets`) : statistiques, préférences, partie en cours |
| `reseau.js` | Liaison en ligne : client MQTT minimal, chiffrement AES-GCM, synchronisation du journal entre deux téléphones |
| `../../components/motssecrets/Plateau.jsx` | Grille 5 × 5 et bouton « maintiens pour voir » |
| `../../components/motssecrets/Partie.jsx` | Écran de partie : passage du téléphone, indice, devinettes, fin de partie |
| `../../components/motssecrets/EnLigne.jsx`, `useSalon.js` | Écrans du duo en ligne (créer, salle d'attente, rejoindre) et hook qui garde la liaison ouverte |
| `../../pages/MotsSecrets.jsx` | Accueil, réglages, règles, reprise de partie, liaison avec le partenaire |

## Le journal d'événements

Une partie est un **journal** : `[début, ['i', mot, n], ['d', case], ['f'], …]`. Le premier événement contient tout (mots, clés, réglages) ; l'état se déduit du journal en le rejouant (`rejouer`). Deux appareils qui ont le même journal ont donc exactement la même partie : c'est ce qui permet la reprise après un rechargement et, plus tard, de jouer chacun sur son téléphone.

- `['i', mot, n]` : indice (n = nombre de mots visés, 0 = sans limite) ;
- `['d', i]` : le devineur choisit la carte *i* ;
- `['f']` : le devineur arrête son tour.

## Duo en ligne : comment ça marche

Pas de serveur à entretenir. Les deux téléphones échangent le **journal complet** de la partie par des **relais MQTT publics** (MQTT sur WebSocket sécurisé), tous utilisés en parallèle : il suffit qu'un seul réponde.

- **Relais par défaut** (`RELAIS` dans `reseau.js`) : `broker.hivemq.com:8884`, `broker.emqx.io:8084`, `test.mosquitto.org:8081`. Ce sont des services publics sans garantie ; ils peuvent disparaître ou être bloqués par certains réseaux (Wi-Fi d'entreprise ou d'école). Un relais personnalisé peut être indiqué dans « Réglages avancés » du menu « Duo en ligne » (les deux téléphones doivent en avoir un en commun).
- **Confidentialité** : le sujet MQTT est un hachage du code et chaque message est chiffré en AES-GCM avec une clé tirée du code (PBKDF2). Le relais ne voit ni les mots ni les cartes secrètes, seulement des messages illisibles. Aucun prénom ni identifiant personnel n'est envoyé (les joueurs s'appellent « Joueur 1 » et « Joueur 2 »).
- **Robustesse** : le journal est republié à chaque coup (message « conservé » par le relais, donc lisible par un téléphone qui arrive plus tard) et resynchronisé toutes les 5 secondes. Un message perdu, une coupure, un téléphone qui se reconnecte ne posent aucun problème. Un journal reçu n'est adopté que s'il est valide, de cette partie, et s'il prolonge le journal local.
- **Qui joue quand** : Joueur 1 (celui qui crée la partie) donne le premier indice ; chacun ne peut jouer que son rôle. « Rejouer » (Joueur 1) lance une nouvelle partie et prévient le partenaire.

### Vérifier les relais depuis ta connexion

```sh
npm run verifier:relais                          # les relais publics (Node 22 ou plus)
npm run verifier:relais -- ws://127.0.0.1:9001   # un relais de ton choix, par exemple un Mosquitto local
```

Le script fait jouer deux « téléphones » à travers chaque relais et dit lesquels répondent.

## Tests

```sh
npm run test:motssecrets
```

Ils couvrent le moteur et la liaison (faux relais en mémoire : pertes de 60 % des messages, relais en panne, journaux invalides ou étrangers, message conservé, annonce de nouvelle partie…). Le client MQTT a aussi été vérifié contre un vrai broker Mosquitto 2.0 et, dans un navigateur, avec deux téléphones simulés qui jouent une partie complète.
