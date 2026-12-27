CREATE OR REPLACE FUNCTION public.purge_technical_logs()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE c integer; e integer;
BEGIN
  c := public.purge_identify_cache();
  -- Raw model proposals and plain acceptances are kept 30 days (owner's choice, 2026-12-27).
  -- Moderation decisions, corrections and auto-moderation events are kept for good.
  DELETE FROM public.ml_dataset_events
   WHERE event_type IN ('ai_prediction', 'user_accepted', 'identify_cache_hit')
     AND is_ground_truth = false
     AND created_at < now() - interval '30 days';
  GET DIAGNOSTICS e = ROW_COUNT;
  RETURN jsonb_build_object('identify_cache', c, 'ml_dataset_events', e);
END $$;
REVOKE ALL ON FUNCTION public.purge_technical_logs() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.purge_technical_logs() TO service_role;

SELECT cron.unschedule('purge-identify-cache');
SELECT cron.schedule('purge-technical-logs', '41 3 * * *', $c$SELECT public.purge_technical_logs();$c$);