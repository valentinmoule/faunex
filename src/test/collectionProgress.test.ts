import { describe, expect, it } from 'vitest';
import { COLLECTION_FILTERS, collectionFilterParams, matchesCollectionFilter, parseCollectionFilter } from '@/lib/collectionProgress';

describe('collection progress filters', () => {
  it('keeps every booster including sealed ones in All', () => {
    expect(matchesCollectionFilter('all', 0, 6, true)).toBe(true);
    expect(matchesCollectionFilter('all', 6, 6)).toBe(true);
  });
  it('includes empty and partially filled unlocked boosters in progress', () => {
    expect([0, 1, 5, 6].filter(n => matchesCollectionFilter('inProgress', n, 6))).toEqual([0, 1, 5]);
    expect(matchesCollectionFilter('inProgress', 1, 6, true)).toBe(false);
    expect(matchesCollectionFilter('inProgress', 0, 6, true)).toBe(false);
  });
  it('merges the former Not started filter into In progress', () => {
    expect(COLLECTION_FILTERS).toEqual(['all', 'inProgress', 'completed']);
    expect(parseCollectionFilter('notStarted')).toBe('inProgress');
  });
  it('keeps the Collections tab for every filter even when missing from the URL', () => {
    for (const previous of ['', 'collectionFilter=inProgress', 'tab=mine', 'tab=collections&collectionFilter=completed']) {
      for (const filter of COLLECTION_FILTERS) {
        const params = collectionFilterParams(new URLSearchParams(previous), filter);
        expect(params.get('tab')).toBe('collections');
        expect(params.get('collectionFilter')).toBe(filter === 'all' ? null : filter);
      }
    }
  });
  it('preserves other URL parameters without mutating the original', () => {
    const previous = new URLSearchParams('q=fox');
    expect(collectionFilterParams(previous, 'inProgress').get('q')).toBe('fox');
    expect(previous.toString()).toBe('q=fox');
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