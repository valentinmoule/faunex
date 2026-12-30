-- Performance only: no behaviour change.
-- 1) Weekly rankings read the week's captures through the created_at index
--    instead of scanning every capture (the "all_time OR range" form hid the range).
-- 2) Missing indexes on hot lookups (own captures, notifications, catalogue paging, foreign keys).
-- 3) Access rules evaluate the caller's identity once per query instead of once per row.
SET LOCAL search_path = public, extensions;

CREATE OR REPLACE FUNCTION public.my_category_rank(p_category text, p_scope text DEFAULT 'global'::text, p_period text DEFAULT 'week'::text)
 RETURNS TABLE(rank bigint, captures bigint, total_players bigint)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  WITH me AS (
    SELECT coalesce(p_scope, 'global') = 'follows' AS follows_only,
           coalesce(p_period, 'week') = 'all' AS all_time,
           public.is_staff(auth.uid()) AS staff
  ), bounds AS (
    SELECT ((now() AT TIME ZONE 'Europe/Paris')::date
            - (extract(dow FROM (now() AT TIME ZONE 'Europe/Paris')::date))::int)::timestamp AT TIME ZONE 'Europe/Paris' AS week_start
  ), allowed AS (
    SELECT auth.uid() AS uid
    UNION
    SELECT f.following_id FROM public.explorer_follows f
    WHERE f.follower_id = auth.uid() AND f.status = 'accepted'
  ), hidden AS (
    SELECT p.user_id FROM public.profiles p, me m
    WHERE p.is_private = true AND NOT m.staff
      AND p.user_id NOT IN (SELECT uid FROM allowed WHERE uid IS NOT NULL)
  ), premium AS (
    SELECT public.is_premium(auth.uid()) AS ok
  ), base AS (
    SELECT c.user_id, count(*) AS cnt
    FROM public.captures c, bounds b, me m
    WHERE c.status = 'approved'
      AND NOT EXISTS (
        SELECT 1 FROM public.captures earlier
        WHERE earlier.user_id = c.user_id AND earlier.status = 'approved'
          AND lower(btrim(earlier.animal_name)) = lower(btrim(c.animal_name))
          AND (earlier.created_at, earlier.id) < (c.created_at, c.id)
      )
      AND c.created_at >= CASE WHEN m.all_time THEN '-infinity'::timestamptz ELSE b.week_start END
      AND c.created_at < CASE WHEN m.all_time THEN 'infinity'::timestamptz ELSE b.week_start + interval '7 days' END
      AND (
        p_category IS NULL OR p_category IN ('all', '*')
        OR lower(btrim(regexp_replace(coalesce(c.category, ''), '\s*\(monde\)$', '', 'i'))) = lower(btrim(p_category))
      )
      AND c.user_id <> ALL (ARRAY['f7910e92-39a6-4703-b31d-bf1e245e2a4e','ac0df155-7422-4073-bfc1-14e2a71960bc','c62717cb-255a-4491-a5a0-132880e703be']::uuid[])
      AND c.user_id NOT IN (SELECT h.user_id FROM hidden h)
      AND (NOT m.follows_only OR ((SELECT ok FROM premium) AND c.user_id IN (SELECT uid FROM allowed)))
    GROUP BY c.user_id
  ), ranked AS (
    SELECT b.user_id, b.cnt, rank() OVER (ORDER BY b.cnt DESC) AS rnk FROM base b
  )
  SELECT r.rnk, r.cnt, (SELECT count(*) FROM ranked)
  FROM ranked r WHERE r.user_id = auth.uid();
$function$;

