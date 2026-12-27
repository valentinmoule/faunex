import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
import { identificationAccountPolicy, IDENTIFICATION_PRIMARY_MODEL, IDENTIFICATION_FAST_MODEL } from "./accountPolicy.ts";
import { identificationAttemptTimeoutMs } from "./attemptPolicy.ts";
import { generateChatCompletion, GatewayError } from "npm:@lovable.dev/ai-gateway@0.1.15";
import { imageBytes, imageDigest, issueAiProof } from '../_shared/economyProof.ts';
import { CatalogueLookupError, matchCatalogueSpecies, matchCatalogueWithIdentityRecheck } from '../_shared/species-matching.ts';
import { MORPHOLOGY_RULE, isGenericDomesticChicken, breedFallbackName, fallbackScientific, isConfidentGenericDomestic, isBeeGroupLabel, needsDeepPass, deepPassFollows, isVagueTaxon } from '../_shared/visual-identification-policy.ts';
import { COLLECTIBLE_VARIANT_RULE } from '../_shared/collectible-variants.ts';
import { cropToSubject, shouldZoomOnSubject, zoomIsBetter } from '../_shared/subject-crop.ts';
import { isReclassificationGroupLabel, RECLASSIFICATION_SPECIES_RULE } from '../_shared/generic-capture-groups.ts';


const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

const CATEGORY_CLASSES: Record<string, string[]> = {
  "Mammifères": ["Mammalia"],
  "Oiseaux": ["Aves"],
  "Reptiles": ["Reptilia", "Squamata", "Testudines", "Crocodylia"],
  "Amphibiens": ["Amphibia"],
  "Poissons": ["Actinopterygii", "Chondrichthyes", "Elasmobranchii", "Sarcopterygii", "Myxini", "Petromyzonti", "Teleostei"],
  "Insectes": ["Insecta", "Collembola", "Diplopoda", "Chilopoda", "Entognatha"],
  "Arachnides": ["Arachnida"],
  "Crustacés": ["Malacostraca", "Maxillopoda", "Branchiopoda", "Hexanauplia", "Thecostraca", "Ostracoda"],
  "Mollusques": [], // fourre-tout assumé (annélides, cnidaires, échinodermes…)
};

type TaxonVerdict = {
  /** valid : espèce (ou sous-espèce) réellement publiée et cohérente.
   *  downgrade : le binôme n'existe pas mais un rang supérieur réel est identifié.
   *  invalid : rien de réel derrière le nom proposé.
   *  unknown : GBIF injoignable → on ne pénalise pas l'utilisateur. */
  status: "valid" | "downgrade" | "invalid" | "unknown";
  canonicalName?: string;
  rank?: string;
  /** Nom du rang de repli utilisable (genre, famille, ordre). */
  fallbackName?: string;
  fallbackRank?: string;
  reason?: string;
  gbif?: unknown;
};

const gbifMatch = async (params: Record<string, string>) => {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 4_000);
  try {
    const qs = new URLSearchParams({ strict: "false", verbose: "false", ...params });
    const res = await fetch(`https://api.gbif.org/v1/species/match?${qs}`, { signal: ctrl.signal });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
};

/**
 * Plancher de rareté imposé par le statut UICN (miroir de la fonction SQL
 * `rarity_floor_for_iucn` + ordre `rarity_rank`). Une espèce menacée ne peut
 * pas naître « commune » : le plancher est appliqué dès la création de la
 * fiche, sans jamais abaisser l'estimation du modèle.
 */
const RARITY_ORDER = [
  "common", "uncommon", "rare", "very_rare", "ultra_rare",
  "illustration_rare", "special_rare", "hyper_rare",
];
const IUCN_RARITY_FLOOR: Record<string, string> = {
  NT: "rare",
  VU: "very_rare",
  EN: "ultra_rare",
  CR: "illustration_rare",
  EW: "special_rare",
  EX: "special_rare",
};
const IUCN_VALID = ["LC", "NT", "VU", "EN", "CR", "EW", "EX", "DD", "NE"];

/** Statut UICN d'un taxon GBIF déjà résolu (clé d'usage connue). */
const iucnCategoryFor = async (usageKey: unknown): Promise<string | null> => {
  if (typeof usageKey !== "number" && typeof usageKey !== "string") return null;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 4_000);
  try {
    const res = await fetch(
      `https://api.gbif.org/v1/species/${usageKey}/iucnRedListCategory`,
      { signal: ctrl.signal },
    );
    if (!res.ok) return null;
    const body = await res.json();
    const code = String(body?.code ?? "").toUpperCase();
    return IUCN_VALID.includes(code) ? code : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
};

/** Observations de terrain GBIF d'un taxon résolu (gratuit, sans IA). Sert
 *  à classer la rareté d'une nouvelle fiche par rapport à sa grande famille. */
const observationCountFor = async (usageKey: unknown): Promise<number | null> => {
  if (typeof usageKey !== "number" && typeof usageKey !== "string") return null;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 4_000);
  try {
    const res = await fetch(
      `https://api.gbif.org/v1/occurrence/search?taxonKey=${encodeURIComponent(String(usageKey))}&basisOfRecord=HUMAN_OBSERVATION&occurrenceStatus=PRESENT&limit=0`,
      { signal: ctrl.signal },
    );
    if (!res.ok) return null;
    const body = await res.json();
    return typeof body?.count === "number" ? body.count : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
};

const RANK_FR: Record<string, string> = {
  GENUS: "genre",
  FAMILY: "famille",
  ORDER: "ordre",
  CLASS: "classe",
  PHYLUM: "embranchement",
};

/**
 * Vérifie qu'un nom scientifique correspond à un taxon réellement publié
 * (référentiel mondial GBIF), que le genre et l'espèce sont cohérents entre eux,
 * et que le taxon est bien un animal compatible avec la catégorie annoncée.
 *
 * Aucun nom n'est déduit du nom vernaculaire : seul le binôme proposé est testé,
 * et à défaut on remonte au genre / famille RÉELS renvoyés par GBIF.
 */
const verifyTaxon = async (
  scientificName?: string | null,
  category?: string | null,
): Promise<TaxonVerdict> => {
  const raw = (scientificName || "").trim().replace(/\s+/g, " ");
  if (!raw) return { status: "invalid", reason: "missing_scientific_name" };

  const parts = raw.split(" ");
  const genus = parts[0];
  const isBinomial = parts.length >= 2 && /^[a-z-]+$/i.test(parts[1]);

  const data = await gbifMatch({ name: raw });
  if (!data) return { status: "unknown", reason: "gbif_unreachable" };

  const matchType = String(data.matchType || "NONE").toUpperCase();
  const rank = String(data.rank || "").toUpperCase();
  const confidence = typeof data.confidence === "number" ? data.confidence : 0;

  const checkKingdom = (d: any): string | null => {
    if (d.kingdom && d.kingdom !== "Animalia") return "not_an_animal";
    const allowed = category ? CATEGORY_CLASSES[category] : undefined;
    // Cohérence classe ↔ catégorie annoncée : un binôme réel mais rattaché à une
    // toute autre classe signale une association douteuse (nom plaqué au hasard).
    if (allowed && allowed.length > 0 && d.class && !allowed.includes(d.class)) {
      return `class_mismatch:${d.class}`;
    }
    return null;
  };

  const higherFallback = (d: any): TaxonVerdict | null => {
    const candidates: Array<[string, string | undefined]> = [
      ["GENUS", d.genus],
      ["FAMILY", d.family],
      ["ORDER", d.order],
      ["CLASS", d.class],
    ];
    for (const [r, n] of candidates) {
      if (n) return { status: "downgrade", fallbackName: n, fallbackRank: r, gbif: d };
    }
    return null;
  };

  // 1) Correspondance exploitable au rang espèce / sous-espèce.
  if (matchType !== "NONE" && (rank === "SPECIES" || rank === "SUBSPECIES" || rank === "FORM" || rank === "VARIETY")) {
    // Un FUZZY faible = le nom proposé n'existe pas, GBIF a "rapproché" autre chose.
    if (matchType === "FUZZY" && confidence < 95) {
      const fb = higherFallback(data);
      return fb ?? { status: "invalid", reason: "fuzzy_low_confidence", gbif: data };
    }
    const problem = checkKingdom(data);
    if (problem) {
      const fb = higherFallback(data);
      return fb ?? { status: "invalid", reason: problem, gbif: data };
    }
    // Cohérence genre ↔ espèce : le genre proposé doit être celui du taxon accepté.
    if (isBinomial && data.genus && data.genus.toLowerCase() !== genus.toLowerCase()) {
      const fb = higherFallback(data);
      return fb ?? { status: "invalid", reason: "genus_mismatch", gbif: data };
    }
    return {
      status: "valid",
      canonicalName: data.canonicalName || data.scientificName || raw,
      rank,
      gbif: data,
    };
  }

  // 2) GBIF ne reconnaît qu'un rang supérieur (HIGHERRANK) : le binôme est inventé.
  if (matchType !== "NONE" && rank && rank !== "SPECIES") {
    if (!isBinomial) {
      const problem = checkKingdom(data);
      if (!problem) {
        return {
          status: "valid",
          canonicalName: data.canonicalName || raw,
          rank,
          gbif: data,
        };
      }
    }
    const fb = higherFallback(data);
    return fb ?? { status: "invalid", reason: "higher_rank_only", gbif: data };
  }

  // 3) Aucune correspondance : le genre seul existe-t-il réellement ?
  if (isBinomial) {
    const g = await gbifMatch({ name: genus, rank: "genus" });
    if (!g) return { status: "unknown", reason: "gbif_unreachable" };
    const gMatch = String(g.matchType || "NONE").toUpperCase();
    if (gMatch === "EXACT" && !checkKingdom(g)) {
      return { status: "downgrade", fallbackName: g.genus || genus, fallbackRank: "GENUS", gbif: g };
    }
  }

  return { status: "invalid", reason: "no_match", gbif: data };
};



