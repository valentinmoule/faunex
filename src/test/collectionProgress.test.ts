import { describe, expect, it } from 'vitest';
import { matchesCollectionFilter, parseCollectionFilter } from '@/lib/collectionProgress';

describe('collection progress filters', () => {
  it('keeps every booster including sealed ones in All', () => {
    expect(matchesCollectionFilter('all', 0, 6, true)).toBe(true);
    expect(matchesCollectionFilter('all', 6, 6)).toBe(true);
  });
  it('shows only unlocked partially filled boosters in progress', () => {
    expect([0, 1, 5, 6].filter(n => matchesCollectionFilter('inProgress', n, 6))).toEqual([1, 5]);
    expect(matchesCollectionFilter('inProgress', 1, 6, true)).toBe(false);
  });
  it('shows only unlocked empty boosters to start', () => {
    expect(matchesCollectionFilter('notStarted', 0, 6)).toBe(true);
    expect(matchesCollectionFilter('notStarted', 1, 6)).toBe(false);
    expect(matchesCollectionFilter('notStarted', 0, 6, true)).toBe(false);
  });
  it('shows completed boosters independently of reward claims', () => {
    expect(matchesCollectionFilter('completed', 6, 6)).toBe(true);
    expect(matchesCollectionFilter('completed', 5, 6)).toBe(false);
    expect(matchesCollectionFilter('completed', 6, 6, true)).toBe(false);
    expect(matchesCollectionFilter('completed', 0, 0)).toBe(false);
  });
  it('uses All for missing or invalid URL filters', () => {
    expect(parseCollectionFilter(null)).toBe('all');
    expect(parseCollectionFilter('unknown')).toBe('all');
    expect(parseCollectionFilter('inProgress')).toBe('inProgress');
  });
});