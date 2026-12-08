## Year recap is computed client-side from approved captures

`src/lib/yearRecap.ts` derives stats (one species = one common name, Paris time, visible Dec 1–Jan 15); pioneer ranks come only from the owner-scoped `my_year_pioneer_species` RPC, and one slide model drives both the stories view and its shared 1080×1920 image so they never diverge.

## Recap scenes reuse bundled Faunex art

The entry card reuses RecapFox and the stories palette, including its reduced-motion freeze, so its visual identity stays aligned with the recap.

Select mascots and pioneer artwork through `artwork.ts`, keep poster colors in global CSS tokens, and reuse HolographicCard and CategoryChipIcon in stories; the same slide data selects art for static posters, so sharing preserves the Faunex identity without granting badges or XP. RecapCollectionCard keeps the detail card's 4:5 frame inside the rotator; wall cards use its paused input mode, so frames never detach and the wall ignores phone motion. Wall samples retain species metadata and final statistics use the owner profile level, so screen and poster agree.

## Recap music has one lifecycle

Use `useRecapMusic` once per stories session with a CDN asset; preserve position between slides, pause for sharing/holds/background, remember mute and release on close, because music must never leak outside the recap. Autoplay refusal exposes the unmute control without an error toast.
