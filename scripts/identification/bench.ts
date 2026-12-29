import { generateChatCompletion } from "@lovable.dev/ai-gateway";
import { readFileSync, writeFileSync, existsSync } from "fs";
import { MORPHOLOGY_RULE } from "/dev-server/supabase/functions/_shared/visual-identification-policy.ts";
import { COLLECTIBLE_VARIANT_RULE } from "/dev-server/supabase/functions/_shared/collectible-variants.ts";
import { RECLASSIFICATION_SPECIES_RULE } from "/dev-server/supabase/functions/_shared/generic-capture-groups.ts";
const src = readFileSync("/dev-server/supabase/functions/identify-animal/index.ts", "utf8");
const grab = (n: string) => src.match(new RegExp("const " + n + " = `([\\s\\S]*?)`;"))![1];
const ID_PROMPT = grab("FAST_PROMPT") + grab("DEEP_ANNEX") + "\n" + MORPHOLOGY_RULE + "\n" + COLLECTIBLE_VARIANT_RULE + "\n" + RECLASSIFICATION_SPECIES_RULE;
const [variant, model, dir = "img", limit = "999"] = process.argv.slice(2);
const rows = JSON.parse(readFileSync("bench.json", "utf8")).slice(0, Number(limit));
const out = `res-${variant}-${model.split("/")[1]}.json`;
const done: Record<string, any> = existsSync(out) ? JSON.parse(readFileSync(out, "utf8")) : {};
const MONTHS = ["janvier","février","mars","avril","mai","juin","juillet","août","septembre","octobre","novembre","décembre"];
const BASE = "1) image_type + is_real_photo. 2) Si vraie photo : identifie au rang le plus précis, calibre la confiance.";
const ctx = (r: any) => `\nContexte de prise de vue : ${String(r.location).replace(/\s*\(\d+\)/, "")}, ${MONTHS[new Date(r.at).getMonth()]}. Indice de répartition pour un animal sauvage uniquement : l'animal peut vivre en captivité (zoo, aquarium, élevage, animal de compagnie), où toute espèce du monde est possible. Les caractères visibles priment toujours sur le lieu.`;
const base = { is_real_photo: { type: "boolean" }, image_type: { type: "string", enum: ["photo_reelle","humain","illustration","dessin","logo_icone","peinture","rendu_3d","image_generee_ia","capture_ecran","photo_ecran_ou_papier","jouet_peluche_figurine","objet_representation","animal_mort_ou_plat","autre"] } };
const obs = { traits: { type: "string", description: "Avant de nommer : 15 mots max sur les caractères diagnostiques réellement visibles et le décor (nature, enclos, aquarium, intérieur)." } };
const rest = { animal_name: { type: "string" }, scientific_name: { type: "string" }, scientific_rank: { type: "string", enum: ["subspecies","species","genus","family","order","class"] }, category: { type: "string", enum: ["Mammifères","Oiseaux","Reptiles","Amphibiens","Poissons","Insectes","Arachnides","Crustacés","Mollusques"], description: "Myriapodes → Insectes ; vers, échinodermes et cnidaires → Mollusques." }, rarity: { type: "string", enum: ["common","uncommon","rare","very_rare","ultra_rare","illustration_rare","special_rare","hyper_rare"] }, confidence: { type: "integer", minimum: 0, maximum: 100 }, subject_bbox: { type: "object", description: "Boîte du sujet, normalisée 0..1 (x,y coin haut-gauche, w,h taille), généreuse. Omets si aucun animal.", properties: { x: { type: "number" }, y: { type: "number" }, w: { type: "number" }, h: { type: "number" } }, required: ["x","y","w","h"], additionalProperties: false } };
const useCtx = variant.includes("ctx"), useObs = variant.includes("obs");
const req = ["is_real_photo","image_type", ...(useObs ? ["traits"] : []), "animal_name","scientific_name","category","rarity","confidence"];
async function one(r: any) {
  const b64 = readFileSync(`${dir}/${r.id}.jpg`).toString("base64");
  const t0 = Date.now();
  try {
    const c: any = await generateChatCompletion({ model: model as any, temperature: 0, reasoning_effort: "low",
      messages: [{ role: "system", content: ID_PROMPT }, { role: "user", content: [{ type: "text", text: BASE + (useCtx ? ctx(r) : "") }, { type: "image_url", image_url: { url: `data:image/jpeg;base64,${b64}` } }] }],
      tools: [{ type: "function", function: { name: "identify_animal", description: "Identification d'un animal sur photo", parameters: { type: "object", properties: { ...base, ...(useObs ? obs : {}), ...rest }, required: req, additionalProperties: false } } }],
      tool_choice: { type: "function", function: { name: "identify_animal" } } } as any);
    const a = JSON.parse(c.choices[0].message.tool_calls[0].function.arguments);
    done[r.id] = { ms: Date.now() - t0, name: a.animal_name, sci: a.scientific_name, conf: a.confidence, rank: a.scientific_rank, real: a.is_real_photo, traits: a.traits, usage: c.usage };
  } catch (e: any) { done[r.id] = { ms: Date.now() - t0, error: String(e?.code ?? e?.message ?? e) }; }
}
const todo = rows.filter((r: any) => !done[r.id] || done[r.id].error);
let i = 0;
await Promise.all(Array.from({ length: 8 }, async () => { while (i < todo.length) { await one(todo[i++]); if (i % 20 === 0) writeFileSync(out, JSON.stringify(done)); } }));
writeFileSync(out, JSON.stringify(done));
console.log(out, Object.keys(done).length, "errors", Object.values(done).filter((d: any) => d.error).length);
