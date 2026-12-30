# Académie — parcours thématique du 26 décembre 2026

## Périmètre

- 404 étapes, mêmes identifiants et même ordre, cinq questions chacune.
- Anciennes étapes terminées avant `learning_paths.legacy_until` : contenu antérieur conservé pour la révision ; les tentatives ouvertes ne sont pas réécrites.
- 28 chapitres précédemment structurés espèce par espèce sont regroupés par thème avec leurs questions existantes. Une question qui ne nommait pas son animal le nomme désormais dans son énoncé ; 28 portraits ont été retournés en « Qui suis-je ? » avec les autres animaux du chapitre comme choix.
- Les chapitres déjà transversaux et les leçons thématiques de certains chapitres sont conservés.
- Oiseaux du jardin et Oiseaux des villes : 100 questions écrites à la main en français et en anglais (`authored_chapters.py`).
- Aucun appel à un modèle IA payant ; les autres questions ne sont pas toutes réécrites dans le nouveau ton. Le propriétaire a choisi leur conservation, regroupées par thème, plutôt qu'une génération payante.

## Sources pour les corrections éditoriales

- [Vol des Martinets noirs pendant dix mois, Current Biology, 2016](https://www.cell.com/current-biology/fulltext/S0960-98221631063-6) : certains individus restent en vol toute la phase non reproductrice ; d'autres font de brèves haltes. Ne pas transformer cela en deux ans garantis sans atterrir pour un jeune.
- [Sleeping on the wing, 2017](https://pmc.ncbi.nlm.nih.gov/articles/PMC5206601/) : preuve EEG chez la Frégate du Pacifique, pas chez le Martinet noir ; sommeil en vol du martinet présenté comme probable, non comme directement mesuré.
- [Méta-analyse de la bavette du Moineau domestique, eLife, 2018](https://elifesciences.org/articles/37385) : le lien universel entre bavette et domination n'est pas confirmé.
- [Réplication du test du miroir chez la pie, 2020](https://doi.org/10.1037/com0000223) : ne pas présenter la reconnaissance de soi comme établie chez toutes les pies.
- [Pies et objets brillants, Animal Cognition, 2015](https://link.springer.com/article/10.1007/s10071-014-0794-4) : absence d'attraction inconditionnelle, néophobie et biais d'observation.

## Contrôles

- Publication réelle du parcours acceptée par le garde de contenu, 404 étapes et 2 020 questions relues en base.
- Base isolée : 1–2 substitutions, aucune photo d'autrui, filtre du chapitre, repli sans photos, anciennes versions de l'app, anciennes révisions et tentatives, quota, chrono et récompenses idempotentes.
- Aperçu connecté : vrai parcours et vraie révision de Merle noir ; nouvelles parties simulées pour ne modifier aucun progrès. Photos personnelles chargées (largeur naturelle 800), quatre jeux FR et reconnaissance EN.
- La seule tentative de révision créée par le contrôle a été retirée par son identifiant, sans toucher aux tentatives préexistantes.
- Appareils natifs non testés.

# Ajout du 30 décembre 2026 — chapitres 43 à 47 du parcours

- 5 chapitres, 50 étapes (identifiants `c41-01` à `c45-10`), 250 questions écrites à la main en français et en anglais dans `chapters_2027/` : Les sens des animaux, Intelligences animales, Naître et grandir, Animaux bâtisseurs, L'art de l'esquive.
- Ajoutés à la fin du parcours : aucun identifiant ni ordre existant n'est modifié, `legacy_content` est inchangé.
- QCM et vrai/faux uniquement, sans image ni son. Les mauvaises réponses ont été rallongées pour que la bonne ne se repère pas à sa longueur.
- Ces chapitres n'existent pas dans `legacy_content` : leurs jeux personnels piochent dans toutes les photos approuvées de l'explorateur, sans filtre d'espèces.
- Faits rédigés de mémoire, sans relecture source par source : à faire relire avant toute communication qui s'appuierait dessus.
- Chargement : `build.py` → `academy_content_staging` (COPY) → fusion en une requête → ligne de dépôt supprimée.
