CREATE OR REPLACE FUNCTION public.my_card_effect_inventory(p_timezone text DEFAULT 'Europe/Paris') RETURNS SETOF public.card_effect_vouchers
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE u uuid:=auth.uid(); lvl integer; tz text; best integer;
BEGIN
 IF u IS NULL THEN RAISE EXCEPTION 'NOT_AUTHENTICATED'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('card-effects:'||u::text,0));
 SELECT level INTO lvl FROM public.profiles WHERE user_id=u;
 IF lvl>=8 THEN PERFORM public.grant_card_effect(u,'style','appearance','level','8'); END IF;
 IF lvl>=16 THEN PERFORM public.grant_card_effect(u,'style','contour','level','16'); END IF;
 IF lvl>=24 THEN PERFORM public.grant_card_effect(u,'holographic',NULL,'level','24'); END IF;
 SELECT name INTO tz FROM pg_timezone_names WHERE name=p_timezone LIMIT 1;
 IF tz IS NULL THEN RAISE EXCEPTION 'INVALID_TIMEZONE'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.card_effect_vouchers WHERE user_id=u AND source='streak') THEN
  WITH days AS (
   SELECT DISTINCT (created_at AT TIME ZONE tz)::date d FROM public.captures WHERE user_id=u AND status='approved'
   UNION SELECT DISTINCT (completed_at AT TIME ZONE tz)::date FROM public.learning_completions WHERE user_id=u
  ), islands AS (SELECT d-row_number() OVER(ORDER BY d)::int grp FROM days)
  SELECT max(n) INTO best FROM(SELECT count(*)::int n FROM islands GROUP BY grp) s;
  IF best>=7 THEN PERFORM public.grant_card_effect(u,'style',NULL,'streak','7'); END IF;
 END IF;
 RETURN QUERY SELECT * FROM public.card_effect_vouchers WHERE user_id=u ORDER BY created_at,id;
END $$;

CREATE OR REPLACE FUNCTION public.apply_card_effect(p_capture uuid,p_category text,p_effect text DEFAULT NULL) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE u uuid:=auth.uid(); v uuid; e public.card_effect_catalogue; c public.captures;
BEGIN
 IF u IS NULL THEN RAISE EXCEPTION 'NOT_AUTHENTICATED'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('card-effects:'||u::text,0));
 SELECT * INTO c FROM public.captures WHERE id=p_capture FOR UPDATE;
 IF NOT FOUND OR c.user_id<>u OR c.status<>'approved' THEN RAISE EXCEPTION 'NOT_OWNER'; END IF;
 IF p_category NOT IN ('appearance','holographic','contour') THEN RAISE EXCEPTION 'INVALID_EFFECT'; END IF;
 IF p_effect IS NULL THEN DELETE FROM public.capture_card_effects WHERE capture_id=p_capture AND category=p_category; RETURN; END IF;
 SELECT * INTO e FROM public.card_effect_catalogue WHERE id=p_effect AND category=p_category;
 IF NOT FOUND THEN RAISE EXCEPTION 'INVALID_EFFECT'; END IF;
 -- Premium subscribers can apply any effect freely without spending a voucher.
 IF NOT public.is_premium(u)
  AND NOT EXISTS(SELECT 1 FROM public.card_effect_vouchers WHERE user_id=u AND consumed_capture_id=p_capture AND effect_id=p_effect AND consumed_at IS NOT NULL) THEN
  SELECT id INTO v FROM public.card_effect_vouchers WHERE user_id=u AND consumed_at IS NULL
   AND kind=CASE WHEN p_category='holographic' THEN 'holographic' ELSE 'style' END
   AND (category IS NULL OR category=p_category) ORDER BY (category IS NULL),created_at,id LIMIT 1 FOR UPDATE;
  IF v IS NULL THEN RAISE EXCEPTION 'NO_EFFECT_AVAILABLE'; END IF;
  UPDATE public.card_effect_vouchers SET consumed_capture_id=p_capture,effect_id=p_effect,consumed_at=now() WHERE id=v;
 END IF;
 INSERT INTO public.capture_card_effects(capture_id,category,effect_id) VALUES(p_capture,p_category,p_effect)
 ON CONFLICT(capture_id,category) DO UPDATE SET effect_id=EXCLUDED.effect_id;
END $$;