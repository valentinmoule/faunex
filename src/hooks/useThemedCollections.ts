import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { isThemeActive, type ThemedCollection, type ThemeSpecies } from '@/lib/themedCollections';

/** Active themed collections, excluding Advent calendars. */
export function useThemedCollections() {
  const [collections, setCollections] = useState<ThemedCollection[]>([]);

  useEffect(() => {
    let active = true;
    void supabase
      .from('themed_collections')
      .select('*')
      .order('sort_order', { ascending: true })
      .order('created_at', { ascending: false })
      .then(({ data, error }) => {
        if (!active || error || !data) return;
        const rows = data as unknown as ThemedCollection[];
        setCollections(rows.filter((c) => c.event_kind !== 'advent' && isThemeActive(c)));
      });
    return () => { active = false; };
  }, []);

  return { collections };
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