/**
 * Deux prompts, tous deux volontairement TRÈS courts : chaque jeton du prompt
 * système est refacturé à CHAQUE identification (≈ 1 600 par jour), c'est le
 * premier poste de dépense après l'image elle-même.
 *  - FAST_PROMPT : passe économique, traite la quasi-totalité des photos.
 *  - DEEP_ANNEX  : uniquement ajouté à la seconde passe (≈ 7 % des cas) avec
 *    les critères diagnostiques des confusions fréquentes.
 * Aucun des deux ne rédige la fiche descriptive (mutualisée en base).
 */
const FAST_PROMPT = `Expert naturaliste. Identifie l'animal au rang le plus précis.

1. AUTHENTICITÉ d'abord : renseigne image_type + is_real_photo. Seule une VRAIE PHOTO d'animal VIVANT est valide. Invalide : illustration, dessin, vectoriel, logo, mascotte, peinture, tatouage, statue, taxidermie, rendu 3D, image IA, jeu vidéo, capture/photo d'écran ou de papier, jouet, peluche, figurine, tout OBJET en forme d'animal (déco, déguisement, gonflable, gâteau, graffiti, panneau) ; et tout animal MORT ou préparé (plat, poisson/fruits de mer servis ou en étal, viande, carcasse, trophée, écrasé, insecte épinglé, squelette, coquille vide) → animal_mort_ou_plat. Indices : matériau/couture/socle/yeux peints, aplats sans grain, fond uni, watermark, assiette/couverts/glace/découpe/sang. Doute → is_real_photo false, "Inconnu", confidence 0, pas d'alternative.

2. HUMAIN seul → image_type "humain", animal_name "Humain", scientific_name "Homo sapiens", confidence 0 ; jamais animal_mort_ou_plat. Humain + animal vivant → identifie l'animal. Autres INTERDITS → "Inconnu", confidence 0 : fiction, espèces éteintes, aucun animal, image noire, uniforme ou sans sujet discernable (ne devine jamais une espèce sombre). Exception : vraies espèces dites "dragon" (Komodo, barbu, volant).

3. TAXONOMIE : ne déduis jamais le latin du nom français. Binôme uniquement si l'espèce est réellement publiée avec le bon genre ; sinon rang RÉEL sûr (scientific_name = ce rang seul, scientific_rank, animal_name générique, confidence ≤ 60). animal_name = nom commun français seul, sans parenthèses. Jamais de nom inventé.

4. DOMESTIQUES : race réelle seule (jamais "Croisé…"). Doute → "Chien domestique" / "Chat Européen" / "Vache domestique". Chien Canis lupus familiaris, chat Felis catus, bovin "Vache <Race>" Bos taurus.

5. SAUVAGE : jamais l'espèce la plus courante par défaut ; compare les critères diagnostiques et baisse la confiance si ambigu.

6. RARETÉ (France, 8 paliers) : common commune/quotidienne · uncommon peu commune/fréquente · rare plutôt rare, demande de la chance · very_rare rare/très localisée · ultra_rare menacée ou protégée · illustration_rare épique/quasi-impossible · special_rare mythique · hyper_rare légendaire, le sommet.

7. CONFIANCE : 90+ certaine · 70-89 probable · 50-69 plusieurs espèces · <50 incertain.`;


/** Annexe ajoutée seulement à la passe profonde (cas ambigus). */
const DEEP_ANNEX = `

CRITÈRES DIAGNOSTIQUES (cas ambigus) :
- Cervidés : Chevreuil petit/compact, museau court noir, miroir blanc en cœur, bois ≤ 3 pointes. Cerf-Biche grand, corps allongé, encolure épaisse, museau long (grande femelle sans bois = Biche). Daim tacheté, longue queue à raie noire, bois palmés.
- Coccinelles : 22 points jaune vif 3-4 mm · Asiatique 6-8 mm pronotum blanc en M · 7 points rouge exactement 7 · 14 points damier jaune.
- Œdipodes : noms imposés une fois l'espèce établie : Oedipoda germanica = Œdipode germanique (ailes postérieures rouges/orangées à bande sombre) ; Oedipoda caerulescens = Œdipode turquoise (ailes bleues à bande sombre) ; Sphingonotus caerulans = Œdipode aigue-marine (plus élancé, ailes bleues à la base sans bande sombre). Ces espèces ne se séparent qu'aux ailes postérieures visibles ; ne devine pas l'espèce sans elles. Un criquet brun ou gris aux ailes fermées n'est pas un œdipode par défaut : ce genre n'est jamais un choix de repli.
- Chats : face ronde Persan/British, triangulaire Siamois/Oriental, en cœur Birman ; pelage, oreilles, queue, motifs. Défaut "Chat Européen".
- Même rigueur pour mésanges, pouillots, goélands/mouettes, hirondelles/martinets, lézards, bourdons/abeilles, corvidés.
- Oiseaux : juvénile, femelle et plumage d'hiver diffèrent du mâle adulte ; vérifie bec, barres alaires, couleur des pattes avant de trancher.
- Sauvage vs domestique : Sanglier vs Cochon, Pigeon biset vs ramier (tache blanche au cou), Canard colvert vs domestique, Chat forestier vs chat tigré.
- Petit sujet ou partiel : analyse toute l'image ; si seuls des traits non diagnostiques sont visibles, remonte au genre/famille plutôt que de deviner l'espèce.
- Objet vs animal : matériau, coutures, posture rigide, socle, yeux en verre, absence de pelage individuel.`;

/** Prompt unique et stable : un seul préfixe système maximise la mise en cache
 *  des jetons d'entrée et donne les critères diagnostiques dès la passe rapide,
 *  ce qui évite des secondes passes (le vrai poste de coût). */
const ID_PROMPT = FAST_PROMPT + DEEP_ANNEX + '\n' + MORPHOLOGY_RULE + '\n' + COLLECTIBLE_VARIANT_RULE + '\n' + RECLASSIFICATION_SPECIES_RULE;




serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  let quotaDb: ReturnType<typeof createClient> | null = null;
  let quotaUserId: string | null = null;
  let boostedAccount = false;
  let demoAccount = false;
  let quotaRequestId: string | null = null;
  let quotaConsumed = false;
  /** Durée de chaque étape (ms) : les optimisations suivent des mesures réelles. */
  const timings: Record<string, number> = {};
  let lapAt = Date.now();
  const lap = (step: string) => {
    const now = Date.now();
    timings[step] = (timings[step] ?? 0) + now - lapAt;
    lapAt = now;
  };
  const jsonResponse = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), {
      status,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });

  const refundQuota = async () => {
    if (!quotaConsumed || !quotaDb || !quotaUserId || !quotaRequestId) return;
    quotaConsumed = false;
    const { error } = await quotaDb.rpc("refund_ai_analysis", {
      p_user: quotaUserId,
      p_request: quotaRequestId,
    });
    if (error) console.error("ai quota refund failed", error);
  };

  try {
    const authToken = req.headers.get('Authorization')?.match(/^Bearer\s+(.+)$/i)?.[1];
    if (!authToken) return jsonResponse({ error: 'Unauthorized' }, 401);
    const serviceUrl = Deno.env.get('SUPABASE_URL');
    const publishableKey = Deno.env.get('SUPABASE_ANON_KEY');
    if (!serviceUrl || !publishableKey) return jsonResponse({ error: 'Service unavailable' }, 503);
    const authClient = createClient(serviceUrl, publishableKey);
    const { data: authenticated, error: authError } = await authClient.auth.getUser(authToken);
    if (authError || !authenticated.user) return jsonResponse({ error: 'Unauthorized' }, 401);
    ({ boostedAccount, demoAccount } = identificationAccountPolicy(authenticated.user.email));
    lap("auth");
    const { imageBase64, imageFast, requestId, imageHash: clientHash, probe } = await req.json();
    /** Empreinte fournie par le client (SHA-256 des octets de l'image compressée). */
    const providedHash = typeof clientHash === "string" && /^[0-9a-f]{64}$/.test(clientHash)
      ? clientHash
      : null;
    const isProbe = probe === true;

    if (!imageBase64 && !(isProbe && providedHash)) {
      return new Response(JSON.stringify({ error: "imageBase64 is required" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const normalizeDataUrl = (value: string) =>
      value.startsWith("data:") && !value.match(/^data:image\/(png|jpeg|jpg|gif|webp);base64,/)
        ? value.replace(/^data:[^;]*;base64,/, "data:image/jpeg;base64,")
        : value;

    // Ensure valid data URL format
    const imageUrl = imageBase64 ? normalizeDataUrl(imageBase64) : "";
    /**
     * Vignette optionnelle envoyée par le client. Mesure faite sur le gateway :
     * une image coûte un forfait fixe (~1 080 jetons) quelle que soit sa taille,
     * réduire la résolution ne fait donc PAS baisser la facture — la vignette
     * n'est gardée que pour accélérer l'upload quand le client en envoie une.
     */
    const fastImageUrl = typeof imageFast === "string" && imageFast.length > 100
      ? normalizeDataUrl(imageFast)
      : imageUrl;



    /**
     * Cache d'identification par empreinte d'image.
     * Deux envois de la même photo (retry après erreur réseau, double clic,
     * re-import depuis la galerie, réinstallation de l'app…) ne doivent jamais
     * être facturés deux fois : le résultat est mémorisé côté serveur.
     * - résultat positif : réutilisé 30 jours ;
     * - refus (photo non réelle, espèce non vérifiée, non reconnu) : réutilisé
     *   2 h seulement, pour absorber les retries sans bloquer durablement.
     */
    const cacheDb = (() => {
      try {
        return createClient(
          Deno.env.get("SUPABASE_URL")!,
          Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
        );
      } catch (e) {
        console.error("cache client init failed", e);
        return null;
      }
    })();
    quotaDb = cacheDb;

    const sha256Hex = async (value: string) => {
      const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
      return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("");
    };

    /**
     * Clé de cache : on privilégie l'empreinte calculée par le client (SHA-256
     * des octets de l'image compressée). Elle est identique pour la requête
     * « sonde » (hash seul, sans upload) et pour l'analyse réelle, ce qui permet
     * de savoir qu'une photo est déjà identifiée SANS téléverser l'image.
     */
    const verifiedHash = imageUrl ? await imageDigest(imageBytes(imageUrl)) : null;
    const imageHash = verifiedHash ?? providedHash ??
      await sha256Hex((imageUrl.split(",")[1] ?? imageUrl).slice(0, 2_000_000));
    /** Un verdict « ce n'est pas une vraie photo » est déterministe : on le garde longtemps. */
    const NEGATIVE_TTL_MS = 2 * 60 * 60 * 1000;
    const LONG_LIVED_OUTCOMES = ["success", "not_a_real_photo"];
    lap("body");

    /** Travail non bloquant : poursuivi après l'envoi de la réponse. */
    const inBackground = (task: PromiseLike<unknown>) => {
      const runtime = (globalThis as { EdgeRuntime?: { waitUntil?: (p: Promise<unknown>) => void } }).EdgeRuntime;
      const guarded = Promise.resolve(task).catch((e) => console.error("background task failed", e));
      if (runtime?.waitUntil) runtime.waitUntil(guarded);
      else void guarded;
    };
    /** Trace d'analyse préparée par logRaw, écrite après la réponse avec les durées complètes. */
    let pendingLog: Record<string, unknown> | null = null;
    const flushLog = () => {
      const row = pendingLog;
      pendingLog = null;
      if (!row || !cacheDb) return;
      row.payload = { ...(row.payload as Record<string, unknown>), timings: { ...timings } };
      inBackground(cacheDb.from("ml_dataset_events").insert(row).then(({ error }: { error: unknown }) => {
        if (error) console.error("raw identification log failed", error);
      }));
    };

    /** Réponse finale mise en cache (et mesurée). */
    const finish = async (body: Record<string, unknown>, outcome: string) => {
      // Cache et preuve d'analyse sont indépendants : écrits en parallèle. Le
      // cache reste attendu, car la reprise après coupure réseau le relit.
      const cacheWrite = cacheDb
        ? Promise.resolve(cacheDb.from("identify_cache").upsert({
            image_hash: imageHash,
            outcome,
            payload: { ...body, __outcome: outcome, __at: Date.now(), __rejection_version: 2 },
            created_at: new Date().toISOString(),
            hits: 0,
          }, { onConflict: "image_hash" })).then(
            ({ error }: { error: unknown }) => { if (error) console.error("identify cache write failed", error); },
            (e: unknown) => console.error("identify cache write failed", e),
          )
        : Promise.resolve();
      const [answer] = await Promise.all([
        cacheDb && verifiedHash ? issueAiProof(cacheDb, authenticated.user.id, body, verifiedHash) : body,
        cacheWrite,
      ]);
      lap("finish");
      console.log("timings", outcome, JSON.stringify(timings));
      flushLog();
      return jsonResponse(answer);
    };

    if (cacheDb) {
      try {
        const { data: cached } = await cacheDb.rpc("claim_identify_cache", {
          p_hash: imageHash,
          p_max_age: "30 days",
        });
        if (cached && typeof cached === "object") {
          const outcome = String((cached as any).__outcome ?? "success");
          const at = Number((cached as any).__at ?? 0);
          const legacyRejection = outcome === "not_a_real_photo" && (cached as any).__rejection_version !== 2;
          const fresh = !legacyRejection && (LONG_LIVED_OUTCOMES.includes(outcome) ||
            Date.now() - at < NEGATIVE_TTL_MS);
          if (fresh) {
            const body = { ...(cached as Record<string, unknown>) };
            delete body.__outcome;
            delete body.__at;
            delete body.__rejection_version;
            // Refresh facts even when the image identification itself is cached.
            const cachedAnimal = body.animal as Record<string, unknown> | undefined;
            if (body.success && cachedAnimal?.animal_name) {
              const { data, error } = await cacheDb.rpc("species_profile_for", {
                p_name: cachedAnimal.animal_name,
                p_scientific: cachedAnimal.scientific_name || null,
              });
              const profile = !error && Array.isArray(data) ? data[0] : null;
              for (const field of ["description", "habitat", "diet", "conservation", "fun_fact"]) {
                cachedAnimal[field] = profile?.[field] ?? null;
              }
            }
            console.log("identify cache hit", outcome, isProbe ? "(probe)" : "");
            // Mesure : une réutilisation de cache = un appel IA économisé.
            cacheDb.from("ml_dataset_events").insert({
              event_type: "identify_cache_hit",
              source: "server",
              image_hash: imageHash,
              is_ground_truth: false,
              payload: { outcome, probe: isProbe },
            }).then(({ error }: { error: unknown }) => {
              if (error) console.error("cache hit log failed", error);
            });
            const result = { ...body, cached: true };
            return jsonResponse(verifiedHash ? await issueAiProof(cacheDb, authenticated.user.id, result, verifiedHash) : result);
          }
        }
      } catch (e) {
        console.error("identify cache read failed", e);
      }
    }

    lap("cache_read");
    // Sonde : aucune analyse n'est déclenchée, aucun quota consommé. Le client
    // enchaîne avec l'analyse complète seulement si le cache est vide.
    if (isProbe) {
      return jsonResponse({ success: false, reason: "cache_miss" });
    }



    /**
     * Quota d'analyses IA aligné sur le quota de captures : 4 analyses
     * réellement facturées par jour en gratuit, illimité en Premium.
     * Les réutilisations de cache ne consomment rien : le contrôle est
     * volontairement placé après le cache.
     */
    if (cacheDb) {
      try {
        // Le compte est déjà vérifié en tête de requête : pas de second aller-retour.
        const userId = authenticated.user.id;
        if (userId) {
          const stableRequestId = typeof requestId === "string" &&
              /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(requestId)
            ? requestId
            : crypto.randomUUID();
          quotaUserId = userId;
          quotaRequestId = stableRequestId;
          const { data: remaining, error: quotaError } = await cacheDb.rpc("consume_ai_analysis", {
            p_user: userId,
            p_request: stableRequestId,
          });
          if (quotaError) {
            console.error("ai quota check failed", quotaError);
            return jsonResponse({ error: 'Analysis temporarily unavailable' }, 503);
          } else if (typeof remaining === "number" && remaining < 0) {
            const premiumCap = remaining === -2 || remaining === -3;
            const dailyPremiumCap = remaining === -3;
            const { data: quotaStatus } = await cacheDb.rpc('ai_quota_status_for', {
              p_user: userId,
              p_now: new Date().toISOString(),
            });
            console.log("ai quota exhausted", userId, premiumCap ? "premium" : "free");
            // Statut 200 volontaire : le client doit pouvoir afficher le
            // message tel quel (invoke() masque le corps des réponses 4xx).
            return jsonResponse({
              success: false,
              reason: "daily_limit",
              premium_safety_pause: premiumCap,
              premium_daily_limit: dailyPremiumCap,
              retry_at: quotaStatus?.retry_at ?? null,
              message: dailyPremiumCap
                ? "Pause de sécurité pour protéger le service contre les abus. Tu pourras reprendre demain."
                : premiumCap
                ? "Pause de sécurité pour protéger le service contre les abus. Tu pourras reprendre après une heure de pause."
                : "Tu as atteint ta limite de 4 analyses pour aujourd'hui. Reviens demain, ou passe en Faunex Premium pour des analyses illimitées.",
            });

          } else {
            quotaConsumed = true;
          }
        }
      } catch (e) {
        console.error("ai quota skipped", e);
        return jsonResponse({ error: 'Analysis temporarily unavailable' }, 503);
      }
    }
    if (!quotaConsumed) return jsonResponse({ error: 'Analysis temporarily unavailable' }, 503);

    lap("quota");
    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) throw new Error("LOVABLE_API_KEY is not configured");

    // Saison hivernale : Flash dès la première passe pour tous les comptes.
    // Le routage boosté évite de repayer le même modèle en seconde passe.
    const DEEP_MODEL = IDENTIFICATION_PRIMARY_MODEL;
    const FAST_MODEL = boostedAccount ? IDENTIFICATION_PRIMARY_MODEL : IDENTIFICATION_FAST_MODEL;
    /** Fiches d'espèces : texte seul, toujours sur le modèle le moins cher. */
    const TEXT_MODEL = "google/gemini-3.1-flash-lite";
    const FALLBACK_VISION_MODEL = "google/gemini-3.1-flash-lite";

    // Budget global de la phase IA : sans lui, les appels et reprises
    // enchaînés dépassent la limite d'exécution de la plateforme, qui coupe
    // la requête (504) et jette la réponse. Chaque appel est borné par le
    // temps restant (large multiple de la latence observée de ces petites
    // passes « low effort ») ; les passes optionnelles sont sautées quand le
    // budget est presque consommé, pour toujours répondre proprement.
    const aiPhaseStartedAt = Date.now();
    const AI_PHASE_BUDGET_MS = 75_000;
    const budgetLeft = () => AI_PHASE_BUDGET_MS - (Date.now() - aiPhaseStartedAt);

    const callGateway = async (
      model: typeof IDENTIFICATION_PRIMARY_MODEL | "google/gemini-3.1-flash-lite",
      prompt: string,
      effort: "low" | "high" = "low",
      image: string = fastImageUrl,
      timeoutMs: number = 45_000,
    ) => {
      try {
      const completion = await generateChatCompletion({
        model,
        temperature: 0,
        // Les modèles Gemini 3 « réfléchissent » par défaut : ces jetons de
        // raisonnement sont facturés en sortie et représentent une part
        // importante de la note. La passe rapide n'en a pas besoin (vision +
        // schéma imposé) ; la passe profonde, elle, garde un budget élevé
        // pour trancher les confusions difficiles.
        reasoning_effort: effort,
        // Pas de plafond optionnel sur le modèle amélioré ; repli Lite inchangé.
        ...(model === "google/gemini-3.1-flash-lite" && !demoAccount ? { max_tokens: effort === "high" ? 1400 : 500 } : {}),
        messages: [
          { role: "system", content: prompt },

          {
            role: "user",
            content: [
              {
                type: "text",
                // Les critères détaillés sont déjà dans le prompt système :
                // on ne les répète ni ici ni dans les descriptions du schéma
                // (chaque répétition est facturée à chaque appel).
                text: "1) image_type + is_real_photo. 2) Si vraie photo : identifie au rang le plus précis, calibre la confiance."
              },

              { type: "image_url", image_url: { url: image } }
            ]
          }
        ],

        tools: [
          {
            type: "function",
            function: {
              name: "identify_animal",
              description: "Identification d'un animal sur photo",
              parameters: {
                type: "object",
                properties: {
                  is_real_photo: { type: "boolean" },
                  image_type: {
                    type: "string",
                    enum: ["photo_reelle", "humain", "illustration", "dessin", "logo_icone", "peinture", "rendu_3d", "image_generee_ia", "capture_ecran", "photo_ecran_ou_papier", "jouet_peluche_figurine", "objet_representation", "animal_mort_ou_plat", "autre"]
                  },
                  animal_name: { type: "string" },
                  scientific_name: { type: "string" },
                  scientific_rank: {
                    type: "string",
                    enum: ["subspecies", "species", "genus", "family", "order", "class"]
                  },

                  category: {
                    type: "string",
                    enum: ["Mammifères", "Oiseaux", "Reptiles", "Amphibiens", "Poissons", "Insectes", "Arachnides", "Crustacés", "Mollusques"],
                    description: "Myriapodes → Insectes ; vers, échinodermes et cnidaires → Mollusques."
                  },

                  // La fiche (description, habitat, régime, conservation,
                  // anecdote) n'est plus demandée ici : elle est mutualisée en
                  // base par espèce (species_profiles) et générée au maximum
                  // une seule fois, ce qui supprime des centaines de jetons de
                  // sortie sur chaque identification.

                  rarity: {
                    type: "string",
                    enum: ["common", "uncommon", "rare", "very_rare", "ultra_rare", "illustration_rare", "special_rare", "hyper_rare"]
                  },
                  confidence: { type: "integer", minimum: 0, maximum: 100 },
                  subject_bbox: {
                    type: "object",
                    description: "Boîte du sujet, normalisée 0..1 (x,y coin haut-gauche, w,h taille), généreuse. Omets si aucun animal.",

                    properties: {
                      x: { type: "number", minimum: 0, maximum: 1 },
                      y: { type: "number", minimum: 0, maximum: 1 },
                      w: { type: "number", minimum: 0, maximum: 1 },
                      h: { type: "number", minimum: 0, maximum: 1 }
                    },
                    required: ["x", "y", "w", "h"],
                    additionalProperties: false
                  }
                },
                required: ["is_real_photo", "image_type", "animal_name", "scientific_name", "category", "rarity", "confidence"],
                additionalProperties: false
              }
            }
          }
        ],

        tool_choice: { type: "function", function: { name: "identify_animal" } },
      }, {
        signal: AbortSignal.timeout(Math.max(10_000, Math.min(timeoutMs, budgetLeft()))),
      });
      return new Response(JSON.stringify(completion), { headers: { "Content-Type": "application/json" } });
      } catch (error) {
        if (!(error instanceof GatewayError)) throw error;
        console.error("identification gateway failure", error.code, error.httpStatus, error.outcome, error.ids);
        // Le SDK a déjà effectué les reprises sûres. Ne jamais relancer une
        // génération dont l'issue est inconnue ou refusée par le fournisseur.
        return new Response(JSON.stringify({ error: "Identification service unavailable", code: error.code }), {
          status: error.httpStatus && error.httpStatus >= 400 && error.httpStatus <= 599 ? error.httpStatus : 500,
          headers: { "X-Identification-Final-Error": "true" },
        });
      }
    };

    /**
     * Une requête en cours ne doit pas être interrompue artificiellement : elle
     * peut encore aboutir et être facturée après l'abandon côté fonction. Seuls
     * les retours explicitement temporaires (429/5xx) sont retentés, avec une
     * courte attente bornée avant le modèle de repli éventuel.
     */
    let lastAttemptModel: string | null = null;
    const tryModel = async (
      model: typeof IDENTIFICATION_PRIMARY_MODEL | "google/gemini-3.1-flash-lite",
      attempts: number,
      prompt: string,
      effort: "low" | "high" = "low",
      image: string = fastImageUrl,
      fallbackModel?: typeof IDENTIFICATION_PRIMARY_MODEL | "google/gemini-3.1-flash-lite",
    ) => {
      for (let i = 0; i < attempts; i++) {
        // Plus assez de budget pour un appel utile : on rend la main plutôt
        // que de laisser la plateforme couper la requête en plein vol.
        if (budgetLeft() < 12_000) return null;
        const startedAt = Date.now();
        const attemptModel = i === 0 ? model : (fallbackModel ?? model);
        try {
          // Ne pas interrompre le premier essai à 28 s : son issue deviendrait
          // inconnue et une relance pourrait facturer deux générations. Les
          // erreurs 429/5xx explicites conservent la reprise prévue ci-dessous.
          const cap = identificationAttemptTimeoutMs();
          const r = await callGateway(attemptModel, prompt, effort, image, cap);
          lastAttemptModel = attemptModel;
          const retryable = r.headers.get("X-Identification-Final-Error") !== "true" && (r.status === 429 || r.status >= 500);
          if (retryable && i < attempts - 1 && budgetLeft() > 20_000) {
            const retryAfter = Number(r.headers.get("Retry-After"));
            const delayMs = Number.isFinite(retryAfter) && retryAfter > 0
              ? Math.min(retryAfter * 1_000, 8_000)
              : 1_200 + Math.floor(Math.random() * 400);
            await new Promise((resolve) => setTimeout(resolve, delayMs));
            continue;
          }
          return r;
        } catch (netErr) {
          console.error(
            "AI gateway network failure",
            attemptModel,
            `attempt ${i + 1}/${attempts}`,
            `${Date.now() - startedAt}ms`,
            netErr,
          );
          // Une erreur locale ou une issue inconnue ne justifie pas un nouvel
          // appel facturé ; les erreurs de transport sont traitées par le SDK.
          return null;
        }
      }

      return null;
    };



    // Réponse brute du modèle conservée pour tracer les hallucinations.
    let rawModelOutput: string | null = null;
    let usedModel: string | null = null;
    /** Consommation réelle (entrée / sortie / raisonnement) cumulée sur la requête. */
    const tokenUsage: Record<string, number> = {};

    const addUsage = (model: string, usage: any) => {
      if (!usage || typeof usage !== "object") return;
      const prompt = Number(usage.prompt_tokens ?? 0) || 0;
      const completion = Number(usage.completion_tokens ?? 0) || 0;
      const reasoning = Number(
        usage.completion_tokens_details?.reasoning_tokens ??
          usage.reasoning_tokens ?? 0,
      ) || 0;
      const cached = Number(usage.prompt_tokens_details?.cached_tokens ?? 0) || 0;
      tokenUsage.prompt = (tokenUsage.prompt ?? 0) + prompt;
      tokenUsage.completion = (tokenUsage.completion ?? 0) + completion;
      tokenUsage.reasoning = (tokenUsage.reasoning ?? 0) + reasoning;
      tokenUsage.cached = (tokenUsage.cached ?? 0) + cached;
      tokenUsage.calls = (tokenUsage.calls ?? 0) + 1;
      console.log(
        `token usage ${model} prompt=${prompt} cached=${cached} out=${completion} thinking=${reasoning}`,
      );
    };


    // Le nom commun doit rester lisible : « nom de l'animal » sans mention entre
    // parenthèses (famille, genre, sexe, nom scientifique répété…).
    // Nettoyage : parenthèses, et surtout les marques d'incertitude ("?", "cf.",
    // "sp?") que le modèle glisse parfois dans le libellé et qui finissent
    // affichées telles quelles dans le bestiaire.
    const cleanCommonName = (value: unknown) => {
      const s = String(value ?? "");
      const stripped = s
        .replace(/\s*\([^)]*\)/g, "")
        .replace(/[?¿]+/g, " ")
        .replace(/\b(cf|aff)\.\s*/gi, "")
        .replace(/\s{2,}/g, " ")
        .replace(/^[\s,.;:-]+|[\s,.;:-]+$/g, "")
        .trim();
      return stripped || s.replace(/[?¿]+/g, " ").trim();
    };

    const cleanScientificName = (value: unknown) => {
      const s = String(value ?? "");
      return s
        .replace(/[?¿]+/g, " ")
        .replace(/\s{2,}/g, " ")
        .trim();
    };


    const parseAnimal = async (r: Response, model: string) => {
      const d = await r.json();
      addUsage(model, d.usage);
      const tc = d.choices?.[0]?.message?.tool_calls?.[0];
      if (!tc) return null;
      rawModelOutput = typeof tc.function?.arguments === "string" ? tc.function.arguments : JSON.stringify(tc.function?.arguments ?? null);
      usedModel = model;
      try {
        const parsed = JSON.parse(tc.function.arguments);
        if (parsed && typeof parsed === "object") {
          if (parsed.animal_name) parsed.animal_name = cleanCommonName(parsed.animal_name);
          if (parsed.scientific_name) parsed.scientific_name = cleanScientificName(parsed.scientific_name);

        }
        return parsed;
      } catch {
        return null;
      }
    };



    // 1) Identification Flash pour tous, avec les mêmes critères naturalistes.
    let response = await tryModel(
      FAST_MODEL,
      2,

      ID_PROMPT,
      // Effort « low » même pour la première impression : mesuré sur photo réelle,
      // Flash 3.6 en effort low identifie l'espèce avec la même confiance (0,98)
      // que l'effort high, pour ~4× moins de jetons de raisonnement.
      "low",
      imageUrl,
      // Repli sur le modèle plus robuste dès la seconde tentative.
      // Repli rapide (Flash Lite, vision) si Flash ne répond pas à temps.
      FALLBACK_VISION_MODEL,
    );

    let animalData = response?.ok ? await parseAnimal(response, lastAttemptModel ?? FAST_MODEL) : null;
    lap("ai_fast");
    /** Mesure par passe, pour décider des futurs seuils sur données réelles. */
    const passes: Record<string, unknown> = {
      fast: animalData ? { name: animalData.animal_name, sci: animalData.scientific_name, rank: animalData.scientific_rank ?? null, conf: animalData.confidence ?? null } : null,
    };

    // 1 bis) Sujet minuscule et résultat vague : une passe économique sur la
    // photo recadrée (même forfait d'image) remplace souvent la passe profonde.
    let zoomedImage: string | null = null;
    /** Boîte du sujet mesurée sur la photo entière (jamais celle d'un recadrage). */
    const fullFrameBbox = animalData?.subject_bbox;
    // Mesuré : quand la réponse rapide appelle déjà la passe profonde, la
    // passe économique sur le recadrage ne l'évitait qu'une fois sur sept.
    // Le recadrage part alors directement au modèle fort : un appel de moins,
    // même lecteur final.
    const cropGoesToDeep = deepPassFollows(animalData, boostedAccount);
    if (animalData && shouldZoomOnSubject(animalData) && budgetLeft() > 25_000) {
      zoomedImage = await cropToSubject(imageUrl, animalData.subject_bbox).catch((e) => {
        console.error("subject crop failed", e);
        return null;
      });
      if (zoomedImage && cropGoesToDeep) {
        passes.crop = "deep";
      } else if (zoomedImage) {
        const zr = await tryModel(FAST_MODEL, 1, `${ID_PROMPT}\nImage recadrée sur le sujet : identifie au rang le plus précis possible.`, "low", zoomedImage);
        const zoomed = zr?.ok ? await parseAnimal(zr, FAST_MODEL) : null;
        const improved = Boolean(zoomed && zoomIsBetter(animalData, zoomed));
        passes.zoom = { name: zoomed?.animal_name ?? null, conf: zoomed?.confidence ?? null, improved };
        if (zoomed && improved) {
          console.log("zoom improved", animalData.animal_name, "->", zoomed.animal_name);
          zoomed.subject_bbox = animalData.subject_bbox;
          zoomed.is_real_photo = animalData.is_real_photo;
          zoomed.image_type = animalData.image_type;
          animalData = zoomed;
          response = zr;
        }
      }
    }


    lap("ai_zoom");
    // 2) Second passage sur Flash (bon marché, jamais de Pro) avec l'annexe
    // diagnostique ET la photo pleine résolution, uniquement quand Lite échoue
    // ou hésite franchement. Effort de raisonnement modéré : au-delà, les
    // jetons de « réflexion » coûtent plus que le gain de précision observé.
    const needsDeep = needsDeepPass(animalData);
    // Mesuré : sur « Cheval/Chien/Chèvre domestique… » cohérents, la passe
    // profonde rendait la même fiche générique. Inutile de la payer.
    const skipDeep = needsDeep && isConfidentGenericDomestic(animalData);
    if (skipDeep) passes.deep_skipped = "generic_domestic";

    if (needsDeep && !skipDeep && !boostedAccount && budgetLeft() > 25_000) {
      // Quand la passe rapide n'a aucun résultat, une seule reprise est permise
      // après un retour explicitement temporaire du service. Une réponse rapide
      // déjà exploitable ne déclenche jamais de seconde tentative profonde.
      // Confusions déjà corrigées par les modérateurs pour cette réponse :
      // simple rappel textuel, jamais une preuve ; aucun appel IA en plus.
      let confusionHint = "";
      const firstSci = String(animalData?.scientific_name ?? "").trim();
      if (cacheDb && /^[A-Za-z]+ [a-z]+/.test(firstSci)) {
        try {
          const { data: conf } = await cacheDb.rpc("identification_confusions", { _scientific: firstSci });
          if (Array.isArray(conf) && conf.length) {
            passes.confusions = conf.length;
            confusionHint = `\nConfusions déjà corrigées par des modérateurs pour « ${firstSci} » : ${conf.map((c: any) => `${c.label_name} (${c.label_scientific})`).join(", ")}. Compare leurs critères diagnostiques visibles ; ne choisis l'une d'elles que si la photo le montre.`;
          }
        } catch (e) {
          console.error("confusion lookup failed", e);
        }
      }
      const deep = await tryModel(
        DEEP_MODEL,
        animalData ? 1 : 2,

        ID_PROMPT + confusionHint,
        "low",
        zoomedImage ?? imageUrl,
      );
      if (deep?.ok) {
        const deepData = await parseAnimal(deep, DEEP_MODEL);
        passes.deep = deepData ? { name: deepData.animal_name, conf: deepData.confidence ?? null } : null;
        if (deepData) {
          // Lue sur un recadrage, la boîte renvoyée ne décrit plus la photo.
          if (zoomedImage && fullFrameBbox) deepData.subject_bbox = fullFrameBbox;
          animalData = deepData;
          response = deep;
        }
      } else if (deep) {
        response = response?.ok ? response : deep;
      }
    }


    lap("ai_deep");
    // 3) Contrôle d'authenticité : une illustration, un logo, un dessin ou une
    // capture d'écran représentant un animal n'est jamais une capture valide.
    // Le verdict retenu est celui du dernier modèle exécuté (le modèle profond
    // repasse systématiquement sur les cas à confiance faible, dont ceux-ci).
    const imageType = typeof animalData?.image_type === "string" ? animalData.image_type : null;
    // Le refus humain prime sur l'authenticité, même si le modèle classe mal l'image.
    const humanName = String(animalData?.animal_name ?? "").trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    const humanScientific = String(animalData?.scientific_name ?? "").trim().toLowerCase();
    if (imageType === "humain" || humanScientific === "homo sapiens" ||
      ["humain", "etre humain", "homme", "femme", "enfant", "personne", "human", "selfie", "visage"].includes(humanName)) {
      return await finish({ success: false, reason: "human", image_type: "humain" }, "human");
    }
    const notRealPhoto =
      animalData?.is_real_photo === false || (imageType !== null && imageType !== "photo_reelle");

    if (animalData && notRealPhoto) {
      console.log("rejected non-photographic image", imageType);
      return await finish(
        { success: false, reason: "not_a_real_photo", image_type: imageType },
        "not_a_real_photo",
      );
    }


    if (!animalData) {
      if (response && !response.ok) {
        if (response.status === 429) {
          await refundQuota();
          return new Response(JSON.stringify({ error: "Trop de requêtes, réessayez dans un moment." }), {
            status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" },
          });
        }
        if (response.status === 402) {
          await refundQuota();
          return new Response(JSON.stringify({ error: "Crédits IA épuisés." }), {
            status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" },
          });
        }
        console.error("AI gateway error:", response.status, await response.text().catch(() => ""));
        await refundQuota();
        return new Response(JSON.stringify({ error: "Erreur d'identification" }), {
          status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      if (!response) {
        await refundQuota();
        return new Response(JSON.stringify({ error: "Analyse interrompue (réseau)" }), {
          status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      // Vraie non-reconnaissance : on répond 200 pour que le client bascule
      // sur la saisie manuelle (et non sur l'écran d'erreur technique).
      await refundQuota();
      return await finish({ success: false, reason: "not_identified" }, "not_identified");
    }


    const admin = (() => {
      try {
        return createClient(
          Deno.env.get("SUPABASE_URL")!,
          Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
        );
      } catch (e) {
        console.error("admin client init failed", e);
        return null;
      }
    })();

    if (!admin) {
      await refundQuota();
      return await finish({ success: false, reason: "unverified_species" }, "catalogue_lookup_failed");
    }

    /** Trace « best effort » de la réponse brute du modèle + verdict taxonomique. */
    const logRaw = async (verdict: TaxonVerdict | null, outcome: string) => {
      lap("checks");
      pendingLog = {
        event_type: "ai_prediction",
        source: "server",
        model: usedModel,
        predicted_name: animalData?.animal_name ?? null,
        predicted_scientific_name: animalData?.scientific_name ?? null,
        predicted_category: animalData?.category ?? null,
        predicted_rarity: animalData?.rarity ?? null,
        confidence: typeof animalData?.confidence === "number" ? animalData.confidence : null,
        subject_bbox: animalData?.subject_bbox ?? null,
        is_ground_truth: false,
        payload: {
          raw_model_output: rawModelOutput,
          taxon_verdict: verdict,
          token_usage: { ...tokenUsage },
          passes,
          outcome,
        },
      };
    };

    // Race/sous-espèce peu sûre (tous animaux domestiques) ou libellé vague → fiche générique existante.
    {
      const fallback = breedFallbackName(animalData?.animal_name, animalData?.scientific_name,
        typeof animalData?.confidence === "number" ? animalData.confidence : null);
      if (fallback && animalData) {
        animalData.animal_name = fallback;
        animalData.scientific_name = fallbackScientific(fallback) ?? animalData.scientific_name;
        animalData.scientific_rank = "subspecies";
        if (/^(Poule|Coq) /.test(fallback)) animalData.category = "Oiseaux";
        animalData.confidence = Math.max(Number(animalData.confidence) || 0, 80);
      }
    }

    // Déduplication : si l'espèce existe déjà dans le bestiaire (nom commun OU nom
    // scientifique, insensible casse/accents/tirets), on réutilise la fiche canonique
    // pour éviter les doublons type "Graphosome rayé" / "Graphosome d'Italie".
    let knownInBestiary = false;
    let identityRechecked = false;
    const matchIdentifiedSpecies = () => matchCatalogueWithIdentityRecheck(
      admin,
      () => ({ name: animalData.animal_name, scientific: animalData.scientific_name || null }),
      async () => {
        if (identityRechecked || budgetLeft() < 15_000) return false;
        identityRechecked = true;
        const [byCommon, byScientific] = await Promise.all([
          matchCatalogueSpecies(admin, animalData.animal_name, null).catch(() => null),
          matchCatalogueSpecies(admin, '', animalData.scientific_name || null).catch(() => null),
        ]);
        const correction = `${ID_PROMPT}\nTa réponse mélange des identités incompatibles ou ambiguës : ${JSON.stringify({ name: animalData.animal_name, scientific: animalData.scientific_name })}. Candidats du Bestiaire, jamais des preuves visuelles : ${JSON.stringify({ byCommon, byScientific })}. Réexamine la PHOTO et ses caractères diagnostiques. Produis un couple nom commun/scientifique cohérent, sans fusionner espèces, sous-espèces ou races distinctes. Si tu ne peux pas trancher, réponds Inconnu.`;
        const checked = await callGateway(DEEP_MODEL, correction, 'low', imageUrl, 28_000).catch(() => null);
        if (!checked?.ok) return false;
        const corrected = await parseAnimal(checked, DEEP_MODEL).catch(() => null);
        if (!corrected || corrected.is_real_photo !== true || corrected.image_type !== 'photo_reelle' ||
          !corrected.animal_name || corrected.animal_name.toLowerCase() === 'inconnu' ||
          !corrected.scientific_name || corrected.scientific_name.toLowerCase() === 'homo sapiens' ||
          typeof corrected.confidence !== 'number' || corrected.confidence < 55) return false;
        animalData = corrected;
        return true;
      },
    );
    const catalogueFailure = async (error: unknown) => {
      await refundQuota();
      const conflict = error instanceof CatalogueLookupError && error.identityConflict;
      return await finish({ success: false, reason: 'unverified_species', hint: conflict
        ? "Les noms proposés désignent des espèces différentes ou ambiguës. Propose la photo en modération pour vérifier l'espèce."
        : "La fiche existante n'a pas pu être vérifiée. Réessaie ou propose l'animal pour vérification." },
        conflict ? 'species_identity_conflict' : 'catalogue_lookup_failed');
    };
    if (admin && animalData?.animal_name && animalData.animal_name.toLowerCase() !== "inconnu") {
      try {
        const existing = await matchIdentifiedSpecies() as any;

        if (existing) {
          knownInBestiary = true;
          animalData.animal_name = existing.name || animalData.animal_name;
          animalData.scientific_name = existing.scientific_name || animalData.scientific_name;
          animalData.category = existing.category || animalData.category;
          animalData.rarity = existing.rarity || animalData.rarity;
        }
      } catch (e) {
        console.error("dedup lookup failed", e);
        return await catalogueFailure(e);
      }
    }

    lap("match");
    // Réponse au rang d'un groupe (famille, genre…) que plusieurs fiches
    // partagent : aucune n'est désignée par la photo, donc aucune n'est choisie.
    if (!knownInBestiary && animalData?.animal_name && animalData.animal_name.toLowerCase() !== "inconnu") {
      const groupSci = String(animalData.scientific_name ?? "").trim();
      if (isVagueTaxon(groupSci) && /^[A-Za-z]+( spp?\.?)?$/.test(groupSci)) {
        const { data: sharing, error: sharingError } = await admin.from("animals").select("name").ilike("scientific_name", groupSci).limit(2);
        if (sharingError) return await catalogueFailure(sharingError);
        if ((sharing?.length ?? 0) >= 2) {
          await logRaw(null, "rejected_ambiguous_group");
          await refundQuota();
          const rank = String(animalData.scientific_rank ?? "");
          return await finish({
            success: false,
            reason: "unverified_species",
            hint: `Identification probable : ${RANK_FR[rank] ?? "groupe"} ${groupSci}. L'espèce précise ne peut pas être confirmée sur la photo. Propose-la en modération pour vérification.`,
            suggestion: { scientific_name: groupSci, rank: rank || null },
          }, "unverified_species");
        }
      }
    }

    if (isGenericDomesticChicken(animalData?.animal_name)) {
      await refundQuota();
      return await finish({ success: false, reason: "unverified_species", hint: "La race de cette poule ou de ce coq ne peut pas être confirmée. Propose la photo en modération pour vérification." }, "unverified_species");
    }

    if (isBeeGroupLabel(animalData?.animal_name, animalData?.scientific_name)) {
      await refundQuota();
      return await finish({ success: false, reason: "unverified_species", hint: "L'espèce précise de cette abeille ne peut pas être confirmée sur la photo. Propose-la en modération pour vérification." }, "unverified_species");
    }

    if (isReclassificationGroupLabel(animalData?.animal_name, animalData?.scientific_name)) {
      await refundQuota();
      return await finish({ success: false, reason: "unverified_species", hint: "L'espèce précise ne peut pas être confirmée sur la photo. Propose-la en modération pour vérification." }, "unverified_species");
    }

    /**
     * Garde-fou anti-hallucination.
     * Une espèce absente du bestiaire canonique doit être validée taxonomiquement
     * (GBIF) : binôme réellement publié, genre cohérent avec l'espèce, taxon animal
     * compatible avec la catégorie annoncée. Sinon, aucune fiche n'est créée et
     * l'utilisateur bascule sur la saisie manuelle / modération, avec un repli
     * honnête au rang supérieur réel (genre / famille / ordre).
     */
    if (
      !knownInBestiary &&
      animalData?.animal_name &&
      animalData.animal_name.toLowerCase() !== "inconnu"
    ) {
      const verdict = await verifyTaxon(animalData.scientific_name, animalData.category);

      if (verdict.status === "invalid" || verdict.status === "downgrade") {
        console.warn(
          "taxon rejected",
          animalData.scientific_name,
          verdict.status,
          verdict.reason ?? verdict.fallbackRank,
        );
        await logRaw(verdict, `rejected_${verdict.status}`);

        const rankFr = verdict.fallbackRank ? RANK_FR[verdict.fallbackRank] : null;
        const hint = verdict.fallbackName
          ? `Identification probable : ${rankFr ?? "rang"} ${verdict.fallbackName}. L'espèce ne peut pas être confirmée avec suffisamment de fiabilité.`
          : "L'espèce proposée n'a pas pu être confirmée dans les référentiels taxonomiques. Décris l'animal pour vérification.";

        // Espèce non confirmée = échec d'identification côté outil, pas une
        // triche : l'explorateur ne doit pas perdre une de ses 4 analyses.
        await refundQuota();

        return await finish(
          {
            success: false,
            reason: "unverified_species",
            hint,
            suggestion: verdict.fallbackName
              ? { scientific_name: verdict.fallbackName, rank: verdict.fallbackRank }
              : null,
          },
          "unverified_species",
        );
      }

      if (verdict.status === "valid") {
        // On aligne le nom latin sur le nom accepté par GBIF (orthographe, synonymie).
        if (verdict.canonicalName) animalData.scientific_name = verdict.canonicalName;
        // GBIF may correct the scientific name: check the catalogue again before
        // treating the corrected identity as a new species.
        if (admin) {
          let canonical: any;
          try {
            // A GBIF rematch must not replace the identity after its taxon verdict.
            canonical = await matchCatalogueSpecies(admin, animalData.animal_name, animalData.scientific_name || null);
          } catch (error) {
            return await catalogueFailure(error);
          }
          if (canonical) {
            knownInBestiary = true;
            animalData.animal_name = canonical.name;
            animalData.scientific_name = canonical.scientific_name || animalData.scientific_name;
            animalData.category = canonical.category || animalData.category;
            animalData.rarity = canonical.rarity || animalData.rarity;
          }
        }
        animalData.scientific_rank = (verdict.rank || animalData.scientific_rank || "").toString().toLowerCase();
        animalData.taxon_validated = true;
        // Une confiance élevée n'est jamais affichée si l'espèce n'est pas atteinte.
        const isSpecies = ["species", "subspecies", "form", "variety"].includes(animalData.scientific_rank);
        if (!isSpecies && typeof animalData.confidence === "number") {
          animalData.confidence = Math.min(animalData.confidence, 60);
        }
        // Plancher UICN : le statut de conservation est récupéré pendant la
        // vérification GBIF (clé d'usage déjà résolue), stocké sur la fiche et
        // appliqué comme plancher de rareté. Une espèce menacée ne naît jamais
        // « commune », sans jamais abaisser l'estimation du modèle.
        if (isSpecies) {
          const usageKey = (verdict.gbif as { usageKey?: unknown })?.usageKey;
          const [iucn, observations] = await Promise.all([
            iucnCategoryFor(usageKey),
            !knownInBestiary && admin ? observationCountFor(usageKey) : Promise.resolve(null),
          ]);
          // Nouvelle fiche : la fréquence d'observation GBIF relève la rareté
          // estimée (jamais à la baisse), comme pour le reste du catalogue.
          if (observations && admin) {
            const { data: tier } = await admin.rpc("rarity_tier_for_observations", {
              p_category: animalData.category ?? "",
              p_count: observations,
            });
            if (
              typeof tier === "string" &&
              RARITY_ORDER.indexOf(String(animalData.rarity ?? "common")) < RARITY_ORDER.indexOf(tier)
            ) {
              animalData.rarity = tier;
            }
          }
          if (iucn) {
            animalData.iucn_status = iucn;
            const floor = IUCN_RARITY_FLOOR[iucn];
            if (
              floor &&
              RARITY_ORDER.indexOf(String(animalData.rarity ?? "common")) <
                RARITY_ORDER.indexOf(floor)
            ) {
              animalData.rarity = floor;
            }
          }
        }
      } else {
        // GBIF injoignable : on n'empêche pas la capture mais on ne prétend pas
        // à une identification validée, et la confiance affichée est plafonnée.
        animalData.taxon_validated = false;
        if (typeof animalData.confidence === "number") {
          animalData.confidence = Math.min(animalData.confidence, 70);
        }
      }

      await logRaw(verdict, `accepted_${verdict.status}`);
    } else {
      animalData.taxon_validated = knownInBestiary;
      await logRaw(null, knownInBestiary ? "accepted_known_bestiary" : "accepted_unknown_label");
    }

    /**
     * Fiche descriptive : mutualisée par espèce.
     * 1) On cherche la fiche déjà rédigée en base (cas très majoritaire : le
     *    bestiaire contient déjà des milliers d'espèces) → coût IA nul.
     * 2) Sinon on la génère UNE seule fois, par un appel texte (sans image,
     *    donc très bon marché) et on la met en cache pour tous les explorateurs
     *    suivants.
     */
    const attachProfile = async () => {
      const name = String(animalData?.animal_name || "").trim();
      if (!admin || !name || name.toLowerCase() === "inconnu") return;
      for (const field of ["description", "habitat", "diet", "conservation", "fun_fact"]) {
        animalData[field] = null;
      }

      // Détecte une fiche qui décrit une autre espèce du Bestiaire.
      const mentionsOtherSpecies = async (text: string): Promise<boolean> => {
        try {
          const { data, error } = await admin.rpc("profile_mentions_other_species", {
            p_target: name,
            p_text: text.slice(0, 2000),
          });
          if (error) return true;
          return Boolean(data);
        } catch {
          return true;
        }
      };

      try {
        const { data } = await admin.rpc("species_profile_for", {
          p_name: name,
          p_scientific: animalData.scientific_name || null,
        });
        const row = Array.isArray(data) ? data[0] : data;
        if (row?.description && !(await mentionsOtherSpecies(String(row.description)))) {
          animalData.description = row.description;
          animalData.habitat = row.habitat;
          animalData.diet = row.diet;
          animalData.conservation = row.conservation;
          animalData.fun_fact = row.fun_fact;
          animalData.profile_source = "cache";
          return;
        }
      } catch (e) {
        console.error("species profile lookup failed", e);
      }

      // 1 bis) Fiche absente du catalogue mais déjà rédigée sur une capture
      // approuvée de la même espèce : on récupère ce texte au lieu de payer une
      // nouvelle rédaction, et on le range dans le catalogue pour la suite.
      try {
        let q = admin
          .from("captures")
          .select("animal_name, scientific_name, description, habitat, diet, conservation, fun_fact")
          .eq("status", "approved")
          .not("description", "is", null)
          .order("created_at", { ascending: false })
          .limit(1);
        q = q.eq("animal_name", name);
        if (animalData.scientific_name) q = q.eq("scientific_name", animalData.scientific_name);
        const { data: rows } = await q;
        const prev = rows?.[0];
        if (
          prev?.description &&
          String(prev.description).length > 40 &&
          !(await mentionsOtherSpecies(String(prev.description)))
        ) {
          animalData.description = prev.description;
          animalData.habitat = prev.habitat;
          animalData.diet = prev.diet;
          animalData.conservation = prev.conservation;
          animalData.fun_fact = prev.fun_fact;
          animalData.profile_source = "capture";
          await admin.rpc("upsert_species_profile", {
            p_name: name,
            p_scientific: animalData.scientific_name || null,
            p_description: prev.description,
            p_habitat: prev.habitat,
            p_diet: prev.diet,
            p_conservation: prev.conservation,
            p_fun_fact: prev.fun_fact,
          });
          return;
        }
      } catch (e) {
        console.error("species profile reuse failed", e);
      }

      // 2) Génération unique en arrière-plan (texte seul, pas d'image) :
      // ne bloque plus la révélation de la carte ; la fiche est enregistrée
      // dans species_profiles et rattachée aux captures encore sans texte.
      const scientific = animalData.scientific_name || null;
      const category = animalData.category || "inconnue";
      const generateInBackground = async () => {
        try {
          const r = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
            signal: AbortSignal.timeout(25_000),
            method: "POST",
            headers: {
              Authorization: `Bearer ${LOVABLE_API_KEY}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              model: TEXT_MODEL,
              temperature: 0.2,
              reasoning_effort: "low",
              max_tokens: 700,
              messages: [
                {
                  role: "system",
                  content:
                    "Naturaliste francophone. Rédige une fiche d'encyclopédie GÉNÉRIQUE de l'espèce demandée : elle sera lue par tous les explorateurs, indépendamment de toute photo. Interdiction absolue de décrire une image ou un individu précis : jamais \"sur la photo\", \"on voit\", \"l'image\", \"ce spécimen\", \"ici\", \"au premier plan\", \"photographié\", ni de posture, décor ou arrière-plan. Décris l'espèce en général (morphologie typique, dimorphisme, comportement) au présent, de façon factuelle et vérifiée, sans invention. Réponds uniquement via l'appel de fonction species_profile.",
                },
                {
                  role: "user",
                  content: `Espèce : ${name}${scientific ? ` (${scientific})` : ""}. Catégorie : ${category}.`,
                },
              ],
              tools: [
                {
                  type: "function",
                  function: {
                    name: "species_profile",
                    description: "Fiche d'espèce",
                    parameters: {
                      type: "object",
                      properties: {
                        description: { type: "string", description: "2-3 phrases GÉNÉRIQUES sur l'espèce (physique distinctif typique, comportement). Aucune référence à une photo ou à un individu observé." },
                        habitat: { type: "string", description: "Habitat et répartition." },
                        diet: { type: "string", description: "Régime alimentaire." },
                        conservation: { type: "string", description: "Statut UICN : LC, NT, VU, EN, CR ou 'Domestique'." },
                        fun_fact: { type: "string", description: "Fait surprenant et vérifié." },
                      },
                      required: ["description", "habitat", "diet", "conservation", "fun_fact"],
                      additionalProperties: false,
                    },
                  },
                },
              ],
              tool_choice: { type: "function", function: { name: "species_profile" } },
            }),
          });
          if (!r.ok) {
            console.error("species profile generation failed", r.status);
            return;
          }
          const d = await r.json();
          const args = d.choices?.[0]?.message?.tool_calls?.[0]?.function?.arguments;
          const profile = args ? JSON.parse(args) : null;
          if (!profile?.description) return;
          // Garde-fou : l'IA décrit parfois une espèce voisine (ex. « mouette
          // pygmée » pour une Mouette de Ross). Si le texte cite le nom d'une
          // autre espèce du Bestiaire, on le jette plutôt que de le propager.
          if (await mentionsOtherSpecies(String(profile.description))) return;

          // Mise en cache pour toutes les identifications suivantes de l'espèce.
          await admin.rpc("upsert_species_profile", {
            p_name: name,
            p_scientific: scientific,
            p_description: profile.description,
            p_habitat: profile.habitat,
            p_diet: profile.diet,
            p_conservation: profile.conservation,
            p_fun_fact: profile.fun_fact,
          });

          // Si la capture a déjà été rangée pendant la rédaction, on la complète.
          const backfill = admin
            .from("captures")
            .update({
              description: profile.description,
              habitat: profile.habitat,
              diet: profile.diet,
              conservation: profile.conservation,
              fun_fact: profile.fun_fact,
            })
            .eq("animal_name", name)
            .eq("status", "approved")
            .is("description", null);
          const { error: backfillError } = await (scientific
            ? backfill.eq("scientific_name", scientific)
            : backfill);
          if (backfillError) console.error("species profile backfill failed", backfillError);
        } catch (e) {
          console.error("species profile generation error", e);
        }
      };

      const edgeRuntime = (globalThis as { EdgeRuntime?: { waitUntil?: (p: Promise<unknown>) => void } }).EdgeRuntime;
      const task = generateInBackground();
      if (edgeRuntime?.waitUntil) {
        edgeRuntime.waitUntil(task);
      } else {
        void task;
      }
    };

    await attachProfile();
    lap("profile");


    return await finish({ success: true, animal: animalData }, "success");


  } catch (e) {
    console.error("identify-animal error:", e);
    await refundQuota();
    return new Response(JSON.stringify({ error: e instanceof Error ? e.message : "Erreur inconnue" }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
