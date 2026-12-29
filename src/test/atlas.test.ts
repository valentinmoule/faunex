import { describe, expect, it } from 'vitest';
import { atlasImpactKey } from '@/lib/atlas';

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
