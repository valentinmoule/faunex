CREATE OR REPLACE FUNCTION public.card_effect_welcome_gift() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 PERFORM public.grant_card_effect(NEW.user_id,'style','appearance','welcome','appearance');
 PERFORM public.grant_card_effect(NEW.user_id,'style','contour','welcome','contour');
 PERFORM public.grant_card_effect(NEW.user_id,'holographic',NULL,'welcome','holographic');
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.card_effect_welcome_gift() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.card_effect_welcome_gift() TO service_role;
CREATE TRIGGER card_effect_welcome_gift AFTER INSERT ON public.profiles
FOR EACH ROW EXECUTE FUNCTION public.card_effect_welcome_gift();
COMMENT ON FUNCTION public.card_effect_welcome_gift() IS 'One welcome voucher per effect category for new profiles only. Uses trusted idempotent grants; never backfills existing accounts.';