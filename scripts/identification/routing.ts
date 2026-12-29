/** Assess existing routing against saved predictions; does not call any model. */
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { deepPassFollows } from '../../supabase/functions/_shared/visual-identification-policy.ts';
type Prediction = { error?: string; name?: string; sci?: string; conf?: number; real?: boolean; rank?: string };
const stats = readdirSync('.').filter(name => name.startsWith('res-compare-') && name.endsWith('.json')).map(file => {
  const results: Record<string, Prediction> = JSON.parse(readFileSync(file, 'utf8'));
  const predictions = Object.values(results).filter(result => !result.error);
  const deepIds = Object.entries(results).filter(([, result]) => !result.error && deepPassFollows({ animal_name: result.name, scientific_name: result.sci, confidence: result.conf, is_real_photo: result.real, scientific_rank: result.rank }, false)).map(([id]) => id);
  return { model: file.slice('res-compare-'.length, -5).replaceAll('--', '/'), successful: predictions.length, wouldRequestDeep: deepIds.length, deepIds };
});
writeFileSync('routing.json', JSON.stringify(stats, null, 2));
for (const { deepIds: _, ...result } of stats) console.log(JSON.stringify(result));
