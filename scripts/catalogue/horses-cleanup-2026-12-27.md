# Horse and pony catalogue review

69 initial horse/pony identities reviewed. Approved scope: same-breed duplicate merges and certain data errors, retaining generic types, colour forms and crosses as explicitly requested by the owner. No paid AI calls, no species inferred from generic labels, no identification prompt changes.

## Nine duplicate tiles merged

| Former tile | Canonical tile |
| --- | --- |
| Cheval arabe | Pur-sang Arabe |
| Poney Fjord | Cheval Fjord |
| Poney Islandais | Cheval islandais |
| Poney miniature americain | Cheval miniature américain |
| Pottock | Poney Pottok |
| American Quarter Horse | Quarter Horse |
| Quarter Horse américain | Quarter Horse |
| Race Le Percheron | Cheval Percheron |
| Cheval de selle français | Selle Français |

Reference: [IFCE races and appellations](https://www.ifce.fr/wp-content/uploads/2024/06/SIRE_2025-Races-appelation.pdf), [IFCE breed abbreviations](https://www.ifce.fr/wp-content/uploads/2022/02/SIRE-Abr%C3%A9viation-des-races-NN.pdf), [Fjord breed selection programme](https://www.ifce.fr/wp-content/uploads/2025/04/SIRE_FJORD-Programme-de-s%C3%A9lection-2024_08_31.pdf).

Snapshot batch `horses-duplicates-2026-12-27`: 17 unique source/target tiles, 84 photos (16 moved from source tiles), 70 affected accounts. All 84 photo IDs, URLs, dates, approval status and XP flags checked intact; all 70 accounts' XP and levels unchanged. Nine former names redirect to canonical tiles; no former tiles or captures remain. Favorites and collection references are reconciled, and exclusive source taxa transferred or redirected without modifying shared breed taxa. Every photo is preserved, including overlapping owners.

## Certain presentation data corrections

Snapshot batch `horses-labels-rarity-2026-12-27`: nine domestic tiles restored to Common, following the domestic rarity rule: Boulonnais, Appaloosa, Auxois, Heck, Balkan mountain horse, Black Forest draft, Henson, Pottok, Poitevin. 29 photos updated to match their catalogue rarity; 27 accounts' XP and levels verified unchanged.

Nine English labels corrected or supplied: Haflinger, Icelandic horse, Belgian draft horse, piebald draft horse, piebald horse, Thoroughbred, Arabian horse, American Quarter Horse, Selle Français. No English prose regenerated.

## Deliberately unchanged / evidence limits

- Generic Poney and Poney domestique, draft/cob/Iberian types, Palomino/piebald, crosses and Postier Breton are retained, per owner choice.
- Poney Selle Français is ambiguous: its capture text describes Selle Français, while Poney français de selle describes the distinct pony breed. No merge without establishing the intended breed.
- Przewalski and Tarpan are not domestic synonyms and remain separate; their photos were not individually reidentified.
- Some pre-existing taxa are shared by unrelated domestic breed tiles (notably an Irish Cob taxon). They were not renamed or merged opportunistically; repairing their broader collection assignments requires a separate verified mapping.
- Data-only intervention. Live queries and transactional invariants exercised the cleanup; no browser or native-device check and no application-code changes.
