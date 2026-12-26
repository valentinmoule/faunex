-- Attempt-local timing leaves old clients and unfinished snapshots compatible.
ALTER TABLE public.learning_attempts ADD COLUMN IF NOT EXISTS question_started_at timestamptz;

CREATE OR REPLACE FUNCTION public.learning_personalise(p_lesson jsonb, p_chapter jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
 u uuid:=auth.uid(); r record; other record; options_fr jsonb; options_en jsonb;
 answer integer; q jsonb; candidates jsonb:='[]'; base jsonb:='[]'; fallback jsonb;
 selected jsonb; out_questions jsonb:='[]'; positions integer[]; idx integer:=0;
 theme text:=lower(coalesce(p_chapter->>'title','')); wanted text;
 seen text[]:=ARRAY[]::text[]; keys text[]; n integer; target integer; statement text; family_false text; is_true boolean;
BEGIN
 IF u IS NULL THEN RAISE EXCEPTION 'NOT_AUTHENTICATED'; END IF;
 wanted:=CASE WHEN theme ~ '(oiseau|rapace|chant|migration)' THEN 'Oiseaux'
 WHEN theme ~ '(mammif|chauve)' THEN 'Mammifères' WHEN theme ~ '(reptil|serpent)' THEN 'Reptiles'
 WHEN theme ~ '(amphib|grenouille)' THEN 'Amphibiens' WHEN theme ~ '(insect|papillon|abeille)' THEN 'Insectes'
 WHEN theme ~ '(arach|araign)' THEN 'Arachnides' WHEN theme ~ '(poisson)' THEN 'Poissons' ELSE NULL END;
 -- No external photographs in the new attempt: substitute authored text/audio
 -- from the SAME chapter when an existing visual prompt needs missing media.
 FOR q IN SELECT value FROM jsonb_array_elements(p_lesson->'questions') LOOP
   IF q->>'type' IN ('visual','duel','intruder','zoom') OR q ? 'image' OR q ? 'images' THEN
     SELECT z INTO fallback FROM jsonb_array_elements(p_chapter->'lessons') l,
       jsonb_array_elements(l->'questions') z
       WHERE z->>'type' IN ('mcq','boolean','audio') AND NOT(z ? 'image' OR z ? 'images')
       ORDER BY CASE WHEN EXISTS(SELECT 1 FROM jsonb_array_elements(base) b WHERE b->>'prompt'=z->>'prompt') THEN 1 ELSE 0 END, CASE WHEN l->>'id'=p_lesson->>'id' THEN 0 ELSE 1 END, random() LIMIT 1;
     IF fallback IS NULL THEN RAISE EXCEPTION 'MISSING_TEXT_FALLBACK'; END IF;
     q:=fallback;
   END IF;
   base:=base||jsonb_build_array(q);
 END LOOP;
 -- Exact common-name join preserves domestic breed identity. Photos remain UID-scoped.
 FOR r IN
   SELECT c.*, a.id animal_id,a.name_en,a.iucn_status verified_iucn,a.rarity tile_rarity,
     regexp_replace(a.category,'\s*\(monde\)$','','i') base_category, h.family
   FROM (SELECT DISTINCT ON (animal_name) * FROM public.captures
         WHERE user_id=u AND status='approved' AND image_url LIKE 'https://%'
         ORDER BY animal_name,created_at DESC,id DESC) c
   JOIN public.animals a ON a.name=c.animal_name
   LEFT JOIN public.species_natural_history h ON h.animal_id=a.id
   ORDER BY CASE WHEN regexp_replace(a.category,'\s*\(monde\)$','','i')=wanted
     OR position(lower(a.name) IN lower(p_chapter::text))>0 THEN 0 ELSE 1 END, random()
   LIMIT 24
 LOOP
   -- Credible distractors from the same category; retain bilingual alignment.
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
   -- Reuse reviewed myth/fact questions verbatim when they name this captured species.
   SELECT z INTO q FROM jsonb_array_elements(p_chapter->'lessons') l,jsonb_array_elements(l->'questions') z
     WHERE z->>'type'='boolean' AND position(lower(r.animal_name) IN lower(z->>'prompt'))>0 ORDER BY random() LIMIT 1;
   IF q IS NOT NULL THEN
     candidates:=candidates||jsonb_build_array((q-'image'-'images'-'credit')||jsonb_build_object(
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
     WHERE c.user_id=u AND c.status='approved' AND c.animal_name<>r.animal_name AND c.image_url LIKE 'https://%'
     AND regexp_replace(a.category,'\s*\(monde\)$','','i')=r.base_category
     AND a.rarity<>r.tile_rarity AND a.rarity=ANY(ARRAY['common','uncommon','rare','very_rare','ultra_rare','hyper_rare','illustration_rare','special_rare'])
     ORDER BY random() LIMIT 1;
   IF other.id IS NOT NULL AND r.tile_rarity=ANY(ARRAY['common','uncommon','rare','very_rare','ultra_rare','hyper_rare','illustration_rare','special_rare']) THEN
     answer:=CASE WHEN array_position(ARRAY['common','uncommon','rare','very_rare','ultra_rare','hyper_rare','illustration_rare','special_rare'],r.tile_rarity)>
       array_position(ARRAY['common','uncommon','rare','very_rare','ultra_rare','hyper_rare','illustration_rare','special_rare'],other.tile_rarity) THEN 0 ELSE 1 END;
     candidates:=candidates||jsonb_build_array(jsonb_build_object('type','duel','game','duel','personal',true,
       'prompt','Laquelle a la rareté la plus élevée dans ton Bestiaire ?',
       'prompt_en','Which one has the higher rarity in your Bestiary?',
       'images',jsonb_build_array(r.image_url,other.image_url),'capture_ids',jsonb_build_array(r.id,other.id),
       'options',jsonb_build_array(r.animal_name,other.animal_name),
       'options_en',jsonb_build_array(coalesce(r.name_en,r.scientific_name,r.animal_name),coalesce(other.name_en,other.scientific_name,other.animal_name)),
       'correct',answer,'explanation',CASE WHEN answer=0 THEN r.animal_name ELSE other.animal_name END||' a la rareté la plus élevée. La rareté Faunex combine observations GBIF et statut UICN ; ce n''est pas uniquement un niveau de menace.',
       'explanation_en',CASE WHEN answer=0 THEN coalesce(r.name_en,r.scientific_name,r.animal_name) ELSE coalesce(other.name_en,other.scientific_name,other.animal_name) END||' has the higher rarity. Faunex rarity combines GBIF observations and IUCN status; it is not just a threat level.'));
   END IF;
   EXIT WHEN jsonb_array_length(candidates)>=16;
 END LOOP;
 -- One or two distinct mechanics, without showing the same capture twice.
 SELECT coalesce(jsonb_agg(z),'[]') INTO selected FROM (
   SELECT DISTINCT ON (z->>'game') z FROM jsonb_array_elements(candidates) z ORDER BY z->>'game',random()
 ) kinds;
 n:=jsonb_array_length(selected); target:=LEAST(n,CASE WHEN random()<0.5 THEN 1 ELSE 2 END);
 IF target>0 THEN
   candidates:=selected; selected:='[]';
   FOR q IN SELECT value FROM jsonb_array_elements(candidates) ORDER BY random() LOOP
     keys:=CASE WHEN q ? 'capture_ids' THEN ARRAY(SELECT jsonb_array_elements_text(q->'capture_ids')) ELSE ARRAY[q->>'capture_id'] END;
     IF NOT (keys && seen) THEN selected:=selected||jsonb_build_array(q);seen:=seen||keys; END IF;
     EXIT WHEN jsonb_array_length(selected)>=target;
   END LOOP;
   target:=jsonb_array_length(selected);
   SELECT array_agg(i) INTO positions FROM (SELECT i FROM generate_series(0,4) i ORDER BY random() LIMIT target) s;
   SELECT jsonb_agg(z) INTO selected FROM (SELECT z FROM jsonb_array_elements(selected) z ORDER BY random() LIMIT target) s;
 END IF;
 FOR q IN SELECT value FROM jsonb_array_elements(base) LOOP
   IF idx=ANY(positions) THEN
     q:=selected->0; selected:=selected-0;
   END IF;
   out_questions:=out_questions||jsonb_build_array(q); idx:=idx+1;
 END LOOP;
 RETURN p_lesson||jsonb_build_object('questions',out_questions,'personalised',target,'chapter_title',p_chapter->>'title','chapter_title_en',p_chapter->>'title_en');
END $$;
REVOKE ALL ON FUNCTION public.learning_personalise(jsonb,jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.learning_personalise(jsonb,jsonb) TO service_role;

CREATE OR REPLACE FUNCTION public.learning_start(p_path uuid,p_lesson text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE u uuid:=auth.uid();p public.learning_paths;l jsonb;chapter jsonb;target jsonb;target_chapter jsonb;allowed boolean:=true;a uuid;s jsonb;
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
 IF NOT EXISTS(SELECT 1 FROM public.learning_completions WHERE user_id=u AND path_id=p_path AND lesson_id=p_lesson) THEN
   IF NOT allowed THEN RAISE EXCEPTION 'LESSON_LOCKED'; END IF;
   s:=public.learning_status(); IF (s->>'used')::integer>=(s->>'limit')::integer THEN RAISE EXCEPTION 'DAILY_LIMIT'; END IF;
 END IF;
 SELECT id INTO a FROM public.learning_attempts WHERE user_id=u AND path_id=p_path AND lesson_id=p_lesson AND NOT finished;
 IF a IS NULL THEN
   target:=public.learning_personalise(target,target_chapter);
   target:=target||jsonb_build_object('review',EXISTS(SELECT 1 FROM public.learning_completions WHERE user_id=u AND path_id=p_path AND lesson_id=p_lesson));
   INSERT INTO public.learning_attempts(user_id,path_id,lesson_id,snapshot) VALUES(u,p_path,p_lesson,target) RETURNING id INTO a;
 END IF;
 RETURN public.learning_attempt_view(a);
END $$;

CREATE OR REPLACE FUNCTION public.learning_question_start(p_attempt uuid,p_index integer)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE a public.learning_attempts; seconds integer; deadline timestamptz;
BEGIN
 SELECT * INTO a FROM public.learning_attempts WHERE id=p_attempt AND user_id=auth.uid() FOR UPDATE;
 IF a.id IS NULL THEN RAISE EXCEPTION 'NOT_FOUND'; END IF;
 IF a.finished OR p_index<>jsonb_array_length(a.answers) OR p_index>=jsonb_array_length(a.snapshot->'questions') THEN RAISE EXCEPTION 'INVALID_ORDER'; END IF;
 IF a.question_started_at IS NULL THEN
   UPDATE public.learning_attempts SET question_started_at=clock_timestamp() WHERE id=a.id RETURNING * INTO a;
 END IF;
 seconds:=CASE WHEN a.snapshot->'questions'->p_index->>'type'='audio' THEN 30 ELSE 20 END;
 deadline:=a.question_started_at+make_interval(secs=>seconds);
 RETURN jsonb_build_object('remaining_ms',GREATEST(0,extract(epoch FROM (deadline-clock_timestamp()))*1000),'duration',seconds);
END $$;
REVOKE ALL ON FUNCTION public.learning_question_start(uuid,integer) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.learning_question_start(uuid,integer) TO authenticated,service_role;

CREATE OR REPLACE FUNCTION public.learning_answer(p_attempt uuid,p_index integer,p_choice integer)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE a public.learning_attempts;q jsonb;n integer;seconds integer;
BEGIN
 SELECT * INTO a FROM public.learning_attempts WHERE id=p_attempt AND user_id=auth.uid() FOR UPDATE;
 IF a.id IS NULL THEN RAISE EXCEPTION 'NOT_FOUND'; END IF;
 n:=jsonb_array_length(a.answers);
 IF p_index<0 OR p_index>=jsonb_array_length(a.snapshot->'questions') THEN RAISE EXCEPTION 'INVALID_INDEX'; END IF;
 IF p_index<n THEN RETURN public.learning_attempt_view(a.id); END IF;
 IF a.finished OR p_index<>n THEN RAISE EXCEPTION 'INVALID_ORDER'; END IF;
 q:=a.snapshot->'questions'->p_index;
 IF p_choice IS NULL OR p_choice< -1 OR p_choice>=jsonb_array_length(q->'options') THEN RAISE EXCEPTION 'INVALID_CHOICE'; END IF;
 seconds:=CASE WHEN q->>'type'='audio' THEN 30 ELSE 20 END;
 IF a.question_started_at IS NOT NULL AND clock_timestamp()>=a.question_started_at+make_interval(secs=>seconds) THEN p_choice:=-1; END IF;
 UPDATE public.learning_attempts SET answers=answers||jsonb_build_array(p_choice),question_started_at=NULL WHERE id=a.id;
 RETURN public.learning_attempt_view(a.id);
END $$;

CREATE OR REPLACE FUNCTION public.learning_validate_content()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
DECLARE c jsonb;l jsonb;q jsonb;ids text[]:=ARRAY[]::text[];
BEGIN
 NEW.updated_at:=now();
 IF jsonb_typeof(NEW.content->'chapters') IS DISTINCT FROM 'array' THEN RAISE EXCEPTION 'INVALID_CONTENT'; END IF;
 IF NEW.published AND (btrim(NEW.title)='' OR jsonb_array_length(NEW.content->'chapters')=0) THEN RAISE EXCEPTION 'INCOMPLETE_CONTENT'; END IF;
 FOR c IN SELECT value FROM jsonb_array_elements(NEW.content->'chapters') LOOP
 IF jsonb_typeof(c->'lessons') IS DISTINCT FROM 'array' THEN RAISE EXCEPTION 'INVALID_CHAPTER'; END IF;
 IF NEW.published AND (coalesce(c->>'title','')='' OR coalesce(c->>'title_en','')='' OR jsonb_array_length(c->'lessons')=0) THEN RAISE EXCEPTION 'INCOMPLETE_CHAPTER'; END IF;
 FOR l IN SELECT value FROM jsonb_array_elements(c->'lessons') LOOP
 IF coalesce(l->>'id','')='' OR l->>'id'=ANY(ids) THEN RAISE EXCEPTION 'INVALID_LESSON_ID'; END IF; ids:=array_append(ids,l->>'id');
 IF jsonb_typeof(l->'questions') IS DISTINCT FROM 'array' THEN RAISE EXCEPTION 'INVALID_QUESTIONS'; END IF;
 IF NEW.published AND (jsonb_array_length(l->'questions')<>5 OR coalesce(l->>'title','')='' OR coalesce(l->>'title_en','')='' OR coalesce(l->>'intro','')='' OR coalesce(l->>'intro_en','')='') THEN RAISE EXCEPTION 'INCOMPLETE_LESSON'; END IF;
 FOR q IN SELECT value FROM jsonb_array_elements(l->'questions') LOOP
 IF jsonb_typeof(q->'options') IS DISTINCT FROM 'array' OR jsonb_typeof(q->'options_en') IS DISTINCT FROM 'array' OR jsonb_typeof(q->'correct') IS DISTINCT FROM 'number' THEN RAISE EXCEPTION 'INVALID_QUESTION'; END IF;
 IF (q->>'correct')::numeric<>trunc((q->>'correct')::numeric) OR (q->>'correct')::integer<0 OR (q->>'correct')::integer>=jsonb_array_length(q->'options') THEN RAISE EXCEPTION 'INVALID_ANSWER'; END IF;
 IF NEW.published AND (coalesce(q->>'type','') NOT IN ('mcq','boolean','visual','duel','intruder','audio','zoom') OR coalesce(q->>'prompt','')='' OR coalesce(q->>'prompt_en','')='' OR coalesce(q->>'explanation','')='' OR coalesce(q->>'explanation_en','')='' OR jsonb_array_length(q->'options')<2 OR jsonb_array_length(q->'options')<>jsonb_array_length(q->'options_en') OR (q->>'type'='boolean' AND jsonb_array_length(q->'options')<>2) OR (q->>'type' IN ('visual','zoom') AND (coalesce(q->>'image','') NOT LIKE 'https://%' OR coalesce(q->>'credit','')='')) OR (q->>'type' IN ('duel','intruder') AND (jsonb_typeof(q->'images') IS DISTINCT FROM 'array' OR jsonb_array_length(q->'images')<>jsonb_array_length(q->'options') OR EXISTS(SELECT 1 FROM jsonb_array_elements_text(q->'images') img WHERE img NOT LIKE 'https://%') OR coalesce(q->>'credit','')='')) OR (q->>'type'='audio' AND (coalesce(q->>'audio','') NOT LIKE 'https://%' OR coalesce(q->>'credit','')=''))) THEN RAISE EXCEPTION 'INCOMPLETE_QUESTION'; END IF;
 END LOOP; END LOOP; END LOOP;
 IF NEW.published AND btrim(NEW.title_en)='' THEN RAISE EXCEPTION 'INCOMPLETE_TRANSLATION'; END IF;
 IF TG_OP='UPDATE' AND EXISTS(SELECT 1 FROM public.learning_completions WHERE path_id=OLD.id AND NOT(lesson_id=ANY(ids))) THEN RAISE EXCEPTION 'COMPLETED_LESSON_CANNOT_BE_REMOVED'; END IF;
 RETURN NEW;
END $function$;
CREATE OR REPLACE FUNCTION public.learning_finish(p_attempt uuid)
 RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE u uuid:=auth.uid();a public.learning_attempts;score integer:=0;n integer;i integer;first_time boolean;delta bigint:=0;xp integer:=0;s jsonb;r jsonb;key text;
BEGIN IF u IS NULL THEN RAISE EXCEPTION 'NOT_AUTHENTICATED'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('learning:'||u::text,0));
 SELECT * INTO a FROM public.learning_attempts WHERE id=p_attempt AND user_id=u FOR UPDATE; IF a.id IS NULL THEN RAISE EXCEPTION 'NOT_FOUND'; END IF;
 IF a.finished THEN RETURN public.learning_attempt_view(a.id); END IF;
 IF NOT EXISTS(SELECT 1 FROM public.learning_paths WHERE id=a.path_id AND published) THEN RAISE EXCEPTION 'NOT_FOUND'; END IF;
 n:=jsonb_array_length(a.snapshot->'questions'); IF n=0 OR jsonb_array_length(a.answers)<>n THEN RAISE EXCEPTION 'INCOMPLETE_ATTEMPT'; END IF;
 FOR i IN 0..n-1 LOOP IF (a.answers->>i)::integer=(a.snapshot->'questions'->i->>'correct')::integer THEN score:=score+1; END IF; END LOOP;
 first_time:=NOT EXISTS(SELECT 1 FROM public.learning_completions WHERE user_id=u AND path_id=a.path_id AND lesson_id=a.lesson_id);
 -- Finishing a lesson always completes it: no pass threshold blocks the path.
 IF first_time THEN
  s:=public.learning_status();
  IF (s->>'used')::integer>=(s->>'limit')::integer THEN RAISE EXCEPTION 'DAILY_LIMIT'; END IF;
  INSERT INTO public.learning_completions(user_id,path_id,lesson_id) VALUES(u,a.path_id,a.lesson_id);
 END IF;
 key:='lesson:'||a.path_id::text||':'||a.lesson_id;
 IF first_time AND score>0 THEN delta:=public.eclats_apply(u,key,'lesson',score,a.lesson_id,1); END IF;
 IF delta>0 THEN xp:=(delta*5)::integer; PERFORM public.grant_xp(u,xp); END IF;
 r:=jsonb_build_object('score',score,'total',n,'passed',true,'reward',xp,'balance_delta',0);
 UPDATE public.learning_attempts SET finished=true,result=r WHERE id=a.id;
 RETURN public.learning_attempt_view(a.id); END $function$;
