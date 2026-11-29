import { describe, it, expect } from 'vitest';
import type { TFunction } from 'i18next';
import { resolveClaimedBadge, STATIC_BADGE_SEEDS } from '@/lib/badges';

const t = ((k: string) => k) as unknown as TFunction;

describe('resolveClaimedBadge', () => {
  it('compte chaque badge réclamé, au-delà des 11 anciens', () => {
    const ids = STATIC_BADGE_SEEDS.map((s) => s.id).concat('collection_papillons', 'rank1_oiseaux');
    const badges = ids.map((id) => resolveClaimedBadge(t, id));
    expect(badges.length).toBeGreaterThan(11);
    expect(new Set(badges.map((b) => b.id)).size).toBe(ids.length);
  });
  it('garde le groupe des badges dynamiques', () => {
    expect(resolveClaimedBadge(t, 'collection_papillons').group).toBe('collections');
    expect(resolveClaimedBadge(t, 'rank1_oiseaux').group).toBe('classement');
  });
});
