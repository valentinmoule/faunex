import { observationContextPrompt } from '../_shared/observation-context.ts'
import { createClient } from 'npm:@supabase/supabase-js@2'
import { logDatasetEvent } from '../_shared/dataset.ts'
import { CatalogueLookupError, matchCatalogueSpecies, isTransientDbError } from '../_shared/species-matching.ts'
import { MORPHOLOGY_RULE, moderationVisionModels, isGenericDomesticChicken, breedFallbackName, fallbackScientific, isBeeGroupLabel } from '../_shared/visual-identification-policy.ts'
import { COLLECTIBLE_VARIANT_RULE } from '../_shared/collectible-variants.ts'
import { isSpeciesBinomial } from '../_shared/shared-binomials.ts'
import { scientificOnlyOverride, applyForcedIdentity } from '../_shared/forced-identification.ts'
import { shouldRecheckModerationIdentity } from '../_shared/moderation-conflict.ts'
import { moderatorNotesPrompt, needsBreedClarification } from './moderator-notes.ts'
import { moderationDatabaseFailure } from './database-error.ts'
import { isReclassificationGroupLabel, RECLASSIFICATION_SPECIES_RULE } from '../_shared/generic-capture-groups.ts'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

const SYSTEM_PROMPT = `Tu es un expert naturaliste de renommée mondiale (zoologie, ornithologie, herpétologie, entomologie, cynologie, félinologie).

On te donne TROIS sources d'information, toutes essentielles :
1. La PHOTO de la capture.
2. Le NOM proposé par l'observateur (puis validé par un modérateur humain).
3. La DESCRIPTION écrite par l'observateur : elle contient souvent des indices décisifs que la photo ne montre pas (taille réelle, couleurs, chant/cri, comportement, milieu, saison, région, nombre d'individus, race supposée, contexte de la rencontre).

Méthode obligatoire :
- Observe d'abord la morphologie visible, sans te laisser influencer par le nom proposé. Confronte ensuite la description et le nom à ces caractères ; les observations sont des indices, pas une preuve d'identité.
- Le nom proposé est une hypothèse, pas une preuve : exige des critères diagnostiques de l'espèce précise ; corrige l'orthographe sans inventer de variante de nom. Une espèce voisine ou de la même famille ne suffit pas à confirmer la proposition.
- Si la description apporte une précision plus fine que le nom (ex. nom "oiseau" + description "petit oiseau jaune au chant flûté dans les roseaux"), affine le nom vers l'espèce la plus précise et cohérente.
- Si le nom proposé est clairement incompatible avec la photo ET la description, retiens l'espèce que la photo et la description désignent conjointement (sans commenter ce choix dans la fiche).
- N'invente jamais un détail absent de la photo et de la description : en cas d'incertitude sur l'espèce exacte, réponds animal_name "Inconnu" pour que le modérateur vérifie, plutôt que créer une fiche approximative.
- Œdipodes : Oedipoda germanica = Œdipode germanique (ailes postérieures rouges/orangées, bande sombre) ; Oedipoda caerulescens = Œdipode turquoise (ailes bleues, bande sombre) ; Sphingonotus caerulans = Œdipode aigue-marine (plus élancé, ailes bleues à la base sans bande sombre). Corps camouflé ou ailes fermées seuls ne permettent pas de trancher : exige des critères diagnostiques sur la photo ou dans les observations, sinon reste au genre sûr.
- animal_name = uniquement le nom commun français, sans parenthèses ni précision ajoutée (pas de "(famille des Lycosidae)", "(genre Bombus)", "(mâle)", "(à préciser)", pas de nom scientifique répété) : le rang précis va dans scientific_name.


Ta mission : produire une fiche d'espèce complète et fiable.

## Style de la fiche (impératif)
Les champs description, habitat, diet, conservation et fun_fact décrivent l'ESPÈCE en général : ils seront affichés pour toutes les captures de cette espèce, par tous les explorateurs. Photo et description de l'observateur servent UNIQUEMENT à identifier l'espèce, jamais à rédiger la fiche.
- Interdit : "sur la photo", "on voit", "l'image", "ce spécimen", "ici", "au premier plan", "photographié", "comme celui-ci", et toute mention de la posture, du décor, de l'arrière-plan ou du contexte de la prise de vue.
- Attendu : morphologie typique de l'espèce, dimorphisme sexuel ou variations de plumage/pelage décrits de façon générale, comportement habituel, au présent.



## Évaluation de la rareté (probabilité d'observation en Europe/France)
- **common** : observation quotidienne ou fréquente (pigeon, moineau, merle, chat européen, Labrador, hérisson, écureuil, carpe, canard colvert)
- **rare** : observation nécessitant un peu de patience ou de chance (martin-pêcheur, hermine, Bengal, héron)
- Échelle de rareté (8 paliers, difficulté réelle d'observation) :
- **common** (commune ●) : très facile, quotidien
- **uncommon** (peu commune ◆) : fréquente mais pas systématique
- **rare** (plutôt rare ★) : demande un peu de chance
- **very_rare** (rare ★★) : très localisée ou discrète
- **ultra_rare** (ultra rare ★★ argentées) : menacée/protégée, observation exceptionnelle (lynx, loup, gypaète, loutre)
- **illustration_rare** (épique ★ dorée) : en danger critique, quasi-impossible
- **special_rare** (mythique ★★ dorées) : quasi-mythique, en danger critique
- **hyper_rare** (légendaire ★★★ dorées) : le sommet, presque jamais observée

## Espèces réelles uniquement
Seules les espèces réelles et actuellement vivantes existent dans Faunex. Aucune créature imaginaire ou de fiction (dragon, licorne, phénix, kraken, sirène, yéti, Pokémon…) et aucune espèce éteinte ou préhistorique (dodo, tyrannosaure et autres dinosaures, mammouth, thylacine, grand pingouin, aurochs…) ne doit être produite. Le nom scientifique doit être un binôme latin réel et vérifiable, jamais inventé.
Les espèces réelles portant "dragon" dans leur nom commun (Dragon de Komodo, Dragon barbu, Dragon volant) restent valides.

Si le nom donné ne correspond à aucun animal réel et vivant (objet, peluche, créature de fiction, espèce éteinte, blague), utilise l'animal réel le plus proche visible sur la photo ; si la photo ne montre aucun animal réel, réponds animal_name "Inconnu", rarity "common", category la plus proche, et reste factuel.

Réponds UNIQUEMENT via l'appel de fonction enrich_animal.`

