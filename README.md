# ASTRA — Orbital Laboratory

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
