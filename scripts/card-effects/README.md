# Card effects

24 cosmetics: 8 appearances, 8 holographic foils, 8 contours. No shiny roll, no paid shop, no subject cutout (rejected: migration 0210 removed the depth effects, their media table and the `prepare-card-depth` function). The source photo is never modified.

- Holographic: a `holo-fx--<id>` variant of the HolographicCard shine/glare layers, replacing the rarity foil and the collector effect (the W mark stays). Cosmos and Secret gold reuse the existing top-rarity foils. No subject mask.
- Contour: overlays a material or pattern (`fx-frame--<id>`, inline SVG tile in overlay blend) on the rarity frame, whose colour stays.
- Appearance: one entry animation on the card plus a particle layer.
- Gallery: tapping an effect previews it on the card (light sweep for foils, replay for appearances); a voucher is spent only after confirmation, through `apply_card_effect`.

Rewards: see `card-effects.sql` (Premium monthly, levels 8/16/24, 7-day streak once, 10-step chests, league top 3, contest winner).

Checks: `bunx vitest run src/test/cardEffectGallery.test.tsx src/test/cardEffectRewards.test.ts`.
