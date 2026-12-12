// Mots du jeu « Mots secrets » : des noms courants, concrets et évocateurs, d'un seul mot (sans espace ni tiret).
// Liste originale ; la grille en tire 25 au hasard à chaque partie.
const ANIMAUX = `abeille aigle araignée baleine bison buffle canard castor cerf chameau chat chèvre cheval chien cigogne cobra coq corbeau crabe crocodile
cygne dauphin dinosaure éléphant escargot fourmi girafe gorille grenouille guêpe hamster hérisson hibou hippopotame homard kangourou koala lapin léopard
lézard lion loup mouche mouton oie ours panda panthère papillon paon perroquet phoque pigeon pingouin poisson poulet poulpe puce renard requin
rhinocéros sanglier saumon scorpion serpent singe souris taureau tigre tortue vache vautour zèbre moustique mouette lama âne méduse écureuil flamant`

const OBJETS = `aiguille allumette ampoule ancre anneau antenne assiette balai balance ballon bague baguette bâton bidon bijou billet boîte boussole bouteille bouton
bracelet brosse brouette bougie cadeau cadenas cadran canne carte casque casserole ceinture chaîne chaise chapeau chariot chaussure clavier clé cloche clou
collier corde couteau couverture coussin couronne crayon cuillère drapeau échelle écran enveloppe éponge étagère éventail filet flèche flûte fourchette
fusil gant gomme hache hameçon horloge hélice jumelles lampe lanterne lime loupe lunettes marteau masque médaille micro miroir montre moteur nappe
oreiller outil panier pantalon parapluie passeport peigne pelle pièce pinceau pipe plume poêle poignée pompe poupée prise puzzle radio râteau rasoir règle
rideau robinet sac savon scie serrure seringue sifflet tableau tambour tapis tasse téléphone tente tiroir tonneau torche tuyau valise vase verre vis volant`

const NATURE = `arbre aurore avalanche banquise brouillard buisson canyon caverne cascade champ colline comète corail côte cratère désert dune éclair éclipse étoile
falaise feuille fleur forêt fumée glacier goutte grotte herbe île jungle lac lave lune marais mer mine montagne mousse nuage océan orage plage plaine
pluie prairie rivière rocher sable source tempête tornade vague vallée vent volcan neige glace brume soleil`

const LIEUX = `aéroport auberge banque boulangerie cabane café caserne château cimetière cinéma cirque clocher couvent donjon école
église entrepôt ferme forteresse fontaine gare garage grenier hôpital hôtel laboratoire lycée manoir marché mosquée moulin musée palais phare pont port
prison pyramide quai remparts restaurant salon stade station supermarché temple théâtre tour tunnel usine village zoo cave cuisine jardin tombe ruine`

const NOURRITURE = `ananas banane beurre biscuit bonbon bouillon caramel carotte cerise champagne champignon chocolat citron citrouille confiture crêpe croissant
fraise framboise fromage gâteau glaçon haricot huile lait légume miel moutarde noisette noix œuf olive orange pain pastèque pâtes pêche poire poivre
pomme prune raisin riz salade sel soupe sucre tarte thé tomate vinaigre vin yaourt jambon saucisse steak sirop cacahuète cidre`

const PERSONNES = `acteur ambassadeur archer artiste astronaute bandit berger bouffon boucher boulanger capitaine cavalier chasseur chevalier chirurgien clown
cuisinier dentiste détective dragon ermite espion facteur fantôme fée fermier forgeron géant gardien gladiateur héros infirmier jockey juge magicien
maître marin médecin momie moine nain ninja ogre ouvrier pêcheur pilote pirate plombier pompier prince princesse reine robot roi samouraï
sirène soldat sorcier squelette sultan troll vampire viking voleur zombie licorne sphinx centaure lutin génie ange démon`

const CORPS = `bras cerveau cheville cœur coude cou dent doigt dos épaule genou jambe joue langue lèvre main muscle nez œil oreille orteil peau pied poumon
sang tête ventre visage front cheveu barbe ongle`

const DIVERS = `accident alarme argent aventure avion bagage bataille bateau bombe bruit bulle bus cage camion carnaval chance code concert couleur courrier
course danse déchet désordre drame échec énergie équipe escalier fête feu film fusée guerre guitare histoire hiver ombre justice laser légende lettre
liberté loterie magie matin mémoire mensonge métal minuit miracle mission moto musique mystère nuit ordinateur pari parfum passage piano piège
piscine planète poison police poste radar record remède rêve rire route satellite secret silence spectacle sport temps titre tonnerre train trésor
vacances vélo violon vitesse voyage hélicoptère navire traîneau tracteur ambulance football tennis golf ski boxe judo natation rugby marathon`

// Des mots de 8 lettres au plus : sur une grille de 5 colonnes, un téléphone étroit ne peut pas afficher lisiblement « hippopotame » dans une carte
export const LONGUEUR_MAX = 8
export const MOTS = [...new Set([ANIMAUX, OBJETS, NATURE, LIEUX, NOURRITURE, PERSONNES, CORPS, DIVERS].join(' ').split(/\s+/).filter(m => m.length >= 3 && m.length <= LONGUEUR_MAX))]
