CREATE OR REPLACE FUNCTION public.catalogue_merge_duplicate_tile(p_batch text, p_old text, p_old_sci text, p_new text, p_new_sci text, p_keep_source_rarity boolean DEFAULT false)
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
END $function$
;
CREATE OR REPLACE FUNCTION public.catalogue_fix_tile_identity(p_batch text, p_name text, p_old_sci text, p_new_sci text, p_new_name text DEFAULT NULL::text)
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
 UPDATE public.species_pages SET animal_name=n,scientific_name=s,updated_at=now() WHERE animal_name=a.name;
 UPDATE public.species_reports SET scientific_name=s WHERE species_name=n;
 FOR photo IN SELECT id FROM public.captures WHERE animal_name IN (a.name,n) AND (animal_name<>n OR scientific_name IS DISTINCT FROM s) LOOP
  PERFORM public.moderation_force_apply_capture(photo.id,jsonb_build_object('animal_name',n,'scientific_name',s));
 END LOOP;
 IF EXISTS(SELECT 1 FROM public.captures c JOIN public.catalogue_update_snapshots snap ON snap.batch_key=p_batch AND snap.relation_name='captures' AND snap.row_key=c.id::text AND snap.row_data->>'animal_name'=a.name WHERE c.animal_name<>n OR c.scientific_name IS DISTINCT FROM s) THEN RAISE EXCEPTION 'Photo identity conflict: %',p_name; END IF;
 RETURN n;
