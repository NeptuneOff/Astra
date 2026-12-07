# ASTRA — Référentiel fonctionnel Universe Sandbox 36.4

Référence publique : Update 36.4 du 28 octobre 2026.
Sources : https://universesandbox.com/blog/2026/10/scratching-the-surface-update-36-4/ ; https://universesandbox.com/blog/ ; https://www.universesandbox.com/

Objectif : reproduire les capacités fonctionnelles documentées, sans copier les ressources, le code ni l'interface d'origine. Le plan orbital est 2D ; masses, volumes et lois physiques restent tridimensionnels. Les approximations sont identifiées dans l'interface.

| Domaine | Adaptation Astra | Statut |
|---|---|---|
| Gravité N-corps, temps, trajectoires | Gravité 1/r² en plan, unités astronomiques et SI | Base existante |
| Création, modification, duplication, suppression | Inspecteur complet, presets, génération procédurale | Édition masse/rayon/climat et duplication ajoutées ; procédural à faire |
| Collisions, fragmentation, cratères | Impacts planaires, débris massifs, cartes de surface et bilan énergétique | Fusion seule |
| Matériaux et phases | Fractions massiques, modèles de fusion/vaporisation, couches | À faire |
| Température et climat | Bilan radiatif global, puis cartes latitude-longitude, atmosphère et circulation paramétrée | Bilan global v0.2 ; cartes à faire |
| Relief et océans | Carte 2D de surface et redistribution de l'eau sur une sphère | À faire |
| Marées, rotation, aplatissement, J2 | Spin scalaire normal au plan, modèle de couple et potentiel équatorial ; obliquité climatique indépendante | À faire |
| Limite de Roche, anneaux, comètes, météores | Particules coplanaires, traînée, sublimation et fragmentation | À faire |
| Étoiles, pulsars, supernovas | Modèles d'évolution dépendant de masse, âge, composition ; éjection planaire | À faire |
| Trous noirs | Capture et rayon de Schwarzschild, corrections relativistes contrôlées, lentilles illustratives | À faire |
| Lasers et pression de radiation | Faisceau plan, absorption, pression et chauffe | À faire |
| Galaxies | Modèles de disques, halos analytiques et particules | À faire |
| Scénarios historiques | Éphémérides projetées ; signaler l'erreur due à la projection | À faire |
| Outils, didacticiels, graphes | Historique, mesures, vecteurs, fichiers de sauvegarde exportables | Partiel |
| Partage communautaire | Fichiers et bibliothèque de scénarios plutôt que Steam Workshop | À faire |
| Audio, accessibilité, langues | Musique originale éventuelle, réglages, traductions | À faire |

## Limites de la dimension

- Inclinaisons mutuelles, nœuds orbitaux, précession hors plan, rencontres à altitude différente : impossibles en dynamique strictement coplanaire ; pas de fausse équivalence. Une carte de surface ou une orientation axiale auxiliaire peut représenter les effets climatiques sans ajouter de dynamique orbitale 3D.
- Les effets de lentille, les cratères et les vents sont représentables par des modèles projetés ou des champs sur cartes, non par rendu volumique.
- Réalité virtuelle et vue immersive 3D : hors périmètre, pas d'équivalent strict.
- Les fonctionnalités annoncées pour le futur du jeu de référence (vaisseaux et mégastructures avancées notamment) ne font pas partie de la parité 36.4 tant qu'elles ne sont pas publiées.
- Une fonctionnalité ne sera pas marquée complète simplement parce qu'une approximation existe. Chaque modèle doit disposer de tests numériques et de limites documentées.

## État de parité v0.7.0

