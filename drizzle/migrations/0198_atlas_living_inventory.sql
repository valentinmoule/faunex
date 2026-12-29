-- Atlas vivant : inventaire communautaire des observations sauvages.

CREATE TABLE public.atlas_captive_cells (
  lat_c integer NOT NULL,
  lng_c integer NOT NULL,
  PRIMARY KEY (lat_c, lng_c)
);
COMMENT ON TABLE public.atlas_captive_cells IS 'Mailles de 0,01° couvertes par un zoo ou un aquarium (OpenStreetMap, ODbL).';

CREATE TABLE public.atlas_countries (
  label text PRIMARY KEY,
  code text NOT NULL
);

CREATE TABLE public.atlas_species_presence (
  scientific_key text PRIMARY KEY,
  countries text[] NOT NULL DEFAULT '{}',
  checked_at timestamptz NOT NULL DEFAULT now()
);
COMMENT ON TABLE public.atlas_species_presence IS 'Pays où GBIF recense assez d''observations de terrain de l''espèce.';

CREATE TABLE public.atlas_observations (
  capture_id uuid PRIMARY KEY REFERENCES public.captures(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  animal_name text NOT NULL,
  latitude double precision NOT NULL,
  longitude double precision NOT NULL,
  observed_on date NOT NULL,
  place text,
  country text
);
CREATE INDEX atlas_observations_geo_idx ON public.atlas_observations (latitude, longitude);
CREATE INDEX atlas_observations_place_idx ON public.atlas_observations (country, place, animal_name);
CREATE INDEX atlas_observations_user_idx ON public.atlas_observations (user_id);

GRANT ALL ON public.atlas_captive_cells, public.atlas_countries, public.atlas_species_presence, public.atlas_observations TO service_role;
ALTER TABLE public.atlas_captive_cells ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.atlas_countries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.atlas_species_presence ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.atlas_observations ENABLE ROW LEVEL SECURITY;

-- Forme domestique : jamais comptée dans l'inventaire sauvage.
CREATE FUNCTION public.atlas_is_domestic(p_scientific text, p_taxon uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT lower(btrim(coalesce(p_scientific, ''))) IN (
      'canis lupus familiaris','canis familiaris','felis catus','felis silvestris catus',
      'equus caballus','equus ferus caballus','equus asinus','equus africanus asinus',
      'bos taurus','bos primigenius taurus','ovis aries','capra hircus','capra aegagrus hircus',
      'gallus gallus','carassius auratus','betta splendens','serinus canaria','neocaridina davidi',
      'cavia porcellus','mesocricetus auratus','meleagris gallopavo','coturnix japonica','pavo cristatus',
      'lama glama','vicugna pacos','camelus dromedarius','camelus bactrianus','bubalus bubalis')
    OR lower(coalesce(p_scientific, '')) ~ '\m(domesticus|domestica|domesticum|familiaris)\M'
    OR EXISTS (SELECT 1 FROM public.taxa t WHERE t.id = p_taxon AND t.is_domestic);
$$;

-- 'ok' ou la raison pour laquelle la capture reste hors de l'atlas.
CREATE FUNCTION public.atlas_capture_verdict(c public.captures)
RETURNS text LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_sci text;
  v_country text;
BEGIN
  IF c.status IS DISTINCT FROM 'approved' THEN RETURN 'pending'; END IF;
  IF c.latitude IS NULL OR c.longitude IS NULL THEN RETURN 'no_location'; END IF;
  IF c.observation_context = 'captive' THEN RETURN 'captive'; END IF;
  SELECT a.scientific_name INTO v_sci FROM public.animals a WHERE a.name = c.animal_name LIMIT 1;
  v_sci := lower(btrim(coalesce(nullif(btrim(v_sci), ''), c.scientific_name, '')));
  IF v_sci = '' THEN RETURN 'unknown_species'; END IF;
  IF public.atlas_is_domestic(v_sci, c.taxon_id) THEN RETURN 'domestic'; END IF;
  IF c.observation_context = 'wild' THEN RETURN 'ok'; END IF;
  IF EXISTS (SELECT 1 FROM public.atlas_captive_cells z
             WHERE z.lat_c = round(c.latitude * 100)::int AND z.lng_c = round(c.longitude * 100)::int)
     OR coalesce(c.location, '') ~* '\m(zoo|zoologique|aquarium|ménagerie|menagerie|bioparc|safari|parc animalier|vivarium)\M'
  THEN RETURN 'captive_place'; END IF;
  SELECT k.code INTO v_country FROM public.atlas_countries k
   WHERE k.label = btrim(reverse(split_part(reverse(coalesce(c.location, '')), ',', 1)));
  IF v_country IS NULL THEN RETURN 'unknown_country'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.atlas_species_presence p
                 WHERE p.scientific_key = v_sci AND v_country = ANY (p.countries))
  THEN RETURN 'not_local'; END IF;
  RETURN 'ok';
END;
$$;

CREATE FUNCTION public.atlas_sync_capture(p_id uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  DELETE FROM public.atlas_observations WHERE capture_id = p_id;
  INSERT INTO public.atlas_observations (capture_id, user_id, animal_name, latitude, longitude, observed_on, place, country)
  SELECT c.id, c.user_id, c.animal_name, c.latitude, c.longitude,
         (coalesce(c.taken_at, c.created_at) AT TIME ZONE 'Europe/Paris')::date,
         nullif(btrim(split_part(c.location, ',', 1)), ''),
         (SELECT k.code FROM public.atlas_countries k
           WHERE k.label = btrim(reverse(split_part(reverse(coalesce(c.location, '')), ',', 1))))
  FROM public.captures c
  WHERE c.id = p_id
    -- Comptes internes (tests, review des stores) : hors atlas.
    AND c.user_id <> ALL (ARRAY['f7910e92-39a6-4703-b31d-bf1e245e2a4e','ac0df155-7422-4073-bfc1-14e2a71960bc','c62717cb-255a-4491-a5a0-132880e703be','2d72654b-0a59-4f18-89d4-8ce2bfc7e129']::uuid[])
    AND public.atlas_capture_verdict(c) = 'ok';
END;
$$;

CREATE FUNCTION public.atlas_capture_changed()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  BEGIN
    PERFORM public.atlas_sync_capture(NEW.id);
  EXCEPTION WHEN OTHERS THEN
    -- L'atlas ne doit jamais empêcher l'enregistrement d'une capture.
    RAISE WARNING 'atlas sync failed for %: %', NEW.id, SQLERRM;
  END;
  RETURN NULL;
END;
$$;

CREATE TRIGGER zzzzz_atlas_sync_ins AFTER INSERT ON public.captures
FOR EACH ROW EXECUTE FUNCTION public.atlas_capture_changed();
CREATE TRIGGER zzzzz_atlas_sync_upd AFTER UPDATE ON public.captures
FOR EACH ROW WHEN (
  OLD.status IS DISTINCT FROM NEW.status OR OLD.animal_name IS DISTINCT FROM NEW.animal_name
  OR OLD.scientific_name IS DISTINCT FROM NEW.scientific_name OR OLD.latitude IS DISTINCT FROM NEW.latitude
  OR OLD.longitude IS DISTINCT FROM NEW.longitude OR OLD.location IS DISTINCT FROM NEW.location
  OR OLD.observation_context IS DISTINCT FROM NEW.observation_context OR OLD.taxon_id IS DISTINCT FROM NEW.taxon_id
  OR OLD.taken_at IS DISTINCT FROM NEW.taken_at
) EXECUTE FUNCTION public.atlas_capture_changed();

-- Maille hexagonale (projection Mercator, pointe en haut) : {q, r}.
CREATE FUNCTION public.atlas_hex(p_lat double precision, p_lng double precision, p_size double precision)
RETURNS integer[] LANGUAGE sql IMMUTABLE PARALLEL SAFE SET search_path = public AS $$
  WITH f AS (
    SELECT (sqrt(3::float8) / 3 * p_lng - y / 3) / p_size AS q, (2 * y / 3) / p_size AS r
    FROM (SELECT degrees(ln(tan(pi() / 4 + radians(GREATEST(LEAST(p_lat, 85), -85)) / 2))) AS y) m
  ), c AS (
    SELECT q, r, -q - r AS s, round(q) AS rq, round(r) AS rr, round(-q - r) AS rs FROM f
  )
  SELECT CASE
    WHEN abs(rq - q) > abs(rr - r) AND abs(rq - q) > abs(rs - s) THEN ARRAY[(-rr - rs)::int, rr::int]
    WHEN abs(rr - r) > abs(rs - s) THEN ARRAY[rq::int, (-rq - rs)::int]
    ELSE ARRAY[rq::int, rr::int]
  END
  FROM c;
$$;

-- Tailles autorisées : 0,02° × 2^k (k = 0..8).
CREATE FUNCTION public.atlas_snap_size(p_size double precision)
RETURNS double precision LANGUAGE sql IMMUTABLE SET search_path = public AS $$
  SELECT 0.02::float8 * power(2::float8, LEAST(GREATEST(round(log(2::numeric, (GREATEST(coalesce(p_size, 0.02), 0.02) / 0.02)::numeric)), 0), 8)::float8);
$$;

CREATE FUNCTION public.atlas_cells(p_min_lat double precision, p_min_lng double precision, p_max_lat double precision, p_max_lng double precision, p_size double precision)
RETURNS TABLE(q integer, r integer, species integer, observations integer, mine integer, fresh boolean)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT x.h[1], x.h[2],
         count(DISTINCT x.animal_name)::int,
         count(*)::int,
         (count(DISTINCT x.animal_name) FILTER (WHERE x.user_id = (SELECT auth.uid())))::int,
         max(x.observed_on) >= current_date - 14
  FROM (
    SELECT o.animal_name, o.user_id, o.observed_on,
           public.atlas_hex(o.latitude, o.longitude, public.atlas_snap_size(p_size)) AS h
    FROM public.atlas_observations o
    WHERE (SELECT auth.uid()) IS NOT NULL
      AND o.latitude BETWEEN p_min_lat AND p_max_lat
      AND o.longitude BETWEEN p_min_lng AND p_max_lng
  ) x
  GROUP BY 1, 2
  ORDER BY 4 DESC
  LIMIT 3000;
$$;

CREATE FUNCTION public.atlas_cell_detail(p_q integer, p_r integer, p_size double precision)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_s double precision := public.atlas_snap_size(p_size);
  v_x double precision;
  v_y double precision;
  v_lat1 double precision;
  v_lat2 double precision;
  v_out jsonb;
BEGIN
  IF v_uid IS NULL OR p_q IS NULL OR p_r IS NULL THEN RETURN NULL; END IF;
  v_x := v_s * sqrt(3::float8) * (p_q + p_r / 2.0);
  v_y := v_s * 1.5 * p_r;
  v_lat1 := degrees(2 * atan(exp(radians(v_y - v_s))) - pi() / 2);
  v_lat2 := degrees(2 * atan(exp(radians(v_y + v_s))) - pi() / 2);
  WITH obs AS (
    SELECT o.* FROM public.atlas_observations o
    WHERE o.latitude BETWEEN v_lat1 AND v_lat2
      AND o.longitude BETWEEN v_x - v_s AND v_x + v_s
      AND public.atlas_hex(o.latitude, o.longitude, v_s) = ARRAY[p_q, p_r]
  ), sp AS (
    SELECT o.animal_name, count(*)::int AS n, bool_or(o.user_id = v_uid) AS mine, max(o.observed_on) AS last_seen
    FROM obs o GROUP BY o.animal_name
  ), ranked AS (
    SELECT sp.*, a.scientific_name, a.category, a.rarity
    FROM sp LEFT JOIN LATERAL (
      SELECT a.scientific_name, a.category, a.rarity FROM public.animals a WHERE a.name = sp.animal_name LIMIT 1
    ) a ON true
    ORDER BY sp.n DESC, sp.animal_name
    LIMIT 300
  )
  SELECT jsonb_build_object(
    'observations', (SELECT count(*) FROM obs),
    'explorers', (SELECT count(DISTINCT user_id) FROM obs),
    'species_total', (SELECT count(*) FROM sp),
    'mine', (SELECT count(*) FROM sp WHERE mine),
    'place', (SELECT mode() WITHIN GROUP (ORDER BY place) FROM obs WHERE place IS NOT NULL),
    'months', (SELECT jsonb_agg(coalesce(m.n, 0) ORDER BY g.i)
               FROM generate_series(1, 12) g(i)
               LEFT JOIN (SELECT extract(month FROM observed_on)::int AS i, count(*)::int AS n FROM obs GROUP BY 1) m ON m.i = g.i),
    'species', coalesce((SELECT jsonb_agg(jsonb_build_object(
        'name', r.animal_name, 'scientific_name', r.scientific_name, 'category', r.category,
        'rarity', r.rarity, 'observations', r.n, 'mine', r.mine, 'last_seen', r.last_seen)
        ORDER BY r.n DESC, r.animal_name) FROM ranked r), '[]'::jsonb)
  ) INTO v_out;
  RETURN v_out;
END;
$$;

-- Ce qu'une capture apporte à l'inventaire de sa commune (propriétaire uniquement).
CREATE FUNCTION public.atlas_capture_impact(p_capture_id uuid)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_uid uuid := auth.uid();
  c public.captures;
  o public.atlas_observations;
  v_reason text;
  v_before integer;
  v_month integer;
  v_observers integer;
BEGIN
  IF v_uid IS NULL THEN RETURN NULL; END IF;
  SELECT * INTO c FROM public.captures WHERE id = p_capture_id AND user_id = v_uid;
  IF NOT FOUND THEN RETURN NULL; END IF;
  SELECT * INTO o FROM public.atlas_observations WHERE capture_id = p_capture_id;
  IF NOT FOUND THEN
    v_reason := public.atlas_capture_verdict(c);
    RETURN jsonb_build_object('eligible', false, 'reason', CASE WHEN v_reason = 'ok' THEN 'pending' ELSE v_reason END);
  END IF;
  SELECT count(*), count(*) FILTER (WHERE date_trunc('month', x.observed_on) = date_trunc('month', o.observed_on)),
         count(DISTINCT x.user_id)
    INTO v_before, v_month, v_observers
  FROM public.atlas_observations x
  WHERE x.country IS NOT DISTINCT FROM o.country AND x.place IS NOT DISTINCT FROM o.place
    AND x.animal_name = o.animal_name AND x.capture_id <> o.capture_id;
  RETURN jsonb_build_object('eligible', true, 'place', o.place,
    'first_ever', v_before = 0, 'first_this_month', v_month = 0, 'other_observers', v_observers);
END;
$$;

REVOKE ALL ON FUNCTION public.atlas_is_domestic(text, uuid), public.atlas_capture_verdict(public.captures), public.atlas_sync_capture(uuid), public.atlas_capture_changed() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.atlas_cells(double precision, double precision, double precision, double precision, double precision), public.atlas_cell_detail(integer, integer, double precision), public.atlas_capture_impact(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.atlas_cells(double precision, double precision, double precision, double precision, double precision), public.atlas_cell_detail(integer, integer, double precision), public.atlas_capture_impact(uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.atlas_is_domestic(text, uuid), public.atlas_capture_verdict(public.captures), public.atlas_sync_capture(uuid), public.atlas_capture_changed() TO service_role;
