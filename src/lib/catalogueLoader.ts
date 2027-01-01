import { supabase } from '@/integrations/supabase/client';
import { readCatalogueCache, writeCatalogueCache, type CatalogueEntry } from '@/lib/bestiaryCache';

type CatalogueLoad = { first: Promise<CatalogueEntry[]>; complete: Promise<CatalogueEntry[]> };
let inFlight: CatalogueLoad | null = null;

/** One catalogue read shared by the grid and badges; never cache an incomplete download. */
export function loadCatalogue(): CatalogueLoad {
  if (inFlight) return inFlight;
  const cached = readCatalogueCache();
  if (cached?.fresh) {
    const entries = Promise.resolve(cached.entries);
    return { first: entries, complete: entries };
  }
  const pageSize = 1000;
  const page = async (index: number): Promise<CatalogueEntry[]> => {
    const { data, error } = await supabase.from('animals')
      .select('name, scientific_name, rarity, category, species_number')
      .order('name').order('scientific_name').order('id')
      .range(index * pageSize, (index + 1) * pageSize - 1);
    if (error) throw error;
    return (data || []) as CatalogueEntry[];
  };
  const count = Promise.resolve(supabase.from('animals').select('*', { count: 'exact', head: true }));
  const first = cached ? Promise.resolve(cached.entries) : page(0);
  const complete = (async () => {
    const result = await count;
    if (result.error || result.count == null) throw result.error || new Error('Catalogue count unavailable');
    if (cached && result.count === cached.count) {
      writeCatalogueCache(cached.entries, cached.count);
      return cached.entries;
    }
    let entries = cached ? await page(0) : await first;
    const pages = Math.ceil(result.count / pageSize);
    for (let index = 1; index < pages; index += 2) {
      const batch = await Promise.all([page(index), ...(index + 1 < pages ? [page(index + 1)] : [])]);
      entries = entries.concat(...batch);
    }
    if (entries.length !== result.count) throw new Error('Incomplete catalogue; keeping previous cache');
    writeCatalogueCache(entries, result.count);
    return entries;
  })();
  inFlight = { first, complete };
  // Attach rejection handlers immediately: captures can take longer than catalogue reads.
  void first.catch(() => {});
  void complete.then(() => { inFlight = null; }, () => { inFlight = null; });
  return inFlight;
}