| Chantier | Réalisé | Écart restant |
|---|---|---|
| Gravité et navigation | N-corps 2D, caméra, suivi, zoom, temps, focus, sélection | Prédiction N-corps, référentiels relatifs, éphémérides exactes |
| Édition et gestion des univers | Déplacement, vitesse, nom, masse, rayon, climat, duplication, annulation/rétablissement, import/export | Bibliothèque multi-sauvegardes, contexte, tutoriels |
| Orbites | Orbites osculatrices, circularisation, vecteurs | Prédiction intégrée et mesures interactives |
| Impacts | Fusion, chauffage heuristique, fragmentation expérimentale, conservation masse/impulsion | Cratères, fragmentation dépendant des matériaux et géométrie, bilan thermique et validation hydrodynamique |
| Matière et atmosphère | Fer/roche/eau/gaz, pression globale, rayon selon composition | Phases, vapeur, couches, atmosphère détaillée, échappement |
| Surface et climat | Grille latitude-longitude, relief éditable, eau, glace estimée, température | Circulation, vents, précipitations, transitions de phase, cartes réelles |
| Rotation et marées | Rotation visuelle, Roche/Hill, période critique, estimation chauffage | Couples, dissipation orbitale, déformation et rupture physique |
| Étoiles | Rayonnement et aperçu analytique de l'évolution | Évolution dynamique, pertes de masse, supernovas, pulsars |
| Trous noirs | Rayon de Schwarzschild et capture par contact | Relativité, disque d'accrétion, lentilles, évaporation |
| Anneaux, comètes, météores | Génération d'anneaux massifs, estimation de sublimation | Comètes dynamiques, ablation et traînée, fragmentation des anneaux |
| Rayonnement et lasers | Chauffage instantané, estimation de pression radiative | Forces intégrées, faisceau interactif et occultations |
| Galaxies | Disque képlérien simplifié | Distribution de masse étendue, halo, interactions de galaxies |
| Contenu et UX | 8 scénarios, génération procédurale, raccourcis, tactile de base | Scénarios historiques, didacticiels, graphes, audio, réglages, localisation, partage et accessibilité complète |

Les entrées ci-dessus remplacent les statuts historiques du premier tableau. Aucun pourcentage global n'est attribué : une approximation ou une estimation ne vaut pas une implémentation complète. Le critère de sortie de chaque chantier est la fonctionnalité interactive, un modèle documenté, des tests numériques et une vérification navigateur.

## Référentiel v0.12.0 (remplace les états précédents)

| Chantier | Disponible dans le jeu | Écart réel |
|---|---|---|
| Navigation et manipulation | Suivi, focus, caméra, zoom, sélection multiple, actions groupées, contexte, raccourcis, tactile | Caméra cinématique enregistrable et référentiel rotatif complet |
| Temps et univers | Vitesse multi-échelle, snapshots, undo/redo, bibliothèque, import/export, autosave, paramètres persistants | Relecture continue déterministe, partage serveur/cloud, miniatures |
| Mécanique orbitale | N-corps, osculatrices, prédiction indépendante, forces, Lagrange, rapports de périodes, champ, mesure, traces relatives | Éphémérides exactes, prédiction incluant tous les effets, optimisation milliers de corps |
| Relativité | Correction 1PN faible pour masse test, estimation quadrupolaire et dissipation circulaire | Dynamique relativiste complète, coalescence compacte, métrique Kerr |
| Composition | Fer/roche/eau/gaz, rayon et couches à densités fixes, pression, gaz molaires, état eau indicatif | EOS, compression, phase multi-matériaux, chimie, radioactivité, structure stellaire |
| Impacts | Fusion, fragmentation heuristique, chauffe, cratères stylisés, effets visuels | Hydrodynamique, chocs, vaporisation, collisions obliques calibrées, érosion atmosphérique |
| Climat | Rayonnement, albédo, inertie, IR effectif, saisons, occultations, eau/vapeur et chaleur latente | Atmosphère radiative spectrale, cycle jour/nuit résolu, climat couplé local, validations climatologiques |
| Atmosphère | Composition molaire, pression, profil exponentiel, traînée, échappement approché | Atmosphère multicouches, ionisation, vent solaire, ablation physique |
| Surfaces | Relief procédural, eau, glace estimée, cartographie, météo paramétrée (vent, humidité, pluie, nuages) | Navier–Stokes, circulation océanique, glaciers/érosion/volcanisme, géographie réelle |
| Marées et rotation | Rotation, couple simplifié, chaleur, Roche/Hill, rupture, aplatissement estimé | Déformation intégrée au potentiel, marées viscoélastiques, précession hors-plan |
| Étoiles | Presets, durée de vie, seuils, âge, résidus, supernovas, éjecta, HR | Fusion nucléaire, modèles évolution détaillés, vents calibrés, éruptions, magnétosphère |
| Compacts | Trou noir, horizon, capture, Hawking idéalisé, GW, pulsars/magnétars avec faisceaux visuels | Accrétion réaliste, jets, lentilles interactives (formule faible disponible en module), fusion relativiste |
| Petits objets | Astéroïdes, anneaux, comètes avec sublimation et traînée visuelle, traînée atmosphérique | Poussières/nébuleuses, modèles d'ablation et fragmentation des météores, particules nombreuses |
| Galaxies | Disques qualitatifs, populations macro-particules, collision illustrative | Halo de matière noire calibré, galaxies et dynamique à grande échelle validées |
| Contenu | 17 scénarios, dont système solaire, Terre-Lune, Alpha Centauri, TRAPPIST, impacts, disques | Reconstruction historique par éphémérides, contenu exhaustif de l'original |
| Outils/UX | Cartes, graphes, CSV, HR, thèmes, réglages, tutoriel, photo, plein écran, ambiance originale | Traduction exhaustive, accessibilité avancée, textures et effets graphiques plus aboutis |
| Validation | 74 tests de régression et suite Chromium desktop/mobile en CI | Validation scientifique par domaine, tests de charge, validation visuelle étendue |

