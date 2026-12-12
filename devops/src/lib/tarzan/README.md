# Tarzan — jeu d'aventure 2,5D (inspiration : jeux d'aventure PlayStation de 1999)

Tout est **original** : personnages dessinés au canvas, musique et effets synthétisés (WebAudio). Aucun asset, aucune image, aucun son d'un jeu ou d'un film.

| Fichier | Rôle |
|---|---|
| `niveaux.js` | Données pures des 13 niveaux (12 d'histoire + 1 bonus), chacun avec un identifiant : solides, branches, troncs glissants, lianes, cordes, tyroliennes, plates-formes mobiles (troncs, Tantor), eau, cages de captifs, personnages du film, ressorts/tentes, caisses, totems, ennemis, objets. `ID('tantor')` donne le numéro d'un niveau |
| `moteur.js` | Moteur pur 60 Hz (Node-testable) : marche/saut variable/coyote/tampon, lianes (pendule), cordes, escalade, nage, glisse sur troncs, **tyroliennes** (descente rapide, saut pour lâcher), **plates-formes mobiles** qui emportent le héros, **Tantor** (un plongeon sur son dos = catapulte à coups de trompe), **eau mortelle** et alligators, **cages** de captifs à briser (la sortie reste fermée), personnages qui parlent, plongeon, fruits, lances, couteau, caisses, ennemis, boss (panthère, Clayton), totems, critères de complétion, caméra |
| `progression.js` | Sauvegarde et progression (logique pure) : sauvegarde indexée par identifiant de niveau avec **migration** de l'ancienne sauvegarde (par numéro), pourcentage de complétion par niveau (5 critères) et global, déblocages, succès, **récompense secrète à 100 %** (Tarzan doré) |
| `rendu3d.js` | Rendu 3D (2,5D façon PlayStation) avec three.js : forêt en profondeur, troncs courbes en tubes texturés, Tarzan et animaux en volumes animés, pièces instanciées, brouillard, éclats ; résolution dynamique ; repli 2D si WebGL est absent |
| `textures3d.js` | Textures « peintes » générées par programme : bruit fractal raccordable (mousse, écorce, sentier de terre, roche), feuilles à transparence (palmes, larges feuilles, fougères, mousse suspendue), décors de fond peints par ambiance |
| `decor3d.js` | Géométries organiques : massifs moussus traversés par un sentier (la surface de marche reste celle du moteur), matériau qui mêle mousse (dessus) et écorce/roche (côtés), touffes de feuillage, palmiers |
| `heros3d.js` | Héros 3D (personnage original) : un seul maillage lisse « skinné » sur un squelette (torse, bras et jambes d'un tenant, pas de jointures visibles), visage sculpté, chevelure en mèches articulées, bandeau de liane, collier à dent, pagne en deux pans ; poses par action (accroupi de grand singe, marche, course, galop à quatre pattes, saut en trois phases, réception, lancers, coup reçu, liane, corde, escalade, nage, glisse, plongeon, victoire, chute) ; pieds et poings posés exactement au sol, foulée calée sur la distance parcourue ; cheveux et pagne mus par des ressorts soumis à la gravité ; clignement des yeux ; **variantes** sur le même squelette : Jane, le professeur Porter, Clayton (vêtements, chapeau, lunettes, moustache) et le costume doré |
| `acteurs3d.js` | Personnages 3D originaux : gorilles (Kala, Terk, captifs), éléphanteau Tantor (trompe articulée, oreilles qui battent), cage de captif, câble de tyrolienne et poignée, tente élastique, torche |
| `sequences.js` | **Séquences animées** (données pures) : un petit film original par niveau (4 à 6 plans : caméra, acteurs, sous-titres), plus la fin de l'histoire et une séquence secrète. Elles introduisent les niveaux et se rejouent depuis le menu « Cinéma » une fois les 6 lettres T-A-R-Z-A-N du niveau trouvées |
| `cinema3d.js` | Moteur des séquences : décor 3D (fonds peints, grands arbres, eau, tentes, torches, cages), acteurs (Tarzan, Jane, Porter, Clayton, Kala, Terk, Tantor, animaux, troupeau) animés par les mêmes rigs que le jeu, caméra interpolée, chronologie pilotée de l'extérieur |
| `rendu.js` | Rendu canvas 640×360 logiques (repli 2D) : parallaxe 4 plans, héros/ennemis/personnages dessinés, HUD (santé en liane, lettres, captifs) |
| `effets.js` | Particules (tableau fixe, sans allocation) |
| `entrees.js` | Clavier, tactile, manette (appuis brefs mémorisés) |
| `son.js` | Musique + effets synthétisés, volumes et mute persistants |

Tests : `npm run test:tarzan` (moteur, progression + migration de sauvegarde, robot qui joue réellement les 13 niveaux). Le robot (`outils/tarzan/bot.mjs`) simule l'avenir sur une copie de l'état pour décider quand sauter / lâcher une liane.
