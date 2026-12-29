-- Guide local (Terrain) : « qu'est-ce que je peux voir autour de moi, et quand ? »

CREATE INDEX IF NOT EXISTS atlas_observations_animal_idx ON public.atlas_observations (animal_name);

-- Comparaison de noms sans accents, apostrophes ni traits d'union.
CREATE FUNCTION public.local_guide_fold(p text)
RETURNS text LANGUAGE sql IMMUTABLE PARALLEL SAFE SET search_path = public AS $$
  SELECT btrim(regexp_replace(translate(replace(replace(lower(coalesce(p, '')), 'œ', 'oe'), 'æ', 'ae'),
    'àâäáãåéèêëíìîïóòôöõúùûüçñÿ’''‘-', 'aaaaaaeeeeiiiiooooouuuucny    '), '\s+', ' ', 'g'));
$$;

-- Espèces sauvages observées autour d'un point pendant le mois en cours (toutes années).
CREATE FUNCTION public.local_guide(p_lat double precision, p_lng double precision)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_month integer := extract(month FROM (now() AT TIME ZONE 'Europe/Paris'))::int;
  v_cos double precision;
  v_km double precision;
  v_n integer;
  v_out jsonb;
BEGIN
  IF v_uid IS NULL OR p_lat IS NULL OR p_lng IS NULL OR abs(p_lat) > 85 OR abs(p_lng) > 180 THEN RETURN NULL; END IF;
  v_cos := greatest(cos(radians(p_lat)), 0.1);
  -- Rayon élargi tant que le mois reste trop pauvre pour donner envie de sortir.
  FOREACH v_km IN ARRAY ARRAY[30, 60, 120]::double precision[] LOOP
    SELECT count(DISTINCT o.animal_name) INTO v_n
    FROM public.atlas_observations o
    WHERE o.latitude BETWEEN p_lat - v_km / 111.0 AND p_lat + v_km / 111.0
      AND o.longitude BETWEEN p_lng - v_km / (111.0 * v_cos) AND p_lng + v_km / (111.0 * v_cos)
      AND extract(month FROM o.observed_on) = v_month;
    EXIT WHEN v_n >= 12;
  END LOOP;

  WITH obs AS (
    SELECT o.animal_name, o.observed_on, o.place, o.latitude, o.longitude,
           extract(month FROM o.observed_on)::int AS m
    FROM public.atlas_observations o
    WHERE o.latitude BETWEEN p_lat - v_km / 111.0 AND p_lat + v_km / 111.0
      AND o.longitude BETWEEN p_lng - v_km / (111.0 * v_cos) AND p_lng + v_km / (111.0 * v_cos)
  ), sp AS (
    SELECT o.animal_name,
           (count(*) FILTER (WHERE o.m = v_month))::int AS n,
           max(o.observed_on) AS last_seen
    FROM obs o GROUP BY o.animal_name
  ), ranked AS (
    SELECT sp.animal_name, sp.n, sp.last_seen, a.scientific_name, a.category, a.rarity,
           mine.image_url, (mine.got IS TRUE) AS mine
    FROM sp
    LEFT JOIN LATERAL (
      SELECT a.scientific_name, a.category, a.rarity FROM public.animals a WHERE a.name = sp.animal_name LIMIT 1
    ) a ON true
    LEFT JOIN LATERAL (
      SELECT true AS got, c.image_url FROM public.captures c
      WHERE c.user_id = v_uid AND c.status = 'approved'
        AND lower(btrim(c.animal_name)) = lower(btrim(sp.animal_name))
      ORDER BY c.created_at DESC LIMIT 1
    ) mine ON true
    WHERE sp.n > 0
    ORDER BY sp.n DESC, sp.animal_name
    LIMIT 90
  )
  SELECT jsonb_build_object(
    'radius_km', v_km,
    'month', v_month,
    'place', coalesce(
      (SELECT mode() WITHIN GROUP (ORDER BY o.place) FROM obs o
        WHERE o.place IS NOT NULL
          AND o.latitude BETWEEN p_lat - 0.1 AND p_lat + 0.1
          AND o.longitude BETWEEN p_lng - 0.1 / v_cos AND p_lng + 0.1 / v_cos),
      (SELECT mode() WITHIN GROUP (ORDER BY o.place) FROM obs o WHERE o.place IS NOT NULL)),
    'species_total', (SELECT count(*) FROM sp),
    'species_month', (SELECT count(*) FROM sp WHERE n > 0),
    'mine_month', (SELECT count(*) FROM ranked r WHERE r.mine),
    'species', coalesce((SELECT jsonb_agg(jsonb_build_object(
        'name', r.animal_name, 'scientific_name', r.scientific_name, 'category', r.category,
        'rarity', r.rarity, 'observations', r.n, 'last_seen', r.last_seen,
        'mine', r.mine, 'image_url', r.image_url)
        ORDER BY r.n DESC, r.animal_name) FROM ranked r), '[]'::jsonb)
  ) INTO v_out;
  RETURN v_out;