CREATE OR REPLACE FUNCTION public.category_leaderboard(p_category text, p_limit integer DEFAULT 20, p_scope text DEFAULT 'global'::text, p_period text DEFAULT 'week'::text)
 RETURNS TABLE(rank bigint, user_id uuid, display_name text, username text, avatar_url text, captures bigint, is_me boolean)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  WITH me AS (
    SELECT coalesce(p_scope, 'global') = 'follows' AS follows_only,
           coalesce(p_period, 'week') = 'all' AS all_time,
           public.is_staff(auth.uid()) AS staff
  ), bounds AS (
    SELECT ((now() AT TIME ZONE 'Europe/Paris')::date
            - (extract(dow FROM (now() AT TIME ZONE 'Europe/Paris')::date))::int)::timestamp AT TIME ZONE 'Europe/Paris' AS week_start
  ), allowed AS (
    SELECT auth.uid() AS uid
    UNION
    SELECT f.following_id FROM public.explorer_follows f
    WHERE f.follower_id = auth.uid() AND f.status = 'accepted'
  ), hidden AS (
    SELECT p.user_id FROM public.profiles p, me m
    WHERE p.is_private = true AND NOT m.staff
      AND p.user_id NOT IN (SELECT uid FROM allowed WHERE uid IS NOT NULL)
  ), premium AS (
    SELECT public.is_premium(auth.uid()) AS ok
  ), base AS (
    SELECT c.user_id, count(*) AS cnt
    FROM public.captures c, bounds b, me m
    WHERE c.status = 'approved'
      AND NOT EXISTS (
        SELECT 1 FROM public.captures earlier
        WHERE earlier.user_id = c.user_id AND earlier.status = 'approved'
          AND lower(btrim(earlier.animal_name)) = lower(btrim(c.animal_name))
          AND (earlier.created_at, earlier.id) < (c.created_at, c.id)
      )
      AND c.created_at >= CASE WHEN m.all_time THEN '-infinity'::timestamptz ELSE b.week_start END
      AND c.created_at < CASE WHEN m.all_time THEN 'infinity'::timestamptz ELSE b.week_start + interval '7 days' END
      AND (
        p_category IS NULL OR p_category IN ('all', '*')
        OR lower(btrim(regexp_replace(coalesce(c.category, ''), '\s*\(monde\)$', '', 'i'))) = lower(btrim(p_category))
      )
      AND c.user_id <> ALL (ARRAY['f7910e92-39a6-4703-b31d-bf1e245e2a4e','ac0df155-7422-4073-bfc1-14e2a71960bc','c62717cb-255a-4491-a5a0-132880e703be']::uuid[])
      AND c.user_id NOT IN (SELECT h.user_id FROM hidden h)
      AND (NOT m.follows_only OR ((SELECT ok FROM premium) AND c.user_id IN (SELECT uid FROM allowed)))
    GROUP BY c.user_id
  ), ranked AS (
    SELECT b.user_id, b.cnt, rank() OVER (ORDER BY b.cnt DESC) AS rnk FROM base b
  )
  SELECT r.rnk, r.user_id, p.display_name, p.username, p.avatar_url, r.cnt, r.user_id = auth.uid()
  FROM ranked r
  JOIN public.profiles p ON p.user_id = r.user_id
  ORDER BY r.rnk, coalesce(p.display_name, p.username, '')
  LIMIT greatest(coalesce(p_limit, 20), 1);
$function$;

CREATE OR REPLACE FUNCTION public.my_category_rank_with_movement(p_category text, p_scope text DEFAULT 'global'::text, p_period text DEFAULT 'week'::text)
 RETURNS TABLE(rank bigint, captures bigint, total_players bigint, rank_change bigint)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  with me as (
    select coalesce(p_scope, 'global') = 'follows' as follows_only,
           coalesce(p_period, 'week') = 'all' as all_time
  ), bounds as (
    select ((now() at time zone 'Europe/Paris')::date
            - (extract(dow from (now() at time zone 'Europe/Paris')::date))::int)::timestamp at time zone 'Europe/Paris' as week_start,
           now() - interval '24 hours' as previous_cutoff
  ), allowed as (
    select auth.uid() as uid
    union
    select f.following_id from public.explorer_follows f
    where f.follower_id = auth.uid() and f.status = 'accepted'
  ), premium as (
    select public.is_premium(auth.uid()) as ok
  ), eligible as (
    select c.user_id, c.created_at
    from public.captures c, bounds b, me m
    where c.status = 'approved'
      AND NOT EXISTS (
        SELECT 1 FROM public.captures earlier
        WHERE earlier.user_id = c.user_id AND earlier.status = 'approved'
          AND lower(btrim(earlier.animal_name)) = lower(btrim(c.animal_name))
          AND (earlier.created_at, earlier.id) < (c.created_at, c.id)
      )
      AND c.created_at >= CASE WHEN m.all_time THEN '-infinity'::timestamptz ELSE b.week_start END
      AND c.created_at < CASE WHEN m.all_time THEN 'infinity'::timestamptz ELSE b.week_start + interval '7 days' END
      and (
        p_category is null or p_category in ('all', '*')
        or lower(btrim(regexp_replace(coalesce(c.category, ''), '\s*\(monde\)$', '', 'i'))) = lower(btrim(p_category))
      )
      and c.user_id <> all (array['f7910e92-39a6-4703-b31d-bf1e245e2a4e','ac0df155-7422-4073-bfc1-14e2a71960bc','c62717cb-255a-4491-a5a0-132880e703be']::uuid[])
      and (not m.follows_only or ((select ok from premium) and c.user_id in (select uid from allowed)))
  ), current_base as (
    select e.user_id, count(*) as cnt from eligible e group by e.user_id
  ), previous_base as (
    select e.user_id, count(*) as cnt from eligible e, bounds b
    where e.created_at < b.previous_cutoff group by e.user_id
  ), current_ranked as (
    select b.user_id, b.cnt, rank() over (order by b.cnt desc) as rnk from current_base b
  ), previous_ranked as (
    select b.user_id, rank() over (order by b.cnt desc) as rnk from previous_base b
  )
  select current.rnk, current.cnt, (select count(*) from current_ranked),
         case when previous.rnk is null then null else previous.rnk - current.rnk end
  from current_ranked current
  left join previous_ranked previous on previous.user_id = current.user_id
  where current.user_id = auth.uid();
