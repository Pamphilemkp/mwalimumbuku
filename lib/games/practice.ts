import { buildRound, gradeGame, isDifficulty, isGameKey, type GradeStats, type Round } from "./engine.ts";

/**
 * Practice mode: when the verified-game functions cannot be reached (the database has not been
 * migrated yet, or the connection is down), a round is built and graded in the browser with the
 * same rules as the server. Nothing is saved and no XP, level, streak or badge is granted, because
 * only the server may award those.
 */
export type PracticeStart = { round: Round; startedAtMs: number };

export function startPractice(game: string, difficulty: string, seed: number, nowMs: number): PracticeStart | null {
  if (!isGameKey(game) || !isDifficulty(difficulty)) return null;
  return { round: buildRound(game, difficulty, seed >>> 0), startedAtMs: nowMs };
}

export type PracticeResult = {
  score: number;
  xpGranted: 0;
  level: 1;
  streak: 0;
  stats: GradeStats;
  practice: true;
  message?: string;
};

const REJECTED = "Cette partie n'a pas pu être comptée. Rejouez.";

export function finishPractice(start: PracticeStart, events: unknown, nowMs: number): PracticeResult {
  const grade = gradeGame(start.round, events, Math.max(0, Math.round(nowMs - start.startedAtMs)));
  if (!grade.ok) return { score: 0, xpGranted: 0, level: 1, streak: 0, stats: {}, practice: true, message: REJECTED };
  return { score: grade.score, xpGranted: 0, level: 1, streak: 0, stats: grade.stats, practice: true };
}
