import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { useDoubleTap } from '@/hooks/useDoubleTap';
import { useCountUp } from '@/hooks/useCountUp';

describe('feed photo taps', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());
  const setup = () => {
    const single = vi.fn(); const double = vi.fn();
    const { result } = renderHook(() => useDoubleTap<string>(single, double));
    return { tap: result.current, single, double };
  };
  it('opens the card after one tap, once the double-tap window has passed', () => {
    const { tap, single, double } = setup();
    act(() => tap('a'));
    expect(single).not.toHaveBeenCalled();
    act(() => vi.advanceTimersByTime(240));
    expect(single).toHaveBeenCalledWith('a');
    expect(double).not.toHaveBeenCalled();
  });
  it('likes on two quick taps on the same photo and never opens the card', () => {
    const { tap, single, double } = setup();
    act(() => { tap('a'); vi.advanceTimersByTime(120); tap('a'); vi.advanceTimersByTime(1000); });
    expect(double).toHaveBeenCalledTimes(1);
    expect(single).not.toHaveBeenCalled();
  });
  it('treats quick taps on two different photos as two openings', () => {
    const { tap, single, double } = setup();
    act(() => { tap('a'); vi.advanceTimersByTime(100); tap('b'); vi.advanceTimersByTime(240); });
    expect(single.mock.calls.map(c => c[0])).toEqual(['a', 'b']);
    expect(double).not.toHaveBeenCalled();
  });
});

describe('header XP counter', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());
  it('shows the first value at once, rolls up on a gain and lands on the exact total', () => {
    const { result, rerender } = renderHook(({ v }) => useCountUp(v, 'u1'), { initialProps: { v: null as number | null } });
    rerender({ v: 1000 });
    expect(result.current).toEqual({ shown: 1000, gains: 0 });
    rerender({ v: 1120 });
    act(() => vi.advanceTimersByTime(300));
    expect(result.current.shown).toBeGreaterThan(1000);
    expect(result.current.shown).toBeLessThan(1120);
    act(() => vi.advanceTimersByTime(1000));
    expect(result.current).toEqual({ shown: 1120, gains: 1 });
  });
  it('does not animate a drop or another account', () => {
    const { result, rerender } = renderHook(({ v, u }) => useCountUp(v, u), { initialProps: { v: 500, u: 'u1' } });
    rerender({ v: 400, u: 'u1' });
    expect(result.current).toEqual({ shown: 400, gains: 0 });
    rerender({ v: 9000, u: 'u2' });
    expect(result.current).toEqual({ shown: 9000, gains: 0 });
  });
});
