import { describe, expect, it } from 'vitest';
import { learningStreaks } from '@/lib/learning';

const questions = [{ correct: 0 }, { correct: 1 }, { correct: 2 }, { correct: 0 }, { correct: 1 }];

describe('Academy answer streak', () => {
  it('counts consecutive right answers up to the last one', () => {
    expect(learningStreaks([0, 1, 2], questions)).toEqual({ current: 3, best: 3 });
  });
  it('resets on a miss or a timeout and remembers the best run', () => {
    expect(learningStreaks([0, 1, 0, 0], questions)).toEqual({ current: 1, best: 2 });
    expect(learningStreaks([0, 1, 2, -1], questions)).toEqual({ current: 0, best: 3 });
  });
  it('never counts an answer whose solution is not revealed', () => {
    expect(learningStreaks([0], [{}])).toEqual({ current: 0, best: 0 });
  });
});
