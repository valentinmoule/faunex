# Grand ménage du Bestiaire — deuxième lot

Lot appliqué : `bestiary-lot2-2026-12-11`.

## Analyse individuelle

652 photos examinées : Coccinelle, Sauterelle, Stéatode, Charançon et Bousier.
85 propositions avec un binôme et une confiance d'au moins 80 ; 567 autres résultats laissés en place, dont deux erreurs d'analyse.

81 photos rangées dans 25 fiches existantes par correspondance scientifique exacte :

| Fiche source | Photos rangées |
| --- | ---: |
| Stéatode | 22 |
| Sauterelle | 21 |
| Coccinelle | 21 |
| Charançon | 13 |
| Bousier | 4 |

Les quatre propositions sans fiche existante restent en place : `Jekelius intermedius`, `Cryptorhynchus lapathi`, `Scarabaeus laticollis` et `Rhacocleis germanica` (une photo chacune). Leur ajout nécessitera une identité et une rareté GBIF/UICN vérifiées ; aucune fiche Commune par défaut créée.

## Application et contrôles

- Transaction unique, source encore approuvée et inchangée exigée, exactement 81 reclassements exigés.
- Fonction existante `reclassify_generic_capture_to_reference`, sauvegardes individuelles dans `catalogue_update_snapshots` ; aucun changement de règles ou de déclencheurs.
- Relecture après application : 81 captures sauvegardées et retrouvées ; zéro photo, statut ou XP de capture altéré ; XP et niveau inchangés pour les 81 explorateurs concernés.
- Aucune capture supprimée ou envoyée en modération ; aucune fiche source supprimée puisqu'il reste des photos à examiner.
- 20 tests de `genericCaptureGroups.test.ts` passent.
- Recherche et ouverture de `Steatoda nobilis` vérifiées dans le Bestiaire connecté, photos communautaires visibles, aucune erreur navigateur. Vérification en lecture seule ; présentation initiale passée localement.

## Suite non appliquée

571 photos du lot restent en place (567 sans identification suffisante et quatre sans fiche cible). Le reste des fiches de groupes du Bestiaire n'a pas été examiné dans ce lot ; aucun rangement par espèce la plus commune ou la plus proche.