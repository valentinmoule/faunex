# AGENTS.md

Rules for working on this codebase.

## Referral program is fully retired

The referral program and its tables are deleted; never recreate its code, checkout, rewards or storage. Premium and family access must not read referral data.

## Family access derives from verified purchases

Keep family membership separate from personal data and billing, include the payer in the seat limit, serialize invitations and acceptance in database functions, and authorize Premium server-side; bind family purchases to authenticated checkout intents and never treat client or sandbox status as live access. Reuse the native external-browser checkout bridge, carrying the verified intent without bypassing payment verification.
Bind emailed invitations to the recipient's verified email in the acceptance RPC, issue them via an owner-checked server function, and resume after signup, so forwarded links grant nothing.
Store complimentary family access in service-only grants checked by family_valid, never fake Paddle payments or billing rows; the subscription link is only an anchor.
Show the family offer from my_family, independent of personal billing rows.
Scope portal lookups to the billing environment and validate Paddle IDs; grant anchors cannot open portals.

## Partner landing pages share one presentation

One shared translated page; none in native builds.

## Overlays sit above page chrome

Portal fixed overlays into the open `[role="dialog"]`, else `document.body`; transformed wrappers misplace fixed descendants. Keep floating page chrome below modal z-layers; the map container is its own stacking context, so a low z-index suffices.

## iOS headers and card surfaces stay within their viewport

Sticky headers below safe areas, no entry transforms; one gradient for iridescent frames (dual clipping breaks WebKit); capture results fit the viewport.

## Rewards are server-authoritative

Validate claims from trusted rules (badge/group/city definitions and the trigger-maintained group cache), ignoring client XP while preserving caps and legacy calls. Award capture XP once after approval and catalogue triggers; lock profile updates and credit league points only through grant_xp, because retries and concurrency must not multiply rewards.

## Blurred photo backdrops need a large scale

Scale past blur radius (1.9@42px, 2.25@50px) over an opaque layer.

## The map draws real OpenStreetMap data

OpenFreeMap via MapLibre; zones are rendered features. Zone sheets: GBIF species matched to unique tiles, no AI.

## Shelving lands in Mon Faunex and targets the displayed tile

`shelveHandoff.ts` freezes the reveal across navigation; its card glides into the `/home` tile (no veil/page transform), matching names, measuring the live tile.
Non-virtual capture grids must not await virtual scroll callbacks, because those never fire there.

## Leaderboard movement compares with the same board 24 hours earlier

Server-side, from captures before `now() - 24h`, same scope/period/category.

## A capture fills exactly one Bestiary tile

Match captures (including pending shelves) to tiles by exact common name first; use the scientific name only when it points to a single tile, because domestic breeds share one binomial and would all get the same photo.

## Bundle every media file the app shows

Import images and sounds as files, never `.asset.json` pointers: hosted asset routes do not exist in native builds.

## Collection artwork keeps explicit group assignments

Bundle group art with biome fallbacks. Covers are owner-checked, user-scoped capture references, custom ones separate, so personal choices never change shared art.

## One pending moderation request per user and species

Lock submissions; keep pending user/species uniqueness. Corrections use the quota RPC, preserve photo/XP and stay human-only. Auto-review trusts observer species for eligible living animals with a species binomial; version terminal events for one backlog retry and approve only still-pending non-corrections.

## Supabase writes must be awaited or chained to a handler

Lazy builders send nothing; chain `.then()` before payment popups to keep popup permission.

## User-typed species names snap to existing tiles

Preserve subspecies/breeds/approved variants in the strict matcher; exempt shared binomials from scientific-only naming and duplicates in SQL/client/moderation. Retry outages separately from one photo conflict recheck; revalidate the corrected pair, never a name alone. Fold accents/apostrophes/hyphens via `normalizeSpeciesSearch`; keyboards type straight apostrophes. SQL also compares `species_core_label`; distinct binomials never merge.

## Discoverer counts come from a trigger-maintained cache

`species_finder_counts()` reads trigger-maintained `species_finder_cache` via shared `fetchFinderCounts()`; full aggregates were the top DB cost.

## Privileged notifications validate stored events

Derive recipients/content from stored events, deduplicate per recipient, and enforce visibility for @mentions; use the comment trigger and preferences, because clients cannot prove notifications.

## Native push uses FCM tokens, separate from browser subscriptions

Register FCM devices with server auth, remove before logout, and dispatch verified deduplicated events respecting private preferences. Keep FCM separate from web VAPID. Bundle Firebase config only natively, never service-account keys.

## The zone radar is unlimited and server-masked

Max 10 cards, sightings first; `nearby-animals` caches potentials per zone/month and masks all but the first card for non-Premium. Retire Guide UI; keep its backend for reuse.

## Private preferences use the owner RPC

