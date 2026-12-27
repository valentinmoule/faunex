import { describe, expect, it } from 'vitest';
import { formatHeaderXp, headerXpTotals } from '@/lib/headerXp';

describe('header cumulative XP', () => {
  it('keeps level one progress as the total', () => {
    expect(headerXpTotals(1, 35, 100)).toEqual({ total: 35, target: 100 });
  });
  it('adds completed levels to both displayed values', () => {
    expect(headerXpTotals(2, 20, 180)).toEqual({ total: 120, target: 280 });
    expect(headerXpTotals(24, 1175, 2900)).toEqual({ total: 33485, target: 35210 });
  });
  it('does not make cumulative XP drop at a level transition', () => {
    expect(headerXpTotals(24, 2900, 2900).total).toBe(headerXpTotals(25, 0, 3025).total);
  });
});

describe('compact header XP', () => {
  it('keeps values below one thousand exact', () => {
    expect(formatHeaderXp(999, 'fr')).toBe('999');
  });
  it('uses a compact uppercase K with a French decimal comma', () => {
    expect(formatHeaderXp(1000, 'fr')).toBe('1K');
    expect(formatHeaderXp(33485, 'fr')).toBe('33,5K');
    expect(formatHeaderXp(35210, 'fr')).toBe('35,2K');
    expect(formatHeaderXp(160760, 'fr')).toBe('160,8K');
  });
  it('uses the English decimal separator', () => {
    expect(formatHeaderXp(33485, 'en')).toBe('33.5K');
  });
});