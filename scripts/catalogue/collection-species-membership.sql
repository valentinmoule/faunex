-- Biological membership is specific to themed collections; catalogue identities stay separate.
CREATE OR REPLACE FUNCTION public.collection_species_key(p_name text, p_scientific text)
RETURNS text LANGUAGE plpgsql IMMUTABLE SET search_path=public AS $fn$
DECLARE s text:=btrim(public.normalize_animal_label(p_scientific));
 n text:=btrim(public.normalize_animal_label(p_name)); parts text[]; binomial text; wild boolean; domestic boolean;
BEGIN
 parts:=string_to_array(s,' ');
 IF coalesce(array_length(parts,1),0)<2 OR parts[2] IN ('sp','spp','species') THEN RETURN ''; END IF;
 binomial:=parts[1]||' '||parts[2];
 IF binomial='canis familiaris' THEN binomial:='canis lupus'; END IF;
 IF s LIKE 'felis silvestris catus%' THEN binomial:='felis catus'; END IF;
 domestic:=s ~ '\m(domesticus|domestica|domesticum|familiaris)\M' OR coalesce(n,'') ~ '\mdomestiques?\M';
 wild:=CASE binomial
  WHEN 'sus scrofa' THEN coalesce(n,'') ~ '\msanglier\M'
  WHEN 'anas platyrhynchos' THEN coalesce(n,'') ~ '\mcolvert\M'
  WHEN 'anser anser' THEN coalesce(n,'') ~ '\moie cendree\M'
  WHEN 'columba livia' THEN coalesce(n,'') ~ '\mpigeon biset\M'
  WHEN 'rattus norvegicus' THEN coalesce(n,'') ~ '\m(rat brun|surmulot)\M'
  WHEN 'oryctolagus cuniculus' THEN coalesce(n,'') ~ '\m(lapin de garenne|lapin sauvage)\M'
  WHEN 'gallus gallus' THEN coalesce(n,'') ~ '\mcoq bankiva\M'
  WHEN 'canis lupus' THEN coalesce(n,'') ~ '\mloup\M'
  ELSE NULL END;
 RETURN CASE WHEN wild IS NULL THEN binomial ELSE binomial||CASE WHEN wild AND NOT domestic THEN ':wild' ELSE ':domestic' END END;
END $fn$;
REVOKE ALL ON FUNCTION public.collection_species_key(text,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.collection_species_key(text,text) TO service_role;

-- Change only the themed-collection branch of the effective eligibility function.
DO $patch$
DECLARE definition text; old_branch text; new_branch text;
BEGIN
 SELECT pg_get_functiondef('public.reward_eligibility(text,text)'::regprocedure) INTO definition;
 old_branch:=substring(definition FROM strpos(definition,' WITH tc AS (SELECT * FROM public.themed_collections')
  FOR strpos(definition,' IF total>=2 AND captured>=total THEN RETURN LEAST(500,100+total*20); END IF;')-strpos(definition,' WITH tc AS (SELECT * FROM public.themed_collections'));
 IF old_branch IS NULL OR length(old_branch)<100 OR old_branch NOT LIKE '%members AS%' THEN RAISE EXCEPTION 'Unexpected themed reward branch'; END IF;
 new_branch:=$branch$
 WITH tc AS (SELECT * FROM public.themed_collections t WHERE t.id::text=substring(p_badge_id FROM 18) AND t.published AND t.event_kind='collection' AND coalesce(t.min_level,1)<=coalesce((SELECT level FROM public.profiles WHERE user_id=u),1)),
 refs AS (SELECT DISTINCT btrim(public.normalize_animal_label(label)) AS label,a.name,
   public.collection_species_key(a.name,a.scientific_name) AS species_key
   FROM tc CROSS JOIN LATERAL unnest(tc.species_names) label
   JOIN public.animals a ON btrim(public.normalize_animal_label(a.name))=btrim(public.normalize_animal_label(label))
    OR btrim(public.normalize_animal_label(a.scientific_name))=btrim(public.normalize_animal_label(label))),
 own AS (SELECT DISTINCT a.name,public.collection_species_key(a.name,a.scientific_name) AS species_key
   FROM public.captures c JOIN public.animals a ON btrim(public.normalize_animal_label(c.animal_name))=btrim(public.normalize_animal_label(a.name))
   WHERE c.user_id=u AND c.status='approved'),
 slots AS (SELECT r.label,bool_or(EXISTS(SELECT 1 FROM own o
   WHERE btrim(public.normalize_animal_label(o.name))=btrim(public.normalize_animal_label(r.name))
    OR (r.species_key<>'' AND o.species_key=r.species_key))) AS owned FROM refs r GROUP BY r.label)
 SELECT count(*),count(*) FILTER(WHERE owned) INTO total,captured FROM slots;
$branch$;
 EXECUTE replace(definition,old_branch,new_branch);
END $patch$;
