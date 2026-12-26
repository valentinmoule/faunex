import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import LearningQuestionTimer from '@/components/LearningQuestionTimer';
vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (k: string) => k }) }));
vi.mock('@/lib/learning', () => ({ startQuestionTimer: vi.fn(async () => ({ remaining_ms: 1000, duration: 20 })) }));
afterEach(() => { cleanup(); vi.useRealTimers(); });
describe('Question countdown', () => {
  it('does not run before the introduction or media is ready', async () => {
    vi.useFakeTimers(); const expire = vi.fn();
    render(<LearningQuestionTimer attempt="test" index={0} type="visual" active={false} preview onExpire={expire} />);
    await act(async () => { vi.advanceTimersByTime(25_000); });
    expect(expire).not.toHaveBeenCalled(); expect(screen.getByRole('timer')).toHaveTextContent('20 s');
  });
  it('expires exactly once and releases its clock on close', async () => {
    vi.useFakeTimers(); const expire = vi.fn();
    const view = render(<LearningQuestionTimer attempt="test" index={0} type="visual" active preview={false} onExpire={expire} />);
    await act(async () => {});
    await act(async () => { vi.advanceTimersByTime(1000); });
    expect(expire).toHaveBeenCalledTimes(1); expect(screen.getByRole('timer')).toHaveTextContent('0 s');
    view.unmount(); await act(async () => { vi.advanceTimersByTime(5000); });
    expect(expire).toHaveBeenCalledTimes(1);
  });
});
