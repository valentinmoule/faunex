import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import LearningPlayer from '@/components/LearningPlayer';
import type { LearningAttempt, LearningQuestion } from '@/lib/learning';

vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key, i18n: { language: 'fr' } }) }));

const question: LearningQuestion = { type: 'mcq', prompt: 'Q', prompt_en: 'Q', options: ['a', 'b'], options_en: ['a', 'b'], correct: 0 };

function attempt(review: boolean): LearningAttempt {
  return {
    id: 'attempt-1',
    lesson: { id: 'c01-01', title: 'Titre', title_en: 'Title', intro: 'Intro', intro_en: 'Intro', review, questions: [question, question] },
    answers: [],
    finished: false,
    result: null,
  };
}

function mount(lesson: LearningAttempt, preview = false, onClaim = vi.fn()) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <LearningPlayer initial={lesson} preview={preview} onClaim={onClaim} onClose={() => {}} onFinished={() => {}} onRetry={() => {}} />
    </QueryClientProvider>,
  );
}

describe('Academy direct play', () => {
  beforeEach(() => {
    vi.stubGlobal('matchMedia', vi.fn().mockImplementation((query: string) => ({
      matches: false, media: query, onchange: null,
      addEventListener: () => {}, removeEventListener: () => {}, addListener: () => {}, removeListener: () => {},
    })));
    vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} });
    window.scrollTo = vi.fn() as unknown as typeof window.scrollTo;
  });

  it('opens a new step directly on its question without introduction or timer', async () => {
    mount(attempt(false), true);
    expect(screen.getByRole('heading', { name: 'Q' })).toBeInTheDocument();
    expect(screen.queryByText('learning.launchLesson')).not.toBeInTheDocument();
    expect(screen.queryByRole('timer')).not.toBeInTheDocument();
    expect(screen.queryByText('learning.timeBudget')).not.toBeInTheDocument();
    expect(await screen.findByRole('radio', { name: 'a' })).toBeEnabled();
  });

  it('opens replay directly on the question too', async () => {
    mount(attempt(true), true);
    expect(screen.getByRole('heading', { name: 'Q' })).toBeInTheDocument();
    expect(screen.queryByText('learning.reviewIntro')).not.toBeInTheDocument();
    expect(await screen.findByRole('radio', { name: 'a' })).toBeEnabled();
  });

  it('resumes the next question without resetting existing answers', async () => {
    const resumed = attempt(false);
    resumed.answers = [0];
    resumed.lesson.questions[1] = { ...question, prompt: 'Question suivante' };
    mount(resumed, true);
    expect(screen.getByRole('heading', { name: 'Question suivante' })).toBeInTheDocument();
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '1');
    expect(await screen.findByRole('radio', { name: 'a' })).toBeEnabled();
  });

  it('keeps a finished attempt on its result screen', () => {
    const finished = attempt(false);
    finished.finished = true;
    finished.answers = [0, 0];
    finished.result = { score: 2, total: 2, passed: true, reward: 10, balance_delta: 0 };
    const claim = vi.fn();
    mount(finished, false, claim);
    expect(screen.getByText('learning.sessionComplete')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'common.back' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'learning.review' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'learning.claimXp' }));
    expect(claim).toHaveBeenCalledExactlyOnceWith(10);
  });

  it('keeps the explanation without repeating the highlighted correct option in the verdict', () => {
    const answered = attempt(false);
    answered.lesson.questions = [{ ...question, explanation: 'Un détail à découvrir.' }];
    answered.answers = [1];
    mount(answered, true);
    const verdict = screen.getByRole('status');
    expect(verdict).toHaveTextContent('Un détail à découvrir.');
    expect(verdict).not.toHaveTextContent('learning.answerWas');
    expect(screen.getByRole('radio', { name: 'a' })).toHaveAttribute('data-state', 'right');
  });
});
