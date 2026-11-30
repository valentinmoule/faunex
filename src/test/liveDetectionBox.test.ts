import { describe, it, expect } from 'vitest';
import { boxToScreenAnchor } from '@/lib/liveDetectionBox';

describe('boxToScreenAnchor', () => {
  it('place le symbole au-dessus du centre de l animal avec object-cover', () => {
    // Vidéo 1920x1080 dans un écran 400x800 : échelle 800/1080, recadrage horizontal.
    const a = boxToScreenAnchor({ originX: 860, originY: 440, width: 200, height: 200 }, { width: 1920, height: 1080 }, { width: 400, height: 800 })!;
    expect(a.x).toBeCloseTo(200, 0);
    expect(a.y).toBeCloseTo(440 * (800 / 1080), 0);
  });
  it('inverse la position horizontale pour la caméra selfie', () => {
    const a = boxToScreenAnchor({ originX: 0, originY: 0, width: 100, height: 100 }, { width: 400, height: 800 }, { width: 400, height: 800 }, { mirrored: true })!;
    expect(a.x).toBe(350);
  });
});
