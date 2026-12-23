import { describe, it, expect } from 'vitest';
import { computeYearRecap, recapYearFor, attachPioneerPhotos } from '@/lib/yearRecap';
import { buildSlides } from '@/components/yearRecap/slides';
import type { TFunction } from 'i18next';

describe('Mon année avec Faunex', () => {
  it('attaches only exact-name owner photos and preserves the server discovery rank', () => {
    const items = attachPioneerPhotos([
      { animal_name: 'Renard roux', image_url: 'fox.jpg', created_at: '2026-03-02T10:00:00Z' },
      { animal_name: 'Renard polaire', image_url: 'arctic.jpg', created_at: '2026-03-02T10:00:00Z' },
    ], [{ animal_name: ' RENARD ROUX ', rank: 2 }, { animal_name: 'Renard', rank: 1 }, { animal_name: 'Renard polaire', rank: 11 }]);
    expect(items).toEqual([{ animal_name: ' RENARD ROUX ', rank: 2, image: 'fox.jpg' }, { animal_name: 'Renard', rank: 1, image: '' }]);
  });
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

  it('fusionne les catégories "(monde)" avec leur catégorie principale sans doublons', () => {
    const r = computeYearRecap([
      { animal_name: 'Renard roux', category: 'Mammifères', rarity: 'common', created_at: '2026-03-02T10:00:00Z' },
      { animal_name: 'Lion', category: 'Mammifères (monde)', rarity: 'rare', created_at: '2026-04-02T10:00:00Z' },
      { animal_name: 'Merle noir', category: 'Oiseaux', rarity: 'common', created_at: '2026-05-02T10:00:00Z' },
      { animal_name: 'Toucan vitellin', category: 'Oiseaux (monde)', rarity: 'very_rare', created_at: '2026-06-02T10:00:00Z' },
    ], 2026);
    expect(r.categories).toEqual([
      { category: 'Mammifères', species: 2 },
      { category: 'Oiseaux', species: 2 },
    ]);
  });

  it('uses the explorer level instead of the photo count in the final statistics', () => {
    const r = computeYearRecap([{ animal_name: 'Renard roux', created_at: '2026-03-02T10:00:00Z' }], 2026, 23);
    const t = ((key: string) => key) as TFunction;
    const slides = buildSlides(r, [], t, 'fr', n => n);
    expect(r.level).toBe(23);
    expect(slides.find(s => s.id === 'outro')?.stats?.map(s => s.value)).toEqual(['1', '23', '0']);
  });

  it('keeps species identity and rarity attached to each sampled wall card', () => {
    const captures = Array.from({ length: 100 }, (_, i) => ({ animal_name: `Species ${i}`, scientific_name: `Taxon ${i}`, image_url: `photo${i}`, rarity: i === 95 ? 'special_rare' : 'common', created_at: '2026-03-02T10:00:00Z' }));
    const r = computeYearRecap(captures, 2026);
    expect(r.wall).toHaveLength(24);
    expect(r.wall[23]).toMatchObject({ name: 'Species 95', scientificName: 'Taxon 95', image: 'photo95', rarity: 'special_rare' });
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
