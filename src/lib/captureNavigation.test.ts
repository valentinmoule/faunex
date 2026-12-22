import { describe, expect, it } from 'vitest';
import type { AnimalCard } from '@/data/mockData';
import { adjacentCaptureIndex, captureNavigationIndex, captureSwipeStep, PHOTO_DOTS_MAX, useCompactPhotoIndicator } from './captureNavigation';

describe('Capture navigation', () => {
  it('moves forward on a left swipe and backward on a right swipe', () => {
    expect(captureSwipeStep(-80, 5)).toBe(1);
    expect(captureSwipeStep(80, 5)).toBe(-1);
  });
  it('keeps the selected capture on a tap or vertical scroll', () => {
    expect(captureSwipeStep(15, 2)).toBe(0);
    expect(captureSwipeStep(-50, 90)).toBe(0);
  });
  it('does not wrap beyond the first or last capture', () => {
    expect(adjacentCaptureIndex(0, 3, -1)).toBeNull();
    expect(adjacentCaptureIndex(2, 3, 1)).toBeNull();
    expect(adjacentCaptureIndex(0, 3, 1)).toBe(1);
  });
  it('uses the displayed order and never navigates a capture outside the filtered list', () => {
    const captures = [{ id: 'third' }, { id: 'first' }] as AnimalCard[];
    expect(captureNavigationIndex(captures, captures[1])).toBe(1);
    expect(captureNavigationIndex(captures, { id: 'second' } as AnimalCard)).toBe(-1);
  });
  it('keeps dot indicators up to 8 photos and switches to compact counter beyond 8', () => {
    expect(PHOTO_DOTS_MAX).toBe(8);
    expect(useCompactPhotoIndicator(1)).toBe(false);
    expect(useCompactPhotoIndicator(2)).toBe(false);
    expect(useCompactPhotoIndicator(8)).toBe(false);
    expect(useCompactPhotoIndicator(9)).toBe(true);
    expect(useCompactPhotoIndicator(18)).toBe(true);
  });
});