-- Empty one-off backup tables from the August 2026 catalogue rework and the
-- retired Academy import staging table: nothing reads them any more.
COMMENT ON TABLE public.animal_departments_backup_20260819 IS 'DEPRECATED: empty one-off backup (2026-08-19), safe to drop';
COMMENT ON TABLE public.animals_backup_20260819 IS 'DEPRECATED: empty one-off backup (2026-08-19), safe to drop';
COMMENT ON TABLE public.animals_phase7_backup_20260819 IS 'DEPRECATED: empty one-off backup (2026-08-19), safe to drop';
COMMENT ON TABLE public.captures_phase7_backup_20260819 IS 'DEPRECATED: empty one-off backup (2026-08-19), safe to drop';
COMMENT ON TABLE public.collection_taxa_phase7_backup_20260819 IS 'DEPRECATED: empty one-off backup (2026-08-19), safe to drop';
COMMENT ON TABLE public.profiles_counters_backup_20260819 IS 'DEPRECATED: empty one-off backup (2026-08-19), safe to drop';
COMMENT ON TABLE public.taxa_phase7_backup_20260819 IS 'DEPRECATED: empty one-off backup (2026-08-19), safe to drop';
COMMENT ON TABLE public.learning_content_import IS 'DEPRECATED: empty staging table of the retired Academy import, safe to drop';

-- The seeds currency is retired: this capture trigger only returned NEW.
DROP TRIGGER IF EXISTS zzzzz_eclats_capture ON public.captures;
DROP FUNCTION IF EXISTS public.reward_capture_eclats();

-- The weekly quest draw job now authenticates with the database-held secret
-- instead of a token written in the job itself.
SELECT cron.alter_job(
  job_id := (SELECT jobid FROM cron.job WHERE jobname = 'generate-daily-quests'),
  command := $cmd$SELECT net.http_post(url := 'https://pakwuooxumrghsbwczwx.supabase.co/functions/v1/generate-daily-quests', headers := public.internal_function_headers(), body := '{"scheduled": true}'::jsonb) AS request_id;$cmd$
);