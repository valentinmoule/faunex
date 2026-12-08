import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { fetchAllRows } from '@/lib/fetchAll';
import { computeYearRecap, PIONEER_MAX_RANK, type RecapCapture } from '@/lib/yearRecap';

/** Données du récap annuel de l'explorateur connecté (chargées à l'ouverture de la carte). */
export const useYearRecap = (userId: string | undefined, year: number | null) =>
  useQuery({
    queryKey: ['year-recap', userId, year],
    enabled: !!userId && !!year,
    staleTime: 10 * 60 * 1000,
    queryFn: async () => {
      const from = `${year}-01-01T00:00:00+01:00`;
      const to = `${year! + 1}-01-01T00:00:00+01:00`;
      const [caps, pion] = await Promise.all([
        fetchAllRows<RecapCapture>((a, b) => supabase.from('captures')
          .select('animal_name, scientific_name, category, rarity, image_url, location, latitude, longitude, created_at')
          .eq('user_id', userId!).eq('status', 'approved').gte('created_at', from).lt('created_at', to)
          .order('created_at').range(a, b) as any),
        supabase.rpc('my_year_pioneer_species', { p_year: year! }),
      ]);
      const recap = computeYearRecap((caps.data || []) as RecapCapture[], year!);
      const pioneers = ((pion.data || []) as Array<{ animal_name: string; rank: number }>).filter(p => p.rank <= PIONEER_MAX_RANK);
      return { recap, pioneers };
    },
  });
