# Roadmap
## En-tête des collections
- [x] Fond fortement flouté et petit sachet entier réutilisant le lettrage et les scellages, sans compteurs ni bouton en double. Photos personnelles en fond conservées ; autres en-têtes inchangés.
- [x] Forêt et Jardin vérifiés en 320×740, 393×815 et 1280×1800 : aucune coupe du sachet ni débordement, ouverture/retour et mouvement réduit sans erreur ; 34 tests verts et compilation OK. Téléphone réel non testé.
## Fluidité des collections
- [x] Caler la parallaxe sur les images affichées, mémoriser les mesures, stabiliser les reflets au glissement et limiter les couches actives.
- [x] Défilement de 100 images avec CPU ×4 simulé, ouverture/retour, 393×815 et 1280×1800, mouvement réduit : aucune erreur ; 3 tests verts et compilation OK. Aucun gain avant/après ni téléphone réel mesuré.
## Proposition sur Hôtes du Jardin
- [x] Tester un titre manuscrit en haut dans le ciel, reflet plus net et XP de couleur fixe sans survol.
- [x] Vérifier titre pinceau dans le ciel, reflets et XP stables en 393×815 et 1280×1800, FR/EN, mode réduit, ouverture et seconde collection inchangée. Compilation OK ; téléphone natif non testé.
- [x] Ajouter un test de reflets métalliques/holographiques sélectifs sur les scellages et les bords fleuris du premier paquet.
- [x] Vérifier reflets au pointeur et au défilement, mode réduit fixe, FR/EN, ouverture et seconde collection inchangée en mobile/ordinateur ; compilation OK. Gyroscope/téléphone réel non testé.
- [x] Limiter le nouveau lettrage et le sachet aux couleurs continues à la première collection.
- [x] Vérifier le rendu en 393×815 et 1280×1800, FR/EN et ouverture ; seconde collection inchangée, compilation OK. Téléphone natif non testé.
- [x] Décliner les treize autres sachets : typographies propres, espace dans le décor, scellages continus et holographie sélective.
- [x] Contrôler les quatorze sachets FR/EN en 393×815 et 1280×1800, XP fixes, reflets, mouvement réduit et ouverture Mares ; 23 tests passent. Téléphone réel et gyroscope natif non testés.
## Nouvelles illustrations des boosters
- [x] Créer Récifs, Savane, Canopée et Glaces dans le style des dix illustrations fournies.
- [x] Intégrer les quatorze couvertures via les données partagées ; URLs publiques compatibles avec les apps installées, pointeurs médias conservés.
- [x] Retirer logo, encadré et pastilles ; titres crème mats lisibles et traduisibles sur les illustrations.
- [x] Quatorze images chargées et titres visibles en 393×815 et 1280×1800, titre anglais et ouverture de collection vérifiés ; progression chargée, 24 tests verts. Téléphone natif non testé.
## Permissions au bon moment
- [x] Push après rangement terminé ou action sociale réussie, hors caméra et célébrations ; refus sans erreur.
- [x] GPS silencieux au lancement de Terrain et pendant Capture, demande sur recentrage/scan uniquement ; coordination push/GPS avec une minute minimale, réglages inclus.
- [x] Tests des règles et aperçu mobile/ordinateur : Terrain sans GPS à froid, GPS au clic, push après action simulée, refus sans erreur. Suite générale : 761 tests verts ; permissions système iPhone/Android non vérifiées sur téléphone.
## Graphique saisonnier des espèces
- [x] Courbe mensuelle historique GBIF : zone locale puis pays, aucun repli mondial ni donnée Faunex.
- [x] 16 tests verts ; quatre scénarios navigateur avec GBIF simulé : local, repli pays, masquage, sans GPS. Données réelles du Criquet égyptien contrôlées séparément (13 684 observations en France). Téléphone natif non testé.
## Ouverture caméra sans perte de qualité
- [x] Afficher le flux avant les réglages, conserver la résolution demandée et attendre les réglages au déclenchement.
- [x] Éviter les ouvertures concurrentes et retenir le palier accepté pendant la session.
- [x] Tests caméra et préchargement vérifiés ; viseur affiché pendant des réglages ralentis en 1280×1800 et 393×815, caméra arrêtée à la sortie, aucune photo enregistrée. Téléphone réel non disponible.
## Ouverture plus rapide (1er janvier)
- [x] Suggestions du fil : statut Premium vérifié une fois par explorateur, réponse passée de ~2,9 s à ~0,3 s, mêmes captures dans le même ordre.
- [x] Mes captures : affichage sans attendre les compteurs de découvreurs ni le calcul des badges ; calculs de collections et de groupes mémorisés.
- [x] Fil : suggestions demandées en même temps que les abonnements, compteurs de likes/commentaires/shiny en une requête.
- [x] Lancement : écran d'arrivée chargé pendant la vérification de session, pseudo non relu à chaque ouverture, vignettes gardées en cache sur le site.
- [x] Mesuré en simulant un téléphone (3 mesures, médiane) : Mes captures 9,5 s → 2,6 s, fil 6,6 s → 1,9 s ; aperçu vérifié avec un compte connecté. Téléphone natif non testé.
## Retrait du Guide (31 décembre)
- [x] Supprimer tous les écrans, messages et fichiers client du Guide, sans modifier le serveur.
- [x] Terrain, captures affichées/masquées, scan simulé et anciennes adresses Guide vérifiés en 393×815 et 1280×1800, sans appel Guide ni erreur ; 14 tests de sauvegarde et préchargement verts. Serveur inchangé.
## Allègement Terrain et renard (31 décembre)
- [x] Charger Terrain et les autres onglets uniquement sur intention, pas automatiquement au démarrage.
- [x] Séparer le Guide admin et réutiliser les icônes de captures pendant les zooms.
- [x] Recompresser les cinq renards en gardant dimensions, images par seconde, transparence et durées ; 748 Ko gagnés (14,3 %), images fixes séparées de 12–15 Ko en mouvement réduit.
- [x] Vérifier les 17 tests, Terrain/Guide/fiches et renard animé/fixe dans l'aperçu 393×815 et 1280×1800, zoom et quatre allers-retours sans erreur ; arrêt des écouteurs de boussole à la sortie. Compilation OK ; téléphone natif non testé. Deux moteurs conservés pour préserver fond vectoriel, zones, radar et marqueurs.
## Vérification du rangement (31 décembre)
- [x] Vérifier le trajet normal sur téléphone et ordinateur sans enregistrer de capture réelle.
- [x] Sécuriser les images lentes, le relais sans stockage et la correspondance exacte de la case, sans trou de transparence.
- [x] Contrôler les clics rapides, une seconde photo dans une case éloignée, les interruptions et les animations réduites ; six scénarios navigateur sans erreur, 23 tests de régression.
- [x] Corriger le faux blocage des mentions d'espèce domestique dans une fiche de race, sans confondre les races.
- [x] Restaurer 117 captures vidées par ce blocage (68 Lapin bélier + 49 autres races de lapin), photos et identités conservées ; anecdote et carte vérifiées sur le compte test en mobile et ordinateur.
- [x] Tester les protections des races et le contrôle TypeScript (14 tests verts, compilation OK).
- [x] Rangement : supprimer les changements de luminosité et figer exactement la carte de départ.
- [x] Rangement : une courbe continue, case immobile et rendu final identique avant l'arrivée.
- [x] Rangement : révélation contrôlée sur téléphone (première case et case éloignée) et grand écran avec identification/rangement simulés, sans capture enregistrée ; tests ciblés.
- [x] Comparer six modèles vision sur un banc reconstitué de 240 photos : aucun nouveau candidat n'améliore le compromis précision/vitesse ; Flash = 125 accords, Flash Lite = 97. Modèles de l'app inchangés.
- [x] Conserver les résultats bruts, références sans données personnelles, coûts estimés et limites dans scripts/identification ; 7 tests de score/tarification et contrôle TypeScript du comparateur réussis.
- [x] Araignées-crabes : Araignée crabe → Misumène variable ; Thomise variable → Thomise enflée, descriptions corrigées, photos et XP conservés.
- [x] Examiner les 20 photos Thomisidae/Diaea et la correction en attente : pas de fusion certaine ; fiches conservées, correction annotée et toujours en vérification.
- [x] Collections : filtres retirés, finition collector dorée et sceau pour les terminées, halo pour les récompenses à récupérer, progression intégrée ; carrousel contrôlé en mobile/ordinateur avec états simulés, animations réduites et ouverture conservée (14 tests verts).
- [x] Valider les cases de boosters par espèce, sans multiplier les cases ni mélanger sauvage et domestique.
- [x] Appliquer la même correspondance aux collections épinglées sur les profils.
- [x] Corriger « Choueyte effraie des clochers » avec conservation des captures.
- [x] Vérifier les règles par tests et les collections dans l’aperçu.

