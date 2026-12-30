import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import fr from '@/i18n/locales/fr/seasons.json';
import en from '@/i18n/locales/en/seasons.json';
import { parisDate, seasonPushDay, seasonPushMessage } from '../../supabase/functions/send-season-push/plan';
import { SEASON_TEXTS } from '../../supabase/functions/send-season-push/texts';

describe('monthly Seasons journal push', () => {
  it('sends once a month, on the 1st–3rd or the 15th–17th', () => {
    for (let year = 2027; year <= 2032; year++) {
      const days = Array.from({ length: 12 }, (_, month) => seasonPushDay(year, month));
      for (const day of days.slice(1, 11)) expect([1, 2, 3, 15, 16, 17]).toContain(day);
      expect(days.slice(1, 11).some((d) => d! <= 3)).toBe(true);
      expect(days.slice(1, 11).some((d) => d! >= 15)).toBe(true);
    }
  });

  it('stays silent while the year recap replaces the journal (1 Dec → 15 Jan)', () => {
    for (let year = 2027; year <= 2032; year++) {
      expect(seasonPushDay(year, 11)).toBeNull();
      expect([16, 17]).toContain(seasonPushDay(year, 0));
    }
  });

  it('reads the day in Paris time', () => {
    expect(parisDate(new Date('2027-02-28T23:30:00Z'))).toEqual({ year: 2027, month: 2, day: 1 });
  });

  it('announces the moment shown in the app for the explorer zone and language', () => {
    const date = new Date('2027-03-02T09:00:00Z');
    expect(seasonPushMessage(date, 'fr', 'europe').title).toContain(fr.seasons.moments[4].title);
    expect(seasonPushMessage(date, 'en', 'south').title).toContain(en.seasons.world[16].title);
    // Zone encore inconnue : moments généraux, jamais une espèce européenne.
    expect(seasonPushMessage(date, 'fr', null).title).toContain(fr.seasons.world[4].title);
    expect(seasonPushMessage(date, null, 'europe').title).toContain(fr.seasons.moments[4].title);
  });

  it('keeps every notification short enough to be read on a lock screen', () => {
    for (let half = 0; half < 24; half++) {
      const date = new Date(Date.UTC(2027, Math.floor(half / 2), half % 2 ? 20 : 5, 10));
      for (const locale of ['fr', 'en']) for (const zone of ['europe', 'north', 'south'] as const) {
        const { title, body } = seasonPushMessage(date, locale, zone);
        expect(title.length).toBeLessThanOrEqual(70);
        expect(body.length).toBeGreaterThan(20);
        expect(body.length).toBeLessThanOrEqual(215);
      }
    }
  });

  it('uses the same calendar and texts as the app', () => {
    expect(readFileSync('supabase/functions/send-season-push/seasonJournal.ts', 'utf8')).toBe(readFileSync('src/lib/seasonJournal.ts', 'utf8'));
    for (const [lang, source] of [['fr', fr], ['en', en]] as const) for (const set of ['moments', 'world'] as const) {
      expect(SEASON_TEXTS[lang][set]).toEqual(source.seasons[set].map(({ title, body }) => ({ title, body })));
    }
  });
});
