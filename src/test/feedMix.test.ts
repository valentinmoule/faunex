import { describe, expect, it } from 'vitest';
import { mixFeed, suggestionsWanted } from '@/lib/feedMix';

describe('fil Explorateurs : abonnements et suggestions', () => {
  it('remplit le fil de suggestions quand on ne suit personne', () => {
    expect(suggestionsWanted(0, false, 25)).toBe(25);
    expect(mixFeed([], ['s1', 's2'])).toEqual(['s1', 's2']);
  });

  it('garde les abonnements en priorité et glisse une suggestion toutes les 4 captures', () => {
    expect(suggestionsWanted(25, true, 25)).toBe(6);
    expect(mixFeed(['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i'], ['s1', 's2']))
      .toEqual(['a', 'b', 'c', 'd', 's1', 'e', 'f', 'g', 'h', 's2', 'i']);
  });

  it('prend le relais avec des suggestions quand les abonnements sont épuisés', () => {
    expect(suggestionsWanted(3, false, 25)).toBe(22);
    expect(mixFeed(['a', 'b', 'c'], ['s1', 's2'])).toEqual(['a', 'b', 'c', 's1', 's2']);
  });
});
