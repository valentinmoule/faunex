DELETE FROM public.card_effect_catalogue WHERE id IN ('natural-depth','prism-depth');
INSERT INTO public.card_effect_catalogue(id,category,depth,sort_order) VALUES ('radiant','holographic',false,14),('nacre','holographic',false,15);
DROP TABLE IF EXISTS public.capture_effect_media;