import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, screen } from '@testing-library/react';
import IdentificationProgress from '@/components/capture/IdentificationProgress';
vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }));

describe('identification waiting presentation', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => { cleanup(); vi.useRealTimers(); });
  it('advances through presentation beats and holds the last without promising completion', () => {
    render(<IdentificationProgress stage="analyzing" />);
    expect(screen.getByRole('status')).toHaveTextContent('capture.identify.beats.0.title');
    for (const [delay, beat] of [[3000, 1], [4000, 2], [5000, 3], [6000, 4], [40000, 4]]) {
      act(() => vi.advanceTimersByTime(delay));
      expect(screen.getByRole('status')).toHaveTextContent(`capture.identify.beats.${beat}.title`);
    }
  });
  it('keeps preparation and retry explicit and starts new analysis at the beginning', () => {
    const { rerender } = render(<IdentificationProgress stage="compressing" />);
    act(() => vi.advanceTimersByTime(20000));
    expect(screen.getByRole('status')).toHaveTextContent('capture.identify.preparingHint');
    rerender(<IdentificationProgress stage="analyzing" />);
    act(() => vi.advanceTimersByTime(12000));
    expect(screen.getByRole('status')).toHaveTextContent('capture.identify.beats.3.title');
    rerender(<IdentificationProgress stage="retrying" />);
    expect(screen.getByRole('status')).toHaveTextContent('capture.identify.retryingHint');
    rerender(<IdentificationProgress stage="analyzing" />);
    expect(screen.getByRole('status')).toHaveTextContent('capture.identify.beats.0.title');
  });
  it('clears timers when the result arrives and the waiting view unmounts', () => {
    const { unmount } = render(<IdentificationProgress stage="analyzing" />);
    expect(vi.getTimerCount()).toBe(4);
    unmount();
    expect(vi.getTimerCount()).toBe(0);
  });
});
