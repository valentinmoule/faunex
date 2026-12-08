## Year recap is computed client-side from approved captures

`src/lib/yearRecap.ts` derives stats (one species = one common name, Paris time, visible Dec 1–Jan 15); pioneer ranks come only from the owner-scoped `my_year_pioneer_species` RPC, and one slide model drives both the stories view and its shared 1080×1920 image so they never diverge.
