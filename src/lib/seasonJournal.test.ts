import { describe, it, expect } from 'vitest';
import { seasonMomentFor, SEASON_MOMENT_COUNT } from './seasonJournal';
import fr from '@/i18n/locales/fr/seasons.json';
import en from '@/i18n/locales/en/seasons.json';

describe('season journal', () => {
  it('shows two moments per month, switching on the 16th', () => {
    expect(seasonMomentFor(new Date('2026-03-15T10:00:00Z'))).toMatchObject({ index: 4, month: 2, half: 'early', season: 'spring' });
    expect(seasonMomentFor(new Date('2026-03-16T10:00:00Z'))).toMatchObject({ index: 5, half: 'late' });
    expect(seasonMomentFor(new Date('2026-12-30T13:00:00Z'))).toMatchObject({ index: 23, season: 'winter' });
  });

  it('follows Paris time at the turn of the year', () => {
    expect(seasonMomentFor(new Date('2026-12-31T23:30:00Z')).index).toBe(0);
  });

  it('has a complete moment for every half-month in both languages', () => {
    for (const locale of [fr, en]) {
      const moments = locale.seasons.moments;
      expect(moments).toHaveLength(SEASON_MOMENT_COUNT);
      for (const m of moments) {
        expect(m.title.trim()).not.toBe('');
        expect(m.body.trim()).not.toBe('');
        expect(m.tip.trim()).not.toBe('');
      }
    }
  });
});
