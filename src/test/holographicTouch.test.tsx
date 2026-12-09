import { act, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import HolographicCard from '@/components/HolographicCard';
import { primeGyroscopePermission, resetGyroPermissionForTests } from '@/lib/gyroscope';

describe('collector touch interaction', () => {
  afterEach(() => {
    resetGyroPermissionForTests();
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('tracks a finger without gyroscope events and returns to rest on cancellation', () => {
    vi.useFakeTimers();
    vi.stubGlobal('PointerEvent', class extends MouseEvent {
      pointerType: string;
      constructor(type: string, init: PointerEventInit) {
        super(type, init);
        this.pointerType = init.pointerType ?? 'touch';
      }
    });
    const { container } = render(<HolographicCard rarity="common" trackTouch><div /></HolographicCard>);
    const card = container.firstElementChild as HTMLElement;
    vi.spyOn(card, 'getBoundingClientRect').mockReturnValue({ x: 0, y: 0, left: 0, top: 0, right: 280, bottom: 350, width: 280, height: 350, toJSON: () => ({}) });
    fireEvent.pointerDown(card, { pointerType: 'touch', clientX: 70, clientY: 70 });
    fireEvent.pointerMove(card, { pointerType: 'touch', clientX: 210, clientY: 105 });
    act(() => { vi.advanceTimersByTime(1500); });
    expect(parseFloat(card.style.getPropertyValue('--pointer-x'))).toBeCloseTo(75, 0);
    expect(parseFloat(card.style.getPropertyValue('--card-opacity'))).toBeGreaterThan(.95);
    fireEvent.pointerCancel(card, { pointerType: 'touch' });
    act(() => { vi.advanceTimersByTime(1500); });
    expect(parseFloat(card.style.getPropertyValue('--pointer-x'))).toBeCloseTo(50, 0);
    expect(parseFloat(card.style.getPropertyValue('--card-opacity'))).toBeLessThan(.01);
  });

  it('attaches gyroscope immediately when permission was primed on tap before card mount', async () => {
    vi.useFakeTimers();
    const requestPermission = vi.fn().mockResolvedValue('granted');
    vi.stubGlobal('DeviceOrientationEvent', { requestPermission });

    // Simulates tapping a tile in Découvrir before the detail sheet mounts.
    await expect(primeGyroscopePermission()).resolves.toBe(true);
    expect(requestPermission).toHaveBeenCalledTimes(1);

    const { container, unmount } = render(<HolographicCard rarity="rare"><div /></HolographicCard>);
    const card = container.firstElementChild as HTMLElement;

    const emitTilt = (beta: number, gamma: number) => {
      vi.advanceTimersByTime(16);
      const ev = new Event('deviceorientation') as DeviceOrientationEvent;
      Object.defineProperties(ev, { beta: { value: beta }, gamma: { value: gamma } });
      window.dispatchEvent(ev);
    };

    // Warmup frames at resting pose, then tilt without touching the card.
    for (let i = 0; i < 4; i++) emitTilt(40, 0);
    for (let i = 0; i < 4; i++) emitTilt(40, 18);
    act(() => { vi.advanceTimersByTime(1000); });

    expect(parseFloat(card.style.getPropertyValue('--card-opacity'))).toBeGreaterThan(0.9);
    expect(parseFloat(card.style.getPropertyValue('--pointer-x'))).toBeGreaterThan(60);

    // Re-mounting a second card reuses the cached grant without re-prompting.
    unmount();
    const second = render(<HolographicCard rarity="ultra_rare"><div /></HolographicCard>);
    const card2 = second.container.firstElementChild as HTMLElement;
    for (let i = 0; i < 4; i++) emitTilt(30, 0);
    for (let i = 0; i < 4; i++) emitTilt(30, -18);
    act(() => { vi.advanceTimersByTime(1000); });

    expect(requestPermission).toHaveBeenCalledTimes(1);
    expect(parseFloat(card2.style.getPropertyValue('--card-opacity'))).toBeGreaterThan(0.9);
    expect(parseFloat(card2.style.getPropertyValue('--pointer-x'))).toBeLessThan(40);
  });
});