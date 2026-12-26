export const LEADERBOARD_CATEGORIES = ['Mammifères', 'Oiseaux', 'Insectes', 'Poissons', 'Reptiles', 'Amphibiens', 'Arachnides', 'Mollusques', 'Crustacés'];

/** 'league' (ligue de la semaine), 'all' (mondial) ou une catégorie. */
export type LeaderboardBoard = 'league' | 'all' | string;

export type ChallengesTab = 'challenges' | 'leaderboard';

/**
 * Lit l'onglet et le classement demandés dans l'adresse des Défis.
 * La ligue est le classement par défaut ; l'ancien lien `tab=league`
 * (notifications, favoris) ouvre toujours la ligue.
 */
export function parseChallengesView(tab: string | null, board: string | null): { tab: ChallengesTab; board: LeaderboardBoard } {
  if (tab !== 'league' && tab !== 'leaderboard') return { tab: 'challenges', board: 'league' };
  if (tab === 'league') return { tab: 'leaderboard', board: 'league' };
  if (board === 'all' || (board && LEADERBOARD_CATEGORIES.includes(board))) return { tab: 'leaderboard', board };
  return { tab: 'leaderboard', board: 'league' };
}

export function challengesViewParams(tab: ChallengesTab, board: LeaderboardBoard = 'league'): Record<string, string> {
  if (tab === 'challenges') return {};
  return board === 'league' ? { tab: 'leaderboard' } : { tab: 'leaderboard', board };
}