END;
$$;

-- « Cet animal vit-il ici, et quand le voir ? » pour une fiche du Bestiaire.
CREATE FUNCTION public.local_guide_species(p_name text, p_lat double precision, p_lng double precision)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_km constant double precision := 60;
  v_cos double precision;
  a record;
  v_region integer;
  v_observers integer;
  v_last date;
  v_country text;
  v_countries text[];
  v_known boolean;
  v_scope text := 'region';
  v_months jsonb;
  v_status text;
  v_mine boolean;
  v_image text;
  v_step double precision;
  v_spots jsonb;
  v_spot_count integer;
  v_premium boolean;
BEGIN
  IF v_uid IS NULL OR p_lat IS NULL OR p_lng IS NULL OR abs(p_lat) > 85 OR abs(p_lng) > 180 THEN RETURN NULL; END IF;
  SELECT x.name, x.scientific_name, x.category, x.rarity, x.iucn_status, x.taxon_id INTO a
  FROM public.animals x WHERE x.name = p_name LIMIT 1;
  IF NOT FOUND THEN RETURN NULL; END IF;
  v_cos := greatest(cos(radians(p_lat)), 0.1);

  SELECT count(*), count(DISTINCT o.user_id), max(o.observed_on)
    INTO v_region, v_observers, v_last
  FROM public.atlas_observations o
  WHERE o.animal_name = a.name
    AND o.latitude BETWEEN p_lat - v_km / 111.0 AND p_lat + v_km / 111.0
    AND o.longitude BETWEEN p_lng - v_km / (111.0 * v_cos) AND p_lng + v_km / (111.0 * v_cos);

  SELECT mode() WITHIN GROUP (ORDER BY o.country) INTO v_country
  FROM public.atlas_observations o
  WHERE o.country IS NOT NULL
    AND o.latitude BETWEEN p_lat - v_km / 111.0 AND p_lat + v_km / 111.0
    AND o.longitude BETWEEN p_lng - v_km / (111.0 * v_cos) AND p_lng + v_km / (111.0 * v_cos);

  SELECT p.countries INTO v_countries FROM public.atlas_species_presence p
   WHERE p.scientific_key = lower(btrim(coalesce(a.scientific_name, '')));
  v_known := FOUND;

  v_status := CASE
    WHEN public.atlas_is_domestic(a.scientific_name, a.taxon_id) THEN 'domestic'
    WHEN v_region >= 8 AND v_observers >= 3 THEN 'frequent'
    WHEN v_region >= 1 THEN 'seen'
    WHEN v_known AND v_country IS NOT NULL AND v_country = ANY (v_countries) THEN 'possible'
    WHEN v_known AND v_country IS NOT NULL THEN 'absent'
    ELSE 'unknown' END;

  -- Saisonnalité : la région si elle suffit, sinon le pays, sinon toutes les observations.
  IF v_region < 5 THEN
    IF v_country IS NOT NULL AND (SELECT count(*) FROM public.atlas_observations o WHERE o.animal_name = a.name AND o.country = v_country) >= 5 THEN
      v_scope := 'country';
    ELSE
      v_scope := 'all';
    END IF;
  END IF;
  SELECT jsonb_agg(coalesce(m.n, 0) ORDER BY g.i) INTO v_months
  FROM generate_series(1, 12) g(i)
  LEFT JOIN (
    SELECT extract(month FROM o.observed_on)::int AS i, count(*)::int AS n
    FROM public.atlas_observations o
    WHERE o.animal_name = a.name
      AND CASE v_scope
        WHEN 'region' THEN o.latitude BETWEEN p_lat - v_km / 111.0 AND p_lat + v_km / 111.0
                       AND o.longitude BETWEEN p_lng - v_km / (111.0 * v_cos) AND p_lng + v_km / (111.0 * v_cos)
        WHEN 'country' THEN o.country = v_country
        ELSE true END
    GROUP BY 1
  ) m ON m.i = g.i;

  SELECT true, c.image_url INTO v_mine, v_image FROM public.captures c
  WHERE c.user_id = v_uid AND c.status = 'approved' AND lower(btrim(c.animal_name)) = lower(btrim(a.name))
  ORDER BY c.created_at DESC LIMIT 1;

  -- Coins où l'espèce est vue : zones arrondies, plus larges pour les espèces menacées.
  v_step := CASE WHEN a.iucn_status IN ('VU', 'EN', 'CR') THEN 0.1 ELSE 0.02 END;
  v_premium := public.is_premium(v_uid);
  SELECT count(*), jsonb_agg(jsonb_build_object('lat', s.la, 'lng', s.lo, 'n', s.n) ORDER BY s.n DESC)
    INTO v_spot_count, v_spots
  FROM (
    SELECT round((round(o.latitude / v_step) * v_step)::numeric, 3)::float8 AS la,
           round((round(o.longitude / v_step) * v_step)::numeric, 3)::float8 AS lo,
           count(*)::int AS n
    FROM public.atlas_observations o
    WHERE o.animal_name = a.name
      AND o.latitude BETWEEN p_lat - v_km / 111.0 AND p_lat + v_km / 111.0
      AND o.longitude BETWEEN p_lng - v_km / (111.0 * v_cos) AND p_lng + v_km / (111.0 * v_cos)
    GROUP BY 1, 2
    ORDER BY 3 DESC
    LIMIT 40
  ) s;

  RETURN jsonb_build_object(
    'name', a.name, 'scientific_name', a.scientific_name, 'category', a.category, 'rarity', a.rarity,
    'status', v_status, 'radius_km', v_km,
    'observations', v_region, 'observers', v_observers, 'last_seen', v_last,
    'months', v_months, 'months_scope', v_scope,
    'mine', coalesce(v_mine, false), 'image_url', v_image,
    'spot_count', coalesce(v_spot_count, 0),
    'spot_km', CASE WHEN v_step > 0.05 THEN 6 ELSE 1.5 END,
    'spots_locked', NOT v_premium,
    'spots', CASE WHEN v_premium THEN coalesce(v_spots, '[]'::jsonb) ELSE '[]'::jsonb END);
