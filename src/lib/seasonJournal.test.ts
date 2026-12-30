import { describe, it, expect } from 'vitest';
import { seasonMomentFor, seasonZoneFor, seasonJournalVisible, SEASON_MOMENT_COUNT } from './seasonJournal';
import { recapYearFor } from './yearRecap';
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

  it('stays hidden while the year recap card is displayed, then comes back on its own', () => {
    const during = recapYearFor(new Date('2026-12-30T13:00:00Z'));
    expect(seasonJournalVisible(during, 12)).toBe(false);
    expect(seasonJournalVisible(recapYearFor(new Date('2027-01-15T12:00:00Z')), 12)).toBe(false);
    expect(seasonJournalVisible(recapYearFor(new Date('2027-01-16T12:00:00Z')), 12)).toBe(true);
    expect(seasonJournalVisible(recapYearFor(new Date('2027-11-30T12:00:00Z')), 12)).toBe(true);
    // Pas de récap à montrer (aucune espèce dans l'année) : le journal reste affiché.
    expect(seasonJournalVisible(during, 0)).toBe(true);
    expect(seasonJournalVisible(during, null)).toBe(true);
    // Récap en cours de chargement : on attend plutôt que d'afficher puis retirer la carte.
    expect(seasonJournalVisible(during, undefined)).toBe(false);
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
