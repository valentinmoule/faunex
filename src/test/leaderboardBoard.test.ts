import { describe, expect, it } from 'vitest';
import { challengesViewParams, parseChallengesView } from '@/lib/leaderboardBoard';

describe('Classements des Défis', () => {
  it('ouvre la ligue en premier dans les classements', () => {
    expect(parseChallengesView('leaderboard', null)).toEqual({ tab: 'leaderboard', board: 'league' });
  });
  it("garde l'ancien lien de ligue", () => {
    expect(parseChallengesView('league', null)).toEqual({ tab: 'leaderboard', board: 'league' });
  });
  it('ouvre le mondial ou une catégorie demandés', () => {
    expect(parseChallengesView('leaderboard', 'all').board).toBe('all');
    expect(parseChallengesView('leaderboard', 'Oiseaux').board).toBe('Oiseaux');
    expect(parseChallengesView('leaderboard', 'Licornes').board).toBe('league');
  });
  it('reste sur les défis par défaut', () => {
    expect(parseChallengesView(null, 'all')).toEqual({ tab: 'challenges', board: 'league' });
    expect(challengesViewParams('challenges')).toEqual({});
    expect(challengesViewParams('leaderboard', 'league')).toEqual({ tab: 'leaderboard' });
    expect(challengesViewParams('leaderboard', 'Oiseaux')).toEqual({ tab: 'leaderboard', board: 'Oiseaux' });
  });
});
