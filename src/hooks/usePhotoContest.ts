import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

/** Captures named « Capture de la semaine » (small public table, cached app-wide). */
export function useContestWinnerCaptures() {
  return useQuery({
    queryKey: ['photo-contest-winner-captures'],
    staleTime: 10 * 60 * 1000,
    queryFn: async (): Promise<Set<string>> => {
      const { data } = await supabase.from('photo_contest_winners').select('capture_id');
      return new Set((data ?? []).map((r) => r.capture_id).filter(Boolean) as string[]);
    },
  });
}

export interface BallotEntry {
  entry_id: string;
  capture_id: string;
  user_id: string;
  image_url: string;
  animal_name: string;
  scientific_name: string | null;
  rarity: string;
  display_name: string | null;
  username: string | null;
  avatar_url: string | null;
  is_mine: boolean;
  voted_for: boolean;
  vote_count: number;
}

export interface ContestWinner {
  week_start: string;
  capture_id: string;
  user_id: string;
  votes: number;
  image_url: string;
  animal_name: string;
  rarity: string;
  display_name: string | null;
  username: string | null;
  avatar_url: string | null;
}

/** Monday 00:00 of the current week in Paris time, as an ISO instant (approximate for client filtering). */
export function currentContestWeekStart(now = new Date()): Date {
  const paris = new Date(now.toLocaleString('en-US', { timeZone: 'Europe/Paris' }));
  const offset = paris.getTime() - now.getTime();
  const day = (paris.getDay() + 6) % 7;
  const monday = new Date(paris);
  monday.setHours(0, 0, 0, 0);
  monday.setDate(monday.getDate() - day);
  return new Date(monday.getTime() - offset);
}

export const contestErrorKey = (message?: string) => {
  const known = ['already_voted', 'own_photo', 'voting_closed', 'already_submitted', 'not_this_week', 'not_approved', 'already_entered', 'not_owner'];
  const hit = known.find((k) => message?.includes(k));
  return `social.contest.errors.${hit ?? 'generic'}`;
};

export interface ContestMyEntry { capture_id: string; image_url: string; animal_name: string; rarity: string }
export interface ContestOverview { ballot: BallotEntry[]; winners: ContestWinner[]; myEntry: ContestMyEntry | null }

export const contestOverviewKey = (userId?: string) => ['photo-contest-overview', userId] as const;

/** Vote en cours, photos primées et participation de la semaine : alimente les pastilles du fil. */
export function useContestOverview(userId?: string) {
  return useQuery({
    queryKey: contestOverviewKey(userId),
    enabled: !!userId,
    staleTime: 60_000,
    queryFn: async (): Promise<ContestOverview> => {
      const [ballotRes, winnersRes, weekRes, entryRes] = await Promise.all([
        supabase.rpc('contest_ballot'),
        supabase.rpc('contest_recent_winners', { p_limit: 20 }),
        supabase.rpc('contest_week'),
        supabase.from('photo_contest_entries').select('week_start, capture_id, captures(image_url, animal_name, rarity)').eq('user_id', userId!).order('week_start', { ascending: false }).limit(1),
      ]);
      if (ballotRes.error) throw ballotRes.error;
      if (winnersRes.error) throw winnersRes.error;
      const row: any = entryRes.data?.[0];
      return {
        ballot: (ballotRes.data as BallotEntry[]) ?? [],
        winners: (winnersRes.data as ContestWinner[]) ?? [],
        myEntry: row && row.week_start === weekRes.data && row.captures
          ? { capture_id: row.capture_id, image_url: row.captures.image_url, animal_name: row.captures.animal_name, rarity: row.captures.rarity }
          : null,
      };
    },
  });
}

export type ContestPanel = 'vote' | 'entry' | 'winners';

/** Panneau du concours demandé par l'adresse d'Explorateurs ; l'ancien lien `tab=contest` ouvre le vote. */
export function parseContestPanel(contest: string | null, tab: string | null): ContestPanel | null {
  if (contest === 'vote' || contest === 'entry' || contest === 'winners') return contest;
  return tab === 'contest' ? 'vote' : null;
}
