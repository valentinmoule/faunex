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

function mount(lesson: LearningAttempt, preview = false) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <LearningPlayer initial={lesson} preview={preview} onClose={() => {}} onFinished={() => {}} onRetry={() => {}} />
    </QueryClientProvider>,
  );
}

describe('Academy step introduction copy', () => {
  beforeEach(() => {
    vi.stubGlobal('matchMedia', vi.fn().mockImplementation((query: string) => ({
      matches: false, media: query, onchange: null,
      addEventListener: () => {}, removeEventListener: () => {}, addListener: () => {}, removeListener: () => {},
    })));
    window.scrollTo = vi.fn() as unknown as typeof window.scrollTo;
  });

  it('shows no timer explanation on a normal step introduction', () => {
    mount(attempt(false));
    expect(screen.getByText('learning.launchLesson')).toBeInTheDocument();
    expect(screen.queryByText('learning.timerIntro')).not.toBeInTheDocument();
  });

  it('keeps the revision note on a review introduction', () => {
    mount(attempt(true));
    expect(screen.getByText('learning.reviewIntro')).toBeInTheDocument();
    expect(screen.queryByText('learning.timerIntro')).not.toBeInTheDocument();
  });

  it('shows context again on a resumed step, then resumes without resetting answers', async () => {
    const resumed = attempt(false);
    resumed.answers = [0];
    resumed.lesson.questions[1] = { ...question, prompt: 'Question suivante' };
    mount(resumed, true);
    expect(screen.getByRole('heading', { name: 'Titre' })).toBeInTheDocument();
    expect(screen.queryByText('Question suivante')).not.toBeInTheDocument();
    fireEvent.click(screen.getByText('learning.launchLesson'));
    expect(await screen.findByText('Question suivante')).toBeInTheDocument();
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '1');
  });

  it('keeps a finished attempt on its result screen', () => {
    const finished = attempt(false);
    finished.finished = true;
    finished.answers = [0, 0];
    finished.result = { score: 2, total: 2, passed: true, reward: 10, balance_delta: 0 };
    mount(finished);
    expect(screen.getByText('learning.sessionComplete')).toBeInTheDocument();
    expect(screen.queryByText('learning.launchLesson')).not.toBeInTheDocument();
  });
});
