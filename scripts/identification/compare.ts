/** Offline comparison only: never writes app data or changes production routing. */
import type {} from './generated/models.d.ts';
import { streamChatCompletion, streamResponse, streamMessage, GatewayError } from '@lovable.dev/ai-gateway';
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { MORPHOLOGY_RULE } from '../../supabase/functions/_shared/visual-identification-policy.ts';
import { COLLECTIBLE_VARIANT_RULE } from '../../supabase/functions/_shared/collectible-variants.ts';
import { RECLASSIFICATION_SPECIES_RULE } from '../../supabase/functions/_shared/generic-capture-groups.ts';

type Row = { id: string; kind: string; animal_name: string; scientific_name: string };
type Result = { ms: number; name?: string; sci?: string; conf?: number; real?: boolean; rank?: string; usage?: unknown; error?: string; ids?: unknown };
const [model, limitArg = '240'] = process.argv.slice(2);
const candidates = ['google/gemini-3.1-flash-lite', 'google/gemini-3.8-flash', 'google/gemini-4-hydrogen', 'openai/gpt-6-luna', 'openai/gpt-6.1-terra', 'anthropic/claude-haiku-5-5'];
if (!candidates.includes(model)) throw new Error('Unknown comparison model');
const source = readFileSync(new URL('../../supabase/functions/identify-animal/index.ts', import.meta.url), 'utf8');
const grab = (name: string) => {
  const match = source.match(new RegExp('const ' + name + ' = `([\\s\\S]*?)`;'));
  if (!match) throw new Error('Missing prompt ' + name);
  return match[1];
};
// Same combined prompt as the previous benchmark, identical across all candidates.
const prompt = grab('FAST_PROMPT') + grab('DEEP_ANNEX') + '\n' + MORPHOLOGY_RULE + '\n' + COLLECTIBLE_VARIANT_RULE + '\n' + RECLASSIFICATION_SPECIES_RULE;
const promptHash = createHash('sha256').update(prompt).digest('hex');
const rows: Row[] = JSON.parse(readFileSync('bench.json', 'utf8'));
const output = `res-compare-${model.replaceAll('/', '--')}.json`;
const results: Record<string, Result> = existsSync(output) ? JSON.parse(readFileSync(output, 'utf8')) : {};
const metadataPath = `meta-${model.replaceAll('/', '--')}.json`;
const datasetHash = createHash('sha256').update(JSON.stringify(rows)).digest('hex');
if (existsSync(metadataPath)) {
  const previous: { promptHash?: string; datasetHash?: string; paused?: boolean } = JSON.parse(readFileSync(metadataPath, 'utf8'));
  if (previous.promptHash !== promptHash || (previous.datasetHash && previous.datasetHash !== datasetHash)) throw new Error('Cannot mix different prompts or datasets');
  if (previous.paused) throw new Error('Model paused after a terminal error: inspect before resuming');
}
const properties = {
  is_real_photo: { type: 'boolean' },
  image_type: { type: 'string', enum: ['photo_reelle','humain','illustration','dessin','logo_icone','peinture','rendu_3d','image_generee_ia','capture_ecran','photo_ecran_ou_papier','jouet_peluche_figurine','objet_representation','animal_mort_ou_plat','autre'] },
  animal_name: { type: 'string' }, scientific_name: { type: 'string' },
  scientific_rank: { type: 'string', enum: ['subspecies','species','genus','family','order','class'] },
  category: { type: 'string', enum: ['Mammifères','Oiseaux','Reptiles','Amphibiens','Poissons','Insectes','Arachnides','Crustacés','Mollusques'], description: 'Myriapodes → Insectes ; vers, échinodermes et cnidaires → Mollusques.' },
  rarity: { type: 'string', enum: ['common','uncommon','rare','very_rare','ultra_rare','illustration_rare','special_rare','hyper_rare'] },
  confidence: { type: 'integer', minimum: 0, maximum: 100 },
  subject_bbox: { type: 'object', description: 'Boîte du sujet, normalisée 0..1 (x,y coin haut-gauche, w,h taille), généreuse. Omets si aucun animal.', properties: { x: { type: 'number' }, y: { type: 'number' }, w: { type: 'number' }, h: { type: 'number' } }, required: ['x','y','w','h'], additionalProperties: false },
};
const schema = { type: 'object', properties, required: ['is_real_photo','image_type','animal_name','scientific_name','category','rarity','confidence'], additionalProperties: false };
const instruction = '1) image_type + is_real_photo. 2) Si vraie photo : identifie au rang le plus précis, calibre la confiance.';
const tools = [{ type: 'function' as const, function: { name: 'identify_animal', description: "Identification d'un animal sur photo", parameters: schema } }];

