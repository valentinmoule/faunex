-- One path again: thematic lessons carry one or two games drawn from the caller's own
-- photos, and lessons completed before the switch keep their former content for review.
ALTER TABLE public.learning_paths ADD COLUMN IF NOT EXISTS legacy_content jsonb;
ALTER TABLE public.learning_paths ADD COLUMN IF NOT EXISTS legacy_until timestamptz;
COMMENT ON COLUMN public.learning_paths.legacy_content IS 'Lessons as they were before the thematic rewrite; served when reviewing a lesson completed before legacy_until.';
COMMENT ON COLUMN public.learning_paths.legacy_until IS 'Completions older than this instant review legacy_content instead of content.';
UPDATE public.learning_paths SET legacy_content=content WHERE legacy_content IS NULL;

-- Private landing table for content prepared outside the database; never exposed to the app.
CREATE TABLE IF NOT EXISTS public.learning_content_import(path_id uuid PRIMARY KEY, content jsonb NOT NULL);
ALTER TABLE public.learning_content_import ENABLE ROW LEVEL SECURITY;

-- Swap one or two questions for games built only from the caller's own approved photos.
CREATE OR REPLACE FUNCTION public.learning_personal_mix(p_lesson jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $fn$
DECLARE personal jsonb; questions jsonb:=p_lesson->'questions'; n integer; slots integer[]; i integer;
BEGIN
 personal:=public.learning_notebook_questions();
 n:=LEAST(jsonb_array_length(personal),CASE WHEN random()<0.5 THEN 1 ELSE 2 END,jsonb_array_length(questions));
 IF n<=0 THEN RETURN p_lesson; END IF;
 SELECT array_agg(g) INTO slots FROM (SELECT g FROM generate_series(0,jsonb_array_length(questions)-1) g ORDER BY random() LIMIT n) s;
 FOR i IN 1..n LOOP questions:=jsonb_set(questions,ARRAY[slots[i]::text],personal->(i-1)); END LOOP;
 RETURN jsonb_set(p_lesson,'{questions}',questions);
END $fn$;
REVOKE ALL ON FUNCTION public.learning_personal_mix(jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.learning_personal_mix(jsonb) TO service_role;

-- The separate notebook quiz is retired: its games now live inside the lessons.
DROP FUNCTION IF EXISTS public.learning_notebook_start();

CREATE OR REPLACE FUNCTION public.learning_start(p_path uuid,p_lesson text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $fn$
DECLARE u uuid:=auth.uid();p public.learning_paths;l jsonb;chapter jsonb;target jsonb;target_chapter jsonb;allowed boolean:=true;a uuid;s jsonb;
 done_at timestamptz;legacy jsonb;legacy_chapter jsonb;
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
   ELSE target:=public.learning_personal_mix(public.learning_lesson_snapshot(target,target_chapter)); END IF;
   target:=target||jsonb_build_object('review',done_at IS NOT NULL);
   INSERT INTO public.learning_attempts(user_id,path_id,lesson_id,snapshot) VALUES(u,p_path,p_lesson,target) RETURNING id INTO a;
 END IF;
 RETURN public.learning_attempt_view(a);
END $fn$;

CREATE OR REPLACE FUNCTION public.learning_status()
 RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE u uuid:=auth.uid(); paths jsonb;done jsonb;used integer;lim integer;premium boolean;
BEGIN IF u IS NULL THEN RAISE EXCEPTION 'NOT_AUTHENTICATED'; END IF;
 premium:=coalesce(public.is_premium(u),false);
 lim:=CASE WHEN premium THEN 10 ELSE 3 END;
 SELECT count(*) INTO used FROM public.learning_completions WHERE user_id=u AND completed_at>=date_trunc('day',now() AT TIME ZONE 'UTC') AT TIME ZONE 'UTC';
 SELECT coalesce(jsonb_agg(jsonb_build_object('path_id',path_id,'lesson_id',lesson_id)),'[]') INTO done FROM public.learning_completions WHERE user_id=u;
 SELECT coalesce(jsonb_agg(jsonb_build_object('id',p.id,'title',p.title,'title_en',p.title_en,'chapters',(SELECT coalesce(jsonb_agg(jsonb_build_object('title',c->>'title','title_en',c->>'title_en','lessons',(SELECT coalesce(jsonb_agg(l-'questions'),'[]') FROM jsonb_array_elements(c->'lessons') l))),'[]') FROM jsonb_array_elements(p.content->'chapters') c)) ORDER BY p.sort_order,p.id),'[]') INTO paths FROM public.learning_paths p WHERE published;
 RETURN jsonb_build_object('paths',paths,'completed',done,'used',used,'limit',lim,'premium',premium,'reset_at',(date_trunc('day',now() AT TIME ZONE 'UTC')+interval '1 day') AT TIME ZONE 'UTC'); END $function$;
