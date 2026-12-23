import { describe, it, expect } from 'vitest';
import { computeJournalStats } from '@/lib/fieldJournal';

const c = (d: string, name = 'Renard', loc: string | null = 'Lyon') => ({ animal_name: name, category: 'Mammifères', rarity: 'common', location: loc, created_at: `${d}T10:00:00` });

describe('field journal stats', () => {
  it('counts the longest run of consecutive capture days', () => {
    const s = computeJournalStats([c('2026-11-01'), c('2026-11-02'), c('2026-11-03'), c('2026-11-10')], new Date(2026, 10, 25));
    expect(s.longestStreak).toBe(3);
    expect(s.activeDays).toBe(4);
  });
  it('counts distinct species and places', () => {
    const s = computeJournalStats([c('2026-11-01', 'Renard'), c('2026-11-02', 'renard', 'Paris'), c('2026-11-02', 'Mésange', null)], new Date(2026, 10, 25));
    expect(s.species).toBe(2);
    expect(s.places).toBe(2);
  });
});

describe('field journal dashboard', () => {
  it('finds the record day by distinct species', () => {
    const s = computeJournalStats([c('2026-11-01', 'Renard'), c('2026-11-02', 'Renard'), c('2026-11-02', 'Mésange'), c('2026-11-02', 'mésange')], new Date(2026, 10, 25));
    expect(s.bestDay).toEqual({ date: '2026-11-02', species: 2 });
  });
  it('counts new species only in the month they were first seen', () => {
    const s = computeJournalStats([c('2026-10-05', 'Renard'), c('2026-11-02', 'Renard'), c('2026-11-03', 'Mésange')], new Date(2026, 10, 25));
    expect(s.thisMonth.newSpecies).toBe(1);
    expect(s.thisMonth.captures).toBe(2);
    expect(s.lastMonth.newSpecies).toBe(1);
  });
  it('keeps the current streak only when it reaches today or yesterday', () => {
    expect(computeJournalStats([c('2026-11-23'), c('2026-11-24')], new Date(2026, 10, 25)).currentStreak).toBe(2);
    expect(computeJournalStats([c('2026-11-20'), c('2026-11-21')], new Date(2026, 10, 25)).currentStreak).toBe(0);
  });
  it('merges "(monde)" categories into their main category', () => {
    const s = computeJournalStats([
      { animal_name: 'Renard', category: 'Mammifères', rarity: 'common', location: 'Lyon', created_at: '2026-11-01T10:00:00' },
      { animal_name: 'Lion', category: 'Mammifères (monde)', rarity: 'rare', location: 'Zoo', created_at: '2026-11-02T10:00:00' },
    ], new Date(2026, 10, 25));
    expect(s.categories).toEqual([{ key: 'Mammifères', count: 2 }]);
  });
});
