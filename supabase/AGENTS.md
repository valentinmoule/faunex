## Moderator stats are server-logged
Catalogue RPC wrappers log to `moderator_actions`; approvals use `ml_dataset_events.moderator_id`.

## Capture UPDATE guard
Compare protected fields via SECURITY DEFINER; self-querying RLS recurses.

## Displayed conservation follows the verified IUCN status
Triggers align profile/approved capture `conservation` with `animals.iucn_status` (except NE): that status drives rarity, AI text goes stale.

## Bees are collectible only as species
Keep SQL `is_bee_group_label` and TS `isBeeGroupLabel` in sync; identification, moderation and triggers refuse bee genus/family/"sp." labels, since group tiles hide distinct species.

## Observation rarity is ranked from GBIF field records
`rarity_tier_for_observations` ranks `animals.gbif_observations` per base category (cap Épique); only raise tiles, keep IUCN/domestic rules in `hybrid_rarity`, since demotions devalue collections.

## Same-binomial trinomials resolve to the named tile
`resolve_species_identity` raises identity conflicts only for distinct `binomial_key`s, and `match_animal` follows `animal_merge_map` names; subspecies synonyms (e.g. *somaliensis*/*somalicus*) must snap to the existing tile instead of failing the save.

## Manual tiles get computed rarity
Outside identify-animal, set new tiles from GBIF observations + IUCN (`hybrid_rarity`); the default common misranks.

## Client-approved captures need a server AI proof
`guard_capture_insert_status` downgrades client `approved` inserts to `pending_review` unless a recent `capture_validations` AI proof for that owner exists; staff/service keep their status, so forged requests cannot skip moderation.

## Scheduled-job key lives in the database
Edge functions read it via `_shared/cronSecret.ts` (`internal_cron_secret()`, service-only) and jobs via `internal_function_headers()`; never write it in SQL or code, because migrations are readable.

## Group-rank scientific names reach a tile only when unique
`match_animal` and identify-animal refuse a family/genus/order name shared by several tiles (moderation instead), because picking the oldest tile filed vague answers under an unrelated name.

## Feed suggestions are ranked in the database
`feed_suggestions` (recency, likes, rarity, a modest Premium boost, a strong shiny boost, 2 per author, internal accounts excluded) feeds the Explorers feed; the client only interleaves via `src/lib/feedMix.ts`, because ranking in the browser would download every recent capture. Premium is checked once per candidate author in a MATERIALIZED CTE listing every entitlement source (subscriptions, family, staff), because a per-capture `is_premium` call took 3 s; feed counters come from the invoker RPC `feed_capture_stats`.

## The atlas only counts observations proven wild
`atlas_observations` is filled by the capture trigger through `atlas_capture_verdict` (not domestic, outside OSM zoo/aquarium cells, GBIF presence in the country unless marked wild); clients read aggregates only via the `local_guide*` RPCs, because most captures carry no wild/captive context and zoo photos would pollute the inventory.

## Ranking period filters stay index-friendly
Bound `created_at` with `CASE WHEN all_time THEN '-infinity' … END` ranges, never `all_time OR (range)`, and wrap `auth.uid()`/role checks in `(SELECT …)` inside policies, because the OR form scanned every capture (1.8 s per weekly rank) and bare calls re-run per row.

## The monthly Seasons journal push mirrors the app
`send-season-push` keeps copies of the journal calendar and texts (edge functions cannot import `src/`), held identical by `src/test/seasonPush.test.ts`; it sends once per month via the `season_push_runs` claim, because the notification must announce exactly the moment the app shows.

## Shiny is drawn with the identification proof
The `capture_validations` insert trigger draws once per explorer and species (`shiny_draws`, `shiny_chance`), and `capture_shiny_guard` copies it to `captures.is_shiny`; clients only display the flag, because the reveal needs the result before the capture exists and a client draw could be re-rolled.
