-- Verified same-breed duplicate names; preserve every photo and progression.
-- Execute via the managed data-write tool.
DO $$
DECLARE m record; a public.animals%ROWTYPE; b public.animals%ROWTYPE; photo record;
 batch constant text := 'dogs-duplicates-2026-12-22';
BEGIN
 FOR m IN SELECT old_name,new_name,'Canis lupus familiaris'::text old_sci,'Canis lupus familiaris'::text sci FROM (VALUES ('Terneuve','Terre-Neuve'),('Jack Russel','Jack Russell Terrier'),('Springer anglais','English Springer Spaniel'),('Lévrier Borzoï','Barzoï'),('Lévrier Saluki','Saluki'),('Australian Cattle Dog','Bouvier Australien')) v(old_name,new_name)
 LOOP
  SELECT * INTO a FROM public.animals WHERE name=m.old_name FOR UPDATE;
  SELECT * INTO b FROM public.animals WHERE name=m.new_name FOR UPDATE;
  IF a.id IS NULL THEN CONTINUE; END IF;
  IF b.id IS NULL OR a.scientific_name IS DISTINCT FROM m.old_sci OR b.scientific_name IS DISTINCT FROM m.sci THEN RAISE EXCEPTION 'Identity mismatch: %',m.old_name; END IF;
  IF EXISTS(SELECT 1 FROM public.captures WHERE animal_name=a.name AND status<>'approved') THEN RAISE EXCEPTION 'Unapproved photo: %',a.name; END IF;
  IF EXISTS(SELECT 1 FROM public.captures c JOIN public.captures t ON c.user_id=t.user_id WHERE c.animal_name=a.name AND t.animal_name=b.name AND t.status IN ('approved','pending_review')) THEN RAISE EXCEPTION 'Overlap needs individual review: %',a.name; END IF;
  INSERT INTO public.catalogue_update_snapshots(batch_key,relation_name,row_key,row_data)
  SELECT batch,'animals',id::text,to_jsonb(z) FROM public.animals z WHERE id IN (a.id,b.id)
  UNION ALL SELECT batch,'captures',id::text,to_jsonb(z) FROM public.captures z WHERE animal_name IN (a.name,b.name)
  UNION ALL SELECT batch,'progression',user_id::text,jsonb_build_object('xp',xp,'level',level) FROM public.profiles z WHERE user_id IN (SELECT user_id FROM public.captures WHERE animal_name IN (a.name,b.name))
  UNION ALL SELECT batch,'species_profiles',id::text,to_jsonb(z) FROM public.species_profiles z WHERE animal_name IN (a.name,b.name)
  UNION ALL SELECT batch,'species_natural_history',animal_id::text,to_jsonb(z) FROM public.species_natural_history z WHERE animal_id IN (a.id,b.id)
  UNION ALL SELECT batch,'reward_catalogue_groups',animal_id::text,to_jsonb(z) FROM public.reward_catalogue_groups z WHERE animal_id IN (a.id,b.id)
  UNION ALL SELECT batch,'ml_dataset_events',id::text,to_jsonb(z) FROM public.ml_dataset_events z WHERE animal_id=a.id
  UNION ALL SELECT batch,'species_favorites',id::text,to_jsonb(z) FROM public.species_favorites z WHERE animal_name IN (a.name,b.name)
  UNION ALL SELECT batch,'custom_collection_items',id::text,to_jsonb(z) FROM public.custom_collection_items z WHERE animal_name IN (a.name,b.name)
  UNION ALL SELECT batch,'animal_departments',department_code||':'||animal_name,to_jsonb(z) FROM public.animal_departments z WHERE animal_name IN (a.name,b.name)
  UNION ALL SELECT batch,'species_pages',slug,to_jsonb(z) FROM public.species_pages z WHERE animal_name=a.name
  UNION ALL SELECT batch,'species_reports',id::text,to_jsonb(z) FROM public.species_reports z WHERE species_name=a.name
  UNION ALL SELECT batch,'themed_collections',id::text,to_jsonb(z) FROM public.themed_collections z WHERE a.name=ANY(species_names)
  UNION ALL SELECT batch,'animal_merge_map',old_name,to_jsonb(z) FROM public.animal_merge_map z WHERE old_name IN (a.name,b.name) OR new_name=a.name
  UNION ALL SELECT batch,'taxa',id::text,to_jsonb(z) FROM public.taxa z WHERE id IN (a.taxon_id,b.taxon_id)
  UNION ALL SELECT batch,'collection_taxa',collection_id::text||':'||taxon_id::text,to_jsonb(z) FROM public.collection_taxa z WHERE taxon_id=a.taxon_id
  ON CONFLICT DO NOTHING;

  DELETE FROM public.species_favorites z WHERE animal_name=a.name AND EXISTS(SELECT 1 FROM public.species_favorites t WHERE t.user_id=z.user_id AND lower(btrim(t.animal_name))=lower(btrim(b.name)));
  UPDATE public.species_favorites SET animal_name=b.name WHERE animal_name=a.name;
  DELETE FROM public.custom_collection_items z WHERE animal_name=a.name AND EXISTS(SELECT 1 FROM public.custom_collection_items t WHERE t.collection_id=z.collection_id AND t.animal_name=b.name);
  UPDATE public.custom_collection_items SET animal_name=b.name,scientific_name=b.scientific_name WHERE animal_name=a.name;
  INSERT INTO public.animal_departments(animal_name,department_code,created_at,taxon_id) SELECT b.name,department_code,created_at,b.taxon_id FROM public.animal_departments WHERE animal_name=a.name ON CONFLICT DO NOTHING;
  DELETE FROM public.animal_departments WHERE animal_name=a.name;
  UPDATE public.themed_collections SET species_names=ARRAY(SELECT DISTINCT unnest(array_replace(species_names,a.name,b.name))) WHERE a.name=ANY(species_names);
  UPDATE public.species_reports SET species_name=b.name,scientific_name=b.scientific_name WHERE species_name=a.name;
  UPDATE public.species_pages SET animal_name=b.name,scientific_name=b.scientific_name,updated_at=now() WHERE animal_name=a.name;
  UPDATE public.ml_dataset_events SET animal_id=b.id,taxon_id=b.taxon_id WHERE animal_id=a.id;
  UPDATE public.reward_catalogue_groups SET animal_id=b.id WHERE animal_id=a.id AND NOT EXISTS(SELECT 1 FROM public.reward_catalogue_groups WHERE animal_id=b.id);
  DELETE FROM public.animal_merge_map WHERE old_name=b.name;
  UPDATE public.animal_merge_map SET new_name=b.name WHERE new_name=a.name AND old_name<>b.name;
  INSERT INTO public.animal_merge_map(old_name,new_name,mode) VALUES(a.name,b.name,'rename') ON CONFLICT(old_name) DO UPDATE SET new_name=excluded.new_name;
  DELETE FROM public.species_profiles WHERE animal_name=a.name;
  -- Retire the duplicate before updating photos: the canonical-name trigger
  -- otherwise picks the oldest tile and silently restores the source name.
  DELETE FROM public.animals WHERE id=a.id;
  FOR photo IN SELECT id FROM public.captures WHERE animal_name=a.name LOOP
   PERFORM public.moderation_force_apply_capture(photo.id,jsonb_build_object('animal_name',b.name,'scientific_name',b.scientific_name,'category',b.category,'rarity',b.rarity));
  END LOOP;
  UPDATE public.captures SET taxon_id=b.taxon_id WHERE id IN (SELECT row_key::uuid FROM public.catalogue_update_snapshots WHERE batch_key=batch AND relation_name='captures' AND row_data->>'animal_name'=a.name);
  IF EXISTS(SELECT 1 FROM public.captures WHERE animal_name=a.name) THEN RAISE EXCEPTION 'Source not empty'; END IF;
 END LOOP;

 IF EXISTS(SELECT 1 FROM public.catalogue_update_snapshots s LEFT JOIN public.captures c ON c.id=s.row_key::uuid WHERE s.batch_key=batch AND s.relation_name='captures' AND (c.id IS NULL OR c.image_url IS DISTINCT FROM s.row_data->>'image_url' OR c.status IS DISTINCT FROM s.row_data->>'status' OR c.xp_awarded IS DISTINCT FROM (s.row_data->>'xp_awarded')::boolean)) THEN RAISE EXCEPTION 'Photos/status/XP changed'; END IF;
 IF EXISTS(SELECT 1 FROM public.catalogue_update_snapshots s JOIN public.profiles p ON p.user_id=s.row_key::uuid WHERE s.batch_key=batch AND s.relation_name='progression' AND (p.xp IS DISTINCT FROM (s.row_data->>'xp')::integer OR p.level IS DISTINCT FROM (s.row_data->>'level')::integer)) THEN RAISE EXCEPTION 'Progression changed'; END IF;
 IF (SELECT count(*) FROM public.catalogue_update_snapshots WHERE batch_key=batch AND relation_name='animals')<>12 THEN RAISE EXCEPTION 'Expected six merges'; END IF;
END $$;