31 tests passent (dont les récompenses sur la migration appliquée). Cases Lion et Poisson rouge vérifiées dans l’aperçu mobile et ordinateur avec données simulées. Les 87 captures de l’effraie sont conservées avec photos et état XP inchangés. Téléphone natif non testé.

- [x] Identification : réponses de groupe ambiguës en vérification, consigne œdipodes corrigée (migration + déploiement)
- [x] Regrouper les deux photos de Valentin (Œdipode, Sauterelle marron) dans sa fiche Criquet égyptien

- [x] Corriger la description et l’anecdote de Montagne des Pyrénées avec conservation des 48 captures.
- [x] Empêcher les descriptions d’une autre race malgré un nom scientifique commun, puis vérifier la fiche et les régressions (7 tests ; capture réelle ouverte dans l’aperçu).

- [x] Auditer les fiches chevaux et poneys, distinguer races, doublons et types génériques.
- [x] Fusionner les doublons certains en préservant photos, favoris et progression.
- [x] Corriger les raretés domestiques et les noms anglais manifestement génériques.
- [x] Vérifier les données et documenter les cas à arbitrer.

Chevaux/poneys : 69 fiches examinées, 9 doublons fusionnés (16 photos déplacées ; 84/84 préservées, 70/70 comptes XP/niveau inchangés), 9 raretés et 9 noms anglais corrigés. Fiches génériques et cas ambigus conservés. Vérification en données, sans contrôle visuel.

