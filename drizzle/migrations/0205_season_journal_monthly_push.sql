ALTER TABLE public.profiles
  ADD COLUMN notify_push_seasons boolean NOT NULL DEFAULT true,
  ADD COLUMN season_zone text CHECK (season_zone IN ('europe', 'north', 'south'));

COMMENT ON COLUMN public.profiles.notify_push_seasons IS 'Préférence privée : recevoir la notification mensuelle du Journal des saisons.';
COMMENT ON COLUMN public.profiles.season_zone IS 'Grande zone déduite du fuseau horaire de l''appareil (jamais de position) ; NULL tant que l''app n''a pas été rouverte.';

GRANT UPDATE (notify_push_seasons, season_zone) ON public.profiles TO authenticated;

CREATE TABLE public.season_push_runs (
  month date PRIMARY KEY,
  sent_at timestamptz NOT NULL DEFAULT now(),
  recipients integer NOT NULL DEFAULT 0,
  delivered integer NOT NULL DEFAULT 0
);
GRANT ALL ON public.season_push_runs TO service_role;
ALTER TABLE public.season_push_runs ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.season_push_recipients()
RETURNS jsonb
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT COALESCE(jsonb_agg(jsonb_build_object('user_id', p.user_id, 'locale', p.locale, 'zone', p.season_zone)), '[]'::jsonb)
  FROM public.profiles p
  WHERE p.show_season_journal
    AND p.notify_push_seasons
    AND (EXISTS (SELECT 1 FROM public.native_push_devices d WHERE d.user_id = p.user_id)
      OR EXISTS (SELECT 1 FROM public.push_subscriptions s WHERE s.user_id = p.user_id));
$$;
REVOKE EXECUTE ON FUNCTION public.season_push_recipients() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.season_push_recipients() TO service_role;

SELECT cron.schedule('send-season-push', '34 8 1-3,15-17 * *', $c$SELECT net.http_post(url := 'https://pakwuooxumrghsbwczwx.supabase.co/functions/v1/send-season-push', headers := public.internal_function_headers(), body := '{"trigger": "cron"}'::jsonb, timeout_milliseconds := 120000) AS request_id;$c$);