## Mammal cries prefer curated Wikidata clips

`speciesCall.ts` tries the taxon Wikidata audio (P51) first for mammals: xeno-canto barely covers them, iNaturalist clips are noisy.

## Moderation uses the edited observation place

Keep the original coordinates when the place is unchanged; clear them for a manually changed place, and await owner-scoped location writes before requesting correction, so reviewers never receive a new label with old GPS coordinates.

## Comments load with their authors in one request

Read a capture's comments through `fetchCaptureComments` (`capture_comments` RPC, caller's RLS), never comments then profiles, because the second round trip left the list empty on mobile networks.

## Atlas cells are binned in the database

`atlas_hex` (SQL) assigns observations to hexagons; `atlas.ts` only draws cells from their `q`/`r` and must keep the same Mercator formula and size ladder, because a second binning in the browser would disagree at cell edges.
