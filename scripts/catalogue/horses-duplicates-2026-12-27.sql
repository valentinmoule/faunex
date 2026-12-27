-- Verified equine same-breed duplicate names; preserve every photo and progression.
-- IFCE races/appellations reference; generic types, colour forms and crosses are excluded.
-- Execute via the managed data-write tool.
DO $$
DECLARE m record; a public.animals%ROWTYPE; b public.animals%ROWTYPE; photo record;
 batch constant text := 'horses-duplicates-2026-12-27';
BEGIN
 FOR m IN SELECT old_name,new_name FROM (VALUES
 ('Cheval arabe','Pur-sang Arabe'),
 ('Poney Fjord','Cheval Fjord'),
 ('Poney Islandais','Cheval islandais'),
 ('Poney miniature americain','Cheval miniature américain'),
 ('Pottock','Poney Pottok'),
 ('American Quarter Horse','Quarter Horse'),
 ('Quarter Horse américain','Quarter Horse'),
 ('Race Le Percheron','Cheval Percheron'),
 ('Cheval de selle français','Selle Français')) v(old_name,new_name)
 LOOP
  INSERT INTO public.catalogue_update_snapshots(batch_key,relation_name,row_key,row_data) VALUES(batch,'approved_mapping',m.old_name,jsonb_build_object('new',m.new_name,'kind','same_breed_merge')) ON CONFLICT DO NOTHING;
  SELECT * INTO a FROM public.animals WHERE name=m.old_name FOR UPDATE;
  SELECT * INTO b FROM public.animals WHERE name=m.new_name FOR UPDATE;
  IF a.id IS NULL THEN RAISE EXCEPTION 'Missing source: %',m.old_name; END IF;
  IF b.id IS NULL OR a.scientific_name NOT IN ('Equus caballus','Equus ferus caballus') OR b.scientific_name NOT IN ('Equus caballus','Equus ferus caballus') THEN RAISE EXCEPTION 'Identity mismatch: %',m.old_name; END IF;
  IF EXISTS(SELECT 1 FROM public.captures WHERE animal_name=a.name AND status<>'approved') THEN RAISE EXCEPTION 'Unapproved photo: %',a.name; END IF;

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
  -- Transfer an exclusive source taxon only; never alter shared breed taxa.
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
  INSERT INTO public.species_natural_history SELECT b.id,b.scientific_name,phylum,class_name,order_name,family,gbif_key,measurements,sources,checked_at FROM public.species_natural_history WHERE animal_id=a.id ON CONFLICT DO NOTHING;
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
 IF (SELECT count(*) FROM public.catalogue_update_snapshots WHERE batch_key=batch AND relation_name='animals')<>17 THEN RAISE EXCEPTION 'Expected nine merges (17 unique tiles)'; END IF;
END $$;

-- Follow-up applied after the merge: a previously empty destination taxon may
-- have been filled from an exclusive source taxon during the loop.
UPDATE public.ml_dataset_events e SET taxon_id=a.taxon_id FROM public.animals a
WHERE e.animal_id=a.id AND e.id IN (SELECT row_key::uuid FROM public.catalogue_update_snapshots
WHERE batch_key='horses-duplicates-2026-12-27' AND relation_name='ml_dataset_events')
AND e.taxon_id IS DISTINCT FROM a.taxon_id;
