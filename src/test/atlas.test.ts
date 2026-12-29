import { describe, expect, it } from 'vitest';
import { atlasImpactKey, atlasQueryBounds, atlasSizeForZoom, hexCenter, hexOf, hexRing } from '@/lib/atlas';

describe('atlas grid', () => {
  it('never draws a cell finer than the 1 km precision of captures', () => {
    expect(atlasSizeForZoom(18)).toBe(0.02);
    expect(atlasSizeForZoom(11)).toBe(0.02);
    expect(atlasSizeForZoom(10)).toBe(0.04);
    expect(atlasSizeForZoom(6)).toBe(0.64);
    expect(atlasSizeForZoom(0)).toBe(0.02 * 256);
  });

  it('puts the centre of a cell back in that cell', () => {
    for (const size of [0.02, 0.16, 1.28]) {
      for (const [lat, lng] of [[48.86, 2.35], [-33.9, 151.2], [45.76, -73.57]]) {
        const cell = hexOf(lat, lng, size);
        const centre = hexCenter(cell.q, cell.r, size);
        expect(hexOf(centre.lat, centre.lng, size)).toEqual(cell);
      }
    }
  });

  it('draws a closed six-sided ring around the centre', () => {
    const ring = hexRing(3, -2, 0.04);
    expect(ring).toHaveLength(7);
    expect(ring[6]).toEqual(ring[0]);
  });

  it('keeps the same query window for a small pan', () => {
    const a = atlasQueryBounds({ minLat: 48.80, minLng: 2.20, maxLat: 48.92, maxLng: 2.45 }, 0.02);
    const b = atlasQueryBounds({ minLat: 48.81, minLng: 2.21, maxLat: 48.93, maxLng: 2.46 }, 0.02);
    expect(b).toEqual(a);
  });
});

describe('atlas impact message', () => {
  it('says nothing for a capture kept out of the atlas', () => {
    expect(atlasImpactKey(null)).toBeNull();
    expect(atlasImpactKey({ eligible: false, reason: 'captive_place' })).toBeNull();
    expect(atlasImpactKey({ eligible: false, reason: 'domestic' })).toBeNull();
  });

  it('prefers the first observation ever, then the first of the month', () => {
    expect(atlasImpactKey({ eligible: true, first_ever: true, first_this_month: true })).toBe('firstEver');
    expect(atlasImpactKey({ eligible: true, first_ever: false, first_this_month: true })).toBe('firstThisMonth');
    expect(atlasImpactKey({ eligible: true, first_ever: false, first_this_month: false })).toBe('confirmed');
  });
});
