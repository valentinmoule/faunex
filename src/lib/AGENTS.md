## Mammal cries prefer curated Wikidata clips

`speciesCall.ts` tries the taxon Wikidata audio (P51) first for mammals: xeno-canto barely covers them, iNaturalist clips are noisy.

## Moderation uses the edited observation place

Keep the original coordinates when the place is unchanged; clear them for a manually changed place, and await owner-scoped location writes before requesting correction, so reviewers never receive a new label with old GPS coordinates.

## Comments load with their authors in one request

Read a capture's comments through `fetchCaptureComments` (`capture_comments` RPC, caller's RLS), never comments then profiles, because the second round trip left the list empty on mobile networks.
