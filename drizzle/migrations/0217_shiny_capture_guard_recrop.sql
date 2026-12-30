CREATE OR REPLACE FUNCTION public.capture_shiny_guard()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $fn$
DECLARE trusted boolean := auth.uid() IS NULL AND coalesce(auth.role(), '') NOT IN ('authenticated', 'anon');
  k text; d_id uuid;
BEGIN
  IF NOT trusted THEN
    IF TG_OP = 'INSERT' THEN NEW.is_shiny := false; ELSE NEW.is_shiny := OLD.is_shiny; END IF;
  END IF;
  IF NEW.is_shiny THEN RETURN NEW; END IF;
  -- After insertion, only a newly bound proof can still bring the shiny.
  IF TG_OP = 'UPDATE' AND (NEW.economy_validation_id IS NULL OR NEW.economy_validation_id IS NOT DISTINCT FROM OLD.economy_validation_id) THEN RETURN NEW; END IF;
  k := public.shiny_species_key(NEW.animal_name, NEW.scientific_name);
  SELECT d.id INTO d_id
  FROM public.shiny_draws d
  WHERE d.user_id = NEW.user_id AND d.species_key = k AND d.shiny
    AND (d.capture_id IS NULL OR d.capture_id = NEW.id OR NOT EXISTS (SELECT 1 FROM public.captures c WHERE c.id = d.capture_id))
    AND EXISTS (
      SELECT 1 FROM public.capture_validations v
      WHERE v.user_id = NEW.user_id AND v.source = 'ai' AND v.shiny AND v.revoked_at IS NULL
        AND (
          v.id = NEW.economy_validation_id
          -- A re-cropped photo is saved without its proof: accept the recent shiny proof of the same species.
          OR (NEW.economy_validation_id IS NULL AND v.created_at > now() - interval '1 day'
              AND public.shiny_species_key(v.animal_name, v.scientific_name) = k)
        )
    )
  FOR UPDATE OF d;
  IF d_id IS NOT NULL THEN
    NEW.is_shiny := true;
    UPDATE public.shiny_draws SET capture_id = NEW.id WHERE id = d_id;
  END IF;
  RETURN NEW;
END $fn$;