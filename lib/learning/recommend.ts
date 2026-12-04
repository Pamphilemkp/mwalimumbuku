import { allowedLevels } from "./levels.ts";

export type ModuleLite = { slug: string; subject_code: string; sort_order: number };
export type CountRow = { module_slug: string | null; level_code: string | null; activities: number | null };
export type ModuleProgress = { module_slug: string; attempted: number; correct: number; mastered: number; last_at: string | null };
export type Prefs = { subjects: string[]; goals: string[]; formats: string[] };

export type ReasonKey = "continue" | "practice_again" | "goal_reading" | "goal_math" | "subject_choice" | "next_step" | "starter";
export type Recommendation =
  | { type: "module"; slug: string; reason: ReasonKey; from?: string }
  | { type: "games"; reason: "goal_games" };

/** The module that naturally follows another. A suggestion, never a requirement. */
export const NEXT_MODULE: Record<string, string> = {
  "reading-twin-letters": "reading-syllables",
  "reading-syllables": "reading-word-image",
  "reading-word-image": "reading-sentences",
  "reading-sounds": "reading-sentences",
  "reading-sentences": "reading-comprehension",
  "math-counting": "math-addition",
  "math-addition": "math-subtraction",
  "math-subtraction": "math-compare",
  "math-compare": "math-tables",
  "math-tables": "math-problems",
};

const READING_GOALS = ["read_better", "understand_reading", "spelling", "writing"];
const GAME_GOALS = ["memory", "focus"];

/**
 * Transparent, rule-based recommendations (no hidden model). The same inputs always give the same list, and
 * each item carries the reason shown to the student. Rules, in this priority:
 *  1. continue the module worked on most recently if it is not finished;
 *  2. practise again a module where fewer than half of the tried activities are solved (wording stays encouraging);
 *  3. modules matching the student's chosen goals and subjects that were not started yet;
 *  4. the natural next module after one that is almost mastered;
 *  5. a starter in reading and in mathematics when nothing else applies.
 * A recommendation never labels the student: it only offers an activity.
 */
export function recommend(input: {
  level: string;
  prefs: Prefs;
  modules: ModuleLite[];
  counts: CountRow[];
  progress: ModuleProgress[];
  limit?: number;
}): Recommendation[] {
  const limit = input.limit ?? 4;
  const allowed = new Set(allowedLevels(input.level));
  const usable = new Map<string, number>();
  const anyLevel = new Map<string, number>();
  for (const row of input.counts) {
    if (!row.module_slug || !row.level_code) continue;
    anyLevel.set(row.module_slug, (anyLevel.get(row.module_slug) ?? 0) + (row.activities ?? 0));
    if (allowed.has(row.level_code)) usable.set(row.module_slug, (usable.get(row.module_slug) ?? 0) + (row.activities ?? 0));
  }
  const modules = [...input.modules].sort((a, b) => a.sort_order - b.sort_order).filter((m) => (anyLevel.get(m.slug) ?? 0) > 0);
  const inLevel = modules.filter((m) => (usable.get(m.slug) ?? 0) > 0);
  const progress = new Map(input.progress.map((p) => [p.module_slug, p]));
  const out: Recommendation[] = [];
  const has = (slug: string) => out.some((r) => r.type === "module" && r.slug === slug);
  const add = (r: Recommendation) => {
    if (out.length < limit && !(r.type === "module" && has(r.slug)) && !(r.type === "games" && out.some((x) => x.type === "games"))) out.push(r);
  };
  const coverage = (slug: string) => {
    const total = usable.get(slug) ?? 0;
    return total === 0 ? 1 : (progress.get(slug)?.mastered ?? 0) / total;
  };

  // 1. continue
  const recent = inLevel
    .filter((m) => progress.get(m.slug)?.last_at && coverage(m.slug) < 1)
    .sort((a, b) => (progress.get(b.slug)!.last_at as string).localeCompare(progress.get(a.slug)!.last_at as string))[0];
  if (recent) add({ type: "module", slug: recent.slug, reason: "continue" });

  // 2. practise again
  for (const m of inLevel) {
    const p = progress.get(m.slug);
    if (p && p.attempted >= 5 && p.mastered / p.attempted < 0.5) add({ type: "module", slug: m.slug, reason: "practice_again" });
  }

  // 3. goals and subjects, not started yet
  const wantsReading = input.prefs.goals.some((g) => READING_GOALS.includes(g)) || input.prefs.subjects.includes("reading");
  const wantsMath = input.prefs.goals.includes("math") || input.prefs.subjects.includes("math");
  const notStarted = (m: ModuleLite) => !progress.get(m.slug);
  if (wantsReading) {
    const m = inLevel.find((x) => x.subject_code === "reading" && notStarted(x));
    if (m) add({ type: "module", slug: m.slug, reason: input.prefs.goals.some((g) => READING_GOALS.includes(g)) ? "goal_reading" : "subject_choice" });
  }
  if (wantsMath) {
    const m = inLevel.find((x) => x.subject_code === "math" && notStarted(x));
    if (m) add({ type: "module", slug: m.slug, reason: input.prefs.goals.includes("math") ? "goal_math" : "subject_choice" });
  }
  if (input.prefs.goals.some((g) => GAME_GOALS.includes(g))) add({ type: "games", reason: "goal_games" });

  // 4. next step after a nearly mastered module
  for (const m of inLevel) {
    const next = NEXT_MODULE[m.slug];
    const p = progress.get(m.slug);
    if (next && p && p.attempted >= 4 && coverage(m.slug) >= 0.8 && (usable.get(next) ?? 0) > 0 && coverage(next) < 1) add({ type: "module", slug: next, reason: "next_step", from: m.slug });
  }

  // 5. starters
  for (const subject of ["reading", "math"]) {
    const m = inLevel.find((x) => x.subject_code === subject && coverage(x.slug) < 1);
    if (m) add({ type: "module", slug: m.slug, reason: "starter" });
  }
  // Nothing at the student's level (a library still being filled): offer the easiest modules that exist.
  if (out.length === 0) for (const m of modules.slice(0, limit)) add({ type: "module", slug: m.slug, reason: "starter" });
  return out;
}
