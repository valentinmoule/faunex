import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import LearningPage from '@/pages/LearningPage';

const mocks = vi.hoisted(() => ({ start: vi.fn(), limit: 10, premium: true, used: null as number | null }));
vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key, i18n: { language: 'fr' } }) }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ session: { user: { id: 'user' } } }) }));
vi.mock('@/hooks/useSubscription', () => ({ useSubscription: () => ({ isPremium: true, loading: false }) }));
vi.mock('@/components/CaptureQuotaBadge', () => ({ default: () => null }));
vi.mock('@/components/LearningPlayer', () => ({ default: ({ onClaim }: { onClaim: (xp: number) => void }) => <div data-testid="revision"><button onClick={() => onClaim(15)}>Collect XP</button></div> }));
vi.mock('@/lib/learning', async importOriginal => ({
  // The chest state is pure display logic: keep the real one.
  chapterChestState: (await importOriginal<typeof import('@/lib/learning')>()).chapterChestState,
  claimChapterChest: async () => ({ xp: 0, claimed: false }),
  learningText: (item: Record<string, string>, key: string) => item[key],
  startLesson: mocks.start,
  learningStatus: async () => ({ used: mocks.used ?? mocks.limit, limit: mocks.limit, premium: mocks.premium, reset_at: '2026-10-26T00:00:00Z', completed: [{ path_id: 'path', lesson_id: 'done' }], paths: [{ id: 'path', title: 'Parcours', chapters: [{ title: 'Jardin', lessons: [{ id: 'done', title: 'Déjà faite' }, { id: 'next', title: 'À faire' }] }] }] }),
}));

function mount() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={client}><MemoryRouter><LearningPage /></MemoryRouter></QueryClientProvider>);
}

describe('Daily learning limit dialog', () => {
  beforeEach(() => {
    mocks.start.mockReset(); mocks.limit = 10; mocks.premium = true; mocks.used = null;
    Element.prototype.scrollIntoView = vi.fn();
    vi.stubGlobal('IntersectionObserver', class { observe() {} disconnect() {} });
  });
  it('can be dismissed and reopened by the next step without starting a lesson', async () => {
    mount();
    await screen.findByRole('dialog');
    fireEvent.click(screen.getByRole('button', { name: 'learning.backPath' }));
    await waitFor(() => expect(screen.getByRole('dialog')).toHaveAttribute('data-state', 'closed'));
    fireEvent.click(screen.getByRole('button', { name: 'learning.lesson · learning.current', hidden: true }));
    await screen.findByRole('dialog');
    await waitFor(() => expect(screen.getByRole('dialog')).toHaveAttribute('data-state', 'open'));
    expect(mocks.start).not.toHaveBeenCalled();
  });
  it('allows revision of a completed step even at the daily cap', async () => {
    mocks.start.mockResolvedValue({ id: 'revision' });
    mount(); await screen.findByRole('dialog');
    fireEvent.click(screen.getByRole('button', { name: 'common.close' }));
    await waitFor(() => expect(screen.getByRole('dialog')).toHaveAttribute('data-state', 'closed'));
    fireEvent.click(screen.getByRole('button', { name: 'learning.lesson · learning.review', hidden: true }));
    fireEvent.click(screen.getByRole('button', { name: 'learning.review', hidden: true }));
    await screen.findByTestId('revision');
    expect(mocks.start).toHaveBeenCalledWith('path', 'done');
  });
  it('offers Premium at the cap from the account plan, not from the size of the cap', async () => {
    mocks.premium = false;
    mount(); await screen.findByRole('dialog');
    expect(screen.getByRole('button', { name: 'learning.premium' })).toBeInTheDocument();
  });
  it('makes no Premium offer to a Premium account at its cap', async () => {
    mocks.limit = 3;
    mount(); await screen.findByRole('dialog');
    expect(screen.queryByRole('button', { name: 'learning.premium' })).not.toBeInTheDocument();
  });
  it('returns to the path with the exact result XP animation on collection', async () => {
    mocks.used = 0;
    mocks.start.mockResolvedValue({ id: 'result', lesson: { id: 'done' } });
    mount();
    fireEvent.click(await screen.findByRole('button', { name: 'learning.lesson · learning.review' }));
    fireEvent.click(screen.getByRole('button', { name: 'learning.review' }));
    await screen.findByTestId('revision');
    fireEvent.click(screen.getByRole('button', { name: 'Collect XP' }));
    expect(screen.queryByTestId('revision')).not.toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('+15 XP');
    expect(mocks.start).toHaveBeenCalledTimes(1);
  });
  it('writes nothing under the steps: no title, no status', async () => {
    mount(); await screen.findByRole('dialog');
    expect(screen.queryByText('Déjà faite')).not.toBeInTheDocument();
    expect(screen.queryByText('À faire')).not.toBeInTheDocument();
    expect(screen.queryByText('learning.done')).not.toBeInTheDocument();
  });
});
