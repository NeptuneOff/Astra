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
