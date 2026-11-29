CREATE OR REPLACE FUNCTION public.resolve_species_identity(p_name text, p_scientific text)
 RETURNS TABLE(name text, scientific_name text, matched boolean)
 LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE best record; other record; exact_animal record; nn text:=nullif(btrim(public.normalize_animal_label(public.strip_label_parenthetical(p_name))),''); ns text:=nullif(btrim(public.normalize_animal_label(p_scientific)),'');
 tile_key text; own_key text;
BEGIN
 SELECT a.name,a.scientific_name INTO exact_animal FROM public.animals a
 WHERE lower(a.name)=lower(btrim(public.strip_label_parenthetical(p_name))) LIMIT 1;
 IF exact_animal.name IS NULL AND nn IS NOT NULL THEN
  SELECT a.name,a.scientific_name INTO exact_animal FROM public.animals a
  WHERE btrim(public.normalize_animal_label(a.name))=nn LIMIT 1;
 END IF;
 IF exact_animal.name IS NOT NULL THEN
  -- Only two distinct species binomials conflict: subspecies spellings or
  -- synonym trinomials under the same binomial resolve to the named tile.
  IF ns IS NOT NULL AND position(' ' in ns) > 0
     AND nullif(btrim(public.normalize_animal_label(exact_animal.scientific_name)),'') IS NOT NULL
     AND btrim(public.normalize_animal_label(exact_animal.scientific_name))<>ns THEN
   own_key := public.binomial_key(p_scientific);
   tile_key := public.binomial_key(exact_animal.scientific_name);
   IF own_key IS NULL OR tile_key IS NULL OR own_key <> tile_key THEN
    RAISE EXCEPTION 'SPECIES_IDENTITY_CONFLICT: common and scientific names disagree';
   END IF;
  END IF;
  RETURN QUERY SELECT exact_animal.name,exact_animal.scientific_name,true;
  RETURN;
 END IF;
 SELECT c.* INTO best FROM public.catalogue_species_candidates(p_name,p_scientific) c ORDER BY c.priority,c.distance,c.name LIMIT 1;
 IF best.name IS NULL THEN RETURN QUERY SELECT btrim(public.strip_label_parenthetical(p_name)),nullif(btrim(p_scientific),''),false; RETURN; END IF;
 SELECT c.* INTO other FROM public.catalogue_species_candidates(p_name,p_scientific) c WHERE c.name<>best.name ORDER BY c.priority,c.distance,c.name LIMIT 1;
 IF other.name IS NOT NULL AND other.priority=best.priority AND (best.priority<3 OR other.distance<=best.distance) THEN
   RAISE EXCEPTION 'AMBIGUOUS_SPECIES: verify the exact species name';
 END IF;
 RETURN QUERY SELECT best.name,best.scientific_name,true;
END $function$;

CREATE OR REPLACE FUNCTION public.match_animal(p_name text, p_scientific text DEFAULT NULL::text)
 RETURNS TABLE(id uuid, name text, scientific_name text, category text, rarity text)
 LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $function$
  WITH cfg AS (
    SELECT
      btrim(public.normalize_animal_label(p_name)) AS n_name,
      btrim(public.normalize_animal_label(public.canonical_animal_name(p_name))) AS n_mapped,
      btrim(public.normalize_animal_label(p_scientific)) AS n_sci,
      public.binomial_key(p_scientific) AS own_key,
      btrim(public.normalize_animal_label(p_scientific)) = ANY (ARRAY[
        btrim(public.normalize_animal_label('Canis lupus familiaris')),
        btrim(public.normalize_animal_label('Canis familiaris')),
        btrim(public.normalize_animal_label('Felis catus')),
        btrim(public.normalize_animal_label('Felis silvestris catus')),
        btrim(public.normalize_animal_label('Equus caballus')),
        btrim(public.normalize_animal_label('Equus ferus caballus')),
        btrim(public.normalize_animal_label('Bos taurus')),
        btrim(public.normalize_animal_label('Ovis aries')),
        btrim(public.normalize_animal_label('Capra hircus')),
        btrim(public.normalize_animal_label('Sus scrofa domesticus')),
        btrim(public.normalize_animal_label('Gallus gallus domesticus')),
        btrim(public.normalize_animal_label('Oryctolagus cuniculus')),
        btrim(public.normalize_animal_label('Anas platyrhynchos domesticus')),
        btrim(public.normalize_animal_label('Columba livia domestica'))
      ]) AS sci_ambiguous
  )
  SELECT a.id, a.name, a.scientific_name, a.category, a.rarity
  FROM public.animals a, cfg
  WHERE btrim(public.normalize_animal_label(a.name)) = cfg.n_name
     OR (
        -- Former names kept by merges/renames, never across distinct binomials.
        cfg.n_mapped IS DISTINCT FROM cfg.n_name
        AND btrim(public.normalize_animal_label(a.name)) = cfg.n_mapped
        AND (cfg.own_key IS NULL OR public.binomial_key(a.scientific_name) IS NULL OR public.binomial_key(a.scientific_name) = cfg.own_key)
     )
     OR (
        NOT cfg.sci_ambiguous
        AND p_scientific IS NOT NULL
        AND a.scientific_name IS NOT NULL
        AND btrim(public.normalize_animal_label(a.scientific_name)) = cfg.n_sci
     )
  ORDER BY (btrim(public.normalize_animal_label(a.name)) = cfg.n_name) DESC,
           (btrim(public.normalize_animal_label(a.name)) = cfg.n_mapped) DESC,
           a.created_at ASC
  LIMIT 1;
$function$;