- [x] Bestiaire : 212 doublons fusionnés, 92 noms scientifiques corrigés, 16 fiches de groupe vides retirées (photos et XP conservés).
- [x] Bestiaire : 8 photos de fiches sans espèce réelle renvoyées en vérification (note pour la modération), fiches retirées.
- [ ] Bestiaire : revue photo par photo des fiches de genre/famille restantes (≈1 100 fiches).

- [x] Identification : audit vitesse (recherche de fiche indexée, journal non bloquant, appel IA en moins sur les petits sujets) ; ~8 s → ~4 s côté serveur mesuré en production.
- [x] Identification : banc d'essai précision sur 275 photos vérifiées ; seuils de la passe profonde conservés, faute de gain démontré.


- [x] Audit perf/legacy, lot 1 : carte (Terrain) chargée à part de Mon Faunex (fichier 418 → 47 Ko compressé), 18 Mo d'images inutilisées retirées, 2 composants et 1 dépendance morts supprimés. Chargement d'une seule langue essayé puis abandonné (aucun gain mesuré, démarrage morcelé en 70 fichiers).
- [x] Audit perf/legacy, lot 2 : automatisme mort des Graines retiré des captures, tirage des quêtes passé sur la clé interne (vérifié : 200 avec la clé, 401 sans).
- [x] 8 tables vides obsolètes et anciennes collections personnalisées supprimées.
- [ ] Test `cardTransitions` « envoie la correction de la photo sélectionnée » : échouait déjà avant ce lot, à examiner.
- [x] Lot 3 : cache d'identification purgé au-delà de 30 jours (276 → 34 Mo), journal d'identification brut gardé 30 jours (604 000 → 223 000 lignes, décisions et corrections gardées à vie), purge nocturne unique ; Graines/Éclats retirées (7 tables, fonctions, tests), XP des leçons inchangé.
- [ ] Non traité, à décider : sauvegardes d'annulation du catalogue (58 Mo, toutes < 3 mois), journaux e-mails/connexions (servent à l'anti-doublon et aux statistiques), index jamais utilisés, thème, lockfiles.

## Refonte de la modération
- [x] File compacte, photo agrandissable et actions avancées repliables.
- [x] Filtres, compteurs et actualisation ; motifs de rejet dédiés.
- [x] Actions des fiches signalées regroupées, sans changement de traitement.
- [x] Contrôler filtres, confirmations et affichage mobile/ordinateur.

## Finition premium (mascotte et micro-interactions)
- [x] Lot A : retour haptique natif sur les petits gestes, double-tap et cœur animé dans le fil, renard pendant l'identification, compteur XP animé.
- [x] Lot B : passage de niveau lumineux avec le renard, renard dans les états vides, image fixe quand les animations sont réduites.
- [x] Lot C : série de jours mise en avant dans les Défis, sons d'interface désactivables (activés par défaut).
- [x] Contrôlé dans l'aperçu mobile (393 px) avec écritures simulées ; 20 tests ajoutés. Non contrôlé : vibrations et sons sur un vrai téléphone, app native.

