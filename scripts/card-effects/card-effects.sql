CREATE TABLE public.card_effect_catalogue (
 id text PRIMARY KEY, category text NOT NULL CHECK(category IN ('appearance','holographic','contour')),
 depth boolean NOT NULL DEFAULT false, sort_order integer NOT NULL
);
GRANT SELECT ON public.card_effect_catalogue TO authenticated;
GRANT ALL ON public.card_effect_catalogue TO service_role;
ALTER TABLE public.card_effect_catalogue ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Effects catalogue" ON public.card_effect_catalogue FOR SELECT TO authenticated USING(true);
CREATE TABLE public.card_effect_vouchers (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL REFERENCES public.profiles(user_id) ON DELETE CASCADE,
 kind text NOT NULL CHECK(kind IN ('style','holographic')), category text CHECK(category IN ('appearance','holographic','contour')),
 source text NOT NULL, source_key text NOT NULL, created_at timestamptz NOT NULL DEFAULT now(),
 consumed_capture_id uuid REFERENCES public.captures(id) ON DELETE SET NULL, effect_id text REFERENCES public.card_effect_catalogue(id),
 consumed_at timestamptz, UNIQUE(user_id,source,source_key)
);
-- consumed_at remains set if a photo is released, so an effect can never be refunded by deleting it.
CREATE INDEX card_effect_vouchers_owner ON public.card_effect_vouchers(user_id,created_at DESC);
CREATE INDEX card_effect_vouchers_capture ON public.card_effect_vouchers(consumed_capture_id);
CREATE INDEX card_effect_vouchers_effect ON public.card_effect_vouchers(effect_id);
GRANT SELECT ON public.card_effect_vouchers TO authenticated;
GRANT ALL ON public.card_effect_vouchers TO service_role;
ALTER TABLE public.card_effect_vouchers ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own effect stock" ON public.card_effect_vouchers FOR SELECT TO authenticated USING(user_id=(SELECT auth.uid()));
CREATE TABLE public.capture_card_effects (
 capture_id uuid NOT NULL REFERENCES public.captures(id) ON DELETE CASCADE,
 category text NOT NULL CHECK(category IN ('appearance','holographic','contour')),
 effect_id text NOT NULL REFERENCES public.card_effect_catalogue(id), PRIMARY KEY(capture_id,category)
);
CREATE INDEX capture_card_effects_effect ON public.capture_card_effects(effect_id);
GRANT SELECT ON public.capture_card_effects TO authenticated;
GRANT ALL ON public.capture_card_effects TO service_role;
ALTER TABLE public.capture_card_effects ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Visible capture effects" ON public.capture_card_effects FOR SELECT TO authenticated USING(EXISTS(SELECT 1 FROM public.captures c WHERE c.id=capture_id));
CREATE TABLE public.capture_effect_media (
 capture_id uuid PRIMARY KEY REFERENCES public.captures(id) ON DELETE CASCADE,
 source_image text NOT NULL, status text NOT NULL DEFAULT 'processing' CHECK(status IN ('processing','ready','failed','unknown')),
 cutout_url text, created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.capture_effect_media TO authenticated;
GRANT ALL ON public.capture_effect_media TO service_role;
ALTER TABLE public.capture_effect_media ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Visible capture relief" ON public.capture_effect_media FOR SELECT TO authenticated USING(EXISTS(SELECT 1 FROM public.captures c WHERE c.id=capture_id));
INSERT INTO public.card_effect_catalogue(id,category,depth,sort_order) VALUES ('golden-bounce','appearance',false,0),('morning-mist','appearance',false,1),('leaves','appearance',false,2),('macro','appearance',false,3),('bloom','appearance',false,4),('wild-impact','appearance',false,5),('field-notebook','appearance',false,6),('gold-dust','appearance',false,7),('cosmos','holographic',false,8),('prism','holographic',false,9),('aurora','holographic',false,10),('sunset','holographic',false,11),('crystal','holographic',false,12),('water','holographic',false,13),('natural-depth','holographic',true,14),('prism-depth','holographic',true,15),('gold-thread','contour',false,16),('botanical','contour',false,17),('frosted-glass','contour',false,18),('watercolor','contour',false,19),('atlas','contour',false,20),('dew','contour',false,21),('bronze','contour',false,22),('firefly','contour',false,23);
CREATE FUNCTION public.grant_card_effect(p_user uuid,p_kind text,p_category text,p_source text,p_key text) RETURNS void
LANGUAGE sql SECURITY DEFINER SET search_path=public AS $$
 INSERT INTO public.card_effect_vouchers(user_id,kind,category,source,source_key) VALUES(p_user,p_kind,p_category,p_source,p_key) ON CONFLICT DO NOTHING;
$$;
REVOKE ALL ON FUNCTION public.grant_card_effect(uuid,text,text,text,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.grant_card_effect(uuid,text,text,text,text) TO service_role;
CREATE FUNCTION public.my_card_effect_inventory(p_timezone text DEFAULT 'Europe/Paris') RETURNS SETOF public.card_effect_vouchers
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE u uuid:=auth.uid(); lvl integer; tz text; best integer;
BEGIN
 IF u IS NULL THEN RAISE EXCEPTION 'NOT_AUTHENTICATED'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('card-effects:'||u::text,0));
 SELECT level INTO lvl FROM public.profiles WHERE user_id=u;
 IF lvl>=8 THEN PERFORM public.grant_card_effect(u,'style','appearance','level','8'); END IF;
 IF lvl>=16 THEN PERFORM public.grant_card_effect(u,'style','contour','level','16'); END IF;
 IF lvl>=24 THEN PERFORM public.grant_card_effect(u,'holographic',NULL,'level','24'); END IF;
 IF public.is_premium(u) THEN PERFORM public.grant_card_effect(u,'holographic',NULL,'premium',to_char(now() AT TIME ZONE 'Europe/Paris','YYYY-MM')); END IF;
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
REVOKE ALL ON FUNCTION public.my_card_effect_inventory(text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.my_card_effect_inventory(text) TO authenticated,service_role;
CREATE FUNCTION public.apply_card_effect(p_capture uuid,p_category text,p_effect text DEFAULT NULL) RETURNS void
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
 -- An acquired effect can be toggled on this exact photo, not moved to another photo.
 IF NOT EXISTS(SELECT 1 FROM public.card_effect_vouchers WHERE user_id=u AND consumed_capture_id=p_capture AND effect_id=p_effect AND consumed_at IS NOT NULL) THEN
  SELECT id INTO v FROM public.card_effect_vouchers WHERE user_id=u AND consumed_at IS NULL
   AND kind=CASE WHEN p_category='holographic' THEN 'holographic' ELSE 'style' END
   AND (category IS NULL OR category=p_category) ORDER BY (category IS NULL),created_at,id LIMIT 1 FOR UPDATE;
  IF v IS NULL THEN RAISE EXCEPTION 'NO_EFFECT_AVAILABLE'; END IF;
  UPDATE public.card_effect_vouchers SET consumed_capture_id=p_capture,effect_id=p_effect,consumed_at=now() WHERE id=v;
 END IF;
 INSERT INTO public.capture_card_effects(capture_id,category,effect_id) VALUES(p_capture,p_category,p_effect)
 ON CONFLICT(capture_id,category) DO UPDATE SET effect_id=EXCLUDED.effect_id;
END $$;
REVOKE ALL ON FUNCTION public.apply_card_effect(uuid,text,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.apply_card_effect(uuid,text,text) TO authenticated,service_role;
CREATE FUNCTION public.card_effect_reward_event() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF TG_TABLE_NAME='photo_contest_winners' THEN
  PERFORM public.grant_card_effect(NEW.user_id,'holographic',NULL,'contest',NEW.week_start::text);
 ELSIF TG_TABLE_NAME='league_results' THEN
  IF NEW.points>0 AND NEW.rank BETWEEN 1 AND 3 THEN
   PERFORM public.grant_card_effect(NEW.user_id,CASE WHEN NEW.rank=1 THEN 'holographic' ELSE 'style' END,NULL,'league',NEW.week_start::text);
  END IF;
 ELSIF TG_TABLE_NAME='learning_chapter_chests' THEN
  IF NEW.xp=50 THEN PERFORM public.grant_card_effect(NEW.user_id,'style',NULL,'academy',NEW.path_id::text||':'||NEW.chapter_id); END IF;
 END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.card_effect_reward_event() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER card_effect_contest_reward AFTER INSERT ON public.photo_contest_winners FOR EACH ROW EXECUTE FUNCTION public.card_effect_reward_event();
CREATE TRIGGER card_effect_league_reward AFTER INSERT ON public.league_results FOR EACH ROW EXECUTE FUNCTION public.card_effect_reward_event();
CREATE TRIGGER card_effect_academy_reward AFTER INSERT ON public.learning_chapter_chests FOR EACH ROW EXECUTE FUNCTION public.card_effect_reward_event();
COMMENT ON TABLE public.card_effect_vouchers IS 'Single-use cosmetics, never shiny. Only trusted server rules issue vouchers. A consumed voucher remains spent after release.';
