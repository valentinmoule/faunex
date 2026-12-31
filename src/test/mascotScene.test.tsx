import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import MascotScene from '@/components/MascotScene';
import { foxPhoto, foxBinoculars, foxCompass, foxJump, foxScratch } from '@/assets/mascot';
import { mascotStill } from '@/assets/mascot/stills';

const motion = vi.hoisted(() => ({ reduced: false }));
vi.mock('@/hooks/usePrefersReducedMotion', () => ({ usePrefersReducedMotion: () => motion.reduced }));
afterEach(() => { cleanup(); motion.reduced = false; });
describe('Mascot scenes', () => {
  it.each([foxPhoto, foxBinoculars, foxCompass, foxJump, foxScratch])('uses a separate static first frame in reduced motion: %s', src => {
    motion.reduced = true;
    const { container } = render(<MascotScene src={src} />);
    expect(mascotStill(src)).toBeTruthy();
    expect(container.querySelector('img')?.getAttribute('src')).toBe(mascotStill(src));
    expect(container.querySelector('canvas')).toBeNull();
    expect(mascotStill(src)).not.toBe(src);
  });
  it('keeps the original animation when motion is enabled', () => {
    const { container } = render(<MascotScene src={foxJump} />);
    expect(container.querySelector('img')?.getAttribute('src')).toBe(foxJump);
  });
});