CREATE OR REPLACE FUNCTION public.profile_mentions_other_species(p_target text, p_text text)
 RETURNS boolean LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO public AS $function$
DECLARE k text := 'faunex.pmos_' || md5(coalesce(p_target,'') || chr(1) || left(coalesce(p_text,''),500)); v text; r boolean;
BEGIN
 v := current_setting(k, true);
 IF v IN ('t','f') THEN RETURN v='t'; END IF;
 SELECT EXISTS (SELECT 1 FROM public.animals a
 WHERE length(a.name)>8
 AND left(coalesce(p_text,''),500) ILIKE '%' || a.name || '%'
 AND a.scientific_name ~ '^[A-Z][a-z]+ [a-z-]+'
 AND public.normalize_animal_label(a.name) <> public.normalize_animal_label(p_target)
 AND position(public.normalize_animal_label(a.name) in public.normalize_animal_label(p_target))=0
 -- A generic domestic parent may be mentioned by one of its breeds.
 -- Compare the biological binomial, ignoring the domestic third epithet.
 -- This exception is deliberately one-way and never permits a different breed.
 AND NOT (public.normalize_animal_label(a.name) ~ ' domestique$'
 AND EXISTS (SELECT 1 FROM public.animals target
 WHERE public.normalize_animal_label(target.name)=public.normalize_animal_label(p_target)
 AND public.is_shared_domestic_binomial(target.scientific_name)
 AND public.is_shared_domestic_binomial(a.scientific_name)
 AND lower(substring(btrim(target.scientific_name) from '^[A-Za-z]+ [a-z-]+'))
   = lower(substring(btrim(a.scientific_name) from '^[A-Za-z]+ [a-z-]+'))))
 -- A shared scientific identity does not make two domestic breeds interchangeable.
 AND NOT EXISTS (SELECT 1 FROM public.animals target
 WHERE public.normalize_animal_label(target.name)=public.normalize_animal_label(p_target)
 AND lower(btrim(target.scientific_name))=lower(btrim(a.scientific_name))
 AND NOT public.is_shared_domestic_binomial(target.scientific_name))
 AND NOT EXISTS (SELECT 1 FROM public.animal_merge_map m
 WHERE public.normalize_animal_label(m.old_name)=public.normalize_animal_label(a.name)
 AND public.normalize_animal_label(m.new_name)=public.normalize_animal_label(p_target))
 ) INTO r;
 PERFORM set_config(k, CASE WHEN r THEN 't' ELSE 'f' END, true);
 RETURN r;
END $function$;