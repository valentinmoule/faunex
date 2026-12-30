import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { deviceSeasonZone } from '@/lib/seasonJournal';

const HINT_KEY = 'faunex.seasonJournal';
const queryKey = (userId?: string) => ['season-journal-pref', userId];

/** Dernier réglage connu sur cet appareil : évite que la carte apparaisse puis disparaisse ; le profil reste la référence. */
const readHint = (userId: string): boolean | undefined => {
  try {
    const raw = localStorage.getItem(`${HINT_KEY}.${userId}`);
    return raw === null ? undefined : raw === '1';
  } catch { return undefined; }
};
const writeHint = (userId: string, shown: boolean) => {
  try { localStorage.setItem(`${HINT_KEY}.${userId}`, shown ? '1' : '0'); } catch { /* stockage indisponible */ }
};

/** Préférence privée « afficher le Journal des saisons », lue sur le profil du compte ; `undefined` tant qu'elle est inconnue. */
export const useSeasonJournalPref = (userId?: string) => {
  const queryClient = useQueryClient();
  const { data } = useQuery({
    queryKey: queryKey(userId),
    enabled: !!userId,
    staleTime: 5 * 60_000,
    placeholderData: () => (userId ? readHint(userId) : undefined),
    queryFn: async () => {
      const { data: profile, error } = await supabase.rpc('get_my_profile');
      if (error) throw error;
      const row = profile as { show_season_journal?: boolean; season_zone?: string | null } | null;
      const shown = row?.show_season_journal ?? true;
      // Zone du téléphone gardée sur le compte : la notification mensuelle annonce la bonne saison.
      const zone = deviceSeasonZone();
      if (row && row.season_zone !== zone) await supabase.from('profiles').update({ season_zone: zone }).eq('user_id', userId!);
      writeHint(userId!, shown);
      return shown;
    },
  });

  const setShown = async (shown: boolean) => {
    if (!userId) return false;
    const previous = queryClient.getQueryData<boolean>(queryKey(userId));
    queryClient.setQueryData(queryKey(userId), shown);
    const { error } = await supabase.from('profiles').update({ show_season_journal: shown }).eq('user_id', userId);
    if (error) { queryClient.setQueryData(queryKey(userId), previous); return false; }
    writeHint(userId, shown);
    return true;
  };

  return { shown: data, setShown };
};