END $function$
;
CREATE OR REPLACE FUNCTION public.apply_approved_catalogue_rename(p_batch text, p_old text)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE r jsonb; a public.animals%ROWTYPE; n text; s text;
BEGIN
SELECT row_data INTO r FROM public.catalogue_update_snapshots WHERE batch_key=p_batch AND relation_name='approved_mapping' AND row_key=p_old;
IF r IS NULL THEN RAISE EXCEPTION 'Unapproved catalogue mapping'; END IF;
n:=r->>'new'; s:=r->>'sci';
SELECT * INTO a FROM public.animals WHERE name=p_old AND scientific_name=s FOR UPDATE;
IF a.id IS NULL THEN RETURN 'already applied or absent'; END IF;
IF EXISTS(SELECT 1 FROM public.animals WHERE lower(name)=lower(n) AND id<>a.id) THEN RAISE EXCEPTION 'Target name occupied: %',n; END IF;
INSERT INTO public.catalogue_update_snapshots SELECT p_batch,'animals',a.id::text,to_jsonb(a),now() ON CONFLICT DO NOTHING;
INSERT INTO public.catalogue_update_snapshots SELECT p_batch,'captures',c.id::text,to_jsonb(c),now() FROM public.captures c WHERE c.animal_name=p_old ON CONFLICT DO NOTHING;
INSERT INTO public.catalogue_update_snapshots SELECT p_batch,'taxa',t.id::text,to_jsonb(t),now() FROM public.taxa t WHERE t.id=a.taxon_id OR (t.vernacular_name=p_old AND t.scientific_name=s) ON CONFLICT DO NOTHING;
INSERT INTO public.catalogue_update_snapshots SELECT p_batch,'species_profiles',sp.id::text,to_jsonb(sp),now() FROM public.species_profiles sp WHERE sp.animal_name IN (p_old,n) ON CONFLICT DO NOTHING;
INSERT INTO public.catalogue_update_snapshots SELECT p_batch,'animal_merge_map',m.old_name,to_jsonb(m),now() FROM public.animal_merge_map m WHERE m.old_name=n OR m.new_name=p_old OR m.old_name=p_old ON CONFLICT DO NOTHING;
INSERT INTO public.catalogue_update_snapshots SELECT p_batch,'animal_departments',d.department_code||':'||d.animal_name,to_jsonb(d),now() FROM public.animal_departments d WHERE d.animal_name=p_old ON CONFLICT DO NOTHING;
INSERT INTO public.catalogue_update_snapshots SELECT p_batch,'themed_collections',t.id::text,to_jsonb(t),now() FROM public.themed_collections t WHERE p_old=ANY(t.species_names) ON CONFLICT DO NOTHING;
INSERT INTO public.catalogue_update_snapshots SELECT p_batch,'species_pages',sp.slug,to_jsonb(sp),now() FROM public.species_pages sp WHERE sp.animal_name=p_old ON CONFLICT DO NOTHING;
INSERT INTO public.catalogue_update_snapshots SELECT p_batch,'species_reports',sp.id::text,to_jsonb(sp),now() FROM public.species_reports sp WHERE sp.species_name=p_old ON CONFLICT DO NOTHING;
DELETE FROM public.animal_merge_map WHERE old_name=n;
UPDATE public.taxa SET vernacular_name=n,updated_at=now() WHERE id=a.taxon_id OR (vernacular_name=p_old AND scientific_name=s);
UPDATE public.animals SET name=n WHERE id=a.id;
-- Descriptions are the same species; retain their prose to avoid expensive revalidation and invalidate EN only if source changed.
-- Remove a conflicting destination profile from a different scientific identity, after snapshotting it.
DELETE FROM public.species_profiles WHERE animal_name=n AND scientific_name IS DISTINCT FROM s;
DELETE FROM public.species_profiles sp WHERE sp.animal_name=p_old AND sp.scientific_name=s AND EXISTS(SELECT 1 FROM public.species_profiles t WHERE t.normalized_name=public.normalize_animal_label(n) AND t.id<>sp.id);
UPDATE public.species_profiles SET animal_name=n,normalized_name=public.normalize_animal_label(n) WHERE animal_name=p_old AND scientific_name=s;
UPDATE public.captures SET animal_name=n WHERE animal_name=p_old AND scientific_name=s;
INSERT INTO public.animal_departments(animal_name,department_code,created_at,taxon_id) SELECT n,department_code,created_at,taxon_id FROM public.animal_departments WHERE animal_name=p_old ON CONFLICT DO NOTHING;
DELETE FROM public.animal_departments WHERE animal_name=p_old;
UPDATE public.themed_collections SET species_names=array_replace(species_names,p_old,n) WHERE p_old=ANY(species_names);
UPDATE public.species_pages SET animal_name=n,updated_at=now() WHERE animal_name=p_old AND scientific_name=s;
UPDATE public.species_reports SET species_name=n WHERE species_name=p_old;
UPDATE public.animal_merge_map SET new_name=n WHERE new_name=p_old AND old_name<>n;
INSERT INTO public.animal_merge_map(old_name,new_name,mode) VALUES(p_old,n,'rename') ON CONFLICT(old_name) DO UPDATE SET new_name=excluded.new_name;
RETURN n;
END $function$
;
CREATE OR REPLACE FUNCTION public.admin_reported_species_action_impl(p_report_ids uuid[], p_animal_id uuid, p_expected_name text, p_expected_scientific text, p_action text, p_value text DEFAULT NULL::text, p_target_id uuid DEFAULT NULL::uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE a public.animals%ROWTYPE; b public.animals%ROWTYPE; n text; s text; batch text; affected integer; target_taxon uuid;
BEGIN
 IF auth.uid() IS NULL OR NOT public.is_staff(auth.uid()) THEN RAISE EXCEPTION 'NOT_AUTHORIZED' USING ERRCODE='42501'; END IF;
 IF p_action NOT IN ('vernacular','scientific','merge') THEN RAISE EXCEPTION 'INVALID_ACTION'; END IF;
 LOCK TABLE public.animals, public.captures IN SHARE ROW EXCLUSIVE MODE;
 SELECT * INTO a FROM public.animals WHERE id=p_animal_id FOR UPDATE;
 IF a.id IS NULL OR a.name IS DISTINCT FROM p_expected_name OR coalesce(a.scientific_name,'')<>coalesce(p_expected_scientific,'') THEN RAISE EXCEPTION 'STALE_SPECIES'; END IF;
 PERFORM 1 FROM public.species_reports WHERE id=ANY(p_report_ids) AND status='pending' AND lower(species_name)=lower(a.name) FOR UPDATE;
 GET DIAGNOSTICS affected=ROW_COUNT;
 IF affected<>coalesce(array_length(p_report_ids,1),0) THEN RAISE EXCEPTION 'STALE_REPORT'; END IF;
 n:=a.name; s:=a.scientific_name; target_taxon:=a.taxon_id;
 IF p_action='merge' THEN
  SELECT * INTO b FROM public.animals WHERE id=p_target_id FOR UPDATE;
  IF b.id IS NULL OR b.id=a.id THEN RAISE EXCEPTION 'INVALID_TARGET'; END IF;
  IF (a.scientific_name IN ('Oedipoda germanica','Oedipoda caerulescens','Sphingonotus caerulans') AND b.scientific_name IN ('Oedipoda germanica','Oedipoda caerulescens','Sphingonotus caerulans') AND a.scientific_name<>b.scientific_name)
   OR (a.scientific_name IN ('Chorthippus binotatus','Omocestus viridulus') AND b.scientific_name IN ('Chorthippus binotatus','Omocestus viridulus') AND a.scientific_name<>b.scientific_name)
   OR (a.scientific_name IN ('Chrysiptera hemicyanea','Chrysiptera parasema') AND b.scientific_name IN ('Chrysiptera hemicyanea','Chrysiptera parasema') AND a.scientific_name<>b.scientific_name)
   OR (a.scientific_name IN ('Candoia paulsoni','Bothrochilus boa') AND b.scientific_name IN ('Candoia paulsoni','Bothrochilus boa') AND a.scientific_name<>b.scientific_name) THEN RAISE EXCEPTION 'DISTINCT_SPECIES'; END IF;
  UPDATE public.captures z SET status='rejected' WHERE z.id IN (
   SELECT id FROM (SELECT x.id, row_number() OVER (PARTITION BY x.user_id ORDER BY x.created_at DESC, x.id DESC) rn
    FROM public.captures x WHERE x.status IN ('approved','pending_review') AND (lower(btrim(x.animal_name))=lower(btrim(a.name)) OR lower(btrim(x.animal_name))=lower(btrim(b.name)))
    AND x.user_id IN (SELECT p.user_id FROM public.captures p JOIN public.captures q ON p.user_id=q.user_id WHERE lower(btrim(p.animal_name))=lower(btrim(a.name)) AND lower(btrim(q.animal_name))=lower(btrim(b.name)) AND p.status IN ('approved','pending_review') AND q.status IN ('approved','pending_review'))) r WHERE rn>1);
  n:=b.name; s:=b.scientific_name; target_taxon:=b.taxon_id;
 ELSE
  IF length(btrim(coalesce(p_value,''))) NOT BETWEEN 1 AND 200 THEN RAISE EXCEPTION 'INVALID_NAME'; END IF;
  IF p_action='vernacular' THEN n:=btrim(p_value); ELSE s:=btrim(p_value); END IF;
  IF n=a.name AND s IS NOT DISTINCT FROM a.scientific_name THEN RAISE EXCEPTION 'NO_CHANGE'; END IF;
  IF EXISTS(SELECT 1 FROM public.animals z WHERE z.id<>a.id AND lower(z.name)=lower(n)) THEN RAISE EXCEPTION 'NAME_EXISTS'; END IF;
 END IF;
 batch:='report-action:'||gen_random_uuid()::text;
 INSERT INTO public.catalogue_update_snapshots(batch_key,relation_name,row_key,row_data) VALUES(batch,'action',auth.uid()::text,jsonb_build_object('action',p_action,'value',p_value,'target',p_target_id,'reports',p_report_ids));
 INSERT INTO public.catalogue_update_snapshots(batch_key,relation_name,row_key,row_data) SELECT batch,'animals',id::text,to_jsonb(z) FROM public.animals z WHERE id IN (a.id,b.id);
 INSERT INTO public.catalogue_update_snapshots(batch_key,relation_name,row_key,row_data) SELECT batch,'captures',id::text,to_jsonb(z) FROM public.captures z WHERE lower(animal_name)=lower(a.name);
 INSERT INTO public.catalogue_update_snapshots(batch_key,relation_name,row_key,row_data) SELECT batch,'species_profiles',id::text,to_jsonb(z) FROM public.species_profiles z WHERE animal_name IN (a.name,n);
 UPDATE public.species_reports z SET status='dismissed' WHERE n<>a.name AND lower(z.species_name)=lower(n) AND z.status='pending' AND NOT (z.id=ANY(p_report_ids)) AND EXISTS(SELECT 1 FROM public.species_reports t WHERE t.user_id=z.user_id AND lower(t.species_name)=lower(a.name) AND t.status='pending');
 UPDATE public.species_reports SET species_name=n,scientific_name=s WHERE lower(species_name)=lower(a.name);
 IF p_action<>'merge' THEN
  DELETE FROM public.animal_merge_map WHERE lower(old_name)=lower(n);
  UPDATE public.taxa SET vernacular_name=n,scientific_name=s,updated_at=now() WHERE id=a.taxon_id AND (vernacular_name=a.name OR NOT EXISTS(SELECT 1 FROM public.animals z WHERE z.taxon_id=a.taxon_id AND z.id<>a.id));
  UPDATE public.animals SET name=n,scientific_name=s WHERE id=a.id;
  IF NOT EXISTS(SELECT 1 FROM public.animals WHERE id=a.id AND name=n AND scientific_name IS NOT DISTINCT FROM s) THEN RAISE EXCEPTION 'IDENTITY_CONFLICT'; END IF;
  -- Une description orpheline (fiche supprimée ou fusionnée) peut encore porter le
  -- nouveau nom normalisé : elle bloquait tout renommage vers ce nom (23505).
  IF EXISTS(SELECT 1 FROM public.species_profiles z JOIN public.animals y ON y.name=z.animal_name WHERE z.normalized_name=public.normalize_animal_label(n) AND z.animal_name<>a.name AND y.id<>a.id) THEN RAISE EXCEPTION 'NAME_EXISTS'; END IF;
  INSERT INTO public.catalogue_update_snapshots(batch_key,relation_name,row_key,row_data) SELECT batch,'species_profiles',id::text,to_jsonb(z) FROM public.species_profiles z WHERE z.normalized_name=public.normalize_animal_label(n) AND z.animal_name<>a.name ON CONFLICT DO NOTHING;
  DELETE FROM public.species_profiles WHERE normalized_name=public.normalize_animal_label(n) AND animal_name<>a.name;
  UPDATE public.species_profiles SET animal_name=n,normalized_name=public.normalize_animal_label(n),scientific_name=s,normalized_scientific=public.normalize_animal_label(s),description_en=NULL,habitat_en=NULL,diet_en=NULL,fun_fact_en=NULL,translated_en_at=NULL,updated_at=now() WHERE animal_name=a.name;
  IF p_action='scientific' THEN DELETE FROM public.species_natural_history WHERE animal_id=a.id; END IF;
 ELSE
  IF a.taxon_id IS NOT NULL AND target_taxon IS NOT NULL AND a.taxon_id<>target_taxon AND NOT EXISTS(SELECT 1 FROM public.animals z WHERE z.taxon_id=a.taxon_id AND z.id<>a.id) THEN
   UPDATE public.taxa SET merged_into=target_taxon,collectible=false,status='deprecated',updated_at=now() WHERE id=a.taxon_id;
   INSERT INTO public.collection_taxa(collection_id,taxon_id,is_core,created_at) SELECT collection_id,target_taxon,is_core,created_at FROM public.collection_taxa WHERE taxon_id=a.taxon_id ON CONFLICT(collection_id,taxon_id) DO NOTHING;
   DELETE FROM public.collection_taxa WHERE taxon_id=a.taxon_id;
   UPDATE public.animal_departments SET taxon_id=target_taxon WHERE taxon_id=a.taxon_id;
  END IF;
  INSERT INTO public.eclats_species_redirects(old_animal_id,new_animal_id,reason) VALUES(a.id,b.id,'report merge') ON CONFLICT(old_animal_id) DO UPDATE SET new_animal_id=excluded.new_animal_id;
  UPDATE public.eclats_species_redirects SET new_animal_id=b.id WHERE new_animal_id=a.id AND old_animal_id<>b.id;
  UPDATE public.ml_dataset_events SET animal_id=b.id,taxon_id=target_taxon WHERE animal_id=a.id;
 END IF;
 IF n<>a.name THEN
  UPDATE public.animal_merge_map SET new_name=n WHERE new_name=a.name AND old_name<>n;
  INSERT INTO public.animal_merge_map(old_name,new_name,mode) VALUES(a.name,n,'rename') ON CONFLICT(old_name) DO UPDATE SET new_name=excluded.new_name;
 END IF;
 IF p_action='merge' THEN
  DELETE FROM public.animal_merge_map WHERE lower(old_name)=lower(n);
  DELETE FROM public.animals WHERE id=a.id;
 END IF;
 UPDATE public.captures SET animal_name=n,scientific_name=s,taxon_id=target_taxon WHERE lower(animal_name)=lower(a.name);
 IF EXISTS(SELECT 1 FROM public.captures c JOIN public.catalogue_update_snapshots snap ON snap.batch_key=batch AND snap.relation_name='captures' AND snap.row_key=c.id::text WHERE c.animal_name<>n OR c.scientific_name IS DISTINCT FROM s OR c.image_url IS DISTINCT FROM snap.row_data->>'image_url') THEN RAISE EXCEPTION 'IDENTITY_CONFLICT'; END IF;
 INSERT INTO public.animal_departments(animal_name,department_code,created_at,taxon_id) SELECT n,department_code,created_at,target_taxon FROM public.animal_departments WHERE animal_name=a.name ON CONFLICT DO NOTHING;
 IF n<>a.name THEN DELETE FROM public.animal_departments WHERE animal_name=a.name; END IF;
 UPDATE public.themed_collections SET species_names=ARRAY(SELECT DISTINCT unnest(array_replace(species_names,a.name,n))) WHERE a.name=ANY(species_names);
 UPDATE public.species_pages SET animal_name=n,scientific_name=s,published=false,updated_at=now() WHERE animal_name=a.name;
 IF p_action='merge' THEN
  DELETE FROM public.species_profiles WHERE animal_name=a.name;
  DELETE FROM public.animals WHERE id=a.id;
 END IF;
 RETURN jsonb_build_object('name',n,'scientific_name',s,'batch',batch);
END $function$
;