$function$;

CREATE OR REPLACE FUNCTION public.category_leaderboard_with_movement(p_category text, p_limit integer DEFAULT 20, p_scope text DEFAULT 'global'::text, p_period text DEFAULT 'week'::text)
 RETURNS TABLE(rank bigint, user_id uuid, display_name text, username text, avatar_url text, captures bigint, is_me boolean, rank_change bigint)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  with me as (
    select coalesce(p_scope, 'global') = 'follows' as follows_only,
           coalesce(p_period, 'week') = 'all' as all_time,
           public.is_staff(auth.uid()) as staff
  ), bounds as (
    select ((now() at time zone 'Europe/Paris')::date
            - (extract(dow from (now() at time zone 'Europe/Paris')::date))::int)::timestamp at time zone 'Europe/Paris' as week_start,
           now() - interval '24 hours' as previous_cutoff
  ), allowed as (
    select auth.uid() as uid
    union
    select f.following_id from public.explorer_follows f
    where f.follower_id = auth.uid() and f.status = 'accepted'
  ), hidden as (
    -- Profils privés que l'appelant n'a pas le droit de voir (ni lui-même, ni abonné accepté, ni staff).
    select p.user_id from public.profiles p, me m
    where p.is_private = true and not m.staff
      and p.user_id not in (select uid from allowed where uid is not null)
  ), premium as (
    select public.is_premium(auth.uid()) as ok
  ), eligible as (
    select c.user_id, c.created_at
    from public.captures c, bounds b, me m
    where c.status = 'approved'
      AND NOT EXISTS (
        SELECT 1 FROM public.captures earlier
        WHERE earlier.user_id = c.user_id AND earlier.status = 'approved'
          AND lower(btrim(earlier.animal_name)) = lower(btrim(c.animal_name))
          AND (earlier.created_at, earlier.id) < (c.created_at, c.id)
      )
      AND c.created_at >= CASE WHEN m.all_time THEN '-infinity'::timestamptz ELSE b.week_start END
      AND c.created_at < CASE WHEN m.all_time THEN 'infinity'::timestamptz ELSE b.week_start + interval '7 days' END
      and (
        p_category is null or p_category in ('all', '*')
        or lower(btrim(regexp_replace(coalesce(c.category, ''), '\s*\(monde\)$', '', 'i'))) = lower(btrim(p_category))
      )
      and c.user_id <> all (array['f7910e92-39a6-4703-b31d-bf1e245e2a4e','ac0df155-7422-4073-bfc1-14e2a71960bc','c62717cb-255a-4491-a5a0-132880e703be']::uuid[])
      and c.user_id not in (select h.user_id from hidden h)
      and (not m.follows_only or ((select ok from premium) and c.user_id in (select uid from allowed)))
  ), current_base as (
    select e.user_id, count(*) as cnt from eligible e group by e.user_id
  ), previous_base as (
    select e.user_id, count(*) as cnt from eligible e, bounds b
    where e.created_at < b.previous_cutoff group by e.user_id
  ), current_ranked as (
    select b.user_id, b.cnt, rank() over (order by b.cnt desc) as rnk from current_base b
  ), previous_ranked as (
    select b.user_id, rank() over (order by b.cnt desc) as rnk from previous_base b
  )
  select current.rnk, current.user_id, p.display_name, p.username, p.avatar_url,
         current.cnt, current.user_id = auth.uid(),
         case when previous.rnk is null then null else previous.rnk - current.rnk end
  from current_ranked current
  join public.profiles p on p.user_id = current.user_id
  left join previous_ranked previous on previous.user_id = current.user_id
  order by current.rnk, coalesce(p.display_name, p.username, '')
  limit greatest(coalesce(p_limit, 20), 1);
