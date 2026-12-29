-- Poissons d'aquarium courants : animaux de compagnie, jamais comptés dans l'inventaire sauvage.
CREATE OR REPLACE FUNCTION public.atlas_is_domestic(p_scientific text, p_taxon uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT lower(btrim(coalesce(p_scientific, ''))) IN (
      'canis lupus familiaris','canis familiaris','felis catus','felis silvestris catus',
      'equus caballus','equus ferus caballus','equus asinus','equus africanus asinus',
      'bos taurus','bos primigenius taurus','ovis aries','capra hircus','capra aegagrus hircus',
      'gallus gallus','carassius auratus','betta splendens','serinus canaria','neocaridina davidi',
      'cavia porcellus','mesocricetus auratus','meleagris gallopavo','coturnix japonica','pavo cristatus',
      'lama glama','vicugna pacos','camelus dromedarius','camelus bactrianus','bubalus bubalis',
      'poecilia reticulata','poecilia sphenops','poecilia latipinna','poecilia velifera',
      'xiphophorus hellerii','xiphophorus maculatus','danio rerio','paracheirodon innesi','pterophyllum scalare')
    OR lower(coalesce(p_scientific, '')) ~ '\m(domesticus|domestica|domesticum|familiaris)\M'
    OR EXISTS (SELECT 1 FROM public.taxa t WHERE t.id = p_taxon AND t.is_domestic);
$$;