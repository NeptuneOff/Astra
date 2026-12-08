# ASTRA — Matière & gravité (v0.46.0)

**[Jouer](https://neptuneoff.github.io/Astra/?v=0460)**

Sandbox astronomique 2D consacré exclusivement à la matière SPH auto-gravitante. Les scènes et le placement de nouveaux objets utilisent uniquement le modèle hydrodynamique continu : aucun corps rigide, traceur, modèle de fragmentation prédéfini ni mode N-corps alternatif n'est exposé dans le jeu.

## Utilisation actuelle

- Impact de Théia au démarrage (1 024 particules, en pause), collisions personnalisées, destruction par marées, disque de débris, effondrement gravitationnel, binaire et univers vide.
- Résolution initiale de 256 à 65 536 particules ; masse, rayon, composition et vitesse configurables pour chaque nouvel ensemble de matière.
- Molette : zoom ; glisser : déplacer la caméra ; clic : sélectionner un agrégat ; Espace : lecture/pause ; F : suivi ; Home : vue globale.
- Trois styles visuels du même moteur : surface continue WebGL2, sprites circulaires doux et grains circulaires. Coloration matériau ou thermique ; qualité de rendu indépendante de la physique.
- Raffinement local, suivi des candidats satellites, diagnostics de masse, énergie et agrégats, annulation/rétablissement des modifications, sauvegarde locale, import/export JSON et capture PNG.
- Les modules historiques restent dans le dépôt pour les tests numériques et l'historique du projet, mais le jeu actuel ne les charge pas comme moteurs alternatifs. Les sauvegardes contenant des corps rigides ou des populations héritées sont refusées. Les anciens laboratoires, replay/cinéma et enregistrement vidéo ne sont pas inclus dans cette interface dédiée.

## Expériences et chimie (v0.46.0)

Treize simulations natives dont six nouvelles : impact rasant, impact frontal, anneau auto-gravitant, système triple hiérarchique, rupture centrifuge et formation de sulfures. Bibliothèque filtrable par nom et catégorie.

Neuf matériaux, dont deux nouveaux produits chimiques FeS et NiS. Réactions expérimentales Fe + S → FeS et Ni + S → NiS, désactivées par défaut sauf dans l'expérience de sulfuration. Activation dans l'onglet Matière. Les paquets de matière doivent être voisins et dépasser un seuil thermique effectif. La conversion respecte les rapports molaires, conserve les masses élémentaires et l'impulsion, et ajoute l'enthalpie de formation standard au réservoir thermique. Les lots sont rejetés si la correction énergétique de discrétisation excède 25 % de la chaleur chimique. Sources thermochimiques : [NIST FeS](https://janaf.nist.gov/tables/Fe-023.html), [NIST NiS](https://janaf.nist.gov/tables/Ni-008.html).

Ce modèle est une approximation cinétique par paquets SPH, pas une chimie d'équilibre, un diagramme de phases ou une simulation atomique. Seuil et cadence sont des paramètres numériques expérimentaux. La chimie s'exécute sur CPU après les lots physiques CPU ou GPU ; les produits utilisent le catalogue commun du moteur. Elle peut augmenter le nombre de particules par division conservative, dans les limites du plafond. Les compteurs et l'énergie chimique sont sauvegardés ; les sauvegardes antérieures restent lisibles. Un essai réel de 120 s simulées à 256 particules, graine 0, variation 0 a produit les deux composés (6 réactions, aucun lot refusé, dérive énergétique corrigée du terme chimique -8,55e-7). Les résultats de haute résolution et la cinétique restent non validés.

## Espace de travail (v0.45.0)

Interface inspirée de la navigation d’Universe Sandbox, adaptée au moteur SPH 2D : simulation plein espace, barre d’outils basse, panneaux contextuels superposés, bibliothèque de huit objets recherchables, inspecteur par onglets (objet, mouvement, matière, vue, statistiques). A ouvre l’ajout, M les simulations, I l’inspecteur, V l’affichage, Échap ferme les panneaux et annule le placement. Double-clic : suivi de l’agrégat. Les raccourcis et les outils précédents restent disponibles.

Sept matériaux SPH : fer, silicates, eau/glace, nickel, carbone, soufre, silice. Les fractions massiques doivent totaliser 100 %. Le noyau et les couches sont initialisés par densité décroissante ; chaque matériau possède sa densité nominale, un coefficient effectif de rigidité et un coefficient thermique distinct. Les couleurs, les bilans de composition et les coefficients transmis au GPU proviennent du même catalogue. Les anciens IDs 0–2 et la structure des sauvegardes restent lisibles. Les nouvelles sauvegardes avec IDs 3–6 ne sont pas compatibles avec les anciennes versions du jeu.

Modèle effectif expérimental : pas de diagramme de phases, chimie, résistance solide, vaporisation ou hydrogène/hélium gazeux calibrés. Il ne faut pas interpréter les coefficients de rigidité et thermiques comme une EOS de laboratoire. L’édition de composition se fait à la création ; l’inspecteur mesure ensuite les fractions réellement simulées.

## Haute résolution (v0.42.0)

Le plafond global passe de 8 192 à 32 768 particules, avec des presets à 16 384 et 32 768, expérimentaux et coûteux. Le nombre de particules ne change pas automatiquement pendant la simulation. Les buffers de voisins CPU sont dimensionnés selon la population avec des plafonds mémoire ; les candidats sont construits directement en Int32Array. Le calcul de vitesse circulaire entre ensembles étendus utilise l'arbre symétrique lorsque le produit des effectifs dépasse 250 000, plutôt qu'une boucle quadratique. L'historique est plafonné à 24 Mio par pile et 16 entrées. Les grosses sauvegardes peuvent utiliser IndexedDB lorsque localStorage refuse la taille ; l'export/import JSON accepte jusqu'à 24 Mo.

À partir de 8 192 particules, WebGPU peut utiliser une seconde grille de gravitation 64×64. Les interactions des cellules à proximité (±5 indices) restent directes ; les cellules éloignées s'échangent des forces monopôles aux centres de masse. L'accélération lointaine est identique pour les membres d'une même cellule, ce qui conserve l'impulsion et le moment cinétique à l'arrondi près. Les positions restent dans un domaine normalisé contrôlé. La méthode est approchée, distincte du calcul direct ; un autotest de comparaison GPU direct/grille doit réussir avant l'activation, avec vérification d'impulsion par lot. Le débit est comparé au CPU en mode automatique. Les lots GPU sont limités à deux pas à partir de 16 384 particules ; en cas d'erreur, le moteur revient au CPU. Aucune garantie temps réel sur matériel physique.

Test de développement à 32 768 particules : initialisation ~6,5 s, un pas CPU ~4,5 s (environnement de développement), masse inchangée, erreur absolue d'impulsion ~3,31e-22 dans les unités du moteur, buffer transférable 2 621 440 octets. Les résultats ne sont pas un benchmark d'une carte graphique réelle. Les très grandes scènes restent expérimentales.

## Surface continue et performances (v0.41.0)

Le style « Surface continue · GPU » projette les particules sous forme de noyaux circulaires instanciés WebGL2 dans un champ de densité visuel. Un second shader reconstruit les contours, les couleurs des matériaux et l'éclairage à partir du gradient du champ. La cohésion visuelle est réglable, sans force supplémentaire, sans déplacement de particules ni modification de l'intégration SPH. La résolution du champ est inférieure à celle du canvas pour limiter le coût ; un tampon RGBA16F est utilisé si disponible, sinon RGBA8. Les grains circulaires et les sprites doux restent accessibles. Le mode économique et le mode automatique sur un adaptateur logiciel détecté utilisent le rendu 2D ; le mode maximal permet de forcer le rendu de surface sur un adaptateur compatible. La reconstruction est une approximation graphique, pas une surface moléculaire ni un modèle photoréaliste.

WebGPU physique : les dispatches sont regroupés dans une seule passe compute par lot. La densité et les termes divergence/curl de Balsara sont calculés dans la même boucle de voisinage lorsque les positions changent ; les termes dépendant de la vitesse sont actualisés entre les kicks. L'optimisation réduit les parcours et commandes mais aucun gain FPS sur carte physique n'est encore mesuré. Les diagnostics sont espacés si leur coût CPU est élevé. La télémétrie distingue les pas physiques par seconde, le coût des diagnostics, le moteur graphique et les réservoirs d'énergie cinétique, gravitationnelle, thermique et compressive.

Nouveau test orbital : 160 particules (96+64), graine 4821, variation 35 %, un tour complet en 22 029 pas. Rayon relatif échantillonné entre 1,000000 et 1,001465 ; dérive énergétique totale 1,68e-5, dérive relative du moment cinétique 1,94e-15 ; deux agrégats liés en fin de test. Test limité à ce système et à cette durée.

## Stabilité orbitale (v0.40.0)

Le SPH utilise un limiteur de viscosité artificielle de Balsara sur CPU et GPU pour réduire la dissipation en cisaillement tout en conservant la viscosité des chocs. L'initialisation hydrostatique minimise le résidu des forces discrètes en ajustant la pression froide, sans déplacer les particules ni modifier la masse ou le spin. Sur trois cas de 128, 256 et 512 particules, le résidu après initialisation baisse de 44 à 47 % par rapport à l'ancien profil. Les orbites circulaires sont initialisées à partir de la force mutuelle effective des corps étendus, et le placement refuse les distances inférieures au contact ou à une estimation de la limite de Roche. Cela ne garantit pas la stabilité dans un système multiple.

Le GPU reconstruit les positions et vitesses Float64 à partir des incréments calculés en Float32 plutôt que de réécrire systématiquement leurs valeurs absolues. Le CPU fusionne le calcul des vitesses de signal et du limiteur de viscosité avant le premier demi-pas, ce qui évite un parcours de voisinage redondant.

Cas de régression à 64 particules, deux corps détachés et séparation initiale de six rayons du corps principal : deux révolutions complètes (16 529 pas), distance relative 0,999876 à 1,002060, dérive énergétique totale relative 1,21e-6 et dérive du moment cinétique de l'ordre de 1e-15. Ces résultats ne valident pas toutes les orbites, notamment les systèmes à fort contraste d'échelles, les collisions ou les résolutions élevées. La dissipation physique des chocs et marées reste active. La gravité CPU approximée et la précision GPU peuvent toujours contribuer à des erreurs à long terme.

## Accélération WebGPU SPH (v0.39.0)

Réglages → Calcul physique : **Automatique**, CPU Float64 ou WebGPU Float32 normalisé. Au premier pas, le Worker recherche un adaptateur WebGPU, compile les shaders et vérifie leur résultat sur une collision SPH de référence contre le CPU. En mode automatique, une comparaison de débit sur la scène sélectionne le GPU uniquement si son débit mesuré dépasse celui du CPU d'au moins 12 %. Les adaptateurs logiciels détectés restent sur CPU en automatique ; le mode WebGPU explicite permet de les tester. Le mode GPU utilise des shaders compute pour la densité, pression, viscosité, gravité adoucie, pas temporel global et intégration KDK. La recherche hydrodynamique des voisins utilise une grille de cellules à listes chaînées atomiques ; la gravité reste directe O(N²), par tuiles en mémoire partagée. Les cellules, densités et accélérations gravitationnelles sont réutilisées entre les demi-pas à positions identiques. Les coefficients de pression sont actualisés après modification de l'énergie interne. Les buffers sont réutilisés ; un seul transfert de résultat par lot. Les diagnostics CPU sont espacés à 800 ms en GPU. La population reste plafonnée à 8 192.

Le calcul est exprimé dans un repère barycentrique adimensionné afin de réduire les erreurs Float32. Les propriétés immuables (masse, composition, longueur de lissage, EOS) sont conservées en Float64 côté Worker. Le moteur vérifie l'impulsion linéaire et angulaire par lot ; en cas d'échec, perte du périphérique, écart d'échelles extrême ou dépassement du délai, il revient au CPU depuis le dernier état valide. CPU et GPU ne sont pas bit à bit équivalents : gravité directe GPU contre arbre symétrique CPU à partir de 257 particules, arrondis et ordre d'accumulation différents. Les diagnostics énergétiques restent calculés avec le modèle CPU. Aucun changement de résolution physique n'est imposé. La sélection automatique est empirique sur la scène, pas une garantie de performance.

Profil PC limité : Réglages → Profil PC limité, sélectionne 256 particules pour le prochain chargement, rendu économique immédiatement et calcul automatique. La scène en cours garde ses particules. La télémétrie indique le moteur effectif et le rapport de débit GPU/CPU lorsqu'une comparaison a eu lieu.

Validation Chromium avec adaptateur logiciel WebGPU SwiftShader : exécution effective des shaders, sélection GPU dans le Worker, comparaison des états à la référence CPU. Sur le pas de référence à 128 particules, écart maximal de position normalisé ≈ 5,4e-8 et de vitesse ≈ 1,45e-7. Ces chiffres ne sont pas une mesure de FPS, ni un benchmark de carte physique. Aucun chiffre d'accélération sur le matériel de l'utilisateur n'est affirmé.

## Variations initiales (v0.38.0)

Chaque chargement d'une scène dans l'interface génère une nouvelle graine 32 bits. Intensité initiale 35 %, réglable dans « Variations initiales » ; verrouiller la graine pour répéter la distribution initiale, ou choisir 0 % pour revenir aux conditions standard. La position et la phase d'échantillonnage des particules sont perturbées dans leurs couches de matière ; les masses et les paramètres de spin sont conservés. Le scénario Théia prédéfini varie aussi légèrement la vitesse et le décalage d'impact (à 100 % : ±6 % en vitesse, ±0,08 en décalage géométrique). Les collisions personnalisées conservent leurs paramètres macroscopiques saisis. Les disques varient la distribution et les vitesses initiales. Aucun bruit n'est injecté pendant l'intégration. Graine et intensité sont incluses dans les sauvegardes et l'historique. Une graine reproduit les conditions initiales à scénario, résolution, paramètres et version identiques ; la cadence interactive ne garantit pas des trajectoires bit à bit identiques.

Optimisations : réutilisation des buffers de voisinage et coefficients de noyau, suppression de la construction redondante de l'arbre d'un agrégat unique, suppression des redessins du canvas lorsque les particules, la caméra et les options sont inchangées, limitation des mises à jour DOM de l'échelle. La télémétrie compte les images évitées. Les essais ponctuels sur 2 048 particules ne montrent pas d'accélération CPU nette et reproductible ; les résultats numériques des essais comparatifs sont identiques. Les gains portent principalement sur les allocations et la charge graphique statique.

## Grille gravitationnelle (v0.37.1)

Activée par défaut, la grille se courbe selon le champ newtonien projeté de toute la population SPH, y compris les débris diffus. La matière est agrégée en cellules spatiales pour approximer le champ ; la déformation est bornée, réglable et purement graphique. Elle n'est pas une représentation de la relativité générale. La géométrie est mise en cache et actualisée à cadence limitée, ou lorsqu'un déplacement significatif de la caméra le nécessite. L'option de rendu économique réduit le nombre de cellules et de points de tracé.

## Architecture actuelle

`sph-world.js` définit le runtime exclusivement SPH ; `sph-session.js` conserve l'état du moteur, `sph-worker.js` déporte les calculs, et `sph-render.js` affiche directement les buffers Float64 transférés, sans reconstruire chaque particule en objet JavaScript côté interface. Le fond et les sprites circulaires sont précalculés, les particules hors champ ne sont pas dessinées et la qualité du canvas peut s'adapter au coût graphique. Les diagnostics d'agrégats sont rafraîchis au plus toutes les 250 ms pendant l'évolution. Les coefficients géométriques de gradient SPH et de viscosité sont mis en cache et réutilisés tant que la géométrie ne change pas.

Tests : `node test.js` (232 assertions), `node browser-test.cjs` après installation de Playwright. [Rapport CI validé](https://github.com/NeptuneOff/Astra/actions/runs/47816941478).

Limites : modèle planaire, EOS effective pour fer/roche/glace, gravité approximée par arbre, plafond de 8 192 particules, calcul CPU. Les étoiles, le gaz et les trous noirs ne sont pas actuellement disponibles dans cette interface entièrement SPH ; un modèle hydrodynamique approprié reste nécessaire. Les candidats satellites sont des diagnostics approximatifs, pas une validation de la formation naturelle d'une lune. Les couleurs ne sont pas photoréalistes. WebGPU SPH non implémenté.

## Historique des versions (v0.1 à v0.35)

Les sections suivantes documentent les anciennes fonctionnalités et ne décrivent pas toutes l'interface actuelle.


Un sandbox astronomique 2D indépendant, inspiré par la liberté de manipulation d'Universe Sandbox. Direction artistique : terminal scientifique rétro, grille, étoiles pixelisées, trajectoires persistantes et HUD.

## Démarrage

Ouvrir `index.html` dans un navigateur moderne, avec `physics.js` dans le même dossier. Aucune dépendance, aucun serveur ni compte requis. Pour servir localement : `python -m http.server 8000`, puis http://localhost:8000.

## Contrôles

- Molette : zoom centré sur le pointeur. Glisser : déplacement de la caméra. Clic : sélectionner un corps.
- Espace : pause. F : recadrer. Échap : annuler le placement.
- Six scénarios : système solaire interne/complet, Terre-Lune, binaire, collision, vide.
- Créer des corps avec masse/rayon personnalisés, en orbite locale, au repos ou avec vitesse manuelle (0,5 km/s par pixel glissé).
- Suivre/supprimer un objet, afficher les rayons réels, régler la vitesse, sauvegarder/restaurer localement.

## Physique

Calcul direct N-corps O(N²), gravité newtonienne sans adoucissement artificiel, intégration kick-drift-kick (velocity Verlet), pas adapté aux temps dynamiques et au rapprochement. Unités internes : UA, masse solaire et jour ; affichage SI. Impacts détectés par recouvrement des rayons, fusion parfaitement inélastique conservant masse et quantité de mouvement linéaire ; rayon calculé par addition des volumes. Le bilan énergétique comptabilise la variation mécanique lors de la fusion (ce n'est pas un modèle thermique). L'inspecteur affiche les éléments orbitaux osculateurs à deux corps, pas des prédictions exactes en système N-corps.

Vérification : `node test.js`. Les huit tests initiaux couvrent la période de la Lune (~27,285 j), l'énergie, la quantité de mouvement, la fusion et le budget de calcul. Sur un an simulé, le scénario solaire interne a montré un écart énergétique relatif d'environ 3,56e-6.

## Limites v0.1.0

- Modèle planaire et newtonien : pas de relativité, inclinaisons 3D, marées, rotation, thermodynamique ni évolution stellaire.
- Éléments orbitaux approximatifs initialisés au périastre ; aucune éphéméride datée.
- Fusion simplifiée, sans fragmentation, hydrodynamique ni transfert du moment angulaire orbital vers le spin ; certains impacts rasants rapides peuvent être manqués.
- Pas adaptatif : l'intégrateur n'est pas strictement symplectique lorsque le pas varie. La précision dépend de la configuration.
- 200 corps maximum via l'interface ; ralentissement explicite quand le budget de calcul est atteint.
- Les rayons sont agrandis visuellement par défaut, sans effet sur la physique. Activer « Rayons à l'échelle » pour une représentation géométrique.
- Sauvegarde locale ; pas de synchronisation cloud. Interface optimisée pour ordinateur.

## Déploiement

Hébergement statique compatible GitHub Pages : Settings → Pages → Deploy from a branch → main / (root). Aucun build nécessaire.

## v0.2.0 — Climat radiatif et édition

Placer `climate.js` dans le même dossier que les autres fichiers. L'inspecteur permet de modifier masse, rayon, température, albédo, émissivité IR effective, luminosité et capacité thermique surfacique, et de dupliquer un astre. La température moyenne est calculée par bilan énergétique global, avec intégration implicite et flux des sources lumineuses. L'émissivité effective est un paramètre calibré (pas une atmosphère simulée). La température des étoiles lumineuses est fixée par l'utilisateur ; leur évolution et le chauffage par impact ne sont pas encore modélisés. Le flux est évalué en fin de trame, donc les variations rapides entre deux trames peuvent être sous-échantillonnées. Six tests thermiques supplémentaires portent le total à 14. Voir [ROADMAP.md](ROADMAP.md) pour le référentiel Universe Sandbox 36.4.

## v0.3.0 — Jouabilité et caméra

Ajouter `camera.js` au dossier local. Navigation prioritaire : caméra fluide avec zoom ancré sous le pointeur en mode libre, zoom centré sur l'astre suivi, cadrage géométrique de tous les corps, et suivi stable des déplacements rapides. Sélection et verrouillage sont indépendants ; glisser libère le suivi, zoomer le conserve. Les commandes de temps et de caméra restent accessibles sans panneaux. Sur petit écran, les panneaux sont escamotables, et le geste de pincement est pris en charge.

| Commande | Effet |
|---|---|
| Clic / double-clic | Sélection / focus et suivi |
| F / T | Focus rapproché / suivi ou libération |
| Home | Vue globale |
| Page Up / Page Down | Astre précédent / suivant |
| Flèches / glisser | Déplacement libre |
| Molette / + / - | Zoom |
| Espace / [ / ] | Pause / vitesse |
| L / I | Panneaux outils / objets |
| Échap | Annuler le placement et libérer la caméra |

Recherche d'astres, aperçu de placement, survol, inspecteur repliable. L'édition ne remplace que les champs modifiés, évitant d'écraser une température évolutive par une valeur ancienne. 9 tests caméra supplémentaires (23 tests numériques cumulés) et 11 vérifications d'intégration avec DOM simulé ; aucun test visuel réel dans un navigateur à ce stade.

## v0.7.0 — Sandbox, matière, impacts et surfaces

Depuis v0.3 :
- M/V : déplacement ou édition du vecteur vitesse sur la vue, en pause ; édition numérique du nom, des coordonnées et de la vitesse ; circularisation relative au corps dominant. Ctrl+Z/Y : annuler/rétablir jusqu'à 40 actions (restaure l'instantané complet, pas un rembobinage continu).
- Orbites osculatrices (approximation à deux corps), vecteurs directionnels vitesse/accélération, import/export JSON et sauvegarde avec validation.
- Composition globale fer/roche/eau/gaz, pression hydrostatique, rayon selon densités constantes, rotation, estimations Roche/Hill et chauffage tidal. Les marées ne modifient pas encore les orbites.
- Anneaux particulaires, conversion en trou noir avec rayon de Schwarzschild et capture par contact. Gravité externe newtonienne, sans lentille ni relativité.
- Fragmentation expérimentale activable : débris symétriques, conservation masse/impulsion, seuil heuristique d'énergie spécifique, pas de SPH ni de cratères. Chauffage d'impact simplifié ; pas de bilan thermodynamique complet.
- Systèmes procéduraux reproductibles par graine (hors identifiants) et disque képlérien autour d'un objet central (pas une galaxie réaliste complète).
- Aperçu analytique d'évolution stellaire, chauffage laser instantané, estimations de pression radiative et sublimation (pas encore appliquées aux trajectoires ou à la masse).
- Cartes de surface 48×24 : relief procédural, eau, glace estimée, pinceau relief/chaleur, inclinaison, bilan radiatif journalier. Les cartes ne sont pas géographiques et ne modélisent pas les vents, la circulation océanique ni les transitions de phase énergétiques.

Lancer via GitHub Pages ou ouvrir index.html après avoir cloné tout le dépôt. `node test.js` exécute 40 tests de régression. Deux contrôles statiques du DOM et 21 interactions ont été vérifiés avec un DOM simulé ; pas de test visuel dans un navigateur réel. Voir ROADMAP.md pour les écarts de parité restants.

## v0.12.0 — Laboratoire étendu et modèles expérimentaux

Jouer : https://neptuneoff.github.io/Astra/ . Aucun build nécessaire. Tous les modules JavaScript doivent être présents.

- **UX** : sélection multiple par Maj+clic, déplacement/vitesse groupés, menus contextuels, thèmes, immersion, capture PNG, plein écran, ambiance synthétique originale, raccourcis personnalisés, tutoriel et navigation tactile. Bibliothèque locale (20 univers, dans la limite du quota navigateur), autosave facultatif, retour temporel par instantanés bornés en mémoire.
- **Laboratoire** : prédiction N-corps newtonienne indépendante (budget limité, sans effets expérimentaux), points de Lagrange du problème circulaire restreint, mesures, trajectoires relatives, zone habitable indicative, cartes de champ, rapports de périodes, diagramme H–R et séries temporelles CSV.
- **Objets et scénarios** : comètes, naines brunes/blanches, étoiles à neutrons, pulsars, magnétars et trous noirs (presets simplifiés). 17 scénarios, dont TRAPPIST-1 et Alpha Centauri approchés, impacts illustratifs de Théia et Chicxulub, disque protoplanétaire, disque képlérien et interaction galactique qualitative. Les deux populations galactiques représentent des macro-particules, pas des étoiles individuelles ; aucun halo de matière noire calibré.
- **Matière/climat** : composition atmosphérique molaire, hauteur d'échelle isotherme, densité, structure interne à densités fixes, état de l'eau indicatif, éclipses approximées par recouvrement angulaire. Cycle eau/vapeur global avec chaleur latente et cartes météo paramétrées. L'indice d'habitabilité est un score ludique heuristique, pas une prédiction biologique.
- **Dynamique optionnelle** : marées à couple simplifié avec échange de moment angulaire, traînée dans une atmosphère exponentielle, pression radiative, correction 1PN dans le régime faible pour un corps léger, sublimation limitée, échappement atmosphérique approximatif. Rupture expérimentale à la limite de Roche/rotation. Cratères stylisés pour les petits impacts sur une carte existante.
- **Astrophysique** : évolution stellaire analytique par seuils, changement d'âge, éjection de macro-particules et résidus, supernovas déclenchables. Évaporation Hawking idéalisée (trou noir isolé non chargé, non rotatif), estimation quadrupolaire de puissance et perte orbitale facultative pour binaires de trous noirs quasi circulaires. Aucun calcul de la métrique complète ou du régime de fusion forte.

Les effets avancés sont désactivés par défaut et sauvegardés avec l'univers. Les changements non newtoniens sont comptabilisés dans le bilan mécanique ; ce bilan ne garantit pas la conservation de l'énergie totale avec toutes les approximations. La limite de 200 corps est volontaire : calcul direct O(N²), pas de moteur GPU ni de simulation de milliers d'objets.

### Vérification

`node test.js` : 74 tests de régression. `npm install --no-save playwright && npx playwright install chromium && node browser-test.cjs` : tests Chromium desktop/mobile. GitHub Actions exécute les deux suites à chaque push et fournit des captures. Les tests de navigateur sont des smoke tests fonctionnels, pas une garantie de fidélité visuelle ni de validation scientifique générale.

### Parité fonctionnelle

Voir ROADMAP.md. Astra ne revendique pas une parité complète avec Universe Sandbox, ni des modèles hydrodynamiques, atmosphériques, stellaires ou relativistes de recherche. Les scénarios historiques sont des approximations/illustrations. Les éléments strictement hors-plan n'ont pas d'équivalent exact.

## v0.20.0 — Laboratoires physiques, simulation à grande échelle et éphémérides

### Nouveaux systèmes

- **Collisions** : détection continue sur le segment de dérive Verlet, rebonds rasants optionnels, enthalpie avec chaleurs latentes, compression approximative des corps rocheux, chauffage radiogénique. La détection continue reste une approximation du mouvement accéléré sur chaque sous-pas ; les seuils de rebond/fragmentation sont heuristiques.
- **Hydrodynamique** : laboratoire SPH 2D indépendant (40 à 240 particules), densité surfacique, pression de gaz effectif, viscosité artificielle, autogravité adoucie, transfert de travail thermique et bilan d'énergie. Ce laboratoire ne remplace pas encore le modèle des impacts du monde principal.
- **Relativité** : laboratoire de géodésiques équatoriales Schwarzschild, photons et particules tests massives, horizon, sphère des photons, ISCO, disque mince thermique indicatif. Lentille ponctuelle mince en champ faible interactive. Pas de métrique Kerr ni de relativité générale N-corps.
- **Grande échelle** : jusqu'à 5 000 traceurs sans masse dans l'univers principal ; laboratoire distinct de 100 à 5 000 macro-particules massives avec arbre Barnes–Hut, halo NFW analytique et Worker. Mode WebGPU expérimental direct float32 sans halo, repli CPU si indisponible. Le monde principal conserve la limite de 200 corps massifs interactifs et le calcul direct double précision.
- **Atmosphères et étoiles** : profil hydrostatique à trois couches, traînée, ablation énergétique, échappement XUV paramétré, vents stellaires approchés, bilan de masse-énergie de fusion (pas un réseau de réactions), freinage dipolaire, éruption isotrope, réservoir d'accrétion radiative limité par Eddington. Les pertes de matière représentent un système ouvert ; la matière perdue n'est pas résolue spatialement.
- **Surfaces** : cycle jour/nuit avec bilan radiatif local implicite, eau liquide/glace/vapeur, courants paramétrés, érosion/dépôt conservant la moyenne surfacique, pinceau volcanique stylisé et import de cartes de hauteur. L'image importée est rééchantillonnée en 48×24 cellules ; ce n'est pas un modèle géologique ou climatique de recherche.
- **Jouabilité** : référentiel caméra orbital tournant, prédiction dans un Worker annulable, liens de partage sans compte (petits univers), textures pixel-art originales éclairées par les étoiles, sauvegarde des effets et traceurs.
- **Éphémérides** : scénario J2000, JD 2451545.0 (1er janvier 2000, 12 h TDB), vecteurs réels du Soleil, des huit planètes et de la Lune issus du service NASA/JPL Horizons. Le fichier `ephemeris-j2000.json` est le jeu de données source ; `ephemeris-j2000.js` est sa copie pour le navigateur. Les composantes Z/VZ sont conservées en métadonnées mais exclues de la dynamique. Génération reproductible : `node tools/fetch-ephemeris.cjs 2451545 ephemeris-j2000.json`. Le jeu ne prétend pas prédire les éphémérides réelles après l'instant initial.

### Sources publiques des paramètres

- NASA/JPL Horizons API : https://ssd-api.jpl.nasa.gov/doc/horizons.html
- NASA NSSDCA Planetary Fact Sheet (périodes de rotation arrondies) : https://nssdc.gsfc.nasa.gov/planetary/factsheet/

### Validation

`node test.js` : 116 assertions de régression. GitHub Actions exécute aussi les tests Chromium desktop/mobile, y compris les Workers, les laboratoires, les liens de partage et l'utilisation WebGPU lorsqu'un adaptateur est disponible. La validation WebGPU est explicitement ignorée sans adaptateur.

Le périmètre est celui d'un sandbox 2D jouable avec des modèles de niveaux différents. L'équivalence scientifique et fonctionnelle exhaustive avec Universe Sandbox reste non démontrée. Les modèles expérimentaux sont activables indépendamment ; les laboratoires isolés ne prétendent pas constituer un moteur physique unifié.

## v0.22.0 — Intégration physique dans l'univers principal

- **Impacts SPH** (`coupling.js`) : le nouveau scénario *Impact énergétique SPH* démarre en pause, avec le modèle actif. Lors d'un impact compatible, une expérience SPH normalisée d'environ 80 particules calcule une fraction d'échappement et une vitesse caractéristique. Le moteur génère ensuite jusqu'à huit éjectas massifs symétriques (proxies, pas des agrégats fluides résolus). Les résultats sont refusés si la dérive énergétique normalisée dépasse 8 %, si les contraintes de domaine ou de rotation sont dépassées, ou si la fraction d'échappement est trop faible. Repli vers la fragmentation heuristique précédente. Le scénario de référence donne environ 28,75 % de masse éjectée, avec une dérive du calcul SPH de 3,84 %. Les tests vérifient la masse, les impulsions linéaire et angulaire des corps produits.
- **Perturbations partagées** (`orbital.js`) : le moteur direct et la prédiction Worker utilisent les mêmes options de marées, traînée, atmosphère multicouche, ablation, perte XUV, correction 1PN, radiation, sublimation, échappement, dissipation GW et J₂. La prédiction reste isolée, sans traceurs, sans SPH, sans climat évolutif ni évolution stellaire : elle ne garantit pas une prévision exacte en présence de collisions ou de ces effets.
- **J₂** : potentiel quadrupolaire conservatif dans le plan équatorial, forces opposées entre paires, coefficient réglable par astre (0–0,2). Les valeurs planétaires prédéfinies sont arrondies ; la formule utilise le rayon du corps du jeu (souvent moyen plutôt que le rayon équatorial de référence). Les axes de rotation inclinés, harmoniques supérieures et précession nodale ne sont pas modélisés. Références : https://se.mathworks.com/help/aeroblks/spacecraftdynamics.html et https://doi.org/10.3847/psj/acc9a9 .
- **Régression** : 124 assertions numériques, notamment intégration de collision SPH, coefficient J₂ analytique et comparaison d'une prédiction avec une intégration directe à découpage temporel identique. Les tests Chromium incluent ces nouveaux parcours. Voir les résultats dans GitHub Actions.

Les nouveaux effets sont désactivés par défaut (sauf le scénario de démonstration SPH). Le solveur SPH embarqué est synchrone et borné à 600 sous-pas par impact admissible ; il peut provoquer une brève charge de calcul. Il ne s'agit pas encore d'une hydrodynamique multi-astres continue. Le test WebGPU sur matériel compatible reste à réaliser.

## v0.23.0 — Caméra cinématique

Le bouton **Cinéma** ouvre un panneau de composition non modal. Déplacer la caméra, zoomer ou cadrer un astre, puis enregistrer jusqu'à 30 vues. Chaque transition vers un nouveau point dure de 0,25 à 60 secondes. Les positions sont interpolées avec accélération/décélération, les zooms en espace logarithmique et les angles sur le trajet le plus court. Prévisualisation, réorganisation, suppression, lecture/pause et déplacement dans la séquence sont disponibles. La manipulation manuelle reprend la main ; les séquences sont conservées dans les sauvegardes et liens de partage. Le temps physique reste indépendant (ce n'est pas un replay déterministe de l'univers).

Suite numérique : 129 assertions. Le test Chromium inclut la capture de deux points, la lecture et la restauration de la séquence.

## v0.24.0 — Laboratoire temporel

Le bouton **Replay** ouvre le contrôle temporel. Un enregistrement contient les états complets échantillonnés du monde (corps, paramètres physiques, traceurs, caméra, événements et accumulateur météo), jusqu'à 600 images ou 12 Mo estimés en mémoire. Échantillonnage nominal de 10 Hz ; les pas manuels et la fin d'un lot peuvent ajouter une image supplémentaire. Les modifications nécessitant un checkpoint arrêtent l'enregistrement avant l'édition. Lecture, navigation image par image, export/import JSON, retour à l'état direct et création d'une branche à l'image sélectionnée. L'édition du monde est bloquée pendant l'aperçu ; la branche est annulable par l'historique.

Il s'agit d'une restitution exacte des états échantillonnés, pas d'une interpolation ni d'un recalcul physique entre eux. La lecture avance à 10 images/s, indépendamment du temps astronomique entre images. L'enregistrement est borné en mémoire et n'est pas automatiquement conservé au rechargement : exporter le fichier pour l'archiver.

Le même panneau propose une expérience à durée fixe : durée en jours et intervalle de couplage des modèles. Les lots sont calculés avec un budget fixe de 64 sous-pas par appel ; les lots partiellement exécutés sont repris. L'ordre des lots ne dépend pas du FPS. Les tests comparent deux exécutions depuis le même état initial, avec les mêmes paramètres et le même moteur. Les identifiants des éjectas stellaires automatiques sont maintenant dérivés de l'état du parent. Ce mode ne garantit pas une reproductibilité bit à bit entre plateformes, navigateurs ou versions du moteur.

## v0.25.0 — Équations d'état et structure interne

Dans **Matière et rotation → Structure hydrostatique (EOS)**, le solveur détermine les rayons de couches massiques concentriques différenciées (fer, roche, eau) par itération des équations de masse et d'équilibre hydrostatique. La densité est déduite de l'EOS froide de Birch–Murnaghan d'ordre 3 avec K′=4, les paramètres étant les valeurs effectives du module materials.js. Le profil de pression/densité est affiché et le rayon calculé peut être appliqué explicitement à l'astre.

Domaine : corps différenciés sans gaz dans leur composition, jusqu'à dix masses terrestres. Pression de surface nulle, symétrie sphérique, pas de modèle de température, de convection, de rotation ou de transitions de phase haute pression. Le résultat terrestre de référence est d'environ 6 480 km et 425 GPa au centre ; il s'agit d'une prédiction de ce modèle simplifié, pas d'une donnée observée. La coupe radiale est une représentation 2D d'un corps sphérique physique.

La suite comporte 147 assertions de régression (replay, reproductibilité depuis un état initial commun, EOS, convergence et conservation de masse). Les parcours Chromium couvrent le replay, le partage JSON, les branches, les expériences à durée fixe et l'application du rayon hydrostatique.

## v0.26.0 — Moteur partagé et expériences asynchrones

`world.js` centralise les collisions et l'évolution thermique, stellaire et des surfaces, ainsi que l'intégration des traceurs. Le calcul à durée fixe dans le panneau Replay utilise par défaut `world-worker.js` lorsque les Web Workers sont disponibles. La caméra reste manipulable ; les modifications physiques sont verrouillées pendant l'expérience. Le bouton Interrompre conserve le dernier état reçu. En cas d'erreur du Worker, relancer en décochant le mode isolé pour utiliser le moteur local. Le mode de calcul effectivement utilisé est affiché.

La cadence des messages Worker ne modifie pas le découpage physique des lots. Les tests comparent des exécutions depuis un état commun, vérifient la reprise sur une frontière de lot et les collisions SPH en mode Worker. La simulation interactive ordinaire reste sur le fil principal : ce n'est pas encore un moteur temps réel entièrement asynchrone.

## v0.27.0 — Export vidéo

Dans Réglages, choisir 24, 30 ou 60 FPS puis **Enregistrer une vidéo**. L'enregistrement natif du canvas inclut les objets, effets et mouvements de caméra, mais pas les panneaux HTML ni l'audio. Le bouton REC permet de terminer et télécharger la vidéo (WebM ou MP4 selon les codecs disponibles). Durée maximale de cinq minutes, plafond de 300 Mo ; fréquence effective dépendante du navigateur et du rendu. Une caméra cinématique peut être lancée pendant l'enregistrement. Le navigateur doit prendre en charge MediaRecorder et captureStream.

Validation numérique : 153 assertions. Les parcours Chromium couvrent le Worker, le mode local et l'export vidéo. Voir les résultats de la révision concernée dans Actions. WebGPU reste à valider sur matériel compatible.

## v0.28.0 — Simulation interactive asynchrone

Dans Réglages, activer **Moteur interactif asynchrone (exp.)**. Le Worker reçoit un état physique complet, calcule un lot avec le moteur commun world.js et renvoie le résultat. Un seul lot est en vol ; l'état reçu est comparé à l'état de départ pour éviter d'écraser une modification locale. Pause, restauration et édition interrompent le travail en cours. Caméra, sélection et saisies restent indépendantes du calcul. Le mode local reste disponible et constitue le repli en cas d'erreur. Ce protocole échange des instantanés complets, ce qui impose un coût mémoire et de sérialisation ; il n'est pas garanti plus rapide sur les petits univers. Le retard est limité plutôt que rattrapé indéfiniment, et le débit réel est affiché.

## v0.29.0 — Relativité de Kerr

Le laboratoire relativiste propose Schwarzschild et Kerr équatorial. Spin signé de -0,998 à 0,998, trajectoires massives et nulles, sens orbital, orbites circulaires, capture près de l'horizon et suivi du résidu de l'équation radiale. Les valeurs de l'ISCO et du rayon photonique dépendent du spin et du sens orbital. À a/M=0,9, les ISCO prograde et rétrograde sont respectivement 2,320883 M et 8,717352 M. Le solveur emploie les intégrales de mouvement E et L dans la métrique Kerr, un pas adapté et une intégration radiale de type Verlet. La vue représente les coordonnées de Boyer–Lindquist ; l'intégration s'arrête juste avant l'horizon, puis l'affiche comme atteint. La température du disque reste basée sur Schwarzschild.

Ces géodésiques sont des expériences de particules tests dans une métrique fixe, pas des interactions relativistes entre plusieurs corps. Les géodésiques hors-plan, l'extraction d'énergie, le disque Kerr et la coalescence relativiste ne sont pas inclus.

Suite : 160 assertions de régression, parcours Chromium dédiés à l'activation du Worker interactif et aux orbites Kerr. Voir Actions pour le statut exact de chaque révision.

## v0.31.0 — Population de planétésimaux dans l'univers principal

La priorité d'Astra est désormais la formation de systèmes et les collisions particulaires. Le module accretion.js ajoute jusqu'à 1 024 particules **massives** distinctes des traceurs sans masse. Chaque particule représente un planétésimal ou un agrégat rocheux sphérique (masse, rayon, position, vitesse, énergie interne spécifique, moment angulaire interne). Gravité mutuelle directe en double précision, adoucissement proportionnel aux rayons, réaction gravitationnelle sur les astres principaux, intégration par demi-impulsions et dérive, limite de pas adaptée. Le bilan mécanique comprend l'énergie de la population et les interactions gravitationnelles avec les astres. La rotation interne n'est pas résolue en énergie mécanique.

Dans Matière et rotation, créer un disque autour d'un astre ou un nuage autour de l'origine, régler masse, densité, population, dimensions, rotation, dispersion et graine. Le facteur collisionnel vaut 1 par défaut ; toute valeur supérieure augmente artificiellement les sections de collision (accélération pédagogique, non physique). Les trois scénarios « Disque massif », « Effondrement gravitationnel particulaire » et « Collision de deux nuages massifs » démarrent en pause.

Deux modèles de contact sont disponibles : fusion systématique de référence, ou régimes mixtes. Les collisions lentes peuvent fusionner, les collisions intermédiaires rebondissent avec restitution normale 0,3, les impacts énergétiques peuvent produire trois agrégats. Seuil de disruption approximatif : Q* = 10 kJ/kg + 0,6 G M/R (unités SI), sans calibration expérimentale ; 25 % de l'énergie cinétique relative est allouée aux éjectas lors d'une fragmentation. Les fragments sont des proxies symétriques, pas des morceaux de matière résolus. Masse et quantités de mouvement linéaire et angulaire sont suivies ; le moment angulaire interne n'est pas une rotation de fluide résolue. Les captures par les astres sont inélastiques. La recherche de contacts est balayée mais la résolution de collisions multiples reste séquentielle et approximée au sein d'un pas.

La télémétrie indique masse restante, plus gros agrégat, fusions, rebonds, fragmentations et captures. Le plus gros agrégat peut être converti en astre éditable. Sauvegardes, replay, expériences à durée fixe et Worker interactif incluent la population. La prédiction orbitale isolée ne tient pas encore compte de ces particules.

Limites : O(N²), plafond de 1 024 particules, modèle coplanaire, pas de gaz ni de traînée dans la population, pas de SPH couplé continu, pas de calibration des seuils de disruption par matériau, pas de démonstration de formation planétaire réaliste sur des millions d'années. Il s'agit d'une première base de planétésimaux, non d'une simulation hydrodynamique haute résolution. Voir Actions pour la validation de la révision.

## v0.32.0 — Planètes déformables, SPH continu

Le scénario **Impact de Théia — SPH continu** contient 1 024 particules matérielles massives (768 dans la proto-Terre, 256 dans l'impacteur). **Destruction par marées — SPH continu** propose un autre test. Reprendre le temps pour faire évoluer l'expérience. Dans Matière et rotation, le bouton « Résoudre l'astre sélectionné en matière SPH » remplace un corps planétaire rigide par 32 à 2 048 particules, dans la limite globale de 2 048. La coloration distingue noyau métallique, manteau rocheux ou énergie thermique.

Contrairement aux anciennes collisions à éjectas prédéterminés, les particules évoluent continuellement sous l'effet de leur gravité, de la pression SPH et de la viscosité artificielle de choc. Aucun fragment n'est généré par un script de collision. La gravité agit réciproquement avec les corps rigides et les planétésimaux. Le modèle distingue compression barotrope réversible et chaleur dissipée ; l'équation d'état est effective et bidimensionnelle, non une EOS thermodynamique calibrée pour le fer et les silicates. Le noyau a une densité surfacique initiale supérieure au manteau. Les états sont sauvegardables et le calcul fonctionne dans les Workers existants.

Limites : gravité adoucie directe O(N²), longueur de lissage fixe par particule, pas de résolution 3D, pas de relaxation hydrostatique complète des conditions initiales, pas de transitions de phase ni de résistance mécanique détaillée, pas de capture hydrodynamique des particules SPH par les astres rigides. Les traceurs sans masse ne suivent pas le champ SPH. Le scénario Théia est illustratif, non une reconstruction validée de l'impact lunaire ; aucune formation de Lune n'est garantie. Le moteur WebGPU précédent ne calcule pas encore ce fluide. La suite étendue contient 177 assertions numériques et des tests Chromium de conversion, sauvegarde et exécution Worker.

## v0.33.0 — SPH automatique et accélération spatiale

Le moteur résout automatiquement les corps solides lors d'une approche de collision (avant le contact) ou d'une approche de marée extrême. Il conserve les astres rigides éloignés pour ne pas imposer le pas hydrodynamique à tout un système planétaire. Les modèles historiques de fragmentation désactivent cette résolution automatique. Les astres solides peuvent également être créés directement en SPH ou convertis depuis l'inspecteur. Fer, roche et eau sont répartis en couches avec conservation des masses et du moment cinétique initial. Les corps gazeux, étoiles et trous noirs restent des corps non résolus ; ils peuvent absorber les particules SPH, avec conservation de masse et d'impulsion linéaire. Ce n'est pas une simulation hydrodynamique de ces hôtes.

La capacité SPH passe à 8 192 particules, avec choix 1 024 / 2 048 / 4 096 / 8 192 pour les scénarios. Le moteur utilise un arbre spatial symétrique pour la gravitation lointaine et une recherche exacte des voisins SPH ; les petits systèmes utilisent une gravité directe. La gravité approchée préserve les forces opposées entre groupes et les moments cinétiques à l'arrondi près. La géométrie, les voisins et les forces gravitationnelles sont réutilisés tant que les positions ne changent pas. Le Worker interactif conserve son état entre requêtes compatibles et calcule les diagnostics d'énergie et de structures. Les structures connexes de matière sont détectées et la caméra peut suivre la masse dominante via « Matière ». Une structure connexe n'est pas nécessairement gravitationnellement liée.

Mesures ponctuelles dans l'environnement de développement : forces sur 1 024 particules, 275 ms en direct contre 67 ms par arbre (écart RMS ~6 %) ; sur 2 048, 103 ms à froid puis 9 ms avec géométrie inchangée. Ces chiffres ne sont pas un benchmark FPS ni une garantie de performance sur un PC. Le calcul SPH reste sur CPU ; WebGPU dédié, relaxation initiale, EOS calibrées, évolution longue et validation de la formation de satellites restent à développer. La suite comprend 193 assertions, dont la résolution automatique, la capacité 8 192, l'absorption, la conservation et le rendu d'une scène de 4 096 particules dans Chromium.

## v0.34.0 — Matière, équilibre et formation de satellites

Les nouveaux corps SPH bénéficient d'une initialisation hydrostatique approchée : intégration radiale de la pression nécessaire à partir de la gravité adoucie de la discrétisation et du terme centrifuge, puis ajustement des densités de référence. L'ajustement n'est accepté que s'il réduit le résidu RMS des forces internes. Cette procédure ne déplace pas les particules et conserve la masse, les vitesses et le moment cinétique ; elle n'est pas une relaxation complète vers l'équilibre. Sur les essais initiaux à 128, 512 et 1 024 particules, la réduction du résidu est d'environ 11 à 20 %. L'EOS reste effective et 2D.

Le pas SPH utilise les vitesses de signal locales des voisins, leur approche et l'accélération propre, ainsi qu'une contrainte de proximité/vitesse relative pour les corps rigides. Il ne dépend plus de la vitesse globale des systèmes éloignés. Les amas connexes sont analysés par énergie cinétique interne, thermique, compression et potentiel gravitationnel : un bilan négatif signale un agrégat potentiellement auto-lié, sans garantir que chacune de ses particules le soit. Les satellites candidats doivent avoir une orbite relative liée, un périastre extérieur aux rayons et à une limite de Roche indicative. Le nouveau scénario « Disque de débris et satellite SPH » fournit un satellite initial et un disque ; ce n'est pas une preuve de formation spontanée d'une lune. La caméra peut suivre le candidat détecté.

Le bouton « Raffiner les zones comprimées / chaudes » subdivise une fraction des particules selon la compression et l'énergie thermique. Deux enfants de masse moitié, vitesses identiques et positions symétriques, avec longueur de lissage divisée par racine de deux ; préservation de la composition, de la masse et des impulsions. Maximum 256 nouveaux éléments par opération, au plus un huitième de la population, plafond global 8 192. Le raffinement est refusé si la variation énergétique normalisée par |E| + |Ugrav| dépasse 2 %. Ce contrôle ne constitue pas une conservation exacte de l'énergie ni un raffinement automatique continu. Le rendu thermique utilise une palette de 24 niveaux. La suite étendue contient 204 assertions ; les résultats par révision sont disponibles dans Actions.

## v0.35.0 — Interface orientée collisions et optimisation

Le bouton **Impacts** dans la barre de scène ouvre les expériences particulaires (Théia, marées, disque de débris, effondrement) et un configurateur de collision SPH. Celui-ci accepte les masses, rayons, vitesse relative initiale, décalage géométrique et résolution globale. Les positions et vitesses initiales sont barycentriques ; la vitesse et l'angle réels au contact évoluent sous la gravité. Le rayon et la masse sont indépendants : des valeurs non réalistes restent possibles. Démarrage en pause ou immédiatement. Annuler permet de récupérer l'univers précédent. Le panneau **Matière SPH**, repliable, apparaît dans la scène dès qu'il existe des particules ; compteur, agrégats liés, suivi de la masse dominante et du satellite candidat, coloration thermique et raffinement accessibles sans chercher dans les inspecteurs. Les réglages de rendu offrent une option économique plafonnée autour de 30 images/s et une résolution de canvas à un pixel par pixel CSS, sans réduire la résolution physique.

Optimisations : pré-calcul des coefficients de pression par particule (au lieu de divisions répétées par paire), palette thermique et changement de couleur groupé, projection SPH avec trigonométrie calculée une fois par image, fond étoilé mis en cache. Les Workers renvoient la population SPH dans un Float64Array transférable (80 octets/particule), reconstruit avant validation ; les requêtes compatibles réutilisent l'état du Worker sans reconstruire un instantané complet côté UI. Le Worker interactif peut enchaîner jusqu'à huit lots physiques en une requête dans une fenêtre souple de 65 ms ; un lot individuel peut dépasser cette fenêtre. L'exécution à durée fixe garde son découpage de référence. Mesure ponctuelle à 2 048 particules, huit appels de forces à géométrie inchangée : avant 71–74 ms, après 56–63 ms ; écart RMS relatif des accélérations ~1,2e-15. Pas un benchmark FPS ni une garantie sur matériel utilisateur. Le plafond de 8 192 SPH est inchangé ; GPU SPH non implémenté.

Suite étendue : 211 assertions numériques, tests Chromium de création personnalisée, commandes rapides, rendu économique et accès mobile. Voir Actions pour le statut exact de la révision.

### Experimental expanded CPU capacity

Append `?experimentalCapacity=1` to the game URL to expose the 131,072-particle option. The ordinary game remains capped at 65,536. Above 65,536 the session explicitly stays on CPU Float64 (compiled gravity/hydrodynamics available); GPU expanded-capacity validation and physical resolution convergence remain open. Experimental local saves use separate storage keys; exported version-3 saves above the normal capacity require the experimental mode to import. Expect high memory and initialization costs. This opt-in is not a real-time performance guarantee.

### Experimental quadrupole gravity (CPU)

[Open quadrupole mode](https://neptuneoff.github.io/Astra/?v=0461&experimentalGravity=quadrupole). Uses the same symmetric quadrupole force/potential model as the Node prototype, with strict Float64 WebAssembly and same-model JavaScript fallback. GPU physics is disabled in this mode. Experimental saves carry the gravity-model identifier and use isolated storage; switching model requires a fresh scene. Normal monopole mode and legacy saves remain unchanged. This mode is experimental, not a proof of lunar formation or long-term convergence.

### Experimental GPU residency

In Settings, enable **Résidence GPU expérimentale** explicitly. It is off by default and incompatible with quadrupole CPU physics and active chemistry. Compatible batches reuse particle and geometry buffers with bounded checkpoints; statistics show actual uploaded particle data and whether geometry was rebuilt. The CPU fallback, normal GPU mode, and existing capacity limits are unchanged. This option is not a hardware performance or long-duration stability guarantee.

## Laboratoire chimique local (alpha 0.1)

`chem-lab.html` : grille indépendante de 96 × 64 cellules, 16 espèces, cinq réactions équilibrées, mélanges molaires, conduction, diffusion et transitions eau/glace/vapeur à pression de référence. Bilans de matière élémentaire et d'énergie incluant apports et retraits. Valeurs thermochimiques arrondies : [OpenStax Chemistry 2e, annexe G](https://openstax.org/books/chemistry-2e/pages/g-standard-thermodynamic-properties-for-selected-substances), données FeS/NiS de référence du moteur SPH. Capacités thermiques constantes et cinétiques illustratives, pas de prédiction expérimentale. Le laboratoire ne modifie pas le solveur SPH ou ses sauvegardes. Prochains lots : transport mécanique local, phases supplémentaires, catalogue extensible et couplage conservatif avec le SPH.

### Laboratoire alpha 0.2 — transport local

Option de gravité locale (9,81 m/s²), tassement des poudres et écoulement de l'eau en cellules, capacité volumique indicative de 2 mL et parois isolantes. Les flux échangent l'enthalpie et le potentiel gravitationnel ; les apports et changements de champ sont comptabilisés. Les lois de mouvement sont cellulaires et dissipatives, sans résolution de la quantité de mouvement ou pression, et les densités/volumes sont approximatifs. Le preset sable/eau montre la sédimentation. Le mode statique précédent est conservé.

### Laboratoire alpha 0.3 — gaz

Flux de gaz activable, pression idéale P=nRT/V accessible et mélange diffusif par concentration, transport spécifique de la vapeur, expérience de deux compartiments reliés par une ouverture, carte logarithmique et lecture en Pa. Volume de cellule 2 mL, minimum numérique de 2 % de porosité ; pas d'équation d'état dense, de travail pdV explicite, de vitesse du gaz ou de propagation acoustique. Le ledger conserve l'enthalpie de référence et le potentiel du modèle, non une énergie totale de Navier–Stokes. Mode précédent conservé.

### Laboratoire alpha 0.4 — catalogue et enthalpie multi-matériaux

36 espèces, neuf réactions équilibrées, 13 fusions métalliques plus les transitions de l'eau. Inversion de l'enthalpie par morceaux, paliers de chaleur latente et fractions solide/liquide propres à chaque espèce, écoulement de la fraction fondue, recherche et filtres de matériaux. Références arrondies : [IUPAC DSC](https://doi.org/10.1351/pac200678071455), [OpenStax thermochimie](https://openstax.org/books/chemistry/pages/g-standard-thermodynamic-properties-for-selected-substances). Certaines propriétés minérales et métalliques sont des approximations de littérature ; aucune cinétique calibrée, aucun diagramme d'alliage, pas de vaporisation des métaux ni de dépendance de la fusion à la pression. Densité liquide métallique approximée par la densité solide, capacité thermique constante.

### Laboratoire alpha 0.5 — dissolution et cristallisation

37 espèces internes dont 36 directement déposables. NaCl solide et équivalent neutre NaCl(aq), limite de dissolution constante de 0,36 kg/kg d'eau liquide (référence proche de 25 °C : [PubChem](https://pubchem.ncbi.nlm.nih.gov/compound/Sodium-Chloride)), enthalpie de dissolution arrondie +3,9 kJ/mol. Transport du soluté avec l'eau liquide, précipitation en cas de perte du solvant, carte de salinité, bilan des événements. Modèle illustratif : pas d'ions indépendants, pas de courbe de solubilité variable, pas de dépression cryoscopique ni d'élévation du point d'ébullition, volume partiel et cinétique approximatifs. Ces limites ne doivent pas être interprétées comme une prédiction d'équilibre réel.

### Laboratoire alpha 0.6 — électricité locale

Réseau résistif quasi-statique sur la grille, conductances effectives illustratives selon matière, température et fraction liquide, bornes imposées 0–12 V, solveur de Kirchhoff par gradient conjugué préconditionné, chauffage Joule comptabilisé comme apport externe. Les composants flottants ou ouverts ne dissipent pas. Une résolution non convergée suspend la chauffe. Cartes de potentiel et puissance, expérience de résistance en carbone. Aucun calcul de champ électromagnétique, charge dynamique, arc, électrolyse ni paramètres de conductivité calibrés. Le moteur astronomique reste inchangé.

### Laboratoire alpha 0.7 — table périodique

118 éléments référencés selon l'IUPAC, recherche par symbole/nom/Z, distinction corps simple simulable, composé seulement, référence non simulée. Neuf corps simples supplémentaires (B, Cr, Mn, Co, Mo, Pd, Pt, Kr, Xe), propriétés de référence arrondies, phase fixe et capacité thermique constante. 46 espèces internes dont 45 déposables. Les autres éléments ne reçoivent pas de propriétés fictives et ne sont pas déposables. Les références ne constituent pas une simulation nucléaire ni une couverture chimique exhaustive.
