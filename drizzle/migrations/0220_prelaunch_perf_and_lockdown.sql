-- 1. Missing foreign-key index
CREATE INDEX IF NOT EXISTS idx_ml_dataset_events_taxon ON public.ml_dataset_events (taxon_id);

-- 2. Policies that re-evaluated auth functions per row
DROP POLICY "Admins can view all inactivity log" ON public.inactivity_notifications_log;
ALTER POLICY "Users can view own inactivity log" ON public.inactivity_notifications_log
  TO authenticated
  USING (
    (SELECT auth.uid()) = user_id
    OR (SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role))
  );
ALTER POLICY "Users can view own inactivity log" ON public.inactivity_notifications_log
  RENAME TO "Owners and admins can view inactivity log";

-- Admins already read drafts through "Admins manage themed collections" (FOR ALL).
ALTER POLICY "Published themed collections are visible" ON public.themed_collections
  USING (published);

-- 3. The weekly quests view follows the caller's row-level access
ALTER VIEW public.weekly_quests SET (security_invoker = true);
REVOKE ALL ON public.weekly_quests FROM anon;

-- 4a. Trigger functions are never called through the API
REVOKE EXECUTE ON FUNCTION
  public.align_profile_conservation(),
  public.assign_species_number(),
  public.block_placeholder_names(),
  public.capture_shiny_guard(),
  public.cascade_tile_rename_to_captures(),
  public.close_deleted_family_owner(),
  public.enforce_animal_category(),
  public.enforce_catalogue_name(),
  public.enforce_daily_capture_limit(),
  public.enforce_free_bestiary_slot_limit(),
  public.guard_bee_species_identity(),
  public.guard_domestic_chicken_identity(),
  public.guard_economy_validation(),
  public.lock_species_number(),
  public.propagate_iucn_to_conservation(),
  public.shiny_draw_for_proof(),
  public.snap_capture_to_tile(),
  public.trg_species_finder_cache()
FROM PUBLIC, anon, authenticated;

-- 4b. Server-only helpers (called by edge functions or other definer functions)
REVOKE EXECUTE ON FUNCTION
  public.league_join(uuid),
  public.settle_league_group(uuid),
  public.claim_identify_cache(text, interval),
  public.profile_mentions_other_species(text, text),
  public.species_translation_progress(),
  public.top_captured_species(integer)
FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION
  public.league_join(uuid),
  public.settle_league_group(uuid),
  public.claim_identify_cache(text, interval),
  public.profile_mentions_other_species(text, text),
  public.species_translation_progress(),
  public.top_captured_species(integer)
TO service_role;

-- 4c. Per-account functions: signed-in callers only
REVOKE EXECUTE ON FUNCTION
  public.ai_usage_stats(integer),
  public.captures_remaining_today(),
  public.contest_ballot(),
  public.ensure_weekly_quests(),
  public.league_standings(),
  public.my_league(),
  public.my_species_progress(),
  public.nearby_searches_remaining_today(),
  public.premium_quest_preview(),
  public.premium_user_ids(uuid[]),
  public.rare_sightings_near(double precision, double precision, double precision),
  public.record_capture_attempt(),
  public.record_nearby_search(),
  public.refund_capture_attempt()
FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION
  public.ai_usage_stats(integer),
  public.captures_remaining_today(),
  public.contest_ballot(),
  public.ensure_weekly_quests(),
  public.league_standings(),
  public.my_league(),
  public.my_species_progress(),
  public.nearby_searches_remaining_today(),
  public.premium_quest_preview(),
  public.premium_user_ids(uuid[]),
  public.rare_sightings_near(double precision, double precision, double precision),
  public.record_capture_attempt(),
  public.record_nearby_search(),
  public.refund_capture_attempt()
TO authenticated, service_role;