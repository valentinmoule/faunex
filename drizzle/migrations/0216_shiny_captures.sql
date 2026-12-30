ALTER TABLE public.captures ADD COLUMN is_shiny boolean NOT NULL DEFAULT false;
ALTER TABLE public.capture_validations ADD COLUMN shiny boolean NOT NULL DEFAULT false;
CREATE INDEX captures_shiny_owner_idx ON public.captures (user_id) WHERE is_shiny;

CREATE TABLE public.shiny_draws (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  species_key text NOT NULL,
  shiny boolean NOT NULL,
  roll_index integer NOT NULL,
  capture_id uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, species_key)
);
CREATE INDEX shiny_draws_user_created_idx ON public.shiny_draws (user_id, created_at DESC);
GRANT ALL ON public.shiny_draws TO service_role;
ALTER TABLE public.shiny_draws ENABLE ROW LEVEL SECURITY;
COMMENT ON TABLE public.shiny_draws IS 'Service-only ledger: one shiny draw per explorer and species (no policies on purpose).';

-- 1/200, then a pity ramp from the 201st draw without a shiny up to a guarantee at the 250th.
CREATE OR REPLACE FUNCTION public.shiny_chance(p_roll integer)
RETURNS numeric LANGUAGE sql IMMUTABLE SET search_path TO 'public' AS $fn$
  SELECT CASE
    WHEN coalesce(p_roll, 1) <= 200 THEN 0.005
    WHEN p_roll >= 250 THEN 1
    ELSE 0.005 + 0.995 * power((p_roll - 200) / 50.0, 2)
  END::numeric;
$fn$;

CREATE OR REPLACE FUNCTION public.shiny_species_key(p_name text, p_scientific text)
RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $fn$
  SELECT lower(btrim(coalesce(public.capture_tile_for(p_name, p_scientific), p_name)));
$fn$;
REVOKE ALL ON FUNCTION public.shiny_species_key(text, text) FROM PUBLIC, anon, authenticated;

-- The draw happens when the server issues the identification proof, so the reveal can show it.
CREATE OR REPLACE FUNCTION public.shiny_draw_for_proof()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $fn$
DECLARE k text; d public.shiny_draws; n integer; won boolean;
BEGIN
  NEW.shiny := false;
  IF NEW.source IS DISTINCT FROM 'ai' OR NEW.user_id IS NULL OR coalesce(btrim(NEW.animal_name), '') = '' THEN RETURN NEW; END IF;
  BEGIN
    k := public.shiny_species_key(NEW.animal_name, NEW.scientific_name);
    PERFORM pg_advisory_xact_lock(hashtextextended('shiny:' || NEW.user_id::text, 0));
    SELECT * INTO d FROM public.shiny_draws WHERE user_id = NEW.user_id AND species_key = k;
    IF FOUND THEN
      -- Same species again: never a new draw. An unclaimed shiny stays available.
      NEW.shiny := d.shiny AND (d.capture_id IS NULL OR NOT EXISTS (SELECT 1 FROM public.captures c WHERE c.id = d.capture_id));
      RETURN NEW;
    END IF;
    -- Only a first discovery draws: species already owned (or awaiting review) never do.
    IF EXISTS (
      SELECT 1 FROM public.captures c
      WHERE c.user_id = NEW.user_id AND c.status IN ('approved', 'pending_review')
        AND lower(btrim(c.animal_name)) = k
    ) THEN RETURN NEW; END IF;
    SELECT count(*) + 1 INTO n FROM public.shiny_draws s
    WHERE s.user_id = NEW.user_id
      AND s.created_at > coalesce((SELECT max(x.created_at) FROM public.shiny_draws x WHERE x.user_id = NEW.user_id AND x.shiny), '-infinity'::timestamptz);
    won := random() < public.shiny_chance(n);
    INSERT INTO public.shiny_draws (user_id, species_key, shiny, roll_index) VALUES (NEW.user_id, k, won, n);
    NEW.shiny := won;
  EXCEPTION WHEN OTHERS THEN
    -- A draw must never block an identification.
    NEW.shiny := false;
  END;
  RETURN NEW;
END $fn$;

CREATE TRIGGER a_shiny_draw_for_proof BEFORE INSERT ON public.capture_validations
FOR EACH ROW EXECUTE FUNCTION public.shiny_draw_for_proof();

-- The capture becomes shiny only from a shiny proof of its own species, once per draw.
CREATE OR REPLACE FUNCTION public.capture_shiny_guard()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $fn$
DECLARE trusted boolean := auth.uid() IS NULL AND coalesce(auth.role(), '') NOT IN ('authenticated', 'anon');
  k text; d_id uuid;
