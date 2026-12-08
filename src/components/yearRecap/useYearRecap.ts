import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { fetchAllRows } from '@/lib/fetchAll';
import { computeYearRecap, attachPioneerPhotos, type RecapCapture } from '@/lib/yearRecap';

/** Données du récap annuel de l'explorateur connecté (chargées à l'ouverture de la carte). */
export const useYearRecap = (userId: string | undefined, year: number | null) =>
  useQuery({
    queryKey: ['year-recap', userId, year],
    enabled: !!userId && !!year,
    staleTime: 10 * 60 * 1000,
    queryFn: async () => {
      if (!userId || !year) throw new Error('Recap requires an account and year');
      const from = `${year}-01-01T00:00:00+01:00`;
      const to = `${year + 1}-01-01T00:00:00+01:00`;
      const [caps, pion, profile] = await Promise.all([
        fetchAllRows<RecapCapture>((a, b) => supabase.from('captures')
          .select('animal_name, scientific_name, category, rarity, image_url, location, created_at')
          .eq('user_id', userId).eq('status', 'approved').gte('created_at', from).lt('created_at', to)
          .order('created_at').range(a, b) as any),
        supabase.rpc('my_year_pioneer_species', { p_year: year }),
        supabase.rpc('get_my_profile'),
      ]);
      if (profile.error) throw profile.error;
      const recap = computeYearRecap((caps.data || []) as RecapCapture[], year, profile.data?.level ?? 1);
      const pioneers = attachPioneerPhotos((caps.data || []) as RecapCapture[], (pion.data || []) as Array<{ animal_name: string; rank: number }>);
      return { recap, pioneers };
    },
  });
