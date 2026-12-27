# Bestiary duplicates, spelling and non-species cleanup — 27 December 2026

Whole-catalogue pass over 10,274 tiles. No paid AI call, no identification rule change. Every scientific name was checked against the GBIF backbone (`/v1/species/match`, free): 8,650 exact, 374 higher-rank, 177 fuzzy (spelling), 116 unmatched. Candidates were then reviewed one by one; GBIF synonymy alone was never enough to merge.

## 212 duplicate tiles merged (`bestiary-duplicates-2026-12-27-p1` … `p7`)

Full list: `bestiary-duplicates-2026-12-27.txt` (`source>target`). Kinds:

- same species under a taxonomic synonym (Requin-zèbre → Requin-léopard, Criquet duettiste → Criquet brun, Huître creuse du Pacifique → Huître creuse, Lépisme argenté → Poisson d'argent…);
- same species under a misspelt scientific or common name (Chouette chevêche/Athena → Chevêche des terriers, Shitzu → Shih Tzu, Héron garde-boeufs → Héron garde-bœufs…);
- "domestique" duplicates of the generic domestic tile (Cochon d'Inde, Canari, Oie, Dindon), following the goldfish precedent;
- duplicate labels of the same family/order tile and development-stage labels (Pupa de coccinelle, Sauterelle juvénile, Assassin bug nymph…).

The tile with the most photos keeps its name and rarity, except when it only carried a Latin label and the other tile had an established French name. 652 photos moved, none removed, including for explorers who owned both tiles.

## 92 scientific-name spellings corrected (`bestiary-spelling-2026-12-27`, `-b`, `-b-names`)

List: `bestiary-spelling-2026-12-27.txt` (`tile|corrected scientific name|corrected label`). Only unambiguous typos, capitalisation and stray text; Latin gender variants (crocea/croceus) and taxonomic opinions were left alone. 20 Latin-labelled tiles also had their label corrected. Rarity untouched.

## 16 empty group tiles removed (`bestiary-empty-groups-2026-12-27`)

Genus/family tiles with no photo, favourite, collection entry or redirect. Eight others (Alydidé, Araignée cavernicole, Chondrina, Cichlidé rouge, Cixiidae, Crapet, Cychrus, Micrommate) are referenced by the identification dataset and were kept.

## Guarantees checked

- Snapshots in `catalogue_update_snapshots` for every touched tile, photo, description, favourite, collection entry, redirect and taxon.
- 6,682 photos snapshotted: all present with the same image and owner. Three changed status only because moderation approved them during the run.
- XP/level compared before and after each merge inside the transaction; a batch was rolled back twice when an explorer earned XP from a live capture at the same moment, then re-run.
- No source tile or photo left under an old name; 212 redirects in `animal_merge_map`.
- A pending photo approved mid-run recreated « Huître creuse du Pacifique »; merged again (`p7`).

## Left for the owner / later passes

- Done after owner approval (`bestiary-non-species-2026-12-27`): the eight tiles with a photo but no real species (Papillon couleurs cuivre/« Aucune idee », Nageoires sanglantes, Arengnier, Malaise noire, Airaine francaise, Penicillium roqueforti, Punaise des tomates, Poux de platane) were removed and their eight photos sent back to human moderation as corrections with an explanatory note; XP untouched. Declining such a correction would re-approve the photo under a name that no longer has a tile, so moderators must assign a real name.
- Name/scientific-name mismatches needing a look at the photos: Azuré des coronilles [Polyommatus coridon], Phalène soufrée [Emmelia trabealis], Thécla de l'Amarel [Satyrium spini], Étoile de mer bleue [Asterias vulgaris], Garrulaxe à joues blanches/grises, Blattes des jardins, Guepe/Guèpe à papier (two species, both misspelt), Grillion, Carassin commun [carassius], Dinde [Meleagris gallopavo], Crevette d'eau douce [Caridina multidentata] vs Crevette d'Amano.
- About 1,100 genus/family/order tiles (≈10,000 photos) still need the photo-by-photo review required by the owner's rule; not touched here beyond exact duplicate labels.
- Subspecies, colour morphs, domestic breeds, hybrids and the owner-kept forms (Tigre blanc, Panthère noire, Loup noir, Dendrobate bleu…) were deliberately kept.
- Wrong categories (corals and jellyfish filed under Mollusques, millipedes under Insectes) were not changed: categories drive leaderboards.
- Two older photos point to tiles that no longer exist (« gecko », « otiorhynque »); pre-existing, untouched.
- Data-only intervention plus a catalogue cache bump; no browser or native-device check.
