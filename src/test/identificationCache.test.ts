import { beforeEach, describe, expect, it } from 'vitest';
import {
  IDENTIFICATION_CACHE_KEY,
  IDENTIFICATION_CACHE_TTL,
  purgeLocalIdentificationCache,
} from '@/lib/identificationCache';

describe('purgeLocalIdentificationCache', () => {
  beforeEach(() => localStorage.clear());

  it('removes legacy photos and expired entries before auth storage is used', () => {
    const photo = `data:image/jpeg;base64,${'x'.repeat(4096)}`;
    localStorage.setItem(IDENTIFICATION_CACHE_KEY, JSON.stringify({
      current: {
        at: Date.now(),
        outcome: {
          status: 'identified',
          animal: { animal_name: 'Renard roux', analyzed_image: photo },
        },
      },
      expired: {
        at: Date.now() - IDENTIFICATION_CACHE_TTL - 1,
        outcome: { status: 'rejected', kind: 'human', title: 'Humain', message: 'Refusé' },
      },
    }));

    purgeLocalIdentificationCache();

    const raw = localStorage.getItem(IDENTIFICATION_CACHE_KEY);
    expect(raw).toBeTruthy();
    expect(raw).not.toContain(photo);
    expect(raw).not.toContain('analyzed_image');
    const cache = JSON.parse(raw!);
    expect(cache.current.outcome.animal).toEqual({ animal_name: 'Renard roux' });
    expect(cache.expired).toBeUndefined();
    expect(() => localStorage.setItem('sb-test-auth-token', 'refreshed-session')).not.toThrow();
  });
});
