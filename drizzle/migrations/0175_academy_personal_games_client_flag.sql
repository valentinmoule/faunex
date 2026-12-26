-- Personal photo games are only mixed in for clients that ask for them: app versions
-- released before these games exist cannot display them, so they keep the authored lesson.
DROP FUNCTION IF EXISTS public.learning_start(uuid,text);
CREATE OR REPLACE FUNCTION public.learning_start(p_path uuid,p_lesson text,p_personal boolean DEFAULT false)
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
   ELSE
     target:=public.learning_lesson_snapshot(target,target_chapter);
     IF coalesce(p_personal,false) THEN target:=public.learning_personal_mix(target); END IF;
   END IF;
   target:=target||jsonb_build_object('review',done_at IS NOT NULL);
   INSERT INTO public.learning_attempts(user_id,path_id,lesson_id,snapshot) VALUES(u,p_path,p_lesson,target) RETURNING id INTO a;
 END IF;
 RETURN public.learning_attempt_view(a);
END $fn$;
REVOKE ALL ON FUNCTION public.learning_start(uuid,text,boolean) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.learning_start(uuid,text,boolean) TO authenticated,service_role;