### Règle de clôture

Aucun modèle n'est considéré comme physiquement équivalent à Universe Sandbox simplement parce qu'il est jouable ou doté d'un preset. Une fonctionnalité est complète lorsque ses interactions, son modèle, sa stabilité et sa validation sont documentés. Les options expérimentales restent désactivées par défaut. Les fonctionnalités 3D hors-plan ne sont pas promises comme reproductibles à l'identique.

## Référentiel v0.20.0 — bilan de couverture

| Domaine | Nouvelles capacités disponibles | Limites restantes |
|---|---|---|
| Navigation | Référentiel orbital tournant, zoom ancré, suivi, manipulation et Workers | Rejeu cinématique enregistré, interface entièrement internationalisée |
| Univers | Liens de partage, bibliothèque, import/export, snapshots | Comptes, cloud, atelier communautaire, replay continu déterministe |
| Éphémérides | J2000 réel (10 objets), import Horizons et commande d'acquisition datée | Dynamique hors-plan, éphémérides historiques intégrées au-delà de l'époque initiale |
| Matériaux | Phases par enthalpie, compression rocheuse, chaleur radiogénique | EOS multi-matériaux sous haute pression, chimie et transfert thermique couplé |
| Impacts | Contacts balayés, rebond rasants, laboratoire SPH 2D indépendant | Couplage hydrodynamique des astres du monde principal, chocs et fragmentation calibrés |
| Atmosphère | Profil à trois couches, traînée, ablation, échappement XUV | Atmosphère spectrale, ionisation, vent solaire MHD, profils réalistes individualisés |
| Surface/climat | Jour/nuit, inventaire glace/eau/vapeur, courants paramétrés, relief importé, érosion, volcanisme stylisé | Circulation 3D ou hydrodynamique résolue, géologie réelle, données topographiques fournies pour chaque planète |
| Étoiles | Vents, bilan masse-énergie, freinage pulsars, éruptions, seuils et résidus | Réseaux nucléaires, modèles stellaires détaillés, MHD et évolution couplée |
| Compacts | Géodésiques Schwarzschild dans un laboratoire, lentille mince, température du disque, réservoir d'accrétion, Hawking/GW approchés | Kerr, champ fort N-corps, fusion et jets relativistes auto-cohérents |
| Performances | 5 000 traceurs sans masse, 5 000 macro-particules massives dans un laboratoire Barnes–Hut, GPU optionnel direct f32 | Passage à l'échelle de tous les modèles et collisions dans le même univers, précision/compatibilité GPU sur matériel varié |
| Visuel | Textures pixel-art de surfaces, éclairage, effets, thèmes, photo | Finition graphique exhaustive, localisation complète et accessibilité avancée |

