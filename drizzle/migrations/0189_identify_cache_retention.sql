CREATE OR REPLACE FUNCTION public.purge_identify_cache()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE n integer;
BEGIN
  -- identify-animal never reuses an entry older than 30 days (claim_identify_cache p_max_age).
  DELETE FROM public.identify_cache WHERE created_at < now() - interval '30 days';
  GET DIAGNOSTICS n = ROW_COUNT;
  RETURN n;
END $$;
REVOKE ALL ON FUNCTION public.purge_identify_cache() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.purge_identify_cache() TO service_role;

-- One-off compaction: keep the live entries, give the disk space back.
CREATE TEMP TABLE identify_cache_keep ON COMMIT DROP AS
  SELECT * FROM public.identify_cache WHERE created_at >= now() - interval '30 days';
TRUNCATE public.identify_cache;
INSERT INTO public.identify_cache SELECT * FROM identify_cache_keep;

SELECT cron.schedule('purge-identify-cache', '41 3 * * *', $c$SELECT public.purge_identify_cache();$c$);