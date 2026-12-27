DROP FUNCTION IF EXISTS public.admin_adjust_eclats(uuid, uuid, bigint, text);
DO $$
DECLARE r record;
BEGIN
  FOR r IN SELECT p.oid::regprocedure AS sig FROM pg_proc p
            WHERE p.pronamespace='public'::regnamespace
              AND p.proname IN ('admin_adjust_eclats','admin_revoke_capture_eclats','my_eclats_wallet','bind_capture_eclats','eclats_apply','eclats_animal_id')
  LOOP EXECUTE 'DROP FUNCTION ' || r.sig; END LOOP;
END $$;
DROP TABLE public.eclats_capture_events;
DROP TABLE public.eclats_discoveries;
DROP TABLE public.eclats_historical_names;
DROP TABLE public.eclats_species_redirects;
DROP TABLE public.eclats_transactions;
DROP TABLE public.eclats_wallets;
DROP TABLE public.economy_settings;
DROP FUNCTION IF EXISTS public.eclats_immutable_transaction();