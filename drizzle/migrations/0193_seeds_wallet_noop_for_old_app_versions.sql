CREATE OR REPLACE FUNCTION public.my_eclats_wallet()
RETURNS jsonb
LANGUAGE sql
STABLE
SET search_path TO 'public'
AS $$ SELECT jsonb_build_object('enabled', false, 'balance', 0, 'debt', 0, 'earned', 0) $$;
COMMENT ON FUNCTION public.my_eclats_wallet() IS 'DEPRECATED: no-op kept for installed app versions that still read the retired seed wallet.';
COMMENT ON FUNCTION public.claim_daily_eclats() IS 'DEPRECATED: no-op kept for installed app versions that still claim the retired daily seeds.';
GRANT EXECUTE ON FUNCTION public.my_eclats_wallet() TO authenticated;