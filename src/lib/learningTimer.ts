/** Same budgets as the server; previews use this without touching live attempts. */
export const questionSeconds = (type: string) => type === 'audio' ? 30 : 20;
export const remainingQuestionMs = (deadline: number, now: number) => Math.max(0, deadline - now);
/** Never crop background on an invalid/missing subject box. */
export function learningZoom(box?: { x: number; y: number; w: number; h: number }) {
  if (!box || ![box.x, box.y, box.w, box.h].every(Number.isFinite) || box.x < 0 || box.y < 0 || box.w <= 0 || box.h <= 0 || box.x + box.w > 1.01 || box.y + box.h > 1.01) return { scale: 1, origin: '50% 50%' };
  return { scale: Math.min(4, Math.max(1.5, 0.9 / Math.max(box.w, box.h))), origin: `${(box.x + box.w / 2) * 100}% ${(box.y + box.h / 2) * 100}%` };
}
