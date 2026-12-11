-- Data-only first pass: identical scientific identities, no breed/colour merging.
-- Run as the service through the managed data-write tool, never via psql.
BEGIN;
INSERT INTO public.catalogue_update_snapshots(batch_key,relation_name,row_key,row_data)
SELECT 'bestiary-2026-12-11','approved_mapping',old_name,
 jsonb_build_object('new',new_name,'sci',sci,'mode',mode)
FROM (VALUES
 ('Olios','Araignée-chasseuse','Olios argelasius','merge'),
 ('Hamster domestique','Hamster doré','Mesocricetus auratus','merge'),
 ('Lézard à queue épineuse','Fouette-queue épineux','Uromastyx acanthinura','merge'),
 ('Étourneau luisant','Stourne bronze','Aplonis panayensis','merge'),
 ('Pigeon roseicapille','Ptilope à diadème','Ptilinopus regina','merge'),
 ('Syritta pipiens','Syrphe porte-pipe','Syritta pipiens','merge'),
 ('Stourne bronze','Stourne bronzé','Aplonis panayensis','rename'),
 ('Alano espagnole','Alano espagnol','Canis lupus familiaris','rename')
) m(old_name,new_name,sci,mode) ON CONFLICT DO NOTHING;

DO $$
DECLARE m record; a public.animals%ROWTYPE; b public.animals%ROWTYPE; photo record;
 batch constant text := 'bestiary-2026-12-11';
