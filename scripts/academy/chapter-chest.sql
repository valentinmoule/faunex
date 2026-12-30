-- Chapter chest: one bonus per finished chapter, 5 XP per step, claimed once, checked on the server.
-- A chapter is keyed by the id of its first lesson, which stays stable across content edits.
CREATE TABLE IF NOT EXISTS public.learning_chapter_chests (
  user_id uuid NOT NULL,
  path_id uuid NOT NULL REFERENCES public.learning_paths(id) ON DELETE CASCADE,
  chapter_id text NOT NULL,
  xp integer NOT NULL,
  claimed_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, path_id, chapter_id)
);
CREATE INDEX IF NOT EXISTS learning_chapter_chests_path_idx ON public.learning_chapter_chests (path_id);
GRANT SELECT ON public.learning_chapter_chests TO authenticated;
GRANT ALL ON public.learning_chapter_chests TO service_role;
ALTER TABLE public.learning_chapter_chests ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS learning_chapter_chest_owner ON public.learning_chapter_chests;
CREATE POLICY learning_chapter_chest_owner ON public.learning_chapter_chests FOR SELECT TO authenticated USING (user_id = (SELECT auth.uid()));

CREATE OR REPLACE FUNCTION public.learning_claim_chapter_chest(p_path uuid, p_chapter text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE u uuid:=auth.uid(); c jsonb; n integer; done integer; amount integer; inserted integer;
BEGIN
 IF u IS NULL THEN RAISE EXCEPTION 'NOT_AUTHENTICATED'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('learning:'||u::text,0));
 SELECT ch.value INTO c FROM public.learning_paths p, jsonb_array_elements(p.content->'chapters') ch
  WHERE p.id=p_path AND p.published AND ch.value->'lessons'->0->>'id'=p_chapter LIMIT 1;
 IF c IS NULL THEN RAISE EXCEPTION 'NOT_FOUND'; END IF;
 n:=jsonb_array_length(c->'lessons');
 SELECT count(*) INTO done FROM jsonb_array_elements(c->'lessons') l
  WHERE EXISTS(SELECT 1 FROM public.learning_completions lc WHERE lc.user_id=u AND lc.path_id=p_path AND lc.lesson_id=l.value->>'id');
 IF n=0 OR done<n THEN RAISE EXCEPTION 'CHAPTER_INCOMPLETE'; END IF;
 amount:=n*5;
 INSERT INTO public.learning_chapter_chests(user_id,path_id,chapter_id,xp) VALUES(u,p_path,p_chapter,amount) ON CONFLICT DO NOTHING;
 GET DIAGNOSTICS inserted = ROW_COUNT;
 -- A second tap or a retry opens nothing more.
 IF inserted=0 THEN RETURN jsonb_build_object('xp',0,'claimed',false); END IF;
 PERFORM public.grant_xp(u,amount);
 RETURN jsonb_build_object('xp',amount,'claimed',true);
END $function$;
REVOKE ALL ON FUNCTION public.learning_claim_chapter_chest(uuid,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.learning_claim_chapter_chest(uuid,text) TO authenticated,service_role;

CREATE OR REPLACE FUNCTION public.learning_status()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE u uuid:=auth.uid(); paths jsonb;done jsonb;chests jsonb;used integer;lim integer;premium boolean;
BEGIN IF u IS NULL THEN RAISE EXCEPTION 'NOT_AUTHENTICATED'; END IF;
 premium:=coalesce(public.is_premium(u),false);
 lim:=CASE WHEN premium THEN 10 ELSE 3 END;
 SELECT count(*) INTO used FROM public.learning_completions WHERE user_id=u AND completed_at>=date_trunc('day',now() AT TIME ZONE 'UTC') AT TIME ZONE 'UTC';
 SELECT coalesce(jsonb_agg(jsonb_build_object('path_id',path_id,'lesson_id',lesson_id)),'[]') INTO done FROM public.learning_completions WHERE user_id=u;
 SELECT coalesce(jsonb_agg(jsonb_build_object('path_id',path_id,'chapter_id',chapter_id)),'[]') INTO chests FROM public.learning_chapter_chests WHERE user_id=u;
 SELECT coalesce(jsonb_agg(jsonb_build_object('id',p.id,'title',p.title,'title_en',p.title_en,'chapters',(SELECT coalesce(jsonb_agg(jsonb_build_object('title',c->>'title','title_en',c->>'title_en','lessons',(SELECT coalesce(jsonb_agg(l-'questions'),'[]') FROM jsonb_array_elements(c->'lessons') l))),'[]') FROM jsonb_array_elements(p.content->'chapters') c)) ORDER BY p.sort_order,p.id),'[]') INTO paths FROM public.learning_paths p WHERE published;
 RETURN jsonb_build_object('paths',paths,'completed',done,'chests',chests,'used',used,'limit',lim,'premium',premium,'reset_at',(date_trunc('day',now() AT TIME ZONE 'UTC')+interval '1 day') AT TIME ZONE 'UTC'); END $function$;
