# Kart (jeu de kart façon années 1990)

Jeu original inspiré du genre des jeux de kart PlayStation : aucun personnage, nom, graphisme ou son repris d'un jeu existant.

| Fichier | Rôle |
| --- | --- |
| `kart.js` | Physique d'un kart (pas de 1/60 s) : saut, glissade avec jauge et tapes turbo (3 par glissade, raté si trop tard), réserves de turbo, sauts et atterrissage turbo, caisse TNT sur la tête, masque, personnages et boss |
| `partie.js` | Une course : feux (3 rouges + vert), départ turbo / moteur noyé, boîtes « ? », fruits, plaques turbo, tremplins, objets (fusée, bombe, TNT, fiole, bouclier, turbo, horloge, masque, comète qui vise le premier, versions boostées à 10 fruits), caisses TNT et Nitro posées sur la piste (réapparition après 14 s, esquivées par l'IA), adversaires, remise en piste, tours, classement |
| `pistes.js` | Les 4 circuits (plage, canyon, temple, grotte de lave) : tracé, tunnels, tremplins, plaques, rangées de boîtes, caisses piégées |
| `decor.js` | Décor 3D : route, murs de roche, voûtes et stalactites, statues, torches, braseros, cristaux, lave, palmiers, cactus, portique de départ, halos lumineux |
| `kart3d.js` | Karts 3D (pièces fusionnées, colorées par sommets), volant, effets (flammes, bulle, masque, caisse sur la tête) |
| `persos3d.js` | Pilotes articulés façon mascottes : grosse tête, yeux qui clignent, sourcils, bouche, bras sur le volant, expressions (turbo, peur, saut, joie, tristesse), portraits rendus en 3D |
| `vitrine.js` | Aperçu 3D du pilote choisi dans le menu |
| `jeu.js` | Relie la simulation et le rendu : caméra basse de poursuite, particules, sons, musique, état pour l'interface |
| `musique.js` | Musiques originales jouées par WebAudio : un morceau par circuit (calypso, western, tribal, rock), le boss, jingles de victoire et de défaite ; accélère au dernier tour ; lecture en boucle d'une musique choisie par le joueur |
| `fichiers.js` | Fichiers personnels du joueur gardés dans le navigateur (IndexedDB) : musiques par circuit ou pour toutes les courses, modèle 3D du pilote |
| `modele.js` | Modèle 3D personnel (.glb) : lecture, mise à l'échelle (y compris modèles à squelette), orientation, choix de l'animation (assise ou d'attente par défaut, déplacement de la racine figé pour rester dans le kart), portrait pour le classement |
| `entrees.js` | Clavier, manette, écran tactile → `{ volant, gaz, frein, saut, turbo, objet }` |
| `progression.js` | Sauvegarde : réglages, records, contre-la-montre, trophées de coupe, Aventure (trophées par circuit, boss) |

Interface : `src/pages/Kart.jsx` (menu, Aventure, coupe, course rapide, contre-la-montre), `src/components/kart/Kart.jsx` (course et tableau de bord).

Tests : `npm run test:kart`. En développement, `window.__kart` donne accès au jeu (`avancerSecondes`, `automatique`, `instantané`).
