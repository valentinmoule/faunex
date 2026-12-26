import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import LearningPage from '@/pages/LearningPage';

const mocks = vi.hoisted(() => ({ start: vi.fn(), notebook: vi.fn(), limit: 10, premium: true, species: 8 }));
vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key, i18n: { language: 'fr' } }) }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ session: { user: { id: 'user' } } }) }));
vi.mock('@/hooks/useSubscription', () => ({ useSubscription: () => ({ isPremium: true, loading: false }) }));
vi.mock('@/components/CaptureQuotaBadge', () => ({ default: () => null }));
vi.mock('@/components/LearningPlayer', () => ({ default: () => <div data-testid="revision" /> }));
vi.mock('@/lib/learning', () => ({
  learningText: (item: Record<string, string>, key: string) => item[key],
  startLesson: mocks.start,
  startNotebookQuiz: mocks.notebook,
  learningStatus: async () => ({ used: mocks.limit, limit: mocks.limit, premium: mocks.premium, notebook: { species: mocks.species, required: 5 }, reset_at: '2026-10-26T00:00:00Z', completed: [{ path_id: 'path', lesson_id: 'done' }], paths: [{ id: 'path', title: 'Parcours', chapters: [{ title: 'Jardin', lessons: [{ id: 'done', title: 'Déjà faite' }, { id: 'next', title: 'À faire' }] }] }] }),
}));

function mount() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={client}><MemoryRouter><LearningPage /></MemoryRouter></QueryClientProvider>);
}

describe('Daily learning limit dialog', () => {
  beforeEach(() => {
    mocks.start.mockReset(); mocks.notebook.mockReset(); mocks.limit = 10; mocks.premium = true; mocks.species = 8;
    Element.prototype.scrollIntoView = vi.fn();
    vi.stubGlobal('IntersectionObserver', class { observe() {} disconnect() {} });
  });
  it('can be dismissed and reopened by the next step without starting a lesson', async () => {
    mount();
    await screen.findByRole('dialog');
    fireEvent.click(screen.getByRole('button', { name: 'learning.backPath' }));
    await waitFor(() => expect(screen.getByRole('dialog')).toHaveAttribute('data-state', 'closed'));
    fireEvent.click(screen.getByRole('button', { name: 'À faire · learning.current', hidden: true }));
    await screen.findByRole('dialog');
    await waitFor(() => expect(screen.getByRole('dialog')).toHaveAttribute('data-state', 'open'));
    expect(mocks.start).not.toHaveBeenCalled();
  });
  it('allows revision of a completed step even at the daily cap', async () => {
    mocks.start.mockResolvedValue({ id: 'revision' });
    mount(); await screen.findByRole('dialog');
    fireEvent.click(screen.getByRole('button', { name: 'common.close' }));
    await waitFor(() => expect(screen.getByRole('dialog')).toHaveAttribute('data-state', 'closed'));
    fireEvent.click(screen.getByRole('button', { name: 'Déjà faite · learning.review', hidden: true }));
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
  it('opens the notebook quiz even at the daily cap', async () => {
    mocks.notebook.mockResolvedValue({ id: 'quiz', lesson: { id: 'notebook', notebook: true } });
    mount(); await screen.findByRole('dialog');
    fireEvent.click(screen.getByRole('button', { name: /learning\.notebook\.title/, hidden: true }));
    await screen.findByTestId('revision');
    expect(mocks.notebook).toHaveBeenCalledTimes(1); expect(mocks.start).not.toHaveBeenCalled();
  });
  it('keeps the notebook quiz locked below five captured species', async () => {
    mocks.species = 3;
    mount(); await screen.findByRole('dialog');
    const entry = screen.getByRole('button', { name: /learning\.notebook\.locked/, hidden: true });
    fireEvent.click(entry);
    expect(entry).toHaveAttribute('aria-disabled', 'true'); expect(mocks.notebook).not.toHaveBeenCalled();
  });
});