async function infer(b64: string): Promise<{ value: unknown; usage: unknown }> {
  const url = `data:image/jpeg;base64,${b64}`;
  if (model === 'google/gemini-3.1-flash-lite' || model === 'google/gemini-3.8-flash' || model === 'google/gemini-4-hydrogen') {
    const common = { temperature: 0, reasoning_effort: 'low' as const,
      messages: [{ role: 'system' as const, content: prompt }, { role: 'user' as const, content: [{ type: 'text' as const, text: instruction }, { type: 'image_url' as const, image_url: { url } }] }], tools, tool_choice: { type: 'function' as const, function: { name: 'identify_animal' } }, stream_options: { include_usage: true } };
    const stream = model === 'google/gemini-3.1-flash-lite' ? await streamChatCompletion({ ...common, model: 'google/gemini-3.1-flash-lite' }) : model === 'google/gemini-3.8-flash' ? await streamChatCompletion({ ...common, model: 'google/gemini-3.8-flash' }) : await streamChatCompletion({ ...common, model: 'google/gemini-4-hydrogen' });
    let args = '', usage: unknown, complete = false;
    for await (const event of stream) {
      if ('error' in event) throw new Error(JSON.stringify(event.error));
      if (event.usage) usage = event.usage;
      for (const choice of event.choices) {
        for (const call of choice.delta.tool_calls ?? []) if (call.index === 0) args += call.function?.arguments ?? '';
        if (choice.finish_reason === 'tool_calls' || choice.finish_reason === 'stop') complete = true;
        if (choice.finish_reason === 'content_filter' || choice.finish_reason === 'length') throw new Error('Incomplete: ' + choice.finish_reason);
      }
    }
    if (!complete || !args) throw new Error('No completed identification');
    return { value: JSON.parse(args), usage };
  }
  if (model === 'openai/gpt-6-luna' || model === 'openai/gpt-6.1-terra') {
    const common = { instructions: prompt,
      input: [{ role: 'user' as const, content: [{ type: 'input_text' as const, text: instruction }, { type: 'input_image' as const, image_url: url, detail: 'auto' as const }] }],
      reasoning: { effort: 'low' as const },
      tools: [{ type: 'function' as const, name: 'identify_animal', description: "Identification d'un animal sur photo", parameters: schema, strict: false }], tool_choice: { type: 'function' as const, name: 'identify_animal' } };
    const stream = model === 'openai/gpt-6-luna' ? await streamResponse({ ...common, model: 'openai/gpt-6-luna' }) : await streamResponse({ ...common, model: 'openai/gpt-6.1-terra' });
    let value: unknown, usage: unknown, complete = false;
    for await (const event of stream) {
      if (event.type === 'response.incomplete') throw new Error(JSON.stringify(event));
      if (event.type === 'response.completed') {
        complete = event.response.status === 'completed'; usage = event.response.usage;
        const call = event.response.output.find(item => item.type === 'function_call' && item.name === 'identify_animal');
        if (call?.type === 'function_call') value = JSON.parse(call.arguments);
      }
    }
    if (!complete || !value) throw new Error('No completed identification');
    return { value, usage };
  }
  const stream = await streamMessage({ model: 'anthropic/claude-haiku-5-5', system: [{ type: 'text', text: prompt, cache_control: { type: 'ephemeral' } }], max_tokens: 2048,
    thinking: { type: 'disabled' }, messages: [{ role: 'user', content: [{ type: 'text', text: instruction }, { type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: b64 } }] }],
    tools: [{ name: 'identify_animal', description: "Identification d'un animal sur photo", input_schema: schema }], tool_choice: { type: 'tool', name: 'identify_animal' } });
  let args = '', index = -1, complete = false, stopped = false;
  let usage: Record<string, unknown> = {};
  for await (const event of stream) {
    if (event.type === 'message_start') usage = { ...event.message.usage };
    if (event.type === 'content_block_start' && event.content_block.type === 'tool_use' && event.content_block.name === 'identify_animal') index = event.index;
    if (event.type === 'content_block_delta' && event.index === index && event.delta.type === 'input_json_delta') args += event.delta.partial_json;
    if (event.type === 'message_delta') { usage = { ...usage, ...event.usage }; complete = event.delta.stop_reason === 'tool_use'; }
    if (event.type === 'message_stop') stopped = true;
  }
  if (!complete || !stopped || !args) throw new Error('No completed identification');
  return { value: JSON.parse(args), usage };
}
function record(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Invalid identification');
  return value as Record<string, unknown>;
}
let paused = false;
async function one(row: Row) {
  const started = Date.now();
  try {
    const response = await infer(readFileSync(`img/${row.id}.jpg`).toString('base64'));
    const value = record(response.value);
    if (typeof value.animal_name !== 'string' || typeof value.scientific_name !== 'string' || typeof value.confidence !== 'number' || typeof value.is_real_photo !== 'boolean') throw new Error('Invalid result fields');
    results[row.id] = { ms: Date.now() - started, name: value.animal_name, sci: value.scientific_name, conf: value.confidence, real: value.is_real_photo, rank: typeof value.scientific_rank === 'string' ? value.scientific_rank : undefined, usage: response.usage };
  } catch (error) {
    results[row.id] = { ms: Date.now() - started, error: error instanceof Error ? error.message : String(error), ids: error instanceof GatewayError ? error.ids : undefined };
    if (error instanceof GatewayError && (error.httpStatus === 402 || error.httpStatus === 403 || error.httpStatus === 401 || error.httpStatus === 400 || error.httpStatus === 429 || error.outcome === 'unknown')) paused = true;
  }
  // Persist every result; resume never replays failed or ambiguous billed calls.
  writeFileSync(output, JSON.stringify(results));
}
const todo = rows.slice(0, Number(limitArg)).filter(row => !results[row.id]);
writeFileSync(metadataPath, JSON.stringify({ model, promptHash, datasetHash, count: Object.keys(results).length, concurrency: 4, reasoning: model.startsWith('anthropic/') ? 'disabled' : 'low', sdk: '0.4.1', schema, paused }));
let next = 0;
await Promise.all(Array.from({ length: 4 }, async () => { while (!paused && next < todo.length) await one(todo[next++]); }));
writeFileSync(metadataPath, JSON.stringify({ model, promptHash, datasetHash, count: Object.keys(results).length, concurrency: 4, reasoning: model.startsWith('anthropic/') ? 'disabled' : 'low', sdk: '0.4.1', schema, paused }));
console.log(model, 'finished', Object.keys(results).length, 'errors', Object.values(results).filter(r => r.error).length, 'paused', paused);
