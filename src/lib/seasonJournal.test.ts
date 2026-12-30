import { describe, it, expect } from 'vitest';
import { seasonMomentFor, seasonZoneFor, SEASON_MOMENT_COUNT } from './seasonJournal';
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

  it('reads the zone from the device time zone, without location', () => {
    expect(seasonZoneFor('Europe/Paris')).toBe('europe');
    expect(seasonZoneFor('America/Toronto')).toBe('north');
    expect(seasonZoneFor('Asia/Tokyo')).toBe('north');
    expect(seasonZoneFor('Australia/Sydney')).toBe('south');
    expect(seasonZoneFor('America/Argentina/Buenos_Aires')).toBe('south');
    expect(seasonZoneFor('Indian/Reunion')).toBe('south');
    expect(seasonZoneFor(undefined)).toBe('europe');
    expect(seasonZoneFor('UTC')).toBe('europe');
  });

  it('keeps European moments for Europe only', () => {
    const late = new Date('2026-12-30T13:00:00Z');
    expect(seasonMomentFor(late, 'europe')).toMatchObject({ set: 'moments', contentIndex: 23, season: 'winter' });
    expect(seasonMomentFor(late, 'north')).toMatchObject({ set: 'world', contentIndex: 23, season: 'winter' });
  });

  it('reverses the seasons in the southern hemisphere', () => {
    expect(seasonMomentFor(new Date('2026-12-30T13:00:00Z'), 'south')).toMatchObject({ set: 'world', contentIndex: 11, season: 'summer', month: 11 });
    expect(seasonMomentFor(new Date('2026-07-05T10:00:00Z'), 'south')).toMatchObject({ contentIndex: 0, season: 'winter' });
    expect(seasonMomentFor(new Date('2026-10-20T10:00:00Z'), 'south')).toMatchObject({ contentIndex: 7, season: 'spring' });
  });

  it('has a complete moment for every half-month in both languages and both lists', () => {
    for (const locale of [fr, en]) {
      for (const moments of [locale.seasons.moments, locale.seasons.world]) {
        expect(moments).toHaveLength(SEASON_MOMENT_COUNT);
        for (const m of moments) {
          expect(m.title.trim()).not.toBe('');
          expect(m.body.trim()).not.toBe('');
          expect(m.tip.trim()).not.toBe('');
        }
      }
    }
  });
});
