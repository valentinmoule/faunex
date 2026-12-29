import { describe, expect, it } from 'vitest';
import { bestPeriod, guidePoint } from '@/lib/localGuide';

describe('bestPeriod', () => {
  it('keeps the months around the peak that reach half of it', () => {
    //                 J  F  M  A  M   J   J  A  S  O  N  D
    expect(bestPeriod([0, 0, 1, 4, 10, 12, 7, 2, 0, 0, 0, 0])).toEqual({ from: 4, to: 6 });
  });

  it('wraps around the new year for winter visitors', () => {
    expect(bestPeriod([9, 6, 1, 0, 0, 0, 0, 0, 0, 1, 5, 10])).toEqual({ from: 10, to: 1 });
  });

  it('says all year when almost every month qualifies', () => {
    expect(bestPeriod([5, 5, 6, 6, 5, 6, 5, 6, 5, 5, 6, 5])).toBe('year');
  });

  it('gives nothing without any observation', () => {
    expect(bestPeriod(new Array(12).fill(0))).toBeNull();
  });
});

describe('guidePoint', () => {
  it('rounds the position to about one kilometre', () => {
    expect(guidePoint([45.76412, 4.83571])).toEqual([45.76, 4.84]);
  });
});
