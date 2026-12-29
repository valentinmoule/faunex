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

## Multi-model comparison

Results and limitations: [comparison-2026-12-29.md](comparison-2026-12-29.md). The complete six-model run found no new candidate that improves both latency and agreement with the stored references. Production model selection remains unchanged.

`compare.ts` uses the Gateway SDK's native typed streaming surfaces, the same combined prompt as the original benchmark, the same tool schema, and JPEG 62 / maximum 1024 px for every model. It is offline tooling, not an application endpoint. It never changes captures, rewards, model routing or production functions.

Run from a **private temporary directory** holding `bench.json`, `bench.csv`, `img/<capture-id>.jpg` and `model-catalog.json`:

```sh
NODE_PATH=/dev-server/node_modules bun /dev-server/scripts/identification/compare.ts google/gemini-3.1-flash-lite 240
python3 /dev-server/scripts/identification/summarize.py
NODE_PATH=/dev-server/node_modules bun /dev-server/scripts/identification/routing.ts
```

- Candidates: Flash Lite and Flash as controls; Gemini 4 Hydrogen, GPT-6 Luna, GPT-6.1 Terra and Claude Haiku 5.5 as alternatives.
- Four concurrent requests per model; test models in pairs. First verify transport on two photos, then run a balanced 60-photo pilot before completing the 240-photo set.
- Gemini uses Chat Completions (temperature 0, low reasoning); OpenAI uses Responses (low reasoning); Claude uses Messages (thinking disabled, required 2048-token budget). Provider-native differences mean these are tested configurations, not a universal ranking of the models.
- Persist every finished or failed request immediately. Resume only unattempted photos; never automatically replay failed or ambiguous billed calls. A terminal permission, payment, rate-limit or unknown-outcome error pauses that model. Prompt and dataset hashes protect resumed runs.
- `summarize.py` reports corrected-photo matches and accepted-photo matches separately, generic/unknown answers, confident mistakes, API failures, latency percentiles and **estimated** Gateway credit costs from measured usage and the discovered catalogue. Costs exclude failed calls without usage; invoices/logs remain authoritative.
- Matching prefers the species binomial. An identical common name cannot hide two distinct binomials. Subspecies and breeds are not independently scored; taxonomic synonyms can be penalized. `legacy_matched` retains the older permissive metric for context, not for choosing a model.
- This deliberately difficult set is **not** representative of normal capture traffic: 140 previously corrected photos and 100 accepted photos. Both labels can contain mistakes; accepted photos have not been independently verified. Scores are agreement with stored labels, not the app's overall accuracy.
- `routing.ts` runs the existing `deepPassFollows` predicate on saved answers, without AI calls. It measures potential requests for the second pass, not actual end-to-end latency: cropping, budget checks, catalogue verification and account overrides are not simulated.
- The original temporary dataset and per-photo results were not retained. The multi-model run reconstructs the selection from live records with a fixed date cutoff and reruns both controls. Its scores must not be directly compared with the original 102/240 result.

Checks:

```sh
oj typecheck --noEmit -p scripts/identification/tsconfig.json
python3 -m unittest discover -s scripts/identification -p 'test_*.py'
```

Only non-personal reference manifests (capture ID, species label, cohort, image hash), predictions, summaries and the report belong in the repository. Keep source photos, owner identifiers, GPS, places and source URLs out of it.