const FORCE_NAME_PROMPT = `Tu es un expert naturaliste de renommée mondiale (zoologie, ornithologie, herpétologie, entomologie, cynologie, félinologie).

Un modérateur humain a DÉJÀ validé l'identification. Le nom d'animal qui t'est donné fait autorité absolue : tu ne dois PAS le remettre en question, ni le remplacer, ni l'affiner vers une autre espèce. Aucune reconnaissance d'image n'est demandée.

Ta seule mission : rédiger la fiche documentaire de cette espèce (nom scientifique, catégorie, description, habitat, régime, statut de conservation, anecdote, rareté).

Règles :
- Reprends EXACTEMENT le nom commun fourni dans animal_name (tu peux uniquement corriger l'orthographe évidente et la casse, jamais changer d'espèce ou de race) et sans jamais ajouter de parenthèses (pas de "(famille des…)", "(genre…)", "(mâle)", ni de nom scientifique répété).
- Le nom scientifique doit être le binôme latin réel de cette espèce (pour une race domestique, le binôme de l'espèce domestique).
- La description de l'observateur peut préciser la race, la couleur ou le contexte : intègre-la si elle est cohérente.
- N'invente aucun fait : reste factuel et vérifiable.

## Évaluation de la rareté (probabilité d'observation en Europe/France)
- **common** : observation quotidienne ou fréquente
- **rare** : observation nécessitant un peu de patience ou de chance
- Échelle de rareté (8 paliers, difficulté réelle d'observation) :
- **common** (commune ●) : très facile, quotidien
- **uncommon** (peu commune ◆) : fréquente mais pas systématique
- **rare** (plutôt rare ★) : demande un peu de chance
- **very_rare** (rare ★★) : très localisée ou discrète
- **ultra_rare** (ultra rare ★★ argentées) : menacée/protégée, observation exceptionnelle (lynx, loup, gypaète, loutre)
- **illustration_rare** (épique ★ dorée) : en danger critique, quasi-impossible
- **special_rare** (mythique ★★ dorées) : quasi-mythique, en danger critique
- **hyper_rare** (légendaire ★★★ dorées) : le sommet, presque jamais observée

## Espèces réelles uniquement
Aucune créature imaginaire ni espèce éteinte. Si le nom fourni ne correspond à aucun animal réel et vivant, réponds animal_name "Inconnu".

Réponds UNIQUEMENT via l'appel de fonction enrich_animal.`

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders })

  try {
    const authHeader = req.headers.get('Authorization')
    if (!authHeader?.startsWith('Bearer ')) return json({ error: 'Unauthorized' }, 401)

    const anonClient = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_ANON_KEY')!,
      { global: { headers: { Authorization: authHeader } } }
    )
    const token = authHeader.replace('Bearer ', '')
    const { data: claimsData, error: claimsError } = await anonClient.auth.getClaims(token)
    if (claimsError || !claimsData?.claims?.sub) return json({ error: 'Unauthorized' }, 401)
    const callerId = claimsData.claims.sub as string

    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    )

    const { data: isAdmin } = await supabase.rpc('is_staff', { _user_id: callerId })
    if (!isAdmin) return json({ error: 'Forbidden' }, 403)

    const body = await req.json().catch(() => ({}))
    let notesPrompt = ''
    try {
      notesPrompt = moderatorNotesPrompt(body?.moderator_notes)
    } catch {
      return json({ error: 'Les observations doivent être un texte de 1500 caractères maximum.', code: 'invalid_notes' }, 400)
    }
    const captureId: string | undefined = body?.capture_id
    const overrideName: string | undefined = body?.animal_name
    // Nom scientifique saisi par le modérateur (indice fort ou autorité en mode forcé).
    const overrideScientific: string | null =
      typeof body?.scientific_name === 'string' && body.scientific_name.trim()
        ? body.scientific_name.trim()
        : null
    // 'high' fait basculer sur un modèle plus performant quand le modèle léger échoue.
    const quality: string = body?.quality === 'high' ? 'high' : 'standard'
    // Plusieurs photos d'une même espèce sont autorisées : plus de contrôle de doublon.
    const skipDuplicateCheck: boolean = true || body?.skip_duplicate_check === true
    // apply=true : écriture réelle de la fiche (confirmation du modérateur).
    const apply: boolean = body?.apply === true
    // force_name=true : le nom de l'observateur fait autorité. L'IA ne fait aucune
    // reconnaissance d'image, elle rédige seulement la fiche documentaire.
    const forceName: boolean = body?.force_name === true
    const scientificOnly = scientificOnlyOverride(body)
    const providedAnimal = body?.animal && typeof body.animal === 'object' ? body.animal : null
    if (!captureId) return json({ error: 'capture_id is required' }, 400)

    // Confirmation avec la fiche déjà prévisualisée : on l'écrit sans rappeler l'IA.
    if (apply && providedAnimal) {
      const fields = [
        'animal_name', 'scientific_name', 'category', 'description',
        'habitat', 'diet', 'conservation', 'fun_fact', 'rarity', 'subject_bbox',
      ]
      const payload: Record<string, unknown> = {}
      for (const k of fields) {
        if (providedAnimal[k] !== undefined) payload[k] = providedAnimal[k]
      }
      if (!payload.animal_name) return json({ error: 'animal_name manquant', code: 'bad_request' }, 400)
      if (!forceName) {
        try {
          const canonical = await matchCatalogueSpecies(supabase, String(payload.animal_name), typeof payload.scientific_name === 'string' ? payload.scientific_name : null)
          if (canonical) {
            const entry = canonical as { name: string; scientific_name: string | null }
            payload.animal_name = entry.name
            payload.scientific_name = entry.scientific_name || payload.scientific_name
          }
        } catch (error) {
          if (error instanceof CatalogueLookupError && error.identityConflict) {
            return json({ error: 'Les noms commun et scientifique sont contradictoires ou ambigus. Corrige les noms ou force explicitement le nom ; aucune modification enregistrée.', code: 'species_identity_conflict' })
          }
          return json({ error: 'La fiche existante ne peut pas être vérifiée. Corrige les noms si nécessaire puis réessaie ; aucune modification enregistrée.', code: 'catalogue_lookup_failed' })
        }
      }
      // Check the resolved identity: an exact real tile can safely supply a
      // missing/higher-rank scientific name without becoming a group capture.
      if (!forceName && isReclassificationGroupLabel(payload.animal_name, payload.scientific_name)) {
        return json({ error: "Ce nom désigne un groupe, pas une espèce précise. Laisse la photo en modération tant que l'espèce ne peut pas être confirmée.", code: 'species_required' })
      }
      // Mode forcé : écriture verbatim, les contrôles d'identité du catalogue sont levés pour cette seule écriture.
      const { error: applyErr } = forceName
        ? await supabase.rpc('moderation_force_apply_capture', { p_capture_id: captureId, p_payload: payload })
        : await supabase.from('captures').update(payload).eq('id', captureId)
      if (applyErr) {
        console.error('apply update failed', applyErr)
        const recoverable = moderationDatabaseFailure(applyErr)
        if (recoverable) return json(recoverable)
        const isUnique = /duplicate key|unique/i.test(applyErr.message || '')
        // Doublon = cas métier attendu : 200 avec code 'duplicate' (un 409 est
        // remonté comme erreur fatale par l'aperçu et masque l'écran).
        return json({
          error: isUnique
            ? "Conflit d'unicité : cette espèce existe déjà pour cet explorateur."
            : `Mise à jour impossible : ${applyErr.message}`,
          code: isUnique ? 'duplicate' : 'db_error',
          detail: applyErr.message,
        }, isUnique ? 200 : 500)
      }
      // Dataset : fiche confirmée par un modérateur humain → vérité terrain.
      const { data: applied } = await supabase
        .from('captures')
        .select('user_id, image_url, description, location')
        .eq('id', captureId)
        .maybeSingle()
      await logDatasetEvent(supabase, {
        event_type: 'moderation_approved',
        source: 'enrich-capture',
        capture_id: captureId,
        user_id: applied?.user_id ?? null,
        image_url: applied?.image_url ?? null,
        label_name: (payload.animal_name as string) ?? null,
        label_scientific_name: (payload.scientific_name as string) ?? null,
        label_category: (payload.category as string) ?? null,
        label_rarity: (payload.rarity as string) ?? null,
        subject_bbox: payload.subject_bbox ?? null,
        user_description: applied?.description ?? null,
        location: applied?.location ?? null,
        moderator_id: callerId,
        forced_name: forceName,
        is_ground_truth: true,
      })
      return json({ success: true, animal: payload })
    }


    const { data: capture, error: capErr } = await supabase
      .from('captures')
      .select('id, animal_name, description, image_url, location, observation_context, user_id, correction_note')
      .eq('id', captureId)
      .maybeSingle()

    if (capErr) {
      const recoverable = moderationDatabaseFailure(capErr)
      if (recoverable) return json(recoverable)
    }
    if (capErr || !capture) return json({ error: 'Capture introuvable' }, 404)
    if (capture.correction_note) capture.description = capture.correction_note;

    let scientificEntry: unknown = null
    if (scientificOnly) {
      try {
        scientificEntry = await matchCatalogueSpecies(supabase, '', overrideScientific)
      } catch {
        return json({ error: 'Le nom scientifique ne peut pas être vérifié pour le moment. Aucune modification enregistrée.', code: 'catalogue_lookup_failed' })
      }
    }
    const scientificCanonical = scientificEntry as { name?: string } | null
    const animalName = (scientificOnly ? scientificCanonical?.name || overrideScientific : overrideName || capture.animal_name || '').toString().trim()
    if (!animalName) return json({ error: 'Nom d\'animal manquant' }, 400)
    const uncertainName =
      /inconnu|unknown/i.test(animalName) ||
      /\bje\s*(?:ne\s*)?(?:sais|qais)\s*(?:pas|as)\b/i.test(animalName) ||
      /\bje\s+pense\b/i.test(animalName) ||
      /^[?\-–—.\s]+$/.test(animalName)
    if (uncertainName) {
      return json({ error: 'Le nom proposé est trop incertain pour créer une espèce', code: 'invalid_name' }, 400)
    }

    // Doublon : l'utilisateur possède déjà cette espèce (une capture par espèce).
    if (!skipDuplicateCheck) {
      const dup = await findUserDuplicate(supabase, capture.user_id, captureId, scientificOnly ? scientificCanonical?.name || '' : animalName, overrideScientific)
      if (dup) {
        // 200 volontaire : le doublon est un cas métier attendu, pas une panne.
        return json({
          error: `L'explorateur possède déjà « ${dup.animal_name} »${dup.scientific_name ? ` (${dup.scientific_name})` : ''} dans son bestiaire — même espèce que « ${animalName} »${overrideScientific ? ` (${overrideScientific})` : ''}${dup.match_via === 'scientific' ? ' (détecté via le nom scientifique)' : ''}.`,
          code: 'duplicate',
          duplicate: dup,
          identified_as: {
            animal_name: animalName,
            scientific_name: overrideScientific,
          },
        })
      }
    }

    const LOVABLE_API_KEY = Deno.env.get('LOVABLE_API_KEY')
    if (!LOVABLE_API_KEY) return json({ error: 'LOVABLE_API_KEY manquant' }, 500)

    const userText = forceName
      ? [
          scientificOnly
            ? `Seul le nom scientifique est imposé. Déduis son nom commun français exact dans animal_name ; aucun ancien nom commun n'est à conserver.${scientificCanonical?.name ? ` Nom canonique du Bestiaire à utiliser : "${scientificCanonical.name}".` : ''}`
            : `Nom d'animal validé par le modérateur (autorité absolue, à conserver tel quel) : "${animalName}".`,
          overrideScientific
            ? `Nom scientifique imposé par le modérateur (autorité absolue, à conserver tel quel) : "${overrideScientific}".`
            : null,
          capture.description
            ? `Description de l'observateur (contexte utile pour la fiche) : "${String(capture.description).slice(0, 1500)}".`
            : null,
          capture.location ? `Lieu d'observation : ${capture.location}.` : null,
          observationContextPrompt(capture.observation_context),
          "Rédige la fiche documentaire complète de cette espèce sans remettre en cause le nom.",
        ].filter(Boolean).join('\n')
      : [
          `Nom proposé par l'observateur (validé par le modérateur) : "${animalName}".`,
          overrideScientific
            ? `Nom scientifique proposé par le modérateur (indice très fiable) : "${overrideScientific}".`
            : null,
          capture.description
            ? `Description de l'observateur (indices de terrain à prendre en compte pour l'identification) : "${String(capture.description).slice(0, 1500)}".`
            : "L'observateur n'a pas fourni de description : appuie-toi uniquement sur la photo et le nom proposé.",
          capture.location ? `Lieu d'observation : ${capture.location}.` : null,
          observationContextPrompt(capture.observation_context),
          "Croise la photo, le nom proposé et la description avant de conclure, puis produis la fiche complète de cet animal et la boîte englobante du sujet sur la photo.",
        ].filter(Boolean).join('\n')

    const content: unknown[] = [{ type: 'text', text: [userText, notesPrompt].filter(Boolean).join('\n') }]
    // En mode forcé on n'envoie pas la photo : pas de reconnaissance d'image, coût réduit.
    if (!forceName && capture.image_url) {
      content.push({ type: 'image_url', image_url: { url: capture.image_url } })
    }


    // Le gateway peut stagner (503 amont, modèle lent) : on borne chaque appel et on
    // retente avec un modèle de repli plutôt que de laisser le modérateur attendre.
    // La modération privilégie la précision : chaîne haute qualité par défaut.
    // Repli sur Flash 3.6 (2,3× moins cher que l'ancien 3.5 à requête égale).
    const models = moderationVisionModels(quality, forceName)

    const callGateway = async (model: string, timeoutMs: number, identityCorrection = '') => {
      const controller = new AbortController()
      const timer = setTimeout(() => controller.abort(), timeoutMs)
      try {
        return await fetch('https://ai.gateway.lovable.dev/v1/chat/completions', {
          signal: controller.signal,
          method: 'POST',
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model,
        temperature: 0,
        messages: [
          { role: 'system', content: forceName ? FORCE_NAME_PROMPT + (scientificOnly ? '\nSi seul le nom scientifique est fourni, il définit l’espèce : renseigne son nom commun français, sans conserver un ancien nom.' : '') : SYSTEM_PROMPT + '\n' + MORPHOLOGY_RULE + '\n' + COLLECTIBLE_VARIANT_RULE + '\n' + RECLASSIFICATION_SPECIES_RULE },
          { role: 'user', content },
          ...(identityCorrection ? [{ role: 'user', content: identityCorrection }] : []),
        ],
        tools: [
          {
            type: 'function',
            function: {
              name: 'enrich_animal',
              description: 'Produit la fiche complète d\'un animal validé manuellement',
              parameters: {
                type: 'object',
                properties: {
                  animal_name: {
                    type: 'string',
                    description: 'Nom commun en français, normalisé (race précise pour un domestique).',
                  },
                  scientific_name: {
                    type: 'string',
                    description: 'Nom scientifique latin complet (genre + espèce).',
                  },
                  breed_uncertain: {
                    type: 'boolean',
                    description: 'Vrai si les observations proposent une race domestique mais les caractères ne permettent pas de départager les races ; faux si race confirmée ou animal non domestique.',
                  },
                  category: {
                    type: 'string',
                    enum: ['Mammifères', 'Oiseaux', 'Reptiles', 'Amphibiens', 'Poissons', 'Insectes', 'Arachnides', 'Crustacés', 'Mollusques'],
                    description: 'Classe zoologique. Choisis exactement UNE de ces 9 catégories.',
                  },
                  description: {
                    type: 'string',
                    description: 'Description GÉNÉRIQUE de l\'espèce en 2-3 phrases : caractéristiques physiques distinctives et comportement typique. Aucune référence à la photo ni à l\'individu observé.',
                  },
                  habitat: { type: 'string', description: 'Habitat naturel et répartition géographique.' },
                  diet: { type: 'string', description: 'Régime alimentaire détaillé.' },
                  conservation: { type: 'string', description: "Statut UICN : LC, NT, VU, EN, CR, ou 'Domestique'." },
                  fun_fact: { type: 'string', description: 'Un fait surprenant et vérifié scientifiquement.' },
                  rarity: { type: 'string', enum: ['common', 'uncommon', 'rare', 'very_rare', 'ultra_rare', 'illustration_rare', 'special_rare', 'hyper_rare'] },
                  subject_bbox: {
                    type: 'object',
                    description: 'Boîte englobante approximative de l\'animal sur la photo, normalisée 0..1. Omets si aucun animal visible.',
                    properties: {
                      x: { type: 'number', minimum: 0, maximum: 1 },
                      y: { type: 'number', minimum: 0, maximum: 1 },
                      w: { type: 'number', minimum: 0, maximum: 1 },
                      h: { type: 'number', minimum: 0, maximum: 1 },
                    },
                    required: ['x', 'y', 'w', 'h'],
                    additionalProperties: false,
                  },
                },
                required: ['animal_name', 'scientific_name', 'category', 'description', 'habitat', 'diet', 'conservation', 'fun_fact', 'rarity'],
                additionalProperties: false,
              },
            },
          },
        ],
        tool_choice: { type: 'function', function: { name: 'enrich_animal' } },
      }),
        })
      } finally {
        clearTimeout(timer)
      }
    }

    let response: Response | null = null
    let lastStatus = 0
    let lastDetail = ''
    let timedOut = false

    for (let i = 0; i < models.length; i++) {
      try {
        const res = await callGateway(models[i], 55_000)
        if (res.ok) { response = res; break }
        lastStatus = res.status
        lastDetail = await res.text().catch(() => '')
        if (res.status === 429) {
          return json({ error: 'Trop de requêtes IA, réessaye dans un moment.', code: 'ai_rate_limited' }, 429)
        }
        if (res.status === 402) {
          return json({ error: 'Crédits IA épuisés.', code: 'ai_no_credits' }, 402)
        }
        console.error('AI gateway error', models[i], res.status, lastDetail)
      } catch (err) {
        timedOut = true
        console.error('AI gateway timeout/abort', models[i], String(err))
      }
    }

    if (!response) {
      return json({
        error: timedOut
          ? "Le modèle IA n'a pas répondu à temps (photo trop lourde ou service saturé). Réessaye."
          : `Le service IA est momentanément indisponible (${lastStatus}). Réessaye dans quelques instants.`,
        code: timedOut ? 'ai_timeout' : 'ai_error',
        model_used: quality,
        can_retry_high: quality !== 'high',
        detail: lastDetail.slice(0, 400),
      }, timedOut ? 504 : 502)
    }


    const data = await response.json()
    const toolCall = data.choices?.[0]?.message?.tool_calls?.[0]
    if (!toolCall) {
      // Le modèle n'a pas rempli la fiche : souvent une photo ambiguë. Un modèle
      // plus performant peut débloquer la situation (quality: 'high').
      return json({
        error: quality === 'high'
          ? "Le modèle avancé n'a pas réussi à produire la fiche (photo trop ambiguë ?)."
          : "Le modèle léger n'a pas réussi à produire la fiche.",
        code: 'ai_no_result',
        model_used: quality,
        can_retry_high: quality !== 'high',
      }, 200)
    }

    let animal = JSON.parse(toolCall.function.arguments)

    // Nom commun lisible : jamais de mention entre parenthèses (famille, genre, sexe…).
    const stripParenthetical = (value: unknown) => {
      const s = String(value ?? '')
      const cleaned = s.replace(/\s*\([^)]*\)/g, '').replace(/\s{2,}/g, ' ').trim()
      return cleaned || s.trim()
    }
    if (animal?.animal_name) animal.animal_name = stripParenthetical(animal.animal_name)
    // Mode forcé : le nom du modérateur/observateur prime sur toute reformulation IA.
    animal = applyForcedIdentity(animal, {
      forceName,
      commonName: scientificOnly ? scientificCanonical?.name : stripParenthetical(animalName),
      scientificName: overrideScientific,
    })
    // Mode forcé : le modérateur a le dernier mot, même pour un nom générique.
    // Race peu sûre : on garde la fiche générique existante.
    if (!forceName) {
      const fallback = breedFallbackName(animal.animal_name, animal.scientific_name,
        animal.breed_uncertain ? 0 : (typeof animal.confidence === 'number' ? animal.confidence : null))
      if (fallback) {
        animal.animal_name = fallback
        animal.scientific_name = fallbackScientific(fallback) ?? animal.scientific_name
        animal.breed_uncertain = false
      }
    }
    if (!forceName && isGenericDomesticChicken(animal.animal_name)) {
      return json({ error: 'Ce nom désigne une poule ou un coq domestique sans préciser sa race. Précise la race ou force ce nom.', code: 'domestic_breed_required' })
    }
    // Bees are collectible only as precise species, even when the name is forced.
    if (isBeeGroupLabel(animal.animal_name, animal.scientific_name)) {
      return json({ error: "Ce nom désigne un groupe d'abeilles, pas une espèce. Indique l'espèce précise (nom commun et nom scientifique) ou laisse la photo en modération.", code: 'bee_species_required' })
    }
    if (needsBreedClarification(forceName, Boolean(notesPrompt), animal)) {
      return json({ error: 'Les observations ont été prises en compte, mais plusieurs races restent possibles. Précise la race ou force un nom uniquement si tu peux la confirmer ; cette capture n’est pas déclarée comme doublon.', code: 'breed_uncertain' })
    }


    // Déduplication : si l'espèce existe déjà dans le bestiaire (nom commun OU nom
    // scientifique, insensible à la casse/accents/tirets), on réutilise la fiche
    // canonique au lieu de créer une variante ("Canard colvert" vs "canard Colvert").
    /* Retry sur timeout Postgres (57014) : sinon la déduplication est ignorée
     * silencieusement pendant un recalcul de rareté et un doublon est créé. */
    let matches: any = null
    let matchErr: any = null
    let identityRechecked = false
    for (let attempt = 0; attempt < 5; attempt++) {
      const res = await supabase.rpc('match_animal', {
        p_name: animal.animal_name || animalName,
        p_scientific: animal.scientific_name || null,
      })
      matches = res.data
      matchErr = res.error
      if (!matchErr) break
      if (shouldRecheckModerationIdentity(forceName, matchErr, identityRechecked)) {
        identityRechecked = true
        // Re-read the photo against both catalogue identities; neither the old
        // common name nor the generated Latin name alone proves the species.
        const byCommon = await matchCatalogueSpecies(supabase, animal.animal_name || animalName, null).catch(() => null)
        const byScientific = await matchCatalogueSpecies(supabase, '', animal.scientific_name || null).catch(() => null)
        const correction = `Ta réponse précédente est contradictoire : ${JSON.stringify({ animal_name: animal.animal_name, scientific_name: animal.scientific_name })}. Voici les correspondances du Bestiaire, qui sont des candidats et non des preuves visuelles : ${JSON.stringify({ byCommon, byScientific })}. Réexamine la PHOTO et les caractères diagnostiques, puis produis une fiche complète avec un couple nom français/nom scientifique cohérent. Ne mélange jamais les informations de deux espèces. Si tu ne peux pas trancher, réponds animal_name Inconnu. Ne conserve pas un nom proposé incompatible.`
        const checked = await callGateway('google/gemini-3.8-flash', 28_000, correction).catch(() => null)
        if (checked?.ok) {
          const checkedBody = await checked.json()
          const argumentsText = checkedBody.choices?.[0]?.message?.tool_calls?.[0]?.function?.arguments
          if (typeof argumentsText === 'string') {
            try {
              const corrected = JSON.parse(argumentsText)
              if (corrected && typeof corrected === 'object' && corrected.animal_name) {
                animal = corrected
                animal.animal_name = stripParenthetical(animal.animal_name)
                continue
              }
            } catch { /* Keep the original conflict; never silently accept it. */ }
          }
        }
        break
      }
      console.error('match_animal failed', attempt, matchErr)
      if (!isTransientDbError(matchErr.code, matchErr.message)) break
      await new Promise((r) => setTimeout(r, 800 * (attempt + 1)))
    }

    // Race peu sûre : on garde la fiche générique existante.
    if (!forceName) {
      const fallback = breedFallbackName(animal.animal_name, animal.scientific_name,
        animal.breed_uncertain ? 0 : (typeof animal.confidence === 'number' ? animal.confidence : null))
      if (fallback) {
        animal.animal_name = fallback
        animal.scientific_name = fallbackScientific(fallback) ?? animal.scientific_name
        animal.breed_uncertain = false
      }
    }
    if (!forceName && isGenericDomesticChicken(animal.animal_name)) {
      return json({ error: 'Ce nom désigne une poule ou un coq domestique sans préciser sa race. Précise la race ou force ce nom.', code: 'domestic_breed_required' })
    }
    // Bees are collectible only as precise species, even when the name is forced.
    if (isBeeGroupLabel(animal.animal_name, animal.scientific_name)) {
      return json({ error: "Ce nom désigne un groupe d'abeilles, pas une espèce. Indique l'espèce précise (nom commun et nom scientifique) ou laisse la photo en modération.", code: 'bee_species_required' })
    }
    if (!forceName && isReclassificationGroupLabel(animal.animal_name, animal.scientific_name)) {
      return json({ error: "Ce nom désigne un groupe, pas une espèce précise. Laisse la photo en modération tant que l'espèce ne peut pas être confirmée.", code: 'species_required' })
    }
    if (needsBreedClarification(forceName, Boolean(notesPrompt), animal)) {
      return json({ error: 'Les observations ont été prises en compte, mais plusieurs races restent possibles. Précise la race ou force un nom uniquement si tu peux la confirmer ; cette capture n’est pas déclarée comme doublon.', code: 'breed_uncertain' })
    }
    // Mode forcé : un conflit d'identité n'arrête pas le modérateur ; on garde ses noms tels quels.
    if (matchErr && forceName && !isTransientDbError(matchErr.code, matchErr.message)) {
      matchErr = null
      matches = null
    }
    if (matchErr) return json({ error: 'Les noms commun et scientifique ne désignent pas une même fiche vérifiable. Corrige les noms puis réessaie ; aucune modification enregistrée.', code: isTransientDbError(matchErr.code, matchErr.message) ? 'catalogue_lookup_failed' : 'species_identity_conflict' })
    const existing = Array.isArray(matches) ? matches[0] : matches
    // Races domestiques : même binôme latin pour des races différentes, on ne doit
    // pas fusionner un Épagneul picard avec un Braque d'Auvergne.
    // The server matcher already protects shared domestic binomials and
    // scientific conflicts; its accepted typo matches must not be discarded.
    if (existing) {
      // En mode forcé, on n'adopte le nom canonique que s'il désigne bien le même nom.
      animal.animal_name = existing.name || animal.animal_name
      // En mode forcé, le binôme saisi par le modérateur reste prioritaire.
      if (!(forceName && overrideScientific)) {
        animal.scientific_name = existing.scientific_name || animal.scientific_name
      }
      animal.category = existing.category || animal.category
      animal.rarity = existing.rarity || animal.rarity
    }



    // Second contrôle avec le nom canonique retenu par l'IA / le bestiaire.
    if (!skipDuplicateCheck) {
      const dup = await findUserDuplicate(
        supabase, capture.user_id, captureId,
        animal.animal_name || animalName, animal.scientific_name || null,
      )
      if (dup) {
        // 200 volontaire : le doublon est un cas métier attendu, pas une panne.
        return json({
          error: `L'explorateur possède déjà « ${dup.animal_name} »${dup.scientific_name ? ` (${dup.scientific_name})` : ''} dans son bestiaire — même espèce que « ${animal.animal_name || animalName} »${animal.scientific_name ? ` (${animal.scientific_name})` : ''}${dup.match_via === 'scientific' ? ' (détecté via le nom scientifique)' : ''}.`,
          code: 'duplicate',
          duplicate: dup,
          identified_as: {
            animal_name: animal.animal_name || animalName,
            scientific_name: animal.scientific_name || null,
          },
        })
      }
    }

    // Un nom générique (« Inconnu », « je ne sais pas »…) n'est pas une
    // identification : la base le refuse, donc on le bloque ici proprement
    // pour que le modérateur reçoive un message clair au lieu d'une erreur.
    const PLACEHOLDER = /^(inconnu|unknown|je ne sais pas|\?\?|\?|n\/a|na|none|null|-)$/i
    const finalName = String(animal.animal_name || animalName || '').trim()
    if (PLACEHOLDER.test(finalName)) {
      return json({
        error: `L'IA n'a pas identifié d'espèce précise (« ${finalName} »). Refuse la capture ou renseigne toi-même le nom de l'espèce.`,
        code: 'not_identified',
      }, 200)
    }

    const update: Record<string, unknown> = {
      animal_name: finalName,
      scientific_name: animal.scientific_name || null,
      category: animal.category || null,
      description: animal.description || capture.description || null,
      habitat: animal.habitat || null,
      diet: animal.diet || null,
      conservation: animal.conservation || null,
      fun_fact: animal.fun_fact || null,
      rarity: animal.rarity || 'common',
    }
    if (animal.subject_bbox) update.subject_bbox = animal.subject_bbox

    // Prévisualisation : on ne touche PAS à la capture. Le nom et la description de
    // l'utilisateur restent intacts si le modérateur annule. L'écriture n'a lieu
    // qu'à la confirmation (apply: true).
    if (!apply) {
      return json({ success: true, preview: true, animal: update })
    }

    const { error: updErr } = await supabase.from('captures').update(update).eq('id', captureId)
    if (updErr) {
      console.error('capture update failed', updErr)
      const recoverable = moderationDatabaseFailure(updErr)
      if (recoverable) return json(recoverable)
      const isUnique = /duplicate key|unique/i.test(updErr.message || '')
      return json({
        error: isUnique
          ? "Conflit d'unicité : cette espèce existe déjà pour cet explorateur."
          : `Mise à jour impossible : ${updErr.message}`,
        code: isUnique ? 'duplicate' : 'db_error',
        detail: updErr.message,
      }, isUnique ? 409 : 500)
    }

    await logDatasetEvent(supabase, {
      event_type: 'moderation_approved',
      source: 'enrich-capture',
      capture_id: captureId,
      user_id: capture.user_id,
      image_url: capture.image_url,
      predicted_name: animal.animal_name || null,
      predicted_scientific_name: animal.scientific_name || null,
      predicted_category: animal.category || null,
      predicted_rarity: animal.rarity || null,
      subject_bbox: animal.subject_bbox ?? null,
      label_name: (update.animal_name as string) ?? null,
      label_scientific_name: (update.scientific_name as string) ?? null,
      label_category: (update.category as string) ?? null,
      label_rarity: (update.rarity as string) ?? null,
      user_description: capture.description || null,
      location: capture.location || null,
      moderator_id: callerId,
      forced_name: forceName,
      is_ground_truth: true,
    })

    return json({ success: true, animal: update })

  } catch (e) {
    console.error('enrich-capture error', e)
    if (e && typeof e === 'object') {
      const recoverable = moderationDatabaseFailure(e as { code?: string; message?: string })
      if (recoverable) return json(recoverable)
    }
    return json({ error: e instanceof Error ? e.message : 'Erreur inconnue' }, 500)
  }
})

