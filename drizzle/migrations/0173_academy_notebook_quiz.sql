-- Lessons stay faithful to their subject; personal photo games live in a separate, replayable notebook quiz.
ALTER TABLE public.learning_attempts ADD COLUMN IF NOT EXISTS kind text NOT NULL DEFAULT 'lesson';
ALTER TABLE public.learning_attempts ADD CONSTRAINT learning_attempts_kind_check CHECK (kind IN ('lesson','notebook'));

DROP FUNCTION IF EXISTS public.learning_personalise(jsonb,jsonb);

-- Authored questions only. Externally sourced photographs are still replaced by
-- text/audio questions of the same chapter, as before.
CREATE OR REPLACE FUNCTION public.learning_lesson_snapshot(p_lesson jsonb, p_chapter jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $fn$
DECLARE q jsonb; base jsonb:='[]'; fallback jsonb;
BEGIN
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
 RETURN p_lesson||jsonb_build_object('questions',base,'chapter_title',p_chapter->>'title','chapter_title_en',p_chapter->>'title_en');
END $fn$;
REVOKE ALL ON FUNCTION public.learning_lesson_snapshot(jsonb,jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.learning_lesson_snapshot(jsonb,jsonb) TO service_role;

-- Up to five questions built only from the caller's own approved photos.
CREATE OR REPLACE FUNCTION public.learning_notebook_questions()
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
         WHERE user_id=u AND status='approved' AND image_url LIKE 'https://%'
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
     WHERE c.user_id=u AND c.status='approved' AND c.animal_name<>r.animal_name AND c.image_url LIKE 'https://%'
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
REVOKE ALL ON FUNCTION public.learning_notebook_questions() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.learning_notebook_questions() TO service_role;

CREATE OR REPLACE FUNCTION public.learning_notebook_start()
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $fn$
DECLARE u uuid:=auth.uid(); a uuid; p uuid; qs jsonb;
BEGIN
 IF u IS NULL THEN RAISE EXCEPTION 'NOT_AUTHENTICATED'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('learning:'||u::text,0));
 SELECT id INTO a FROM public.learning_attempts WHERE user_id=u AND kind='notebook' AND NOT finished ORDER BY created_at DESC LIMIT 1;
 IF a IS NULL THEN
   -- path_id is only an anchor required by the table; the quiz belongs to no path.
   SELECT id INTO p FROM public.learning_paths WHERE published ORDER BY sort_order,id LIMIT 1;
   IF p IS NULL THEN RAISE EXCEPTION 'NOT_FOUND'; END IF;
   qs:=public.learning_notebook_questions();
   IF jsonb_array_length(qs)<5 THEN RAISE EXCEPTION 'NOTEBOOK_TOO_SMALL'; END IF;
   INSERT INTO public.learning_attempts(user_id,path_id,lesson_id,kind,snapshot) VALUES(u,p,'notebook','notebook',
     jsonb_build_object('id','notebook','notebook',true,
       'title','Quiz de mon carnet','title_en','My field notes quiz',
       'intro','Cinq questions tirées de tes propres captures : reconnaissance, détails, faits et raretés. Un nouveau tirage à chaque partie.',
       'intro_en','Five questions drawn from your own captures: recognition, details, facts and rarity. A fresh draw every time.',
       'questions',qs)) RETURNING id INTO a;
 END IF;
 RETURN public.learning_attempt_view(a);
END $fn$;
REVOKE ALL ON FUNCTION public.learning_notebook_start() FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.learning_notebook_start() TO authenticated,service_role;

CREATE OR REPLACE FUNCTION public.learning_start(p_path uuid,p_lesson text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $fn$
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
 SELECT id INTO a FROM public.learning_attempts WHERE user_id=u AND path_id=p_path AND lesson_id=p_lesson AND kind='lesson' AND NOT finished;
 IF a IS NULL THEN
   target:=public.learning_lesson_snapshot(target,target_chapter);
   target:=target||jsonb_build_object('review',EXISTS(SELECT 1 FROM public.learning_completions WHERE user_id=u AND path_id=p_path AND lesson_id=p_lesson));
   INSERT INTO public.learning_attempts(user_id,path_id,lesson_id,snapshot) VALUES(u,p_path,p_lesson,target) RETURNING id INTO a;
 END IF;
 RETURN public.learning_attempt_view(a);
END $fn$;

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
 -- The notebook quiz is replayable at will: no completion, no daily slot, no XP.
 IF a.kind='notebook' THEN
  r:=jsonb_build_object('score',score,'total',n,'passed',true,'reward',0,'balance_delta',0);
  UPDATE public.learning_attempts SET finished=true,result=r WHERE id=a.id;
  RETURN public.learning_attempt_view(a.id);
 END IF;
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

-- Explicit plan flag (the Premium offer no longer guesses it from the cap) and notebook readiness.
CREATE OR REPLACE FUNCTION public.learning_status()
 RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE u uuid:=auth.uid(); paths jsonb;done jsonb;used integer;lim integer;premium boolean;species integer;
BEGIN IF u IS NULL THEN RAISE EXCEPTION 'NOT_AUTHENTICATED'; END IF;
 premium:=coalesce(public.is_premium(u),false);
 lim:=CASE WHEN premium THEN 10 ELSE 3 END;
 SELECT count(*) INTO used FROM public.learning_completions WHERE user_id=u AND completed_at>=date_trunc('day',now() AT TIME ZONE 'UTC') AT TIME ZONE 'UTC';
 SELECT coalesce(jsonb_agg(jsonb_build_object('path_id',path_id,'lesson_id',lesson_id)),'[]') INTO done FROM public.learning_completions WHERE user_id=u;
 SELECT count(DISTINCT animal_name) INTO species FROM public.captures WHERE user_id=u AND status='approved' AND image_url LIKE 'https://%';
 SELECT coalesce(jsonb_agg(jsonb_build_object('id',p.id,'title',p.title,'title_en',p.title_en,'chapters',(SELECT coalesce(jsonb_agg(jsonb_build_object('title',c->>'title','title_en',c->>'title_en','lessons',(SELECT coalesce(jsonb_agg(l-'questions'),'[]') FROM jsonb_array_elements(c->'lessons') l))),'[]') FROM jsonb_array_elements(p.content->'chapters') c)) ORDER BY p.sort_order,p.id),'[]') INTO paths FROM public.learning_paths p WHERE published;
 RETURN jsonb_build_object('paths',paths,'completed',done,'used',used,'limit',lim,'premium',premium,'notebook',jsonb_build_object('species',species,'required',5),'reset_at',(date_trunc('day',now() AT TIME ZONE 'UTC')+interval '1 day') AT TIME ZONE 'UTC'); END $function$;

-- Path statistics count lesson attempts only.
CREATE OR REPLACE FUNCTION public.admin_learning_stats(_start timestamp with time zone, _end timestamp with time zone)
 RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE
  r jsonb;
  _excluded uuid[] := ARRAY[
    'c62717cb-255a-4491-a5a0-132880e703be',
    'ac0df155-7422-4073-bfc1-14e2a71960bc',
    'f7910e92-39a6-4703-b31d-bf1e245e2a4e'
  ]::uuid[];
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'forbidden'; END IF;
  WITH
  a AS (SELECT user_id, path_id, finished, created_at FROM learning_attempts WHERE kind = 'lesson' AND NOT (user_id = ANY(_excluded))),
  ap AS (SELECT * FROM a WHERE created_at BETWEEN _start AND _end),
  cp AS (SELECT * FROM learning_completions WHERE NOT (user_id = ANY(_excluded)) AND completed_at BETWEEN _start AND _end),
  lp AS (SELECT DISTINCT user_id FROM login_events WHERE NOT (user_id = ANY(_excluded)) AND created_at BETWEEN _start AND _end),
  learners AS (SELECT DISTINCT user_id FROM ap),
  days_per_user AS (SELECT user_id, count(DISTINCT (created_at AT TIME ZONE 'Europe/Paris')::date) d FROM ap GROUP BY 1)
  SELECT jsonb_build_object(
    'activeInPeriod', (SELECT count(*) FROM lp),
    'learners', (SELECT count(*) FROM learners),
    'activeLearners', (SELECT count(*) FROM learners JOIN lp USING (user_id)),
    'returningLearners', (SELECT count(*) FROM days_per_user WHERE d >= 2),
    'started', (SELECT count(*) FROM ap),
    'finished', (SELECT count(*) FROM ap WHERE finished),
    'lessonsPassed', (SELECT count(*) FROM cp),
    'totalUsers', (SELECT count(*) FROM profiles WHERE NOT (user_id = ANY(_excluded))),
    'learnersAllTime', (SELECT count(DISTINCT user_id) FROM a),
    'learnersByWeek', coalesce((SELECT jsonb_agg(jsonb_build_object('week', w, 'count', n) ORDER BY w)
      FROM (SELECT to_char(date_trunc('week', created_at), 'YYYY-MM-DD') w, count(DISTINCT user_id) n FROM ap GROUP BY 1) s), '[]'),
    'byPath', coalesce((SELECT jsonb_agg(jsonb_build_object('title', coalesce(lpath.title, '—'), 'learners', s.u, 'started', s.st, 'finished', s.fi) ORDER BY s.u DESC)
      FROM (SELECT path_id, count(DISTINCT user_id) u, count(*) st, count(*) FILTER (WHERE finished) fi FROM ap GROUP BY 1) s
      LEFT JOIN learning_paths lpath ON lpath.id = s.path_id), '[]')
  ) INTO r;
  RETURN r;
END $function$;
