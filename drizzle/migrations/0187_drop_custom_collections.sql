DROP TRIGGER IF EXISTS block_custom_collection_pin ON public.custom_collections;
DROP TRIGGER IF EXISTS trg_custom_collections_premium ON public.custom_collections;
DROP TABLE IF EXISTS public.custom_collection_items;
DROP TABLE IF EXISTS public.custom_collections;
DROP FUNCTION IF EXISTS public.block_custom_collection_pin();
DROP FUNCTION IF EXISTS public.enforce_premium_custom_collection();