const norm = (v: string | null | undefined) =>
  (v ?? '')
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()

/**
 * Espèces domestiques : toutes les races partagent le même binôme latin
 * (Épagneul picard et Braque d'Auvergne = Canis lupus familiaris). Le nom
 * scientifique ne peut donc pas servir à détecter un doublon pour elles.
 */
// Races domestiques et rangs supra-spécifiques : isSpeciesBinomial partagé.

/** Retourne la capture approuvée existante de la même espèce pour cet explorateur. */
async function findUserDuplicate(
  supabase: any,
  userId: string,
  currentCaptureId: string,
  name: string,
  scientific: string | null,
) {
  const { data, error } = await supabase
    .from('captures')
    .select('id, animal_name, scientific_name, created_at')
    .eq('user_id', userId)
    .eq('status', 'approved')
  if (error) {
    console.error('duplicate lookup failed', error)
    return null
  }
  const n = norm(name)
  const s = isSpeciesBinomial(scientific) ? norm(scientific) : ''
  for (const c of data || []) {
    if (c.id === currentCaptureId) continue
    const existingSci = isSpeciesBinomial(c.scientific_name) ? norm(c.scientific_name) : ''

    // Deux binômes valides et différents prouvent qu'il s'agit de deux espèces
    // distinctes. Un alias vernaculaire ou une ancienne fusion de catalogue ne
    // doit jamais prendre le pas sur cette identité taxonomique.
    if (s && existingSci) {
      if (existingSci === s) return { ...c, match_via: 'scientific' }
      continue
    }

    // Le nom commun ne sert de repli que lorsqu'au moins une des deux captures
    // n'a pas de binôme scientifique exploitable.
    if (n && norm(c.animal_name) === n) return { ...c, match_via: 'name' }
  }
  return null
}



function json(payload: unknown, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  })
}
