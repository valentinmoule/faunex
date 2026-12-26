import { describe, expect, it } from 'vitest';
import { questionSeconds, remainingQuestionMs, learningZoom } from '@/lib/learningTimer';
describe('Question timer and personal close-ups', () => {
  it('uses twenty seconds per question and thirty for audio', () => { expect(questionSeconds('zoom')).toBe(20); expect(questionSeconds('audio')).toBe(30); });
  it('counts background time and clamps an expired question to zero', () => { expect(remainingQuestionMs(20000, 12000)).toBe(8000); expect(remainingQuestionMs(20000, 21000)).toBe(0); });
  it('centres a zoom on a real detected subject, not guessed eyes or background', () => { expect(learningZoom({ x: .2, y: .3, w: .3, h: .2 })).toEqual({ scale: 3, origin: '35% 40%' }); });
  it('does not crop an invalid or absent subject box', () => { expect(learningZoom()).toEqual({ scale: 1, origin: '50% 50%' }); expect(learningZoom({ x: 2, y: .2, w: .3, h: .2 }).scale).toBe(1); });
});