## Finition visuelle du Concours
- [x] Sélecteur segmenté, titres adaptés, vote compact, participation lumineuse et ticket inscrit, palmarès mis en scène.
- [x] Trois vues et confirmation contrôlées sur mobile et ordinateur ; 4 tests du Concours verts, compilation OK. Aucun vote réel envoyé ; inscription/retrait non exercés.

## Participer épuré
- [x] Retirer les sections et le ticket ; un seul état vide avec renard et action, grille directe ou photo inscrite au premier plan.
- [x] État vide contrôlé sur mobile et ordinateur ; grille éligible et photo inscrite simulées, changement/annulation vérifiés, aucune écriture réelle. Compilation OK et 4 tests verts.

## En-tête du Concours épuré
- [x] Titre libéré, compteur et échéance sur une même ligne, sous-onglets à plat avec soulignement animé.
- [x] Trois onglets et compteur unique contrôlés sur mobile et ordinateur avec animations réduites ; compilation OK, 4 tests verts, aucun vote envoyé.

- [x] Design épuré 80/20 étendu à toute l'app : fond papier, boutons/onglets/pastilles à plat, barre d'onglets opaque au défilement, profil et listes à plat, chargements en trois points, phrase d'explication de la ligue retirée, flamme en feutre dans le carnet.
- [ ] Design épuré : Académie et écrans de célébration gardent volontairement leur relief ; pages publiques (accueil du site, connexion) et écran de capture non retouchés au-delà des styles communs.

## Rappels de retour
- [x] Une ligne de rappels avec choix email et push indépendants.
- [x] Choix push respecté sur navigateur et natif, envois modifiés déployés.
- [x] Interrupteurs contrôlés sur ordinateur et téléphone avec écritures simulées ; 7 tests verts, compilation OK.

## Retrait de l’administration des parcours
- [x] Retirer le bouton, l’éditeur, sa route et ses outils exclusifs sans modifier les contenus ni les progrès.
- [x] Vérifier la modération sur téléphone, l’ancienne adresse (404) et l’Académie ; 31 tests liés passent, sans démarrer de leçon réelle.

## Lisibilité de la modération
- [x] Respecter les proportions des photos dans la file, en plein écran et dans la vérification.
- [x] Clarifier les informations et séparer le refus de correction du rejet de capture.
- [x] Vérifier les interactions et le rendu téléphone/ordinateur.

## Effets de cartes (sans shiny)
- [x] Séparer les récompenses style en Apparition + Contour ; stock disponible converti, 22 tests verts, compte test vérifié avec 1 dans chaque onglet sur mobile et ordinateur, sans consommation réelle.
- [x] Créer les trois familles visuelles et la galerie avec aperçu sur la capture.
- [x] Enregistrer les effets par photo, remplacer le holo existant et conserver W.
- [x] Sécuriser les usages uniques et les récompenses validées.
- [x] Vérifier galerie, rendu, consommation et droits avec tests et aperçu.

Effets : 24 variantes (8 apparitions, 8 holographiques, 8 contours) ; détourage retiré le 2026-12-30 ; galerie vérifiée sur téléphone avec effets simulés, sans consommation réelle. Gyroscope natif et format ordinateur de la nouvelle galerie non exercés. Aucun shiny.

- [x] Shiny : tirage serveur à l'identification (1/200, garantie au 250ᵉ, une seule fois par espèce, jamais pour une espèce déjà possédée), bonus 100 XP, 8 tests verts.
- [x] Shiny : révélation (éclat après le retournement, carte sans cadre, son et vibration), fiche, marque ✦ en grille, mention dans le fil, deux badges ; révélation et fiche vérifiées en mobile et ordinateur avec un shiny simulé.
- [ ] Shiny : à contrôler sur un vrai tirage et un vrai téléphone (vibration, son, inclinaison) ; page des badges et mention du fil non vérifiées à l'écran.

## Chargement partagé et médias à la demande
- [x] Mutualiser le catalogue entre grille et badges, conserver le cache complet en cas d’erreur.
- [x] Éviter le téléchargement automatique de toutes les illustrations sur le site, les garder après consultation (13,1 Mio exclus du précache).
- [x] Vérifier les tests ciblés, l’ouverture connectée (catalogue complet : 11 pages uniques, aucun doublon badges) et le précache de production (7,77 Mio).

- [x] Boosters : direction Jardin validée, déclinaison des autres sachets autorisée.