Read private preferences with `get_my_profile`; keep public profile fields and legacy sharing-preference reads column-granted, because private notification/email fields must not be community-readable while existing native sharing behavior remains supported.

## Realtime channel names must be unique per subscription

Suffix channels randomly; coalesce Premium/badge reads and ignore stale accounts.

## Identification account overrides are server-authoritative

Resolve overrides from server-authenticated accounts, never request fields.

<!-- LOVABLE:BEGIN -->
Verify bedbug predictions independently of confidence; failed verification returns uncertainty. Honor advanced moderation vision, keeping forced documentary names economical, because confident visual errors bypass review.
<!-- LOVABLE:END -->

## Custom collections are retired

Tables and code are deleted; never recreate. Favorites stay name-keyed in `species_favorites`.

<!-- LOVABLE:BEGIN -->
## Canonical species facts
Apply shared facts after capture name canonicalization, reject scientific conflicts, refresh facts on image-cache hits, and invalidate translations after source changes, because moderation and older clients can save stale descriptions under corrected names.

## Account-scoped navigation cache
Use account-keyed TanStack Query caches for header profile/notifications/quota, explorer feed/follows and inline quests; invalidate mutations and rewards immediately, with header subscriptions mounted once in the shell, because revisits must not blank content or leak another account's data. Intent/idle preloading shares retryable promises with lazy tab imports; only first loads show neutral skeletons.
<!-- LOVABLE:END -->

## Themed collections are data, not code

Store admin themed collections in `themed_collections` (matched by `src/lib/themedCollections.ts`, covers in the public captures bucket) so they ship without a store release.

## Photo contest is server-authoritative

Contest RPCs enforce Paris weeks and one entry/vote; winner triggers use a service-only notifier with hourly finalization backstop. Persist email/push completion separately with stable keys, respecting unsubscribe and registered devices. Cache winners by capture ID, never species.

## Winner overlay shares the existing card interaction

WinnerHoloEffect via HolographicCard springs; one render path.

## Moderator-forced identities bypass catalogue identity checks

Write forced names verbatim via service-only `moderation_force_apply_capture`; identity triggers tolerate conflicts only there or for admin/moderator sessions, so automatic paths stay strict.

## Small subjects get one zoomed cheap pass

Vague results on small subject boxes rerun the cheap model on a server crop (reused by the deep pass); image tokens are flat-rate. Skip deep only for consistent generic domestic answers; log per-pass results so thresholds follow measurements. The deep pass gets verified confusions from `identification_confusions` as text hints only; manual names suggest existing tiles.
## Staff roles share one server check

Moderation/catalogue cleaning checks `is_staff()` (admin or moderator) everywhere; analytics, collections, learning and bulk tools stay admin-only, since moderators only clean entries.

## Capture reveal holds the actions

Burst persists; `done` only for duplicates; overlays need z>60.

## Grid tiles load resized thumbnails

Grids/feed/avatars use `imageUrl.ts` thumbnail helpers; originals only in detail/fullscreen.

## Collections are level-gated boosters

The Collections tab shows only admin `themed_collections` (plus Advent), sorted by `min_level` and sealed until `profiles.level` reaches it; users cannot add collections there, so boosters stay a progression reward.

## Booster lettering remains translated artwork

Render themed lettering as vector overlays separate from cover photos so FR/EN titles stay live; carousel depth uses lightweight CSS transforms and respects reduced motion instead of adding a WebGL renderer.

## Several photos per species, one tile

Approved photos share one tile and a per-photo detail sheet. Serialize reward checks by owner in `xp_on_capture`; settle repeats without XP. All leaderboard capture counts select the first approved photo per owner/common-name tile before period filters, so repeat photos cannot inflate later weeks or collapse breeds sharing a binomial.

## Reward and category art matches the mascot

Quest chests, league trophies and badges are bundled plush-felt WebP renders made from the mascot reference, not hand-drawn SVG; locked states derive from CSS grayscale so one asset serves every state. Species category chips stay line icons on tinted circles (`CategoryChipIcon`), by user choice.

## Premium extras are server-gated

The Premium weekly quest (`quest_templates.period = 'premium'`) is assigned and claimable only when `is_premium`, previewed to others via `premium_quest_preview`, and excluded from the weekly chest; the map radar `nearby_sightings` masks names beyond the first result for non-Premium callers and rounds coordinates, because client checks alone cannot protect paid features or observer privacy.

## Advent days have kinds and catch-up

Days are photo/gift/quiz/badge; photos approve the matching earliest unfinished photo day until Dec 24, quiz answers live only in service-only `advent_quiz_answers`, and instant cases go through `claim_advent_day`, so rewards stay server-checked.

Use `formatLeaderboardXp` only for display; numeric scores stay intact so ranking remains exact.

## Screens share `ds-*` styles

Reuse `SubPageHeader`, `SectionHeading`, `InlineLoader`, `ds-*` classes.
