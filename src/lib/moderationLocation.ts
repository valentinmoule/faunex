import type { GeoTag } from '@/types/capture';

/** An edited place must not retain GPS coordinates belonging to the old place. */
export function moderationLocation(original: GeoTag, edited: string | null): GeoTag {
  if (edited === null || edited.trim() === (original.name ?? '').trim()) return original;
  return { name: edited.trim() || null, coords: null };
}