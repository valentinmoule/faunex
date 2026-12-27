-- Correct the spelling of one Bestiary tile's scientific name (and optionally its label).
-- Service-only helper for reviewed catalogue cleanups: archives every touched row in
-- catalogue_update_snapshots, keeps every photo, and never changes XP, levels or rarity.
CREATE OR REPLACE FUNCTION public.catalogue_fix_tile_identity(
  p_batch text, p_name text, p_old_sci text, p_new_sci text, p_new_name text DEFAULT NULL)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE a public.animals%ROWTYPE; n text; s text; photo record;
BEGIN
 IF p_batch IS NULL OR length(btrim(p_batch))=0 OR length(btrim(coalesce(p_new_sci,'')))=0 THEN RAISE EXCEPTION 'Invalid identity fix'; END IF;
 SELECT * INTO a FROM public.animals WHERE name=p_name FOR UPDATE;
 IF a.id IS NULL THEN RAISE EXCEPTION 'Missing tile: %',p_name; END IF;
 IF coalesce(a.scientific_name,'')<>coalesce(p_old_sci,'') THEN RAISE EXCEPTION 'Identity changed: %',p_name; END IF;
 n := coalesce(nullif(btrim(p_new_name),''),a.name); s := btrim(p_new_sci);
 IF n=a.name AND s=coalesce(a.scientific_name,'') THEN RETURN 'unchanged'; END IF;
 IF EXISTS(SELECT 1 FROM public.animals z WHERE z.id<>a.id AND lower(z.name)=lower(n)) THEN RAISE EXCEPTION 'Target name occupied: %',n; END IF;

 INSERT INTO public.catalogue_update_snapshots(batch_key,relation_name,row_key,row_data) VALUES(p_batch,'approved_mapping',a.name,jsonb_build_object('new',n,'sci',s,'kind','identity_fix')) ON CONFLICT DO NOTHING;
 INSERT INTO public.catalogue_update_snapshots(batch_key,relation_name,row_key,row_data)
 SELECT p_batch,'animals',id::text,to_jsonb(z) FROM public.animals z WHERE id=a.id
 UNION ALL SELECT p_batch,'captures',id::text,to_jsonb(z) FROM public.captures z WHERE animal_name=a.name
 UNION ALL SELECT p_batch,'progression',user_id::text,jsonb_build_object('xp',xp,'level',level) FROM public.profiles z WHERE user_id IN (SELECT user_id FROM public.captures WHERE animal_name=a.name)
 UNION ALL SELECT p_batch,'species_profiles',id::text,to_jsonb(z) FROM public.species_profiles z WHERE animal_name IN (a.name,n) OR normalized_name=public.normalize_animal_label(n)
 UNION ALL SELECT p_batch,'species_natural_history',animal_id::text,to_jsonb(z) FROM public.species_natural_history z WHERE animal_id=a.id
 UNION ALL SELECT p_batch,'species_favorites',id::text,to_jsonb(z) FROM public.species_favorites z WHERE animal_name=a.name
 UNION ALL SELECT p_batch,'custom_collection_items',id::text,to_jsonb(z) FROM public.custom_collection_items z WHERE animal_name=a.name
 UNION ALL SELECT p_batch,'animal_departments',department_code||':'||animal_name,to_jsonb(z) FROM public.animal_departments z WHERE animal_name=a.name
 UNION ALL SELECT p_batch,'species_pages',slug,to_jsonb(z) FROM public.species_pages z WHERE animal_name=a.name
 UNION ALL SELECT p_batch,'species_reports',id::text,to_jsonb(z) FROM public.species_reports z WHERE species_name=a.name
 UNION ALL SELECT p_batch,'themed_collections',id::text,to_jsonb(z) FROM public.themed_collections z WHERE a.name=ANY(species_names)
 UNION ALL SELECT p_batch,'animal_merge_map',old_name,to_jsonb(z) FROM public.animal_merge_map z WHERE old_name IN (a.name,n) OR new_name=a.name
 UNION ALL SELECT p_batch,'taxa',id::text,to_jsonb(z) FROM public.taxa z WHERE id=a.taxon_id
 ON CONFLICT DO NOTHING;

 DELETE FROM public.animal_merge_map WHERE lower(old_name)=lower(n);
 UPDATE public.taxa SET vernacular_name=n,scientific_name=s,updated_at=now() WHERE id=a.taxon_id AND NOT EXISTS(SELECT 1 FROM public.animals z WHERE z.taxon_id=a.taxon_id AND z.id<>a.id);
 UPDATE public.animals SET name=n,scientific_name=s WHERE id=a.id;
 IF NOT EXISTS(SELECT 1 FROM public.animals WHERE id=a.id AND name=n AND scientific_name=s) THEN RAISE EXCEPTION 'Identity conflict: %',p_name; END IF;
 -- An orphaned description may still hold the corrected label; it is archived above.
 DELETE FROM public.species_profiles WHERE normalized_name=public.normalize_animal_label(n) AND animal_name<>a.name;
 UPDATE public.species_profiles SET animal_name=n,normalized_name=public.normalize_animal_label(n),scientific_name=s,normalized_scientific=public.normalize_animal_label(s),updated_at=now() WHERE animal_name=a.name;
 IF s<>coalesce(a.scientific_name,'') THEN DELETE FROM public.species_natural_history WHERE animal_id=a.id; END IF;
 IF n<>a.name THEN
  UPDATE public.animal_merge_map SET new_name=n WHERE new_name=a.name AND old_name<>n;
  INSERT INTO public.animal_merge_map(old_name,new_name,mode) VALUES(a.name,n,'rename') ON CONFLICT(old_name) DO UPDATE SET new_name=excluded.new_name;
  UPDATE public.species_favorites SET animal_name=n WHERE animal_name=a.name;
  INSERT INTO public.animal_departments(animal_name,department_code,created_at,taxon_id) SELECT n,department_code,created_at,taxon_id FROM public.animal_departments WHERE animal_name=a.name ON CONFLICT DO NOTHING;
  DELETE FROM public.animal_departments WHERE animal_name=a.name;
  UPDATE public.themed_collections SET species_names=array_replace(species_names,a.name,n) WHERE a.name=ANY(species_names);
  UPDATE public.species_reports SET species_name=n WHERE species_name=a.name;
 END IF;
 UPDATE public.custom_collection_items SET animal_name=n,scientific_name=s WHERE animal_name=a.name;
 UPDATE public.species_pages SET animal_name=n,scientific_name=s,updated_at=now() WHERE animal_name=a.name;
 UPDATE public.species_reports SET scientific_name=s WHERE species_name=n;
 FOR photo IN SELECT id FROM public.captures WHERE animal_name IN (a.name,n) AND (animal_name<>n OR scientific_name IS DISTINCT FROM s) LOOP
  PERFORM public.moderation_force_apply_capture(photo.id,jsonb_build_object('animal_name',n,'scientific_name',s));
 END LOOP;
 IF EXISTS(SELECT 1 FROM public.captures c JOIN public.catalogue_update_snapshots snap ON snap.batch_key=p_batch AND snap.relation_name='captures' AND snap.row_key=c.id::text AND snap.row_data->>'animal_name'=a.name WHERE c.animal_name<>n OR c.scientific_name IS DISTINCT FROM s) THEN RAISE EXCEPTION 'Photo identity conflict: %',p_name; END IF;
 RETURN n;
END $function$;

REVOKE ALL ON FUNCTION public.catalogue_fix_tile_identity(text,text,text,text,text) FROM PUBLIC, anon, authenticated;
