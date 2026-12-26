-- Keep the photo games inside the animal group of the chapter when it names species.
DROP FUNCTION IF EXISTS public.learning_notebook_questions();
CREATE OR REPLACE FUNCTION public.learning_notebook_questions(p_species text[] DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $fn$
DECLARE
 u uuid:=auth.uid(); r record; other record; options_fr jsonb; options_en jsonb;
 answer integer; q jsonb; candidates jsonb:='[]'; selected jsonb:='[]'; facts jsonb;
 seen text[]:=ARRAY[]::text[]; keys text[]; per_game jsonb:='{}'; pass integer; used integer;
 statement text; family_false text; is_true boolean; name_pattern text;
 tiers constant text[]:=ARRAY['common','uncommon','rare','very_rare','ultra_rare','hyper_rare','illustration_rare','special_rare'];
BEGIN
 IF u IS NULL THEN RAISE EXCEPTION 'NOT_AUTHENTICATED'; END IF;
 -- Reviewed true/false statements from the published paths, reused verbatim.
 SELECT coalesce(jsonb_agg(z),'[]') INTO facts FROM public.learning_paths p,
   jsonb_array_elements(p.content->'chapters') c, jsonb_array_elements(c->'lessons') l, jsonb_array_elements(l->'questions') z
   WHERE p.published AND z->>'type'='boolean' AND NOT(z ? 'image' OR z ? 'images');
 -- Exact common-name join preserves domestic breed identity. Photos remain UID-scoped.
 FOR r IN
   SELECT c.*, a.id animal_id,a.name_en,a.rarity tile_rarity,
     regexp_replace(a.category,'\s*\(monde\)$','','i') base_category, h.family
   FROM (SELECT DISTINCT ON (animal_name) * FROM public.captures
         WHERE user_id=u AND status='approved' AND image_url LIKE 'https://%' AND (p_species IS NULL OR animal_name=ANY(p_species))
         ORDER BY animal_name,created_at DESC,id DESC) c
   JOIN public.animals a ON a.name=c.animal_name
   LEFT JOIN public.species_natural_history h ON h.animal_id=a.id
   ORDER BY random() LIMIT 30
 LOOP
   -- Credible distractors: same category, same genus first; bilingual alignment kept.
   WITH choices AS (
     SELECT a.name,coalesce(nullif(a.name_en,''),a.scientific_name) en
     FROM public.animals a WHERE a.id=r.animal_id
     UNION ALL
     (SELECT a.name,coalesce(nullif(a.name_en,''),a.scientific_name) en
      FROM public.animals a WHERE a.id<>r.animal_id AND a.scientific_name IS DISTINCT FROM r.scientific_name
      AND regexp_replace(a.category,'\s*\(monde\)$','','i')=r.base_category
      AND coalesce(nullif(a.name_en,''),a.scientific_name) IS NOT NULL
      ORDER BY CASE WHEN split_part(a.scientific_name,' ',1)=split_part(r.scientific_name,' ',1) THEN 0 ELSE 1 END,random() LIMIT 3)
   ), shuffled AS (SELECT *,row_number() OVER (ORDER BY random())-1 i FROM choices)
   SELECT jsonb_agg(name ORDER BY i),jsonb_agg(en ORDER BY i),max(i) FILTER(WHERE name=r.animal_name)
     INTO options_fr,options_en,answer FROM shuffled;
   IF jsonb_array_length(options_fr)=4 AND NOT(options_en @> '[null]'::jsonb) THEN
     q:=jsonb_build_object('type','visual','game','memory','personal',true,
       'prompt','Quelle espèce reconnais-tu sur ta photo ?','prompt_en','Which species do you recognise in your photograph?',
       'options',options_fr,'options_en',options_en,'correct',answer,
       'image',r.image_url,'capture_id',r.id,'observed_at',coalesce(r.taken_at,r.created_at),
       'explanation',r.animal_name||' · '||coalesce(r.scientific_name,''),
       'explanation_en',coalesce(r.name_en,r.scientific_name,r.animal_name)||' · '||coalesce(r.scientific_name,''));
     candidates:=candidates||jsonb_build_array(q);
     IF jsonb_typeof(r.subject_bbox)='object' AND r.subject_bbox ?& ARRAY['x','y','w','h'] THEN
       candidates:=candidates||jsonb_build_array(q||jsonb_build_object('type','zoom','game','zoom',
         'prompt','Observe ce détail : quelle espèce as-tu photographiée ?',
         'prompt_en','Look at this detail: which species did you photograph?', 'subject_bbox',r.subject_bbox));
     END IF;
   END IF;
   -- A statement counts only when it names this species as a whole name, not as part of another one.
   name_pattern:='(^|[^-[:alnum:]])'||regexp_replace(lower(r.animal_name),'([.^$*+?()\[\]{}|\\])','\\\1','g')||'($|[^-[:alnum:]])';
   SELECT z INTO q FROM jsonb_array_elements(facts) z WHERE lower(z->>'prompt') ~ name_pattern ORDER BY random() LIMIT 1;
   IF q IS NOT NULL THEN
     candidates:=candidates||jsonb_build_array((q-'credit')||jsonb_build_object(
       'personal',true,'game','fact','image',r.image_url,'capture_id',r.id,'observed_at',coalesce(r.taken_at,r.created_at)));
   ELSIF nullif(r.family,'') IS NOT NULL THEN
     SELECT h.family INTO family_false FROM public.species_natural_history h JOIN public.animals a ON a.id=h.animal_id
       WHERE h.family<>r.family AND regexp_replace(a.category,'\s*\(monde\)$','','i')=r.base_category ORDER BY random() LIMIT 1;
     IF family_false IS NOT NULL THEN
       is_true:=random()<0.5; statement:=CASE WHEN is_true THEN r.family ELSE family_false END;
       candidates:=candidates||jsonb_build_array(jsonb_build_object('type','boolean','game','fact','personal',true,
       'image',r.image_url,'capture_id',r.id,'observed_at',coalesce(r.taken_at,r.created_at),
       'prompt','Cette espèce appartient à la famille des '||statement||'.',
       'prompt_en','This species belongs to the family '||statement||'.',
       'options',jsonb_build_array('Vrai','Faux'),'options_en',jsonb_build_array('True','False'),'correct',CASE WHEN is_true THEN 0 ELSE 1 END,
       'explanation',r.animal_name||' appartient à la famille des '||r.family||'.',
       'explanation_en',coalesce(r.name_en,r.scientific_name,r.animal_name)||' belongs to the family '||r.family||'.'));
     END IF;
   END IF;
   -- Same-category pair, both photos belong to this explorer. No tied answers.
   SELECT c.*, a.name_en,a.rarity tile_rarity INTO other
     FROM public.captures c JOIN public.animals a ON a.name=c.animal_name
     WHERE c.user_id=u AND c.status='approved' AND (p_species IS NULL OR c.animal_name=ANY(p_species)) AND c.animal_name<>r.animal_name AND c.image_url LIKE 'https://%'
     AND regexp_replace(a.category,'\s*\(monde\)$','','i')=r.base_category
     AND a.rarity<>r.tile_rarity AND a.rarity=ANY(tiers)
     ORDER BY random() LIMIT 1;
   IF other.id IS NOT NULL AND r.tile_rarity=ANY(tiers) THEN
     answer:=CASE WHEN array_position(tiers,r.tile_rarity)>array_position(tiers,other.tile_rarity) THEN 0 ELSE 1 END;
     candidates:=candidates||jsonb_build_array(jsonb_build_object('type','duel','game','duel','personal',true,
       'prompt','Laquelle a la rareté la plus élevée dans ton Bestiaire ?',
       'prompt_en','Which one has the higher rarity in your Bestiary?',
       'images',jsonb_build_array(r.image_url,other.image_url),'capture_ids',jsonb_build_array(r.id,other.id),
       'options',jsonb_build_array(r.animal_name,other.animal_name),
       'options_en',jsonb_build_array(coalesce(r.name_en,r.scientific_name,r.animal_name),coalesce(other.name_en,other.scientific_name,other.animal_name)),
       'correct',answer,'explanation',CASE WHEN answer=0 THEN r.animal_name ELSE other.animal_name END||' a la rareté la plus élevée. La rareté Faunex combine observations GBIF et statut UICN ; ce n''est pas uniquement un niveau de menace.',
       'explanation_en',CASE WHEN answer=0 THEN coalesce(r.name_en,r.scientific_name,r.animal_name) ELSE coalesce(other.name_en,other.scientific_name,other.animal_name) END||' has the higher rarity. Faunex rarity combines GBIF observations and IUCN status; it is not just a threat level.'));
   END IF;
 END LOOP;
 -- Varied draw first (two questions per game at most), then fill; a capture never appears twice.
 FOR pass IN 1..2 LOOP
   FOR q IN SELECT value FROM jsonb_array_elements(candidates) ORDER BY random() LOOP
     EXIT WHEN jsonb_array_length(selected)>=5;
     keys:=CASE WHEN q ? 'capture_ids' THEN ARRAY(SELECT jsonb_array_elements_text(q->'capture_ids')) ELSE ARRAY[q->>'capture_id'] END;
     CONTINUE WHEN keys && seen;
     used:=coalesce((per_game->>(q->>'game'))::integer,0);
     CONTINUE WHEN pass=1 AND used>=2;
     selected:=selected||jsonb_build_array(q); seen:=seen||keys;
     per_game:=per_game||jsonb_build_object(q->>'game',used+1);
   END LOOP;
 END LOOP;
 RETURN coalesce((SELECT jsonb_agg(z ORDER BY random()) FROM jsonb_array_elements(selected) z),'[]'::jsonb);
END $fn$;
REVOKE ALL ON FUNCTION public.learning_notebook_questions(text[]) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.learning_notebook_questions(text[]) TO service_role;

DROP FUNCTION IF EXISTS public.learning_personal_mix(jsonb);
CREATE OR REPLACE FUNCTION public.learning_personal_mix(p_lesson jsonb,p_species text[] DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $fn$
DECLARE personal jsonb; questions jsonb:=p_lesson->'questions'; n integer; slots integer[]; i integer;
BEGIN
 personal:=public.learning_notebook_questions(p_species);
 n:=LEAST(jsonb_array_length(personal),CASE WHEN random()<0.5 THEN 1 ELSE 2 END,jsonb_array_length(questions));
 IF n<=0 THEN RETURN p_lesson; END IF;
 SELECT array_agg(g) INTO slots FROM (SELECT g FROM generate_series(0,jsonb_array_length(questions)-1) g ORDER BY random() LIMIT n) s;
 FOR i IN 1..n LOOP questions:=jsonb_set(questions,ARRAY[slots[i]::text],personal->(i-1)); END LOOP;
 RETURN jsonb_set(p_lesson,'{questions}',questions);
END $fn$;
REVOKE ALL ON FUNCTION public.learning_personal_mix(jsonb,text[]) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.learning_personal_mix(jsonb,text[]) TO service_role;

CREATE OR REPLACE FUNCTION public.learning_start(p_path uuid,p_lesson text,p_personal boolean DEFAULT false)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $fn$
DECLARE u uuid:=auth.uid();p public.learning_paths;l jsonb;chapter jsonb;target jsonb;target_chapter jsonb;allowed boolean:=true;a uuid;s jsonb;
 done_at timestamptz;legacy jsonb;legacy_chapter jsonb;species text[];
BEGIN
 IF u IS NULL THEN RAISE EXCEPTION 'NOT_AUTHENTICATED'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('learning:'||u::text,0));
 SELECT * INTO p FROM public.learning_paths WHERE id=p_path AND published; IF p.id IS NULL THEN RAISE EXCEPTION 'NOT_FOUND'; END IF;
 FOR chapter IN SELECT value FROM jsonb_array_elements(p.content->'chapters') LOOP
   FOR l IN SELECT value FROM jsonb_array_elements(chapter->'lessons') LOOP
     IF l->>'id'=p_lesson THEN target:=l;target_chapter:=chapter;EXIT; END IF;
     IF NOT EXISTS(SELECT 1 FROM public.learning_completions WHERE user_id=u AND path_id=p_path AND lesson_id=l->>'id') THEN allowed:=false; END IF;
   END LOOP;
   EXIT WHEN target IS NOT NULL;
 END LOOP;
 IF target IS NULL THEN RAISE EXCEPTION 'NOT_FOUND'; END IF;
 SELECT completed_at INTO done_at FROM public.learning_completions WHERE user_id=u AND path_id=p_path AND lesson_id=p_lesson;
 IF done_at IS NULL THEN
   IF NOT allowed THEN RAISE EXCEPTION 'LESSON_LOCKED'; END IF;
   s:=public.learning_status(); IF (s->>'used')::integer>=(s->>'limit')::integer THEN RAISE EXCEPTION 'DAILY_LIMIT'; END IF;
 END IF;
 SELECT id INTO a FROM public.learning_attempts WHERE user_id=u AND path_id=p_path AND lesson_id=p_lesson AND kind='lesson' AND NOT finished;
 IF a IS NULL THEN
   -- A lesson finished before the thematic rewrite is reviewed exactly as it was.
   IF done_at IS NOT NULL AND p.legacy_until IS NOT NULL AND done_at<p.legacy_until THEN
     SELECT c.value,x.value INTO legacy_chapter,legacy FROM jsonb_array_elements(p.legacy_content->'chapters') c,
       jsonb_array_elements(c.value->'lessons') x WHERE x.value->>'id'=p_lesson LIMIT 1;
   END IF;
   IF legacy IS NOT NULL THEN target:=public.learning_lesson_snapshot(legacy,legacy_chapter);
   ELSE
     target:=public.learning_lesson_snapshot(target,target_chapter);
     IF coalesce(p_personal,false) THEN
       -- Match authored species titles against real tiles, not client input. The legacy
       -- chapter still names its animals even after its lessons become thematic.
       SELECT array_agg(DISTINCT a.name) INTO species
       FROM jsonb_array_elements(coalesce(p.legacy_content,p.content)->'chapters') c,
         jsonb_array_elements(c.value->'lessons') l JOIN public.animals a
         ON lower(regexp_replace(l.value->>'title','^(Le |La |Les |L[''’])| (en ville|en France|dans les Pyrénées)$','','g'))=lower(a.name)
       WHERE c.value->>'title'=target_chapter->>'title';
       target:=public.learning_personal_mix(target,species);
     END IF;
   END IF;
   target:=target||jsonb_build_object('review',done_at IS NOT NULL);
   INSERT INTO public.learning_attempts(user_id,path_id,lesson_id,snapshot) VALUES(u,p_path,p_lesson,target) RETURNING id INTO a;
 END IF;
 RETURN public.learning_attempt_view(a);
END $fn$;
REVOKE ALL ON FUNCTION public.learning_start(uuid,text,boolean) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.learning_start(uuid,text,boolean) TO authenticated,service_role;
