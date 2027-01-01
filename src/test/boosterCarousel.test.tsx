import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import BoosterCarousel from '@/components/BoosterCarousel';

let frames: Map<number, FrameRequestCallback>;
let sequence: number;
function flushFrames() {
  const pending = [...frames.values()];
  frames.clear();
  act(() => pending.forEach(fn => fn(0)));
}
beforeEach(() => {
  vi.useFakeTimers();
  frames = new Map(); sequence = 0;
  vi.stubGlobal('requestAnimationFrame', vi.fn((fn: FrameRequestCallback) => { frames.set(++sequence, fn); return sequence; }));
  vi.stubGlobal('cancelAnimationFrame', vi.fn((id: number) => frames.delete(id)));
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} });
  vi.stubGlobal('matchMedia', vi.fn(() => ({ matches: false })));
});
afterEach(() => { cleanup(); vi.useRealTimers(); vi.unstubAllGlobals(); });
function setup() {
  const view = render(<BoosterCarousel resetKey="performance-test">{Array.from({length: 14}, (_, i) => <button key={i}>Sachet {i}</button>)}</BoosterCarousel>);
  const scroll = view.container.querySelector('.booster-carousel')!.firstElementChild as HTMLElement;
  Object.defineProperty(scroll, 'clientWidth', { configurable: true, value: 400 });
  Object.defineProperty(scroll, 'clientHeight', { configurable: true, value: 600 });
  [...scroll.children].forEach((node, i) => {
    Object.defineProperty(node, 'offsetLeft', { configurable: true, get: () => i * 220 + 100 });
    Object.defineProperty(node, 'offsetWidth', { configurable: true, get: () => 200 });
  });
  fireEvent(window, new Event('resize')); flushFrames();
  return { ...view, scroll };
}
describe('Booster scroll scheduling', () => {
  it('coalesces scroll events in one frame and freezes the foil until scroll ends', () => {
    const {scroll} = setup();
    const tile = scroll.children[0] as HTMLElement;
    const light = tile.style.getPropertyValue('--booster-light-position');
    scroll.scrollLeft = 80;
    fireEvent.scroll(scroll); fireEvent.scroll(scroll); fireEvent.scroll(scroll);
    expect(frames.size).toBe(1);
    flushFrames();
    expect(tile.style.transform).toContain('rotateY');
    expect(tile.style.getPropertyValue('--booster-light-position')).toBe(light);
    act(() => vi.advanceTimersByTime(120)); flushFrames();
    expect(scroll.dataset.scrolling).toBe('false');
    expect(tile.style.getPropertyValue('--booster-light-position')).not.toBe(light);
  });
  it('only marks nearby wrappers for GPU promotion and does not reread item sizes on scroll', () => {
    const {scroll} = setup();
    const tile = scroll.children[0] as HTMLElement;
    const width = vi.fn(() => 200);
    Object.defineProperty(tile, 'offsetWidth', { configurable: true, get: width });
    scroll.scrollLeft = 200; fireEvent.scroll(scroll); flushFrames();
    expect(width).not.toHaveBeenCalled();
    expect([...scroll.children].filter(n => (n as HTMLElement).dataset.near === 'true').length).toBeLessThan(5);
    expect((scroll.children[13] as HTMLElement).dataset.near).toBe('false');
  });
  it('removes pending work when leaving and respects reduced motion', () => {
    vi.stubGlobal('matchMedia', vi.fn(() => ({ matches: true })));
    const {scroll, unmount} = setup();
    expect((scroll.children[0] as HTMLElement).style.transform).toBe('none');
    fireEvent.scroll(scroll);
    unmount();
    expect(frames.size).toBe(0);
    expect(vi.getTimerCount()).toBe(0);
  });
});
