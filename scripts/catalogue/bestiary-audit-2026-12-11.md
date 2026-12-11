# Audit transversal du Bestiaire — 11 décembre 2026

Premier lot certain, et non nettoyage exhaustif des 10 183 fiches restantes. Aucune analyse IA payante, aucune modification de règle de capture.

## Changements appliqués

| Source | Destination | Identité scientifique inchangée | Photos déplacées |
| --- | --- | --- | ---: |
| Olios | Araignée-chasseuse | Olios argelasius | 1 |
| Hamster domestique | Hamster doré | Mesocricetus auratus | 1 |
| Lézard à queue épineuse | Fouette-queue épineux | Uromastyx acanthinura | 4 |
| Étourneau luisant | Stourne bronzé | Aplonis panayensis | 1 |
| Pigeon roseicapille | Ptilope à diadème | Ptilinopus regina | 1 |
| Syritta pipiens | Syrphe porte-pipe | Syritta pipiens | 1 |

Deux corrections françaises : Stourne bronze → Stourne bronzé ; Alano espagnole → Alano espagnol.
Trois corrections anglaises : Beaglier (anciennement Picardy Spaniel), Gecko à queue de feuille / Uroplatus henkeli (anciennement Satanic leaf-tailed gecko → Henkel's leaf-tailed gecko), Stourne bronzé (Asian glossy starling).

Sources : [Stourne bronzé, Oiseaux.net](https://www.oiseaux.net/oiseaux/stourne.bronze.html), [Uromastyx acanthinura, Reptile Database](https://reptile-database.reptarium.cz/Uromastyx/acanthinura). Le signalement « Nole de la menthe » n'est pas une faute : nom confirmé par [EPPO](https://gd.eppo.int/taxon/NOLACR), fiche conservée.

## Garanties et vérifications effectuées

- Lot privé de sauvegarde : `bestiary-2026-12-11` ; fiches, photos, progression, favoris et relations affectées archivés avant modification.
- Six doublons retirés, neuf photos déplacées, aucune collision entre deux fiches chez un même explorateur.
- Contrôles transactionnels exécutés : identité scientifique exacte des sources/destinations, absence de photo non approuvée, absence de collision, présence des sept destinations et absence des huit anciens libellés.
- Relecture après validation : 93 photos sauvegardées présentes, mêmes images/statuts/XP attribuée ; 86 explorateurs avec XP/niveau identiques ; zéro anomalie.
- Favoris et références de collections déplacés, redirections des anciens noms maintenues ; anciennes descriptions sauvegardées, destination conservée.
- Première transaction annulée intégralement par la protection de conservation : le déclencheur scientifique choisissait la plus ancienne fiche. Lot corrigé en retirant la source sauvegardée avant le reclassement, comme le parcours de fusion existant ; aucune protection désactivée.
- Bestiaire connecté vérifié à 393 × 813 : recherches Hamster, Stourne et Alano. Un seul Hamster doré ; Stourne bronzé et Stourne luisant / Aplonis metallica restent deux espèces distinctes ; Alano espagnol affiché.
- Six tests existants de suppression du catalogue/cache passent ; les assertions de conservation du lot ont aussi été exécutées dans la transaction réelle.

## Candidats conservés pour une revue complémentaire

- Gecko à queue de feuille / Gecko à queue plate d’Henkel : même binôme stocké, mais ancien anglais désignait Uroplatus phantasticus ; pas de fusion sans revue des quatre photos.
- Dinde / Dinde domestique / Dindon sauvage : domestication et identité des photos à vérifier, races conservées.
- Poisson rouge, cobayes, crevettes et autres races/morphes : binôme partagé insuffisant pour fusionner des fiches collectionnables.
- Les fiches génériques nombreuses (Noctuelle, Coléoptère, Charançon, Gerris…) nécessitent des lots séparés et des références taxonomiquement cohérentes ; aucune attribution de masse à une espèce devinée.
- La vérification de catégories doit appeler `canonical_animal_category(category,name,scientific_name)` : un appel à deux arguments place le nom dans le paramètre catégorie et produit de faux signalements. Aucun de ces faux écarts n'a été appliqué.