BEGIN
  IF NOT trusted THEN
    IF TG_OP = 'INSERT' THEN NEW.is_shiny := false; ELSE NEW.is_shiny := OLD.is_shiny; END IF;
  END IF;
  IF NEW.is_shiny OR NEW.economy_validation_id IS NULL THEN RETURN NEW; END IF;
  IF TG_OP = 'UPDATE' AND NEW.economy_validation_id IS NOT DISTINCT FROM OLD.economy_validation_id THEN RETURN NEW; END IF;
  k := public.shiny_species_key(NEW.animal_name, NEW.scientific_name);
  SELECT d.id INTO d_id
  FROM public.capture_validations v
  JOIN public.shiny_draws d ON d.user_id = v.user_id AND d.species_key = k
  WHERE v.id = NEW.economy_validation_id AND v.user_id = NEW.user_id
    AND v.source = 'ai' AND v.shiny AND v.revoked_at IS NULL AND d.shiny
    AND (d.capture_id IS NULL OR d.capture_id = NEW.id OR NOT EXISTS (SELECT 1 FROM public.captures c WHERE c.id = d.capture_id))
  FOR UPDATE OF d;
  IF d_id IS NOT NULL THEN
    NEW.is_shiny := true;
    UPDATE public.shiny_draws SET capture_id = NEW.id WHERE id = d_id;
  END IF;
  RETURN NEW;
END $fn$;

-- Named to run after the tile snap and before the reward trigger (zzz_capture_reward).
CREATE TRIGGER zzz_capture_a_shiny BEFORE INSERT OR UPDATE ON public.captures
FOR EACH ROW EXECUTE FUNCTION public.capture_shiny_guard();

CREATE OR REPLACE FUNCTION public.xp_on_capture()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE v_xp integer; v_proof uuid;
BEGIN
  IF TG_OP = 'INSERT' THEN NEW.xp_awarded := false; ELSE NEW.xp_awarded := OLD.xp_awarded; END IF;
  IF NEW.status <> 'approved' OR NEW.xp_awarded THEN RETURN NEW; END IF;
  IF coalesce(auth.role(), '') <> 'service_role' AND NOT public.is_staff(auth.uid()) THEN
    SELECT v.id INTO v_proof FROM public.capture_validations v
    WHERE v.id = NEW.economy_validation_id
      AND v.user_id = NEW.user_id
      AND v.source = 'ai'
      AND v.revoked_at IS NULL
      AND v.consumed_at IS NULL
      AND v.expires_at > now()
      AND (v.capture_id IS NULL OR v.capture_id = NEW.id)
      AND lower(btrim(v.animal_name)) = lower(btrim(NEW.animal_name))
      AND lower(btrim(coalesce(v.scientific_name, ''))) = lower(btrim(coalesce(NEW.scientific_name, '')))
    FOR UPDATE;
    IF v_proof IS NULL THEN
      NEW.xp_awarded := false;
      RETURN NEW;
    END IF;
    UPDATE public.capture_validations SET capture_id = NEW.id
    WHERE id = v_proof AND capture_id IS NULL;
  END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended('capture-xp:' || NEW.user_id::text, 0));
  IF EXISTS (
    SELECT 1 FROM public.captures c
    WHERE c.user_id = NEW.user_id AND c.id <> NEW.id AND c.status = 'approved'
      AND lower(btrim(c.animal_name)) = lower(btrim(NEW.animal_name))
  ) THEN
    v_xp := 0;
  ELSE
    v_xp := CASE lower(coalesce(NEW.rarity, 'common'))
      WHEN 'uncommon' THEN 75 WHEN 'rare' THEN 120 WHEN 'very_rare' THEN 160
      WHEN 'ultra_rare' THEN 220 WHEN 'illustration_rare' THEN 300
      WHEN 'special_rare' THEN 400 WHEN 'hyper_rare' THEN 550
      WHEN 'epic' THEN 220 WHEN 'legendary' THEN 400 WHEN 'mythic' THEN 550 ELSE 50 END;
  END IF;
  -- Shiny bonus, granted once with the capture reward.
  IF NEW.is_shiny THEN v_xp := v_xp + 100; END IF;
  NEW.xp_awarded := true;
  IF v_xp > 0 THEN PERFORM public.grant_xp(NEW.user_id, v_xp); END IF;
  RETURN NEW;
END;
$function$;

-- Shiny badges are validated from approved shiny captures.
DO $mig$
DECLARE def text; anchor text := 'WHEN p_badge_id=''photo_of_week'' THEN';
BEGIN
  SELECT pg_get_functiondef(p.oid) INTO def FROM pg_proc p
  WHERE p.pronamespace = 'public'::regnamespace AND p.proname = 'reward_eligibility';
  IF def IS NULL OR position(anchor IN def) = 0 THEN RAISE EXCEPTION 'reward_eligibility anchor not found'; END IF;
  IF position('shiny_%' IN def) = 0 THEN
    def := replace(def, anchor,
      'WHEN p_badge_id LIKE ''shiny_%'' THEN SELECT count(*) INTO progress FROM public.captures WHERE user_id=u AND status=''approved'' AND is_shiny;' || chr(10) || ' ' || anchor);
    EXECUTE def;
  END IF;
END $mig$;