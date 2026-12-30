import { supabase } from '@/integrations/supabase/client';

export type LearningQuestion = { type: 'mcq' | 'boolean' | 'visual' | 'duel' | 'intruder' | 'audio' | 'zoom'; prompt: string; prompt_en: string; options: string[]; options_en: string[]; correct?: number; explanation?: string; explanation_en?: string; image?: string; images?: string[]; audio?: string; credit?: string; personal?: boolean; game?: 'memory' | 'duel' | 'fact' | 'zoom'; capture_id?: string; capture_ids?: string[]; observed_at?: string; subject_bbox?: { x: number; y: number; w: number; h: number } };
export type LearningLesson = { id: string; title: string; title_en: string; intro: string; intro_en: string; special?: boolean; review?: boolean; chapter_title?: string; chapter_title_en?: string; questions?: LearningQuestion[] };
export type LearningChapter = { title: string; title_en: string; lessons: LearningLesson[] };
export type LearningPath = { id: string; title: string; title_en: string; chapters: LearningChapter[] };
export type LearningStatus = { paths: LearningPath[]; completed: { path_id: string; lesson_id: string }[]; chests?: { path_id: string; chapter_id: string }[]; used: number; limit: number; premium?: boolean; reset_at: string };
export type LearningAttempt = { id: string; lesson: LearningLesson & { questions: LearningQuestion[] }; answers: number[]; finished: boolean; result: { score: number; total: number; passed: boolean; reward: number; balance_delta: number } | null };
export function learningText(item: { [key: string]: unknown }, key: string, english: boolean): string {
  return String((english && item[`${key}_en`]) || item[key] || '');
}
export async function learningStatus(): Promise<LearningStatus> {
  const { data, error } = await supabase.rpc('learning_status');
  if (error) throw error;
  return data as unknown as LearningStatus;
}
/** `p_personal` tells the server this app version can display the games built on the explorer's own photos. */
export async function startLesson(path: string, lesson: string): Promise<LearningAttempt> {
  const { data, error } = await supabase.rpc('learning_start', { p_path: path, p_lesson: lesson, p_personal: true });
  if (error) throw error;
  return data as unknown as LearningAttempt;
}
export async function answerLesson(attempt: string, index: number, choice: number): Promise<LearningAttempt> {
  const { data, error } = await supabase.rpc('learning_answer', { p_attempt: attempt, p_index: index, p_choice: choice });
  if (error) throw error;
  return data as unknown as LearningAttempt;
}
export async function finishLesson(attempt: string): Promise<LearningAttempt> {
  const { data, error } = await supabase.rpc('learning_finish', { p_attempt: attempt });
  if (error) throw error;
  return data as unknown as LearningAttempt;
}
/** Stars and rank for a finished lesson: 3 = flawless, 2 = one mistake, 1 = two mistakes, 0 otherwise. */
export function quizStars(score: number, total: number): 0 | 1 | 2 | 3 {
  const missed = total - score;
  return missed <= 0 ? 3 : missed === 1 ? 2 : missed === 2 ? 1 : 0;
}

export async function startQuestionTimer(attempt: string, index: number): Promise<{ remaining_ms: number; duration: number }> {
  const { data, error } = await supabase.rpc('learning_question_start', { p_attempt: attempt, p_index: index });
  if (error) throw error;
  return data as unknown as { remaining_ms: number; duration: number };
}

/** Runs of consecutive right answers: `current` ends on the last answered question, `best` is the longest of the step. */
export function learningStreaks(answers: number[], questions: { correct?: number }[]): { current: number; best: number } {
  let current = 0, best = 0;
  answers.forEach((answer, i) => { current = questions[i]?.correct !== undefined && answer === questions[i].correct ? current + 1 : 0; best = Math.max(best, current); });
  return { current, best };
}

/** Celebrate facts, not a player's level; daily totals must come from refreshed server status. */
export function learningResultMessage({ score, total, best, daily, review = false, preview = false }: {
  score: number; total: number; best: number; daily?: { used: number; limit: number }; review?: boolean; preview?: boolean;
}) {
  if (!review && !preview && daily && daily.limit > 0 && daily.used >= daily.limit) {
    return { title: 'learning.resultDaily', line: 'learning.resultDailyLine', values: { count: daily.used } };
  }
  if (total > 0 && score === total) {
    return { title: 'learning.resultPerfect', line: 'learning.resultPerfectLine', values: { score, total } };
  }
  if (best >= 3) {
    return { title: 'learning.resultCombo', line: 'learning.resultComboLine', values: { count: best } };
  }
  return { title: 'learning.resultComplete', line: 'learning.resultCompleteLine', values: {} };
}

export type ChapterChestState = 'locked' | 'ready' | 'opened';
/** A chapter's chest is keyed by its first step: locked until every step is finished, then ready, then opened for good. */
export function chapterChestState(lessons: { id: string }[], completed: Set<string>, opened: Set<string>): ChapterChestState {
  if (!lessons.length) return 'locked';
  if (opened.has(lessons[0].id)) return 'opened';
  return lessons.every(lesson => completed.has(lesson.id)) ? 'ready' : 'locked';
}
/** The server checks the chapter and credits the bonus once; `xp` is 0 when the chest was already opened. */
export async function claimChapterChest(path: string, chapter: string): Promise<{ xp: number; claimed: boolean }> {
  const { data, error } = await supabase.rpc('learning_claim_chapter_chest', { p_path: path, p_chapter: chapter });
  if (error) throw error;
  return data as unknown as { xp: number; claimed: boolean };
}
