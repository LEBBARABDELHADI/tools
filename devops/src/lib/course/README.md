# Course 3D (jeu « Course »)

Course de voitures en 3D sur le Circuit des Cimes. Tout est généré par code : aucune image, aucun modèle 3D, aucun son externe.
Les voitures (Aster GT, Vega RS, Orion S, Taurus V8), le circuit et les pilotes sont fictifs.

## Organisation

| Fichier | Rôle |
| --- | --- |
| `piste.js` | Circuit : courbe 3D (Catmull-Rom centripète), relief, largeur, dévers, projection d'un point sur la piste, surfaces (asphalte, vibreur, gravier, herbe), ligne de course de courbure minimale |
| `voiture.js` | Les quatre voitures et leur simulation (pas fixe de 1/120 s) : modèle bicyclette, pneus de type Pacejka avec ellipse d'adhérence, transfert de charge, appui aérodynamique, moteur et boîte, ABS, antipatinage, contrôle de stabilité |
| `ia.js` | Pilotes de l'ordinateur : profil de vitesse (adhérence, freinage, accélération), contrôleur de Stanley, dépassements |
| `course.js` | Une course : feux de départ, collisions (rectangles orientés), tours, classement, remise en piste, résultats |
| `fiche.js` | Fiche technique mesurée avec la simulation (0-100, freinage, tenue de route) pour le garage |
| `progression.js` | Sauvegarde locale (`react-blocs-course`) : réglages, meilleur tour par voiture, statistiques |
| `camera.js` | Direction de la caméra de poursuite (mélange du cap et de la direction réelle, sans retournement au passage de ±π) |
| `entrees.js` | Clavier, manette et écran tactile fusionnés en `{ volant, gaz, frein, freinMain, replacer }` |
| `son.js` | Sons synthétisés avec WebAudio (moteur, pneus, vent, chocs, bips) |
| `geo3d.js`, `carrosserie.js`, `roues3d.js`, `defs3d.js`, `voitures3d.js` | Construction des voitures : carrosserie lissée par sections, habitacle, passages de roues, roues, feux, rétroviseurs, ailerons |
| `textures3d.js`, `circuit3d.js`, `scene3d.js` | Circuit 3D (route, vibreurs, gravier, glissières, tribunes, arbres, portique), ciel, ombres, reflets |
| `jeu3d.js` | Relie la simulation au rendu : caméras, fumée des pneus, sons, résolution dynamique, `instantané()` pour l'interface |
| `salon3d.js` | Plateau tournant du garage |

Interface : `src/pages/Course.jsx` (garage et réglages), `src/components/course/Course.jsx` (course), `src/components/course/Salon.jsx`.

## Conventions

- Repère monde : x vers l'est, z vers le sud, y vers le haut. Cap ψ mathématique : l'avant est `(cos ψ, −sin ψ)`, la gauche `(−sin ψ, −cos ψ)`.
- Volant positif = vers la gauche ; dévers positif = relevé pour un virage à gauche.
- Repère d'une voiture 3D : x vers l'avant, y vers le haut, z vers la droite, origine sous le centre de gravité, au niveau du sol.
- Les modules de simulation (`piste`, `voiture`, `ia`, `course`, `fiche`, `progression`) n'utilisent ni le DOM ni three.js : ils sont testés avec Node.

## Tests

```
npm run test:course
```

Vérifient le circuit (fermeture, projection, ligne de course), les voitures (0-100, vitesse de pointe, freinage, adhérence en virage, stabilité numérique),
la course (départ, tours, collisions, classement, remise en piste), la fiche technique et la sauvegarde.

En développement, `window.__course` donne accès au jeu en cours : `avancerSecondes(s, entrée)` simule sans dessiner,
`automatique()` fait piloter le joueur, `instantané()` renvoie l'état affiché par l'interface.

## Limites connues

- Le circuit est unique. Pas de météo, de dégâts ni de multijoueur.
- Les performances sur téléphone dépendent du processeur graphique : la résolution s'adapte automatiquement pendant la course (qualité réglable dans le garage).
- Le pilotage par inclinaison du téléphone n'est pas proposé.
