/** What a learner has done on one exercise, worked out from the stored attempts (public.results). */
export type AttemptRow = { is_correct: boolean; points_earned: number; answer: string; created_at: string };

export type ExerciseStatus = {
  attempts: number;
  limit: number;
  remaining: number;
  correct: boolean;
  /** Points earned so far. Rows hold increments (points are earned once), so the sum is the score. */
  points: number;
  /** No further attempt is possible or needed: solved, or the limit is used up. */
  finished: boolean;
  last: AttemptRow | null;
};

export const DEFAULT_ATTEMPT_LIMIT = 3;

export function exerciseStatus(rows: readonly AttemptRow[] | undefined, attemptLimit: number | null | undefined): ExerciseStatus {
  const list = [...(rows ?? [])].sort((a, b) => a.created_at.localeCompare(b.created_at));
  const limit = Number.isInteger(attemptLimit) && (attemptLimit as number) > 0 ? (attemptLimit as number) : DEFAULT_ATTEMPT_LIMIT;
  const correct = list.some((row) => row.is_correct);
  const points = list.reduce((sum, row) => sum + Math.max(0, row.points_earned), 0);
  const remaining = Math.max(0, limit - list.length);
  return { attempts: list.length, limit, remaining, correct, points, finished: correct || remaining === 0, last: list.at(-1) ?? null };
}

export function lessonSummary(statuses: readonly ExerciseStatus[], possiblePoints: number) {
  const total = statuses.length;
  const finished = statuses.filter((s) => s.finished).length;
  const solved = statuses.filter((s) => s.correct).length;
  const points = statuses.reduce((sum, s) => sum + s.points, 0);
  return { total, finished, solved, points, possiblePoints, complete: total > 0 && finished === total };
}
