# Generic goldfish names

Approved scope: merge **Poisson rouge commun** and **Poisson rouge domestique** into **Poisson rouge** (*Carassius auratus*). Fancy varieties and colour forms were not changed in this batch.

Applied through the managed data-write tool in a single transaction, following the snapshot-backed catalogue cleanup pattern. Batch: `goldfish-generic-merge-2026-12-27`.

- Both source identities and the destination were checked before writing.
- Source and destination data were backed up in `catalogue_update_snapshots`.
- All 11 source captures were moved; no capture was removed or rejected, including the owner with overlapping photos.
- Former names redirect through `animal_merge_map`; favorites and dependent catalogue references were reconciled.
- The existing common-name tile and its shared taxon remain canonical; fancy varieties sharing that taxon were untouched.

Post-write live checks: 237 approved photos under Poisson rouge; all 237 snapshot photo IDs, URLs, dates, statuses and XP flags preserved; XP and level unchanged for all 235 affected accounts; both name redirects verified. No application code or identification prompts changed, and no browser/native check was run for this data-only operation.