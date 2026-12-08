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
 IF score>0 THEN delta:=public.eclats_apply(u,key,'lesson',score,a.lesson_id,1); END IF;
 IF delta>0 THEN xp:=(delta*5)::integer; PERFORM public.grant_xp(u,xp); END IF;
 r:=jsonb_build_object('score',score,'total',n,'passed',true,'reward',xp,'balance_delta',0);
 UPDATE public.learning_attempts SET finished=true,result=r WHERE id=a.id;
 RETURN public.learning_attempt_view(a.id); END $function$;

INSERT INTO public.learning_completions(user_id,path_id,lesson_id,completed_at)
SELECT DISTINCT ON (la.user_id, la.path_id, la.lesson_id) la.user_id, la.path_id, la.lesson_id, la.created_at - interval '2 days'
FROM public.learning_attempts la
WHERE la.finished
  AND NOT EXISTS (SELECT 1 FROM public.learning_completions c WHERE c.user_id=la.user_id AND c.path_id=la.path_id AND c.lesson_id=la.lesson_id)
ORDER BY la.user_id, la.path_id, la.lesson_id, la.created_at;