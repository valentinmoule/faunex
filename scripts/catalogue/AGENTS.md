## Catalogue data cleanups preserve identity
Use the existing snapshot-backed approved rename function and verified scientific identities; do not infer species from generic development stages, because a larva label alone cannot prove an adult species.

## Generic groups resolve to a reference species
Review every photo of a group tile and move it to its true species (creating the tile with computed rarity if needed); never default to the most-captured species of the group (owner rejected it 2026-12-11), then delete the emptied tile, because the Bestiary must hold only distinct species.

## Cleanups go through the snapshot-backed helpers
Merge duplicates with `catalogue_merge_duplicate_tile` and correct spellings with `catalogue_fix_tile_identity` (service-only, sources in this folder), comparing XP right before and after each call, because a batch-wide XP check fails whenever an explorer captures during the run.
