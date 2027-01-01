CREATE OR REPLACE FUNCTION public.feed_suggestions(p_limit integer DEFAULT 8, p_offset integer DEFAULT 0)
RETURNS TABLE(id uuid, user_id uuid, image_url text, subject_bbox jsonb, animal_name text, scientific_name text, category text, description text, habitat text, diet text, conservation text, fun_fact text, rarity text, caption text, created_at timestamp with time zone)
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $function$
  WITH me AS (SELECT auth.uid() AS uid),
  likes AS (
    SELECT l.capture_id, count(*) AS n
    FROM public.feed_likes l
    WHERE l.created_at > now() - interval '22 days'
    GROUP BY l.capture_id
  ),
  pool AS (
    SELECT c.id, c.user_id, c.created_at, c.is_shiny, me.uid,
      COALESCE(k.n, 0) AS likes,
      CASE c.rarity WHEN 'uncommon' THEN 1 WHEN 'rare' THEN 2 WHEN 'very_rare' THEN 3 WHEN 'ultra_rare' THEN 4
        WHEN 'illustration_rare' THEN 5 WHEN 'special_rare' THEN 6 WHEN 'hyper_rare' THEN 7 ELSE 0 END AS bonus
    FROM public.captures c
    CROSS JOIN me
    LEFT JOIN likes k ON k.capture_id = c.id
    WHERE me.uid IS NOT NULL
      AND c.status = 'approved' AND c.shared
      AND c.created_at > now() - interval '21 days'
      AND c.user_id <> me.uid
      -- Comptes internes (tests, review des stores) : jamais suggérés.
      AND c.user_id <> ALL (ARRAY['f7910e92-39a6-4703-b31d-bf1e245e2a4e','ac0df155-7422-4073-bfc1-14e2a71960bc','c62717cb-255a-4491-a5a0-132880e703be','2d72654b-0a59-4f18-89d4-8ce2bfc7e129']::uuid[])
      AND c.user_id <> ALL (ARRAY(SELECT p.user_id FROM public.profiles p WHERE p.is_private))
      AND c.user_id <> ALL (ARRAY(SELECT f.following_id FROM public.explorer_follows f WHERE f.follower_id = (SELECT auth.uid())))
  ),
  -- Seuls les explorateurs qui PEUVENT être Premium passent la vérification officielle :
  -- toute nouvelle source d'accès Premium dans has_active_subscription doit être ajoutée ici.
  -- Matérialisé : sinon le filtre is_premium redescend et s'exécute pour chaque capture du bassin.
  candidates AS MATERIALIZED (
    SELECT a.user_id
    FROM (SELECT DISTINCT p.user_id FROM pool p) a
    WHERE EXISTS (SELECT 1 FROM public.subscriptions s WHERE s.user_id = a.user_id)
       OR EXISTS (SELECT 1 FROM public.family_memberships m WHERE m.user_id = a.user_id)
       OR EXISTS (SELECT 1 FROM public.user_roles r WHERE r.user_id = a.user_id)
  ),
  premium AS (
    SELECT k.user_id
    FROM candidates k
    WHERE public.is_premium(k.user_id)
  ),
  scored AS (
    SELECT pool.id, pool.user_id,
      (1 + 2 * pool.likes + pool.bonus)::float8
        * (0.6::float8 + 0.8::float8 * (('x' || substr(md5(pool.id::text || pool.uid::text), 1, 6))::bit(24)::int / 16777215.0::float8))
        / power(extract(epoch FROM now() - pool.created_at)::float8 / 3600 + 12, 1.3::float8)
        -- Compteurs Premium : un coup de pouce modéré, jamais une exclusivité.
        * CASE WHEN pr.user_id IS NOT NULL THEN 1.5::float8 ELSE 1.0::float8 END
        -- Captures shiny : boost fort, elles sont très rares et doivent se voir.
        * CASE WHEN pool.is_shiny THEN 5.0::float8 ELSE 1.0::float8 END AS score
    FROM pool
    LEFT JOIN premium pr ON pr.user_id = pool.user_id
  ),
  ranked AS (
    SELECT scored.id, scored.score,
      row_number() OVER (PARTITION BY scored.user_id ORDER BY scored.score DESC, scored.id) AS rn
    FROM scored
  )
  SELECT c.id, c.user_id, c.image_url, c.subject_bbox, c.animal_name, c.scientific_name, c.category, c.description,
    c.habitat, c.diet, c.conservation, c.fun_fact, c.rarity, c.caption, c.created_at
  FROM ranked r
  JOIN public.captures c ON c.id = r.id
  WHERE r.rn <= 2
  ORDER BY r.score DESC, r.id
  LIMIT LEAST(GREATEST(COALESCE(p_limit, 8), 1), 30)
  OFFSET GREATEST(COALESCE(p_offset, 0), 0);
$function$;

REVOKE ALL ON FUNCTION public.feed_suggestions(integer, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.feed_suggestions(integer, integer) TO authenticated, service_role;

-- Compteurs du fil en une requête (likes, commentaires, « j'aime » du lecteur, shiny).
-- SECURITY INVOKER : mêmes droits de lecture que les requêtes directes qu'elle remplace.
CREATE OR REPLACE FUNCTION public.feed_capture_stats(p_capture_ids uuid[])
RETURNS TABLE(capture_id uuid, likes integer, comments integer, liked boolean, is_shiny boolean)
LANGUAGE sql
STABLE SECURITY INVOKER
SET search_path TO 'public'
AS $function$
  SELECT u.id,
    (SELECT count(*) FROM public.feed_likes l WHERE l.capture_id = u.id)::int,
    (SELECT count(*) FROM public.feed_comments m WHERE m.capture_id = u.id)::int,
    EXISTS (SELECT 1 FROM public.feed_likes l WHERE l.capture_id = u.id AND l.user_id = (SELECT auth.uid())),
    COALESCE((SELECT c.is_shiny FROM public.captures c WHERE c.id = u.id), false)
  FROM (SELECT DISTINCT x AS id FROM unnest(p_capture_ids[1:200]) AS x) u;
$function$;

REVOKE ALL ON FUNCTION public.feed_capture_stats(uuid[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.feed_capture_stats(uuid[]) TO authenticated, service_role;