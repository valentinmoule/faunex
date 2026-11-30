import { describe, expect, it } from 'vitest';
import { laplacianVariance, sharpestIndex } from '@/lib/photoSharpness';

const make = (w: number, h: number, f: (x: number, y: number) => number) => {
  const a = new Float32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) a[y * w + x] = f(x, y);
  return a;
};

describe('netteté des photos', () => {
  it('une image à contours francs est plus nette qu’une image floue', () => {
    const sharp = make(32, 32, (x, y) => ((x + y) % 2 ? 255 : 0));
    const blurry = make(32, 32, (x) => x * 4);
    expect(laplacianVariance(sharp, 32, 32)).toBeGreaterThan(laplacianVariance(blurry, 32, 32));
  });
  it('la rafale garde la photo la plus nette', () => {
    expect(sharpestIndex([12, 80, 45])).toBe(1);
  });
});
