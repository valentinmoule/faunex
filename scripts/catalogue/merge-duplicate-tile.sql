-- Merge one verified duplicate Bestiary tile into its canonical tile.
-- Service-only helper for reviewed catalogue cleanups: archives every touched row in
-- catalogue_update_snapshots, keeps every photo, and never changes XP or levels.
CREATE OR REPLACE FUNCTION public.catalogue_merge_duplicate_tile(
  p_batch text, p_old text, p_old_sci text, p_new text, p_new_sci text, p_keep_source_rarity boolean DEFAULT false)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE a public.animals%ROWTYPE; b public.animals%ROWTYPE; photo record; moved integer := 0;
BEGIN
 IF p_batch IS NULL OR length(btrim(p_batch))=0 OR p_old=p_new THEN RAISE EXCEPTION 'Invalid merge request'; END IF;
  SELECT * INTO a FROM public.animals WHERE name=p_old FOR UPDATE;
  SELECT * INTO b FROM public.animals WHERE name=p_new FOR UPDATE;
  IF a.id IS NULL OR b.id IS NULL THEN RAISE EXCEPTION 'Missing tile: % / %',p_old,p_new; END IF;
  IF coalesce(a.scientific_name,'')<>p_old_sci OR coalesce(b.scientific_name,'')<>p_new_sci THEN RAISE EXCEPTION 'Identity changed: %',p_old; END IF;
  INSERT INTO public.catalogue_update_snapshots(batch_key,relation_name,row_key,row_data) VALUES(p_batch,'approved_mapping',p_old,jsonb_build_object('new',p_new,'kind','duplicate_merge')) ON CONFLICT DO NOTHING;
  INSERT INTO public.catalogue_update_snapshots(batch_key,relation_name,row_key,row_data)
  SELECT p_batch,'animals',id::text,to_jsonb(z) FROM public.animals z WHERE id IN (a.id,b.id)
  UNION ALL SELECT p_batch,'captures',id::text,to_jsonb(z) FROM public.captures z WHERE animal_name IN (a.name,b.name)
  UNION ALL SELECT p_batch,'progression',user_id::text,jsonb_build_object('xp',xp,'level',level) FROM public.profiles z WHERE user_id IN (SELECT user_id FROM public.captures WHERE animal_name IN (a.name,b.name))
  UNION ALL SELECT p_batch,'species_profiles',id::text,to_jsonb(z) FROM public.species_profiles z WHERE animal_name IN (a.name,b.name)
  UNION ALL SELECT p_batch,'species_natural_history',animal_id::text,to_jsonb(z) FROM public.species_natural_history z WHERE animal_id IN (a.id,b.id)
  UNION ALL SELECT p_batch,'reward_catalogue_groups',animal_id::text,to_jsonb(z) FROM public.reward_catalogue_groups z WHERE animal_id IN (a.id,b.id)
  UNION ALL SELECT p_batch,'ml_dataset_events',id::text,to_jsonb(z) FROM public.ml_dataset_events z WHERE animal_id=a.id
  UNION ALL SELECT p_batch,'species_favorites',id::text,to_jsonb(z) FROM public.species_favorites z WHERE animal_name IN (a.name,b.name)
  UNION ALL SELECT p_batch,'custom_collection_items',id::text,to_jsonb(z) FROM public.custom_collection_items z WHERE animal_name IN (a.name,b.name)
  UNION ALL SELECT p_batch,'animal_departments',department_code||':'||animal_name,to_jsonb(z) FROM public.animal_departments z WHERE animal_name IN (a.name,b.name)
  UNION ALL SELECT p_batch,'species_pages',slug,to_jsonb(z) FROM public.species_pages z WHERE animal_name=a.name
  UNION ALL SELECT p_batch,'species_reports',id::text,to_jsonb(z) FROM public.species_reports z WHERE species_name=a.name
  UNION ALL SELECT p_batch,'themed_collections',id::text,to_jsonb(z) FROM public.themed_collections z WHERE a.name=ANY(species_names)
  UNION ALL SELECT p_batch,'animal_merge_map',old_name,to_jsonb(z) FROM public.animal_merge_map z WHERE old_name IN (a.name,b.name) OR new_name=a.name
  UNION ALL SELECT p_batch,'taxa',id::text,to_jsonb(z) FROM public.taxa z WHERE id IN (a.taxon_id,b.taxon_id)
  UNION ALL SELECT p_batch,'collection_taxa',collection_id::text||':'||taxon_id::text,to_jsonb(z) FROM public.collection_taxa z WHERE taxon_id=a.taxon_id
  ON CONFLICT DO NOTHING;

  DELETE FROM public.species_favorites z WHERE animal_name=a.name AND EXISTS(SELECT 1 FROM public.species_favorites t WHERE t.user_id=z.user_id AND lower(btrim(t.animal_name))=lower(btrim(b.name)));
  UPDATE public.species_favorites SET animal_name=b.name WHERE animal_name=a.name;
  DELETE FROM public.custom_collection_items z WHERE animal_name=a.name AND EXISTS(SELECT 1 FROM public.custom_collection_items t WHERE t.collection_id=z.collection_id AND t.animal_name=b.name);
  UPDATE public.custom_collection_items SET animal_name=b.name,scientific_name=b.scientific_name WHERE animal_name=a.name;
  INSERT INTO public.animal_departments(animal_name,department_code,created_at,taxon_id) SELECT b.name,department_code,created_at,b.taxon_id FROM public.animal_departments WHERE animal_name=a.name ON CONFLICT DO NOTHING;
  DELETE FROM public.animal_departments WHERE animal_name=a.name;
  UPDATE public.themed_collections SET species_names=ARRAY(SELECT DISTINCT unnest(array_replace(species_names,a.name,b.name))) WHERE a.name=ANY(species_names);
  UPDATE public.species_reports SET species_name=b.name,scientific_name=b.scientific_name WHERE species_name=a.name;
  UPDATE public.species_pages SET animal_name=b.name,scientific_name=b.scientific_name,updated_at=now() WHERE animal_name=a.name AND NOT EXISTS(SELECT 1 FROM public.species_pages WHERE animal_name=b.name);
  UPDATE public.species_pages SET published=false,updated_at=now() WHERE animal_name=a.name;
  UPDATE public.ml_dataset_events SET animal_id=b.id,taxon_id=b.taxon_id WHERE animal_id=a.id;
  UPDATE public.reward_catalogue_groups SET animal_id=b.id WHERE animal_id=a.id AND NOT EXISTS(SELECT 1 FROM public.reward_catalogue_groups WHERE animal_id=b.id);
  DELETE FROM public.animal_merge_map WHERE old_name=b.name;
  UPDATE public.animal_merge_map SET new_name=b.name WHERE new_name=a.name AND old_name<>b.name;
  INSERT INTO public.animal_merge_map(old_name,new_name,mode) VALUES(a.name,b.name,'rename') ON CONFLICT(old_name) DO UPDATE SET new_name=excluded.new_name;
  IF a.taxon_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.animals WHERE taxon_id=a.taxon_id AND id<>a.id) THEN
   IF b.taxon_id IS NULL THEN
    UPDATE public.animals SET taxon_id=a.taxon_id WHERE id=b.id RETURNING * INTO b;
    UPDATE public.taxa SET vernacular_name=b.name,updated_at=now() WHERE id=a.taxon_id;
   ELSIF a.taxon_id<>b.taxon_id THEN
    INSERT INTO public.collection_taxa(collection_id,taxon_id) SELECT collection_id,b.taxon_id FROM public.collection_taxa WHERE taxon_id=a.taxon_id ON CONFLICT DO NOTHING;
    DELETE FROM public.collection_taxa WHERE taxon_id=a.taxon_id;
    UPDATE public.taxa SET merged_into=b.taxon_id,status='deprecated',collectible=false,updated_at=now() WHERE id=a.taxon_id;
   END IF;
  END IF;
  -- The surviving tile keeps the description it already has; the duplicate's text is archived in the snapshot.
  DELETE FROM public.species_profiles WHERE animal_name=a.name;
  -- Retire the duplicate before updating photos: the canonical-name trigger otherwise restores the source name.
  DELETE FROM public.animals WHERE id=a.id;
  -- The better-documented (majority) tile decides the rarity, so most photos keep theirs.
  IF p_keep_source_rarity AND b.rarity IS DISTINCT FROM a.rarity THEN
   UPDATE public.animals SET rarity=a.rarity,iucn_status=coalesce(iucn_status,a.iucn_status),observation_rarity=coalesce(a.observation_rarity,observation_rarity),gbif_observations=coalesce(a.gbif_observations,gbif_observations),gbif_observations_at=coalesce(a.gbif_observations_at,gbif_observations_at) WHERE id=b.id RETURNING * INTO b;
  END IF;
  FOR photo IN SELECT id FROM public.captures WHERE animal_name=a.name LOOP
   moved := moved+1;
   PERFORM public.moderation_force_apply_capture(photo.id,jsonb_build_object('animal_name',b.name,'scientific_name',b.scientific_name,'category',b.category,'rarity',b.rarity));
  END LOOP;
  UPDATE public.captures SET taxon_id=b.taxon_id WHERE id IN (SELECT row_key::uuid FROM public.catalogue_update_snapshots WHERE batch_key=p_batch AND relation_name='captures' AND row_data->>'animal_name'=a.name) AND taxon_id IS DISTINCT FROM b.taxon_id;
  IF EXISTS(SELECT 1 FROM public.captures WHERE animal_name=a.name) THEN RAISE EXCEPTION 'Source not empty: %',a.name; END IF;
  RETURN moved;
END $function$;

REVOKE ALL ON FUNCTION public.catalogue_merge_duplicate_tile(text,text,text,text,text,boolean) FROM PUBLIC, anon, authenticated;