BEGIN
 FOR m IN SELECT row_key old_name,row_data->>'new' new_name,row_data->>'sci' sci
 FROM public.catalogue_update_snapshots WHERE batch_key=batch AND relation_name='approved_mapping' AND row_data->>'mode'='merge' ORDER BY row_key
 LOOP
  SELECT * INTO a FROM public.animals WHERE name=m.old_name FOR UPDATE;
  SELECT * INTO b FROM public.animals WHERE name=m.new_name FOR UPDATE;
  IF a.id IS NULL THEN CONTINUE; END IF;
  IF b.id IS NULL OR a.scientific_name IS DISTINCT FROM m.sci OR b.scientific_name IS DISTINCT FROM m.sci THEN RAISE EXCEPTION 'Identity mismatch: %',m.old_name; END IF;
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
  UPDATE public.species_natural_history SET animal_id=b.id WHERE animal_id=a.id AND NOT EXISTS(SELECT 1 FROM public.species_natural_history WHERE animal_id=b.id);
  IF a.taxon_id IS NOT NULL AND b.taxon_id IS NOT NULL AND a.taxon_id<>b.taxon_id AND NOT EXISTS(SELECT 1 FROM public.animals WHERE taxon_id=a.taxon_id AND id<>a.id) THEN
   INSERT INTO public.collection_taxa(collection_id,taxon_id,is_core,created_at) SELECT collection_id,b.taxon_id,is_core,created_at FROM public.collection_taxa WHERE taxon_id=a.taxon_id ON CONFLICT DO NOTHING;
   DELETE FROM public.collection_taxa WHERE taxon_id=a.taxon_id;
   UPDATE public.taxa SET merged_into=b.taxon_id,collectible=false,status='deprecated',updated_at=now() WHERE id=a.taxon_id;
  END IF;
  DELETE FROM public.animal_merge_map WHERE old_name=b.name;
  UPDATE public.animal_merge_map SET new_name=b.name WHERE new_name=a.name AND old_name<>b.name;
  INSERT INTO public.animal_merge_map(old_name,new_name,mode) VALUES(a.name,b.name,'rename') ON CONFLICT(old_name) DO UPDATE SET new_name=excluded.new_name;
  DELETE FROM public.species_profiles WHERE animal_name=a.name;
  -- Retire the duplicate before updating photos: the canonical-name trigger
  -- otherwise picks the oldest tile and silently restores the source name.
  DELETE FROM public.animals WHERE id=a.id;
  FOR photo IN SELECT id FROM public.captures WHERE animal_name=a.name LOOP
   PERFORM public.reclassify_generic_capture_to_reference(photo.id,b.id,batch);
  END LOOP;
  UPDATE public.captures SET taxon_id=b.taxon_id WHERE id IN (SELECT row_key::uuid FROM public.catalogue_update_snapshots WHERE batch_key=batch AND relation_name='captures' AND row_data->>'animal_name'=a.name);
  IF EXISTS(SELECT 1 FROM public.captures WHERE animal_name=a.name) THEN RAISE EXCEPTION 'Source not empty'; END IF;
 END LOOP;
 FOR m IN SELECT row_key old_name,row_data->>'new' new_name FROM public.catalogue_update_snapshots WHERE batch_key=batch AND relation_name='approved_mapping' AND row_data->>'mode'='rename' LOOP
  -- This existing helper snapshots and updates all legacy name references.
  INSERT INTO public.catalogue_update_snapshots(batch_key,relation_name,row_key,row_data)
  SELECT batch,'species_favorites',id::text,to_jsonb(z) FROM public.species_favorites z WHERE animal_name=m.old_name ON CONFLICT DO NOTHING;
  INSERT INTO public.catalogue_update_snapshots(batch_key,relation_name,row_key,row_data)
  SELECT batch,'progression',user_id::text,jsonb_build_object('xp',xp,'level',level) FROM public.profiles WHERE user_id IN (SELECT user_id FROM public.captures WHERE animal_name=m.old_name) ON CONFLICT DO NOTHING;
  PERFORM public.apply_approved_catalogue_rename(batch,m.old_name);
  UPDATE public.species_favorites SET animal_name=m.new_name WHERE animal_name=m.old_name;
 END LOOP;
 INSERT INTO public.catalogue_update_snapshots(batch_key,relation_name,row_key,row_data)
 SELECT batch,'animals',id::text,to_jsonb(z) FROM public.animals z WHERE name IN ('Beaglier','Gecko à queue de feuille','Stourne bronzé') ON CONFLICT DO NOTHING;
 UPDATE public.animals SET name_en='Beaglier' WHERE name='Beaglier' AND scientific_name='Canis lupus familiaris';
 UPDATE public.animals SET name_en='Henkel''s leaf-tailed gecko' WHERE name='Gecko à queue de feuille' AND scientific_name='Uroplatus henkeli';
 UPDATE public.animals SET name_en='Asian glossy starling' WHERE name='Stourne bronzé' AND scientific_name='Aplonis panayensis';

 -- Concrete postconditions abort the entire batch on any loss or wrong identity.
 IF EXISTS(SELECT 1 FROM public.catalogue_update_snapshots s LEFT JOIN public.captures c ON c.id=s.row_key::uuid WHERE s.batch_key=batch AND s.relation_name='captures' AND (c.id IS NULL OR c.image_url IS DISTINCT FROM s.row_data->>'image_url' OR c.status IS DISTINCT FROM s.row_data->>'status' OR c.xp_awarded IS DISTINCT FROM (s.row_data->>'xp_awarded')::boolean)) THEN RAISE EXCEPTION 'Photos/status/XP changed'; END IF;
 IF EXISTS(SELECT 1 FROM public.catalogue_update_snapshots s JOIN public.profiles p ON p.user_id=s.row_key::uuid WHERE s.batch_key=batch AND s.relation_name='progression' AND (p.xp IS DISTINCT FROM (s.row_data->>'xp')::integer OR p.level IS DISTINCT FROM (s.row_data->>'level')::integer)) THEN RAISE EXCEPTION 'Progression changed'; END IF;
 IF EXISTS(SELECT 1 FROM public.animals WHERE name IN ('Olios','Hamster domestique','Lézard à queue épineuse','Étourneau luisant','Pigeon roseicapille','Syritta pipiens','Stourne bronze','Alano espagnole')) THEN RAISE EXCEPTION 'Old tile remains'; END IF;
 IF (SELECT count(*) FROM public.animals WHERE name IN ('Araignée-chasseuse','Hamster doré','Fouette-queue épineux','Stourne bronzé','Ptilope à diadème','Syrphe porte-pipe','Alano espagnol'))<>7 THEN RAISE EXCEPTION 'Target tile missing'; END IF;
END $$;
COMMIT;
