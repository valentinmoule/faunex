import { describe, expect, it } from 'vitest';
import { learningResultMessage, learningStreaks } from '@/lib/learning';

describe('Positive Academy results', () => {
  const base = { score: 5, total: 5, best: 5 };
  it('celebrates the real daily total ahead of perfect score and combo', () => {
    expect(learningResultMessage({ ...base, daily: { used: 3, limit: 3 } })).toEqual({
      title: 'learning.resultDaily', line: 'learning.resultDailyLine', values: { count: 3 },
    });
  });
  it('uses the account cap instead of hardcoding three lessons', () => {
    expect(learningResultMessage({ ...base, daily: { used: 9, limit: 10 } }).title).toBe('learning.resultPerfect');
    expect(learningResultMessage({ ...base, daily: { used: 10, limit: 10 } }).values).toEqual({ count: 10 });
  });
  it('celebrates a perfect score before the combo without inventing daily progress', () => {
    expect(learningResultMessage(base)).toEqual({ title: 'learning.resultPerfect', line: 'learning.resultPerfectLine', values: { score: 5, total: 5 } });
  });
  it('celebrates the best consecutive run at three, even after a wrong answer', () => {
    const streak = learningStreaks([0, 0, 0, 1, 0], Array.from({ length: 5 }, () => ({ correct: 0 })));
    expect(learningResultMessage({ score: 4, total: 5, best: streak.best })).toEqual({
      title: 'learning.resultCombo', line: 'learning.resultComboLine', values: { count: 3 },
    });
  });
  it('encourages completion below a three-answer combo, including zero correct answers', () => {
    expect(learningResultMessage({ score: 2, total: 5, best: 2 }).title).toBe('learning.resultComplete');
    expect(learningResultMessage({ score: 0, total: 5, best: 0 }).title).toBe('learning.resultComplete');
  });
  it.each(['review', 'preview'] as const)('never credits daily lessons for %s', flag => {
    expect(learningResultMessage({ ...base, daily: { used: 3, limit: 3 }, [flag]: true }).title).toBe('learning.resultPerfect');
  });
});