import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

export const CONTEST_BALLOT_QUERY_KEY = ['photo-contest-ballot'] as const;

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
  is_shiny?: boolean;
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
  is_shiny?: boolean;
}

/** True when there is at least one other explorer's photo to vote on and the user hasn't voted yet. */
export function hasPendingContestVote(ballot: readonly Pick<BallotEntry, 'is_mine' | 'voted_for'>[]): boolean {
  if (ballot.length === 0) return false;
  if (ballot.some((e) => e.voted_for)) return false;
  return ballot.some((e) => !e.is_mine);
}

/** Lightweight check for the red dot on the « Concours » tab. */
export function useContestVotePending(userId?: string) {
  return useQuery({
    queryKey: [...CONTEST_BALLOT_QUERY_KEY, userId ?? 'anon'],
    enabled: Boolean(userId),
    staleTime: 2 * 60 * 1000,
    queryFn: async (): Promise<boolean> => {
      const { data } = await supabase.rpc('contest_ballot');
      return hasPendingContestVote(((data as BallotEntry[]) ?? []));
    },
  });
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
