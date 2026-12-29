# Araignées-crabes — 29 décembre 2026

## Corrections appliquées

- `Araignée crabe` / `Misumena vatia` → `Misumène variable`, par `apply_approved_catalogue_rename`, sauvegarde `spiders-cleanup-2026-12-29-misumena`.
- `Thomise variable` / `Thomisus onustus` → `Thomise enflée`, par `catalogue_fix_tile_identity`, sauvegarde `spiders-cleanup-2026-12-29-thomisus`.
- Descriptions et anecdotes françaises corrigées dans `species_profiles` et les captures de l’identité correspondante. Noms anglais conservés.
- XP/niveau comparés juste après chaque renommage : 288 comptes et 25 comptes respectivement, aucune différence.

## Revue des groupes

20 photos examinées : Thomise (11), Araignée verte (6), Araignée-citron (1), Araignée-fleur (1), Diaea (1). Certaines montrent des saltiques ou d’autres familles, d’autres sont trop petites ou ne montrent pas les caractères d’espèce. Aucune fusion vers une espèce supposée ; aucun fichier photo supprimé.

La correction `4d7811a2-c687-4344-9ab3-956baefa78e7` reste en attente, avec une note de revue expliquant les deux noms canoniques. La photo ne suffit pas à trancher sûrement entre les espèces.

L’ancien libellé Araignée crabe contient 11 captures dont le nom scientifique diverge de Misumena vatia (3 Philodromidae, 7 Thomisidae, 1 Xysticus cristatus). Le renommage approuvé préserve ces scientifiques : ne pas les convertir en Misumena vatia en bloc. Les deux essais avec `catalogue_fix_tile_identity` ont échoué atomiquement ; aucun changement de ces essais n’a été conservé.

## Références consultées

- European Society of Arachnology : https://european-arachnology.org/esa/?p=2005
- Thomise enflée : https://biodiv.sone.fr/spip.php?article124=
- Thomisus onustus : https://araneae.nmbe.ch/data/940
- TAXREF donne aussi le vernaculaire « Thomise replet » : https://taxref.mnhn.fr/taxref-web/taxa/1604

Pas d’appel IA payant pour cette passe.