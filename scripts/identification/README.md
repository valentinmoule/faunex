# Identification benchmark

Run before changing prompts, thresholds, models or image settings.

- Set: approved captures with place and date (`bench.json` / `bench.csv`, built from `ml_dataset_events`): photos the explorer corrected (`kind=error`, joined to the AI answer by `image_hash`) and photos accepted as-is (`kind=correct`). Images at 1024 px / JPEG 62 in `img/`.
- `bun bench.ts <variant> <model> [imgDir] [limit]` from the folder holding the set; variant names containing `ctx` add place + month, `obs` adds a short "visible traits" field before the name.
- `python3 score.py` compares every `res-*.json` (same binomial or same common name = right).

## 2026-12-29 results (240 photos: 140 corrected, 100 accepted)

| Setting | Corrected errors fixed | Accepted kept | Total |
| --- | --- | --- | --- |
| Fast model, current | 17 | 85 | 102 |
| Fast + place/month | 18 | 85 | 103 |
| Fast + visible traits | 20 | 84 | 104 |
| Fast + both | 18 | 82 | 100 |
| Fast, 640 px / JPEG 50 | 18 | 85 | 103 |
| Strong model, current | 52 | 76 | 128 |
| Strong + place/month | 55 | 78 | 133 |

Differences of a few photos are noise (strong + context: 21 gained, 16 lost). No zero-delay lever showed a gain, so nothing changed in production. Broadened confusion hints would have applied to 9 photos out of 240, none of them in the deep pass. 99 of the 123 remaining errors are answered with confidence ≥ 85, so the deep pass never sees them; the strong model fixes about a third of them but also changes accepted answers and takes 6 to 12 s.