**Critère de clôture inchangé :** un modèle indépendant ou heuristique ne constitue pas une parité complète. Le moteur principal, les laboratoires et les données de référence sont distingués. Pour la dimension strictement 2D, inclinaisons/nœuds et mouvements hors-plan n'ont pas d'équivalent physique exact.

## v0.22.0 — Écarts réduits

- Hydrodynamique : les collisions du monde principal peuvent maintenant utiliser un calcul SPH normalisé pour estimer les éjectas. Le transfert vers les corps du sandbox reste une approximation symétrique conservant masse et impulsions ; pas de SPH continu ni de fragmentation résolue.
- Prédiction : perturbations orbitales sélectionnées partagées avec le moteur principal ; climat/évolution stellaire et collisions complexes restent exclus.
- Gravité : potentiel J₂ équatorial conservatif, éditable, intégré au moteur et à la prédiction. Pas de termes tesséraux, axes inclinés ni mouvement hors-plan.
- Validation : 124 assertions numériques ; parcours Chromium supplémentaires.

Priorités suivantes : calculs SPH asynchrones et fragmentation mieux résolue ; EOS haute pression ; gestion des effets thermiques couplés ; replay déterministe ; optimisation du moteur interactif et validation GPU sur matériel compatible. La parité à 100 % n'est pas revendiquée.

## v0.23.0

- Caméra cinématique enregistrable : points de vue, interpolations, lecture, prévisualisation, scrubbing et sauvegardes. Reste : export vidéo, cibles mobiles liées aux keyframes, replay déterministe de l'évolution physique.
- Tests : 129 assertions numériques, parcours Chromium étendu à la composition et restauration d'une séquence.

## v0.25.0

- Replay physique : capture d'états complets, lecture, import/export, retour au direct et bifurcation. Reste le journal déterministe complet des commandes utilisateur et le recalcul continu entre images ; la restitution actuelle est par échantillons.
- Expériences reproductibles : durée fixe et découpage des lots indépendant du rendu, identifiants stellaires déterministes depuis un état commun. Reste validation multiplateforme et exécution asynchrone de l'intégralité du moteur.
- EOS : résolution hydrostatique différenciée fer/roche/eau par Birch–Murnaghan, profils et application du rayon. Reste EOS thermique/multiphase sous haute pression, gaz géants, convection, couplage automatique à l'évolution.
- Tests : 147 assertions numériques et parcours Chromium élargi.

Priorités restantes : SPH asynchrone et fragments résolus, couplage thermique, moteur massif à grande échelle, relativité générale, localisation et partage cloud. La parité totale avec Universe Sandbox n'est pas démontrée.

## v0.27.0

- Moteur partagé et Worker : expériences complètes à durée fixe, dont SPH, climat, surfaces et évolution stellaire, déportées hors du fil de rendu ; repli local et interruption. Reste : simulation interactive continue asynchrone et synchronisation des commandes en temps réel.
- Cinéma : export vidéo natif de la scène, 24/30/60 FPS demandés, WebM ou MP4 selon support. Pas d'audio ni de rendu hors ligne déterministe.
- Validation : 153 assertions, tests navigateur du Worker et de l'export vidéo. Les résultats exacts sont disponibles dans Actions.
- Les limites physiques des modèles SPH, EOS et de relativité, ainsi que la limite de 200 corps massifs interactifs, restent inchangées. Le GPU n'a pas encore été validé sur matériel compatible.

## v0.29.0

- Moteur interactif : Worker optionnel avec lot unique en vol, rejet d'états obsolètes, arrêt à la pause et repli local. Reste : optimisation des transferts et du rendu pour des milliers de corps et validation de charge.
- Relativité : géodésiques équatoriales massives et nulles de Kerr, spin signé, ISCO, orbites photoniques, capture. Reste : dynamique relativiste N-corps, métriques variables, accrétion Kerr, jets et coalescence.
- Validation : 160 assertions numériques ; tests Chromium étendus. GPU toujours non validé faute d'adaptateur compatible dans la CI.

