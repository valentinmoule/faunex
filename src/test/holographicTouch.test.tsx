import { act, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import HolographicCard from '@/components/HolographicCard';

describe('collector touch interaction', () => {
  afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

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
});