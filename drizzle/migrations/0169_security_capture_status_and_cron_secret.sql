-- lovable-cron-fallback-reviewed: existing 10-minute auto-moderation backstop, unchanged cadence; only its credential header is replaced
CREATE TABLE IF NOT EXISTS public.internal_secrets (
  name text PRIMARY KEY,
  value text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.internal_secrets ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.internal_secrets FROM public, anon, authenticated;
INSERT INTO public.internal_secrets(name, value)
VALUES ('cron_secret', encode(extensions.gen_random_bytes(32), 'hex'))
ON CONFLICT (name) DO NOTHING;

CREATE OR REPLACE FUNCTION public.internal_cron_secret()
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$ SELECT value FROM public.internal_secrets WHERE name = 'cron_secret' $$;
REVOKE EXECUTE ON FUNCTION public.internal_cron_secret() FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.internal_cron_secret() TO service_role;

CREATE OR REPLACE FUNCTION public.internal_function_headers()
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$ SELECT jsonb_build_object('Content-Type', 'application/json', 'x-cron-secret', public.internal_cron_secret()) $$;
REVOKE EXECUTE ON FUNCTION public.internal_function_headers() FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.internal_function_headers() TO service_role;

CREATE OR REPLACE FUNCTION public.trigger_auto_moderate_capture()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_status text;
BEGIN
  IF NEW.status IS DISTINCT FROM 'pending_review' THEN
    RETURN NEW;
  END IF;
  SELECT status INTO v_status FROM public.background_jobs WHERE job_key = 'auto_moderate_captures';
  IF COALESCE(v_status, 'idle') = 'paused' THEN
    RETURN NEW;
  END IF;
  BEGIN
    PERFORM net.http_post(
      url := 'https://pakwuooxumrghsbwczwx.supabase.co/functions/v1/auto-moderate-capture',
      headers := public.internal_function_headers(),
      body := jsonb_build_object('capture_id', NEW.id, 'trigger', 'stream')
    );
  EXCEPTION WHEN OTHERS THEN
    RAISE WARNING 'auto-moderate trigger failed: %', SQLERRM;
  END;
  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.request_contest_winner_notification(p_week date)
RETURNS bigint
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE request_id bigint;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.photo_contest_winners w WHERE w.week_start = p_week AND (w.email_notified_at IS NULL OR w.push_notified_at IS NULL)) THEN RETURN NULL; END IF;
  IF public.internal_cron_secret() IS NULL THEN RAISE EXCEPTION 'contest_notification_config_unavailable'; END IF;
  SELECT net.http_post(
    url := 'https://pakwuooxumrghsbwczwx.supabase.co/functions/v1/notify-contest-winner',
    headers := public.internal_function_headers(), body := jsonb_build_object('week_start', p_week), timeout_milliseconds := 20000
  ) INTO request_id;
  RETURN request_id;
END $function$;

SELECT cron.schedule('send-reengagement-j2', '0 10 * * *', $c$SELECT net.http_post(url := 'https://pakwuooxumrghsbwczwx.supabase.co/functions/v1/send-reengagement', headers := public.internal_function_headers(), body := '{}'::jsonb) AS request_id;$c$);
SELECT cron.schedule('send-no-capture-nudge-j7', '0 10 * * *', $c$SELECT net.http_post(url := 'https://pakwuooxumrghsbwczwx.supabase.co/functions/v1/send-no-capture-nudge', headers := public.internal_function_headers(), body := '{}'::jsonb) AS request_id;$c$);
SELECT cron.schedule('send-inactivity-push-daily', '0 18 * * *', $c$SELECT net.http_post(url := 'https://pakwuooxumrghsbwczwx.supabase.co/functions/v1/send-inactivity-push', headers := public.internal_function_headers(), body := '{"trigger": "cron"}'::jsonb) AS request_id;$c$);
SELECT cron.schedule('send-inactivity-email-daily', '0 11 * * *', $c$SELECT net.http_post(url := 'https://pakwuooxumrghsbwczwx.supabase.co/functions/v1/send-inactivity-email', headers := public.internal_function_headers(), body := '{"trigger": "cron"}'::jsonb) AS request_id;$c$);
SELECT cron.schedule('auto-moderate-captures', '*/10 * * * *', $c$SELECT net.http_post(url := 'https://pakwuooxumrghsbwczwx.supabase.co/functions/v1/auto-moderate-capture', headers := public.internal_function_headers(), body := '{"batch": true, "limit": 10}'::jsonb, timeout_milliseconds := 20000) AS request_id;$c$);
SELECT cron.schedule('send-premium-recap-daily', '0 9 * * *', $c$SELECT net.http_post(url := 'https://pakwuooxumrghsbwczwx.supabase.co/functions/v1/send-premium-recap', headers := public.internal_function_headers(), body := '{}'::jsonb) AS request_id;$c$);

CREATE OR REPLACE FUNCTION public.guard_capture_insert_status()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
BEGIN
  IF NEW.status IS DISTINCT FROM 'approved' THEN RETURN NEW; END IF;
  -- Server-side paths (service role, maintenance sessions without a user JWT) keep their status.
  IF coalesce(auth.role(), '') = 'service_role' OR (auth.uid() IS NULL AND coalesce(auth.role(), '') NOT IN ('authenticated', 'anon')) THEN RETURN NEW; END IF;
  IF auth.uid() IS NOT NULL AND public.is_staff(auth.uid()) THEN RETURN NEW; END IF;
  -- Clients self-approve only with a server-issued AI analysis for this owner.
  IF NEW.economy_validation_id IS NOT NULL AND EXISTS (
    SELECT 1 FROM public.capture_validations v
    WHERE v.id = NEW.economy_validation_id AND v.user_id = NEW.user_id
      AND v.source = 'ai' AND v.revoked_at IS NULL AND v.created_at > now() - interval '1 day'
  ) THEN RETURN NEW; END IF;
  IF EXISTS (
    SELECT 1 FROM public.capture_validations v
    WHERE v.user_id = NEW.user_id AND v.source = 'ai' AND v.revoked_at IS NULL
      AND lower(v.animal_name) = lower(NEW.animal_name) AND v.created_at > now() - interval '1 day'
  ) THEN RETURN NEW; END IF;
  NEW.status := 'pending_review';
  RETURN NEW;
END $function$;
REVOKE EXECUTE ON FUNCTION public.guard_capture_insert_status() FROM public, anon, authenticated;

DROP TRIGGER IF EXISTS a_guard_capture_insert_status ON public.captures;
CREATE TRIGGER a_guard_capture_insert_status BEFORE INSERT ON public.captures
FOR EACH ROW EXECUTE FUNCTION public.guard_capture_insert_status();