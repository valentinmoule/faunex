import { describe, it, expect } from 'vitest';
import { computeYearRecap, recapYearFor } from '@/lib/yearRecap';

describe('Mon année avec Faunex', () => {
  it('est visible de décembre au 15 janvier inclus', () => {
    expect(recapYearFor(new Date('2026-12-08T12:00:00Z'))).toBe(2026);
    expect(recapYearFor(new Date('2027-01-15T20:00:00Z'))).toBe(2026);
    expect(recapYearFor(new Date('2027-01-16T12:00:00Z'))).toBeNull();
    expect(recapYearFor(new Date('2026-11-20T12:00:00Z'))).toBeNull();
  });

  it('compte espèces, première espèce, catégories et rareté de l’année', () => {
    const r = computeYearRecap([
      { animal_name: 'Renard roux', category: 'Mammifères', rarity: 'common', created_at: '2026-03-02T10:00:00Z' },
      { animal_name: 'Renard roux', category: 'Mammifères', rarity: 'common', created_at: '2026-06-02T10:00:00Z' },
      { animal_name: 'Lynx boréal', category: 'Mammifères', rarity: 'special_rare', created_at: '2026-06-05T10:00:00Z' },
      { animal_name: 'Merle noir', category: 'Oiseaux', rarity: 'common', created_at: '2026-01-10T10:00:00Z' },
      { animal_name: 'Mésange', category: 'Oiseaux', rarity: 'common', created_at: '2025-12-31T10:00:00Z' },
    ], 2026);
    expect(r.photos).toBe(4);
    expect(r.species).toBe(3);
    expect(r.first?.name).toBe('Merle noir');
    expect(r.categories).toEqual([{ category: 'Mammifères', species: 2 }, { category: 'Oiseaux', species: 1 }]);
    expect(r.rarest?.name).toBe('Lynx boréal');
    expect(r.busiestMonth).toEqual({ month: 6, photos: 2 });
  });
});

import { pickWall } from '@/lib/yearRecap';
describe('pickWall', () => {
  it('keeps every photo when there are few', () => { expect(pickWall(['a', 'b'])).toEqual(['a', 'b']); });
  it('samples at most 24 photos spread over the year', () => {
    const imgs = Array.from({ length: 100 }, (_, i) => `p${i}`);
    const w = pickWall(imgs);
    expect(w).toHaveLength(24); expect(w[0]).toBe('p0'); expect(w[23]).toBe('p95');
  });
});

import { computeTravel, travelArchetype } from '@/lib/yearRecap';
describe('travel', () => {
  it('archetype thresholds', () => {
    expect(travelArchetype(3)).toBe('local');
    expect(travelArchetype(60)).toBe('regional');
    expect(travelArchetype(680)).toBe('traveler');
  });
  it('null without places', () => {
    expect(computeTravel([{ animal_name: 'a', created_at: '2026-05-01T10:00:00Z' }])).toBeNull();
  });
  it('Paris–Lyon is a traveler with favorite spot', () => {
    const tr = computeTravel([
      { animal_name: 'a', latitude: 48.85, longitude: 2.35, location: 'Paris, France', created_at: '2026-05-01T10:00:00Z' },
      { animal_name: 'b', latitude: 45.76, longitude: 4.84, location: 'Lyon', created_at: '2026-06-01T10:00:00Z' },
      { animal_name: 'c', latitude: 48.851, longitude: 2.351, location: 'Paris', created_at: '2026-07-01T10:00:00Z' },
    ])!;
    expect(tr.archetype).toBe('traveler');
    expect(tr.spanKm).toBeGreaterThan(380);
    expect(tr.places).toBe(2);
    expect(tr.favorite).toEqual({ name: 'Paris', photos: 2 });
  });
});
