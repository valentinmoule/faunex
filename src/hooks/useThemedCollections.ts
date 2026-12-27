import { useCallback, useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { isThemeActive, type ThemedCollection, type ThemeSpecies } from '@/lib/themedCollections';

/** Themed collections created by admins. `all` also returns drafts (admin only via RLS). */
export function useThemedCollections(opts: { all?: boolean } = {}) {
  const [collections, setCollections] = useState<ThemedCollection[]>([]);
  const [loaded, setLoaded] = useState(false);

  const reload = useCallback(async () => {
    const { data, error } = await supabase
      .from('themed_collections')
      .select('*')
      .order('sort_order', { ascending: true })
      .order('created_at', { ascending: false });
    if (!error && data) {
      const rows = data as unknown as ThemedCollection[];
      setCollections(opts.all ? rows : rows.filter((c) => c.event_kind !== 'advent' && isThemeActive(c)));
    }
    setLoaded(true);
  }, [opts.all]);

  useEffect(() => { void reload(); }, [reload]);

  return { collections, loaded, reload };
}

/** Resolve only the reference names of pinned boosters, not the entire catalogue. */
export function useThemeSpeciesCatalogue(collections: ThemedCollection[]) {
  const names = [...new Set(collections.flatMap((c) => c.species_names))].sort();
  return useQuery({
    queryKey: ['theme-species-catalogue', names],
    enabled: names.length > 0,
    staleTime: 5 * 60 * 1000,
    queryFn: async (): Promise<ThemeSpecies[]> => {
      const rows: ThemeSpecies[] = [];
      for (let i = 0; i < names.length; i += 100) {
        // Unique names bound each chunk below the Data API limit.
        const { data, error } = await supabase.from('animals')
          .select('name, scientific_name, category, rarity').in('name', names.slice(i, i + 100));
        if (error) throw error;
        rows.push(...(data || []));
      }
      return rows;
    },
  });
}
