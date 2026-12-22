import { describe, expect, it } from 'vitest';
import { isTooDark } from '@/lib/photoBrightness';

const frame = (pixels: number, fill: (i: number) => [number, number, number]) => {
  const data = new Uint8ClampedArray(pixels * 4);
  for (let i = 0; i < pixels; i++) {
    const [r, g, b] = fill(i);
    data.set([r, g, b, 255], i * 4);
  }
  return data;
};

describe('isTooDark', () => {
  it('refuse une photo entièrement noire', () => {
    expect(isTooDark(frame(1000, () => [0, 0, 0]))).toBe(true);
  });

  it('refuse un noir bruité par le capteur', () => {
    expect(isTooDark(frame(1000, (i) => [i % 14, i % 11, i % 9]))).toBe(true);
  });

  it('garde une photo de nuit où un petit sujet est éclairé', () => {
    // 2 % de pixels clairs sur fond noir : un animal pris au flash.
    expect(isTooDark(frame(1000, (i) => (i < 20 ? [200, 190, 170] : [2, 2, 2])))).toBe(false);
  });

  it('garde une photo sombre mais lisible', () => {
    expect(isTooDark(frame(1000, () => [30, 30, 30]))).toBe(false);
  });

  it('garde une photo de jour', () => {
    expect(isTooDark(frame(1000, () => [140, 160, 120]))).toBe(false);
  });

  it('ne bloque pas une image vide', () => {
    expect(isTooDark(new Uint8ClampedArray(0))).toBe(false);
  });
});
