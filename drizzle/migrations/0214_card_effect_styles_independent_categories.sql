-- Convert only unused universal styles into two independent vouchers.
INSERT INTO public.card_effect_vouchers(user_id,kind,category,source,source_key,created_at)
SELECT user_id,'style','contour',source,source_key||':contour',created_at
FROM public.card_effect_vouchers WHERE kind='style' AND category IS NULL AND consumed_at IS NULL
ON CONFLICT DO NOTHING;
UPDATE public.card_effect_vouchers v SET category=CASE WHEN v.consumed_at IS NULL THEN 'appearance' ELSE coalesce((SELECT category FROM public.card_effect_catalogue WHERE id=v.effect_id),'appearance') END
WHERE v.kind='style' AND v.category IS NULL;
ALTER TABLE public.card_effect_vouchers ADD CONSTRAINT card_effect_style_category_required CHECK (kind<>'style' OR (category IS NOT NULL AND category IN ('appearance','contour')));
CREATE OR REPLACE FUNCTION public.grant_card_effect(p_user uuid,p_kind text,p_category text,p_source text,p_key text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 PERFORM pg_advisory_xact_lock(hashtextextended('card-effects:'||p_user::text,0));
 IF p_kind='style' AND p_category IS NULL THEN
  INSERT INTO public.card_effect_vouchers(user_id,kind,category,source,source_key) VALUES
  (p_user,'style','appearance',p_source,p_key),
  (p_user,'style','contour',p_source,p_key||':contour') ON CONFLICT DO NOTHING;
 ELSE
  INSERT INTO public.card_effect_vouchers(user_id,kind,category,source,source_key) VALUES(p_user,p_kind,p_category,p_source,p_key) ON CONFLICT DO NOTHING;
 END IF;
END $$;
REVOKE ALL ON FUNCTION public.grant_card_effect(uuid,text,text,text,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.grant_card_effect(uuid,text,text,text,text) TO service_role;
CREATE OR REPLACE FUNCTION public.apply_card_effect(p_capture uuid,p_category text,p_effect text DEFAULT NULL) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE u uuid:=auth.uid(); v uuid; e public.card_effect_catalogue; c public.captures;
BEGIN
 IF u IS NULL THEN RAISE EXCEPTION 'NOT_AUTHENTICATED'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('card-effects:'||u::text,0));
 SELECT * INTO c FROM public.captures WHERE id=p_capture FOR UPDATE;
 IF NOT FOUND OR c.user_id<>u OR c.status<>'approved' THEN RAISE EXCEPTION 'NOT_OWNER'; END IF;
 IF p_category IS NULL OR p_category NOT IN ('appearance','holographic','contour') THEN RAISE EXCEPTION 'INVALID_EFFECT'; END IF;
 IF p_effect IS NULL THEN DELETE FROM public.capture_card_effects WHERE capture_id=p_capture AND category=p_category; RETURN; END IF;
 SELECT * INTO e FROM public.card_effect_catalogue WHERE id=p_effect AND category=p_category;
 IF NOT FOUND THEN RAISE EXCEPTION 'INVALID_EFFECT'; END IF;
 IF NOT public.is_premium(u)
  AND NOT EXISTS(SELECT 1 FROM public.card_effect_vouchers WHERE user_id=u AND consumed_capture_id=p_capture AND effect_id=p_effect AND consumed_at IS NOT NULL) THEN
  SELECT id INTO v FROM public.card_effect_vouchers WHERE user_id=u AND consumed_at IS NULL
   AND kind=CASE WHEN p_category='holographic' THEN 'holographic' ELSE 'style' END
   AND (category=p_category OR (p_category='holographic' AND category IS NULL)) ORDER BY created_at,id LIMIT 1 FOR UPDATE;
  IF v IS NULL THEN RAISE EXCEPTION 'NO_EFFECT_AVAILABLE'; END IF;
  UPDATE public.card_effect_vouchers SET consumed_capture_id=p_capture,effect_id=p_effect,consumed_at=now() WHERE id=v;
 END IF;
 INSERT INTO public.capture_card_effects(capture_id,category,effect_id) VALUES(p_capture,p_category,p_effect)
 ON CONFLICT(capture_id,category) DO UPDATE SET effect_id=EXCLUDED.effect_id;
END $$;
COMMENT ON TABLE public.card_effect_vouchers IS 'Single-use cosmetics. Style rewards with no requested category grant one appearance and one contour voucher. Stocks and consumption are independent; trusted server grants only. Never shiny.';