DO $mig$
DECLARE d text; old_line text; new_line text;
BEGIN
  -- Lesson XP: first completion is already the once-only gate; the seed ledger is no longer consulted.
  d := pg_get_functiondef('public.learning_finish(uuid)'::regprocedure);
  old_line := 'IF first_time AND score>0 THEN delta:=public.eclats_apply(u,key,''lesson'',score,a.lesson_id,1); END IF;';
  new_line := 'IF first_time AND score>0 THEN delta:=score; END IF;';
  IF position(old_line IN d) = 0 THEN RAISE EXCEPTION 'learning_finish: expected seed credit line not found'; END IF;
  EXECUTE replace(d, old_line, new_line);

  d := pg_get_functiondef((SELECT p.oid FROM pg_proc p WHERE p.pronamespace='public'::regnamespace AND p.proname='admin_reported_species_action_impl'));
  old_line := 'INSERT INTO public.eclats_species_redirects(old_animal_id,new_animal_id,reason) VALUES(a.id,b.id,''report merge'') ON CONFLICT(old_animal_id) DO UPDATE SET new_animal_id=excluded.new_animal_id;';
  IF position(old_line IN d) = 0 THEN RAISE EXCEPTION 'report action: redirect insert not found'; END IF;
  d := replace(d, old_line, '');
  old_line := 'UPDATE public.eclats_species_redirects SET new_animal_id=b.id WHERE new_animal_id=a.id AND old_animal_id<>b.id;';
  IF position(old_line IN d) = 0 THEN RAISE EXCEPTION 'report action: redirect update not found'; END IF;
  EXECUTE replace(d, old_line, '');
END $mig$;

CREATE OR REPLACE FUNCTION public.bind_capture_proof(p_capture uuid, p_proof uuid, p_user uuid, p_url text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE c public.captures; v public.capture_validations;
BEGIN
 PERFORM pg_advisory_xact_lock(hashtextextended('eclats:'||p_user::text,0));
 SELECT * INTO c FROM public.captures WHERE id=p_capture AND user_id=p_user FOR UPDATE;
 SELECT * INTO v FROM public.capture_validations WHERE id=p_proof AND user_id=p_user FOR UPDATE;
 IF c.id IS NULL OR v.id IS NULL OR c.status<>'approved' OR c.image_url IS DISTINCT FROM p_url OR v.revoked_at IS NOT NULL OR v.expires_at<now() OR(v.capture_id IS NOT NULL AND v.capture_id<>p_capture) THEN RAISE EXCEPTION 'INVALID_PROOF'; END IF;
 IF v.consumed_at IS NOT NULL THEN RETURN jsonb_build_object('success',true); END IF;
 IF lower(btrim(c.animal_name))<>lower(btrim(v.animal_name)) OR lower(btrim(coalesce(c.scientific_name,'')))<>lower(btrim(coalesce(v.scientific_name,''))) THEN RETURN jsonb_build_object('success',true,'deferred','identity'); END IF;
 UPDATE public.capture_validations SET capture_id=p_capture,image_url=p_url WHERE id=p_proof;
 PERFORM set_config('request.jwt.claim.role','service_role',true);
 UPDATE public.captures SET economy_validation_id=p_proof WHERE id=p_capture;
 RETURN jsonb_build_object('success',true);
END $function$;
REVOKE ALL ON FUNCTION public.bind_capture_proof(uuid,uuid,uuid,text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.bind_capture_proof(uuid,uuid,uuid,text) TO service_role;