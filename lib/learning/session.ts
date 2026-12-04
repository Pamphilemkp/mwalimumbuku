import { allowedLevels, levelIndex } from "./levels.ts";

export type ActivityLite = { id: string; module_slug: string; level_code: string; difficulty: number; topic: string; external_key: string | null };
export type ProgressLite = { activity_id: string; attempts: number; best_stars: number; last_attempt_at?: string };

export type SessionPlan = { activities: ActivityLite[]; outOfLevel: boolean; level: string };

/**
 * Chooses the activities of one practice session. Deterministic and explainable:
 *  1. only activities of the student's level and the level below (not harder ones), unless the module has
 *     nothing there, in which case the module's easiest level is offered and the session is flagged `outOfLevel`;
 *  2. not yet seen first, then seen but not yet solved, then solved ones (revision);
 *  3. easier first within each group; optionally restricted to one topic (e.g. one multiplication table).
 */
export function planSession(input: {
  activities: ActivityLite[];
  progress: ProgressLite[];
  level: string;
  module: string;
  topic?: string | null;
  size?: number;
}): SessionPlan {
  const size = input.size ?? 8;
  const inModule = input.activities.filter((a) => a.module_slug === input.module && (!input.topic || a.topic === input.topic));
  const allowed = new Set(allowedLevels(input.level));
  let pool = inModule.filter((a) => allowed.has(a.level_code));
  let outOfLevel = false;
  if (pool.length === 0 && inModule.length > 0) {
    const easiest = Math.min(...inModule.map((a) => levelIndex(a.level_code)));
    pool = inModule.filter((a) => levelIndex(a.level_code) === easiest);
    outOfLevel = true;
  }
  const seen = new Map(input.progress.map((p) => [p.activity_id, p]));
  const group = (a: ActivityLite) => {
    const p = seen.get(a.id);
    return !p || p.attempts === 0 ? 0 : p.best_stars === 0 ? 1 : 2;
  };
  const sorted = [...pool].sort((a, b) => group(a) - group(b) || a.difficulty - b.difficulty || levelIndex(a.level_code) - levelIndex(b.level_code) || (a.external_key ?? a.id).localeCompare(b.external_key ?? b.id, "fr", { numeric: true }));
  // keep a mix of topics inside a group (so a session is not only one kind of item)
  const picked: ActivityLite[] = [];
  const byGroup = [0, 1, 2].map((g) => sorted.filter((a) => group(a) === g));
  for (const items of byGroup) {
    const topics = [...new Set(items.map((a) => a.topic))];
    let round = 0;
    while (picked.length < size && items.some((a) => !picked.includes(a))) {
      const topic = topics[round % topics.length];
      const next = items.find((a) => a.topic === topic && !picked.includes(a));
      if (next) picked.push(next);
      round += 1;
      if (round > items.length * 2 + topics.length) break;
    }
    if (picked.length >= size) break;
  }
  return { activities: picked.slice(0, size), outOfLevel, level: input.level };
}
