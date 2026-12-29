import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { captureStreak } from '@/lib/captureStreak';
import { computeJournalStats } from '@/lib/fieldJournal';
import { playSfx, setSfxEnabled, sfxEnabled } from '@/lib/sfx';

const day = (d: number, h = 12) => new Date(2026, 11, d, h).toISOString(); // décembre 2026
const now = new Date(2026, 11, 27, 18); // dimanche 27

describe('capture streak', () => {
  it('counts consecutive days up to today', () => {
    const s = captureStreak([day(27), day(26), day(26, 9), day(25), day(23)], now);
    expect(s.current).toBe(3);
    expect(s.todayDone).toBe(true);
  });
  it('keeps yesterday\'s streak alive until today is over', () => {
    const s = captureStreak([day(26), day(25)], now);
    expect(s.current).toBe(2);
    expect(s.todayDone).toBe(false);
  });
  it('drops to zero after a missed day', () => {
    expect(captureStreak([day(25), day(24)], now).current).toBe(0);
    expect(captureStreak([], now).current).toBe(0);
  });
  it('lays out the week from Monday to Sunday', () => {
    const s = captureStreak([day(27), day(22)], now);
    expect(s.week.map((d) => d.key)).toEqual(['2026-12-21', '2026-12-22', '2026-12-23', '2026-12-24', '2026-12-25', '2026-12-26', '2026-12-27']);
    expect(s.week.map((d) => d.done)).toEqual([false, true, false, false, false, false, true]);
    expect(s.week[6].today).toBe(true);
    expect(captureStreak([], new Date(2026, 11, 23)).week.filter((d) => d.future)).toHaveLength(4);
  });
  it('matches the field journal\'s current streak', () => {
    const dates = [day(27), day(26), day(25), day(20), day(19)];
    const rows = dates.map((created_at) => ({ animal_name: 'Merle noir', category: null, rarity: null, location: null, created_at }));
    expect(captureStreak(dates, now).current).toBe(computeJournalStats(rows, now).currentStreak);
  });
});

describe('interface sounds', () => {
  const start = vi.fn();
  beforeEach(() => {
    localStorage.clear(); start.mockClear();
    const param = { setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() };
    vi.stubGlobal('AudioContext', class {
      state = 'running'; currentTime = 0; destination = {};
      createOscillator() { return { frequency: param, connect: (n: unknown) => n, start, stop: vi.fn(), type: '' }; }
      createGain() { return { gain: param, connect: (n: unknown) => n }; }
    });
  });
  afterEach(() => vi.unstubAllGlobals());
  it('are on by default and play', () => {
    expect(sfxEnabled()).toBe(true);
    playSfx('claim');
    expect(start).toHaveBeenCalledTimes(2);
  });
  it('stay silent once switched off in settings, and come back when switched on', () => {
    setSfxEnabled(false);
    expect(sfxEnabled()).toBe(false);
    playSfx('levelUp');
    expect(start).not.toHaveBeenCalled();
    setSfxEnabled(true);
    playSfx('like');
    expect(start).toHaveBeenCalledTimes(1);
  });
  it('counts a day with only a finished Academy step', () => {
    const captures = [day(27), day(25)];
    const lessons = [day(26, 21)];
    expect(captureStreak(captures, now).current).toBe(1);
    const s = captureStreak([...captures, ...lessons], now);
    expect(s.current).toBe(3);
    expect(s.week.find((d) => d.key === '2026-12-26')?.done).toBe(true);
  });
});