## Nouvelle priorité — particules et formation de systèmes (v0.31)

1. Population massive couplée aux astres : première version disponible, 1 024 agrégats, collisions mixtes, accrétion et conversion en astres.
2. Passage à l'échelle : arbre gravitationnel avec contrôle d'erreur, broad phase spatiale pour les collisions, pas hiérarchiques, buffers compacts et Worker persistant ; benchmark 10 000 à 100 000 particules avant toute promesse de débit.
3. Collisions : seuils Q* dépendant du matériau, taille et vitesse, distribution de fragments, modèle de hit-and-run, bilan chaleur/rotation et tests de convergence.
4. Hydrodynamique : SPH auto-gravitant intégré au monde, équations d'état et dissipation des chocs, interactions fluide–planétésimaux et remontée en agrégats résolus.
5. Formation : disque de gaz et poussières, traînée et migration, accrétion et fragmentation, effondrement, formation de planètes/lunes/anneaux ; validation sur scénarios de référence et échelles de temps physiques.
6. UX : création/peinture de populations, histogrammes de masse, diagnostic de croissance, performances et export de données. Le reste des laboratoires devient secondaire à ce chantier.

## v0.32 — Priorité absolue : corps planétaires déformables

SPH continu désormais dans le moteur principal, sans création prédéfinie de fragments : planètes résolues en matière, noyau et manteau, pression, viscosité, chaleur, gravité et interaction réciproque avec les autres populations. Scénarios de Théia et de destruction par marées. Plafond 2 048 particules. Prochaines étapes prioritaires : accélération spatiale/GPU du SPH et de la gravité, intégration conservative plus précise, relaxation hydrostatique, EOS matériaux calibrées, détection et suivi des agrégats liés, tests de convergence des débris et de réaccrétion. Les laboratoires non liés à ce cœur sont secondaires.

## v0.33 — Généralisation et passage à l'échelle

SPH automatique lors des rencontres des corps solides, marées extrêmes, création directe, différenciation fer/roche/eau, absorption par les astres non résolus, capacité 8 192. Arbre gravitationnel symétrique, voisins exacts, cache géométrique et Worker persistant avec diagnostics. Suivi de la structure dominante. Restent prioritaires : SPH GPU, pas adaptatifs locaux, relaxation hydrostatique, EOS et phases physiques, détection des agrégats liés plutôt que simplement connexes, raffinement adaptatif et validation des collisions à grande résolution. Ne pas convertir arbitrairement toutes les planètes éloignées en fluide : cela détruirait les performances des systèmes à grande échelle temporelle.

## v0.34 — Initialisation hydrostatique et résolution locale

Profil de pression initial ajusté au champ discret avec acceptation par résidu, pas SPH local invariant à une translation uniforme des vitesses, diagnostics énergétiques d'agrégats et candidats satellites, scénario de disque de débris et suivi caméra. Raffinement contrôlé des zones chaudes/comprimées sur demande, avec garde énergétique et conservation de masse/impulsions. Restent : relaxation hydrostatique complète, raffinements automatiques et coarsening, suivi individuel des particules liées, validation longue de l'accrétion, EOS multi-phase, accélération GPU et augmentation de la population au-delà de 8 192.

## v0.35 — UX et performance interactive

Accès direct aux expériences depuis la scène, configurateur d'impact, panneau SPH compact, suivi et coloration thermique à portée de clic, qualité de rendu indépendante de la physique. Calcul des coefficients hydrodynamiques préfactorisé, buffers Float64 transférables, cache du fond et groupement du rendu, lots Worker interactifs bornés. Les prochaines priorités physiques restent le SPH GPU, la relaxation complète, l'adaptation automatique de résolution, les EOS matériaux et la validation de la formation naturelle de satellites. Le plafond de 8 192 particules et les limitations 2D demeurent.