$function$;

CREATE INDEX IF NOT EXISTS captures_user_created_idx ON public.captures (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS captures_approved_animal_name_idx ON public.captures (animal_name, created_at DESC) WHERE status = 'approved';
DROP INDEX IF EXISTS public.idx_captures_taxon_id; -- exact duplicate of captures_taxon_idx
CREATE INDEX IF NOT EXISTS notifications_user_created_idx ON public.notifications (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS notifications_user_unread_idx ON public.notifications (user_id) WHERE read = false;
CREATE INDEX IF NOT EXISTS notifications_capture_id_idx ON public.notifications (capture_id) WHERE capture_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS animals_catalogue_order_idx ON public.animals (name, scientific_name, id) INCLUDE (rarity, category, species_number);
CREATE INDEX IF NOT EXISTS animal_departments_taxon_id_idx ON public.animal_departments (taxon_id);
CREATE INDEX IF NOT EXISTS capture_favorites_capture_id_idx ON public.capture_favorites (capture_id);
CREATE INDEX IF NOT EXISTS daily_quests_template_id_idx ON public.daily_quests (template_id);
CREATE INDEX IF NOT EXISTS explorer_friends_addressee_id_idx ON public.explorer_friends (addressee_id);
CREATE INDEX IF NOT EXISTS family_memberships_family_id_idx ON public.family_memberships (family_id);
CREATE INDEX IF NOT EXISTS league_groups_tier_idx ON public.league_groups (tier);
CREATE INDEX IF NOT EXISTS learning_attempts_path_id_idx ON public.learning_attempts (path_id);
CREATE INDEX IF NOT EXISTS learning_completions_path_id_idx ON public.learning_completions (path_id);
CREATE INDEX IF NOT EXISTS taxa_merged_into_idx ON public.taxa (merged_into);
CREATE INDEX IF NOT EXISTS taxa_progress_taxon_id_idx ON public.taxa (progress_taxon_id);
CREATE INDEX IF NOT EXISTS user_collection_covers_capture_id_idx ON public.user_collection_covers (capture_id);
CREATE INDEX IF NOT EXISTS weekly_quest_draw_template_id_idx ON public.weekly_quest_draw (template_id);

ALTER POLICY "Own advent rewards" ON public.advent_completion_rewards
  USING ((user_id = (SELECT auth.uid())));

ALTER POLICY "advent_owner_reads" ON public.advent_submissions
  USING (((user_id = (SELECT auth.uid())) OR (SELECT public.has_role(auth.uid(), 'admin'::app_role))));

ALTER POLICY "own ai analysis attempts" ON public.ai_analysis_attempts
  USING ((user_id = (SELECT auth.uid())));

ALTER POLICY "Admins can read merge map" ON public.animal_merge_map
  USING ((SELECT public.is_staff(auth.uid())));

ALTER POLICY "Admins can view background jobs" ON public.background_jobs
  USING ((SELECT public.is_staff(auth.uid())));

ALTER POLICY "Admins read feedback" ON public.cancellation_feedback
  USING ((SELECT public.has_role(auth.uid(), 'admin'::app_role)));

ALTER POLICY "Users insert own feedback" ON public.cancellation_feedback
  WITH CHECK ((((SELECT auth.uid()) = user_id) AND (char_length(reason) <= 40) AND ((comment IS NULL) OR (char_length(comment) <= 1000))));

ALTER POLICY "Users can record their own attempts" ON public.capture_attempts
  WITH CHECK ((user_id = (SELECT auth.uid())));

ALTER POLICY "Users can view their own attempts" ON public.capture_attempts
  USING ((user_id = (SELECT auth.uid())));

ALTER POLICY "Add own capture favorites" ON public.capture_favorites
  WITH CHECK ((((SELECT auth.uid()) = user_id) AND (EXISTS ( SELECT 1
   FROM captures c
  WHERE ((c.id = capture_favorites.capture_id) AND (c.user_id = (SELECT auth.uid())))))));

ALTER POLICY "Own favorites delete" ON public.capture_favorites
  USING (((SELECT auth.uid()) = user_id));

ALTER POLICY "Own favorites read" ON public.capture_favorites
  USING (((SELECT auth.uid()) = user_id));

ALTER POLICY "Accepted followers can view private approved captures" ON public.captures
  USING (((status = 'approved'::text) AND (shared = true) AND (EXISTS ( SELECT 1
   FROM explorer_follows f
  WHERE ((f.follower_id = (SELECT auth.uid())) AND (f.following_id = captures.user_id) AND (f.status = 'accepted'::text))))));

ALTER POLICY "Admins can delete captures" ON public.captures
  USING ((SELECT public.is_staff(auth.uid())));

ALTER POLICY "Admins can moderate captures" ON public.captures
  USING ((SELECT public.is_staff(auth.uid())))
  WITH CHECK ((SELECT public.is_staff(auth.uid())));

ALTER POLICY "Admins can view all captures" ON public.captures
  USING ((SELECT public.is_staff(auth.uid())));

ALTER POLICY "Authenticated can view approved non-private captures" ON public.captures
  USING ((((SELECT auth.uid()) = user_id) OR ((status = 'approved'::text) AND (shared = true) AND (NOT is_profile_private(user_id)))));

ALTER POLICY "Users can delete own captures" ON public.captures
  USING (((SELECT auth.uid()) = user_id));

ALTER POLICY "Users can insert own captures" ON public.captures
  WITH CHECK (((SELECT auth.uid()) = user_id));

ALTER POLICY "Users can update own captures" ON public.captures
  USING (((SELECT auth.uid()) = user_id))
  WITH CHECK ((((SELECT auth.uid()) = user_id) AND capture_owner_fields_unchanged(id, user_id, status, rarity)));

ALTER POLICY "Admins read crashes" ON public.client_errors
  USING ((SELECT public.has_role(auth.uid(), 'admin'::app_role)));

ALTER POLICY "Anyone can report own crash" ON public.client_errors
  WITH CHECK (((user_id IS NULL) OR (user_id = (SELECT auth.uid()))));

ALTER POLICY "Admins manage collection rules" ON public.collection_rules
  USING ((SELECT public.has_role(auth.uid(), 'admin'::app_role)))
  WITH CHECK ((SELECT public.has_role(auth.uid(), 'admin'::app_role)));

ALTER POLICY "Admins manage collection members" ON public.collection_taxa
  USING ((SELECT public.has_role(auth.uid(), 'admin'::app_role)))
  WITH CHECK ((SELECT public.has_role(auth.uid(), 'admin'::app_role)));

ALTER POLICY "Admins manage collections" ON public.collections
  USING ((SELECT public.has_role(auth.uid(), 'admin'::app_role)))
  WITH CHECK ((SELECT public.has_role(auth.uid(), 'admin'::app_role)));

ALTER POLICY "Service role can delete quests" ON public.daily_quests
  USING (((SELECT auth.role()) = 'service_role'::text));

ALTER POLICY "Service role can insert quests" ON public.daily_quests
  WITH CHECK (((SELECT auth.role()) = 'service_role'::text));

ALTER POLICY "Users can view own quests" ON public.daily_quests
  USING (((SELECT auth.uid()) = user_id));

ALTER POLICY "Service role can insert send log" ON public.email_send_log
  WITH CHECK (((SELECT auth.role()) = 'service_role'::text));

ALTER POLICY "Service role can read send log" ON public.email_send_log
  USING (((SELECT auth.role()) = 'service_role'::text));

ALTER POLICY "Service role can update send log" ON public.email_send_log
  USING (((SELECT auth.role()) = 'service_role'::text))
  WITH CHECK (((SELECT auth.role()) = 'service_role'::text));

ALTER POLICY "Service role can manage send state" ON public.email_send_state
  USING (((SELECT auth.role()) = 'service_role'::text))
  WITH CHECK (((SELECT auth.role()) = 'service_role'::text));

ALTER POLICY "Service role can insert tokens" ON public.email_unsubscribe_tokens
  WITH CHECK (((SELECT auth.role()) = 'service_role'::text));

ALTER POLICY "Service role can mark tokens as used" ON public.email_unsubscribe_tokens
  USING (((SELECT auth.role()) = 'service_role'::text))
  WITH CHECK (((SELECT auth.role()) = 'service_role'::text));

ALTER POLICY "Service role can read tokens" ON public.email_unsubscribe_tokens
  USING (((SELECT auth.role()) = 'service_role'::text));

ALTER POLICY "Authenticated can view follows" ON public.explorer_follows
  USING (((status = 'accepted'::text) OR (follower_id = (SELECT auth.uid())) OR (following_id = (SELECT auth.uid()))));

ALTER POLICY "Target can update follow status" ON public.explorer_follows
  USING ((following_id = (SELECT auth.uid())))
  WITH CHECK (((following_id = (SELECT auth.uid())) AND (status = ANY (ARRAY['pending'::text, 'accepted'::text, 'declined'::text]))));

ALTER POLICY "Users can delete own follows" ON public.explorer_follows
  USING (((SELECT auth.uid()) = follower_id));

ALTER POLICY "Users can insert own follows" ON public.explorer_follows
  WITH CHECK ((((SELECT auth.uid()) = follower_id) AND ((status = 'pending'::text) OR ((status = 'accepted'::text) AND (NOT is_profile_private(following_id))))));

ALTER POLICY "Users can remove their followers" ON public.explorer_follows
  USING (((SELECT auth.uid()) = following_id));

ALTER POLICY "Addressees can update friend requests" ON public.explorer_friends
  USING (((SELECT auth.uid()) = addressee_id));

ALTER POLICY "Users can delete own friend relations" ON public.explorer_friends
  USING ((((SELECT auth.uid()) = requester_id) OR ((SELECT auth.uid()) = addressee_id)));

ALTER POLICY "Users can send friend requests" ON public.explorer_friends
  WITH CHECK ((((SELECT auth.uid()) = requester_id) AND (requester_id <> addressee_id)));

ALTER POLICY "Users can view own friend relations" ON public.explorer_friends
  USING ((((SELECT auth.uid()) = requester_id) OR ((SELECT auth.uid()) = addressee_id)));

ALTER POLICY "family_invites_owner_read" ON public.family_invitations
  USING ((EXISTS ( SELECT 1
   FROM families f
  WHERE ((f.id = family_invitations.family_id) AND (f.owner_id = (SELECT auth.uid()))))));

ALTER POLICY "Users can delete own comments" ON public.feed_comments
  USING (((SELECT auth.uid()) = user_id));

ALTER POLICY "Users can insert own comments" ON public.feed_comments
  WITH CHECK ((((SELECT auth.uid()) = user_id) AND (EXISTS ( SELECT 1
   FROM captures c
  WHERE (c.id = feed_comments.capture_id)))));

ALTER POLICY "Users can delete own likes" ON public.feed_likes
  USING (((SELECT auth.uid()) = user_id));

ALTER POLICY "Users can insert own likes" ON public.feed_likes
  WITH CHECK ((((SELECT auth.uid()) = user_id) AND (EXISTS ( SELECT 1
   FROM captures c
  WHERE (c.id = feed_likes.capture_id)))));

ALTER POLICY "Users can view own inactivity log" ON public.inactivity_notifications_log
  USING (((SELECT auth.uid()) = user_id));

ALTER POLICY "Groups readable by their members" ON public.league_groups
  USING ((EXISTS ( SELECT 1
   FROM league_members m
  WHERE ((m.group_id = league_groups.id) AND (m.user_id = (SELECT auth.uid()))))));

ALTER POLICY "Members read own membership" ON public.league_members
  USING ((user_id = (SELECT auth.uid())));

ALTER POLICY "Results read own" ON public.league_results
  USING ((user_id = (SELECT auth.uid())));

ALTER POLICY "learning_completion_owner" ON public.learning_completions
  USING ((user_id = (SELECT auth.uid())));

ALTER POLICY "learning_admin" ON public.learning_paths
  USING ((SELECT public.has_role(auth.uid(), 'admin'::app_role)))
  WITH CHECK ((SELECT public.has_role(auth.uid(), 'admin'::app_role)));

ALTER POLICY "Admins can read all login events" ON public.login_events
  USING ((SELECT public.has_role(auth.uid(), 'admin'::app_role)));

ALTER POLICY "Users can insert their own login events" ON public.login_events
  WITH CHECK (((SELECT auth.uid()) = user_id));

ALTER POLICY "Users can read their own login events" ON public.login_events
  USING (((SELECT auth.uid()) = user_id));

ALTER POLICY "Admins read all dataset events" ON public.ml_dataset_events
  USING ((SELECT public.has_role(auth.uid(), 'admin'::app_role)));

ALTER POLICY "Users insert their own dataset events" ON public.ml_dataset_events
  WITH CHECK ((((SELECT auth.uid()) = user_id) AND (is_ground_truth = false) AND (forced_name = false) AND (moderator_id IS NULL) AND (decision_reason IS NULL) AND (source = 'client'::text) AND (event_type = ANY (ARRAY['ai_prediction'::text, 'user_accepted'::text, 'user_correction'::text, 'user_dispute'::text])) AND ((capture_id IS NULL) OR (EXISTS ( SELECT 1
   FROM captures c
  WHERE ((c.id = ml_dataset_events.capture_id) AND (c.user_id = (SELECT auth.uid()))))))));

ALTER POLICY "Users read their own dataset events" ON public.ml_dataset_events
  USING (((SELECT auth.uid()) = user_id));

ALTER POLICY "Admins read moderator actions" ON public.moderator_actions
  USING ((SELECT public.has_role(auth.uid(), 'admin'::app_role)));

ALTER POLICY "own nearby attempts insert" ON public.nearby_search_attempts
  WITH CHECK ((user_id = (SELECT auth.uid())));

ALTER POLICY "own nearby attempts select" ON public.nearby_search_attempts
  USING ((user_id = (SELECT auth.uid())));

ALTER POLICY "Admins can send notifications" ON public.notifications
  WITH CHECK ((SELECT public.is_staff(auth.uid())));

ALTER POLICY "Users can update own notifications" ON public.notifications
  USING (((SELECT auth.uid()) = user_id));

ALTER POLICY "Users can view own notifications" ON public.notifications
  USING (((SELECT auth.uid()) = user_id));

ALTER POLICY "Users can view own paddle customer" ON public.paddle_customers
  USING (((SELECT auth.uid()) = user_id));

ALTER POLICY "Own contest entries readable" ON public.photo_contest_entries
  USING ((user_id = (SELECT auth.uid())));

ALTER POLICY "Winners are public" ON public.photo_contest_winners
  USING (((user_id <> 'ac0df155-7422-4073-bfc1-14e2a71960bc'::uuid) OR (user_id = (SELECT auth.uid()))));

ALTER POLICY "Users delete their own showcase pins" ON public.pinned_profile_collections
  USING ((user_id = (SELECT auth.uid())));

ALTER POLICY "Users insert their own showcase pins" ON public.pinned_profile_collections
  WITH CHECK ((user_id = (SELECT auth.uid())));

ALTER POLICY "Users update their own showcase pins" ON public.pinned_profile_collections
  USING ((user_id = (SELECT auth.uid())))
  WITH CHECK ((user_id = (SELECT auth.uid())));

ALTER POLICY "Capture order visible to those who can see the profile captures" ON public.profile_capture_order
  USING (((user_id = (SELECT auth.uid())) OR (SELECT public.is_staff(auth.uid())) OR (NOT is_profile_private(user_id)) OR (EXISTS ( SELECT 1
   FROM explorer_follows f
  WHERE ((f.follower_id = (SELECT auth.uid())) AND (f.following_id = profile_capture_order.user_id) AND (f.status = 'accepted'::text))))));

ALTER POLICY "Users manage their own capture order" ON public.profile_capture_order
  USING ((user_id = (SELECT auth.uid())))
  WITH CHECK ((user_id = (SELECT auth.uid())));

ALTER POLICY "Users can delete own profile" ON public.profiles
  USING ((user_id = (SELECT auth.uid())));

ALTER POLICY "Users can insert their own profile" ON public.profiles
  WITH CHECK (((SELECT auth.uid()) = user_id));

ALTER POLICY "Users can update their own profile" ON public.profiles
  USING (((SELECT auth.uid()) = user_id))
  WITH CHECK (((SELECT auth.uid()) = user_id));

ALTER POLICY "Users manage own push subs" ON public.push_subscriptions
  USING (((SELECT auth.uid()) = user_id))
  WITH CHECK ((((SELECT auth.uid()) = user_id) AND is_valid_web_push_endpoint(endpoint)));

ALTER POLICY "Admins can view rarity queue" ON public.rarity_recompute_queue
  USING ((SELECT public.has_role(auth.uid(), 'admin'::app_role)));

ALTER POLICY "Users add own species favorites" ON public.species_favorites
  WITH CHECK (((SELECT auth.uid()) = user_id));

ALTER POLICY "Users read own species favorites" ON public.species_favorites
  USING (((SELECT auth.uid()) = user_id));

ALTER POLICY "Users remove own species favorites" ON public.species_favorites
  USING (((SELECT auth.uid()) = user_id));

ALTER POLICY "Admins read reports" ON public.species_reports
  USING ((SELECT public.is_staff(auth.uid())));

ALTER POLICY "Admins update reports" ON public.species_reports
  USING ((SELECT public.is_staff(auth.uid())))
  WITH CHECK ((SELECT public.is_staff(auth.uid())));

ALTER POLICY "Users report species" ON public.species_reports
  WITH CHECK (((user_id = (SELECT auth.uid())) AND (status = 'pending'::text)));

ALTER POLICY "Users can view own subscription" ON public.subscriptions
  USING (((SELECT auth.uid()) = user_id));

ALTER POLICY "Service role can insert suppressed emails" ON public.suppressed_emails
  WITH CHECK (((SELECT auth.role()) = 'service_role'::text));

ALTER POLICY "Service role can read suppressed emails" ON public.suppressed_emails
  USING (((SELECT auth.role()) = 'service_role'::text));

ALTER POLICY "Admins manage taxa" ON public.taxa
  USING ((SELECT public.is_staff(auth.uid())))
  WITH CHECK ((SELECT public.is_staff(auth.uid())));

ALTER POLICY "Admins manage synonyms" ON public.taxon_synonyms
  USING ((SELECT public.is_staff(auth.uid())))
  WITH CHECK ((SELECT public.is_staff(auth.uid())));

ALTER POLICY "Admins manage themed collections" ON public.themed_collections
  USING ((SELECT public.has_role(auth.uid(), 'admin'::app_role)))
  WITH CHECK ((SELECT public.has_role(auth.uid(), 'admin'::app_role)));

ALTER POLICY "Anyone can view badges" ON public.user_badges
  USING (((user_id = (SELECT auth.uid())) OR (NOT is_profile_private(user_id)) OR (SELECT public.has_role(auth.uid(), 'admin'::app_role)) OR (EXISTS ( SELECT 1
   FROM explorer_follows f
  WHERE ((f.follower_id = (SELECT auth.uid())) AND (f.following_id = user_badges.user_id) AND (f.status = 'accepted'::text))))));

ALTER POLICY "own_collection_cover_delete" ON public.user_collection_covers
  USING ((user_id = (SELECT auth.uid())));

ALTER POLICY "own_collection_cover_insert" ON public.user_collection_covers
  WITH CHECK (((user_id = (SELECT auth.uid())) AND (EXISTS ( SELECT 1
   FROM captures c
  WHERE ((c.id = user_collection_covers.capture_id) AND (c.user_id = (SELECT auth.uid())) AND (c.image_url IS NOT NULL))))));

ALTER POLICY "own_collection_cover_read" ON public.user_collection_covers
  USING ((user_id = (SELECT auth.uid())));

ALTER POLICY "own_collection_cover_update" ON public.user_collection_covers
  USING ((user_id = (SELECT auth.uid())))
  WITH CHECK (((user_id = (SELECT auth.uid())) AND (EXISTS ( SELECT 1
   FROM captures c
  WHERE ((c.id = user_collection_covers.capture_id) AND (c.user_id = (SELECT auth.uid())) AND (c.image_url IS NOT NULL))))));

ALTER POLICY "Users can delete own dept subs" ON public.user_department_subscriptions
  USING (((SELECT auth.uid()) = user_id));

ALTER POLICY "Users can insert own dept subs" ON public.user_department_subscriptions
  WITH CHECK (((SELECT auth.uid()) = user_id));

ALTER POLICY "Users can view own dept subs" ON public.user_department_subscriptions
  USING (((SELECT auth.uid()) = user_id));

ALTER POLICY "Admins can manage roles" ON public.user_roles
  USING ((SELECT public.has_role(auth.uid(), 'admin'::app_role)))
  WITH CHECK ((SELECT public.has_role(auth.uid(), 'admin'::app_role)));

ALTER POLICY "Users can view own roles" ON public.user_roles
  USING (((SELECT auth.uid()) = user_id));

ALTER POLICY "Users add their own species collections" ON public.user_species_collections
  WITH CHECK (((SELECT auth.uid()) = user_id));

ALTER POLICY "Users remove their own species collections" ON public.user_species_collections
  USING (((SELECT auth.uid()) = user_id));

ALTER POLICY "Users view their own species collections" ON public.user_species_collections
  USING (((SELECT auth.uid()) = user_id));

ALTER POLICY "Own chest claims readable" ON public.weekly_chest_claims
  USING ((user_id = (SELECT auth.uid())));