END;
$$;

-- Recherche d'une fiche par son nom, avec le nombre d'observations locales.
CREATE FUNCTION public.local_guide_search(p_query text, p_lat double precision, p_lng double precision)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_q text := replace(replace(public.local_guide_fold(left(coalesce(p_query, ''), 60)), '%', ''), '_', '');
  v_km constant double precision := 60;
  v_cos double precision;
  v_out jsonb;
BEGIN
  IF auth.uid() IS NULL OR p_lat IS NULL OR p_lng IS NULL OR abs(p_lat) > 85 OR abs(p_lng) > 180 OR length(v_q) < 2 THEN
    RETURN '[]'::jsonb;
  END IF;
  v_cos := greatest(cos(radians(p_lat)), 0.1);
  SELECT coalesce(jsonb_agg(jsonb_build_object(
      'name', r.name, 'scientific_name', r.scientific_name, 'category', r.category,
      'rarity', r.rarity, 'observations', r.local_n) ORDER BY r.rk), '[]'::jsonb) INTO v_out
  FROM (
    SELECT m.*, row_number() OVER (ORDER BY (m.folded = v_q) DESC, (m.folded LIKE v_q || '%') DESC, m.local_n DESC, length(m.name), m.name) AS rk
    FROM (
      SELECT a.name, a.scientific_name, a.category, a.rarity, public.local_guide_fold(a.name) AS folded,
             (SELECT count(*)::int FROM public.atlas_observations o
               WHERE o.animal_name = a.name
                 AND o.latitude BETWEEN p_lat - v_km / 111.0 AND p_lat + v_km / 111.0
                 AND o.longitude BETWEEN p_lng - v_km / (111.0 * v_cos) AND p_lng + v_km / (111.0 * v_cos)) AS local_n
      FROM public.animals a
      WHERE public.local_guide_fold(a.name) LIKE '%' || v_q || '%'
         OR public.local_guide_fold(a.name_en) LIKE '%' || v_q || '%'
         OR public.local_guide_fold(a.scientific_name) LIKE v_q || '%'
    ) m
  ) r
  WHERE r.rk <= 8;
  RETURN v_out;
END;
$$;

REVOKE ALL ON FUNCTION public.local_guide_fold(text), public.local_guide(double precision, double precision), public.local_guide_species(text, double precision, double precision), public.local_guide_search(text, double precision, double precision) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.local_guide_fold(text), public.local_guide(double precision, double precision), public.local_guide_species(text, double precision, double precision), public.local_guide_search(text, double precision, double precision) TO authenticated, service_role;