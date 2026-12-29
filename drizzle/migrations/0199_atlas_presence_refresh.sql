CREATE FUNCTION public.atlas_missing_species(p_limit integer DEFAULT 40)
RETURNS TABLE(scientific_key text) LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT DISTINCT lower(btrim(a.scientific_name))
  FROM public.animals a
  WHERE a.scientific_name IS NOT NULL AND btrim(a.scientific_name) <> ''
    AND NOT EXISTS (SELECT 1 FROM public.atlas_species_presence p WHERE p.scientific_key = lower(btrim(a.scientific_name)))
  LIMIT LEAST(GREATEST(coalesce(p_limit, 40), 1), 200);
$$;

CREATE FUNCTION public.atlas_resync_species(p_keys text[])
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_id uuid; v_n integer := 0;
BEGIN
  FOR v_id IN
    SELECT c.id FROM public.captures c
    JOIN public.animals a ON a.name = c.animal_name
    WHERE c.status = 'approved' AND c.latitude IS NOT NULL
      AND lower(btrim(a.scientific_name)) = ANY (p_keys)
  LOOP
    PERFORM public.atlas_sync_capture(v_id);
    v_n := v_n + 1;
  END LOOP;
  RETURN v_n;
END;
$$;

REVOKE ALL ON FUNCTION public.atlas_missing_species(integer), public.atlas_resync_species(text[]) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.atlas_missing_species(integer), public.atlas_resync_species(text[]) TO service_role;

SELECT cron.schedule('atlas-refresh-presence', '17 4 * * *', $c$SELECT net.http_post(url := 'https://pakwuooxumrghsbwczwx.supabase.co/functions/v1/atlas-refresh-presence', headers := public.internal_function_headers(), body := '{}'::jsonb, timeout_milliseconds := 120000) AS request_id;$c$);