import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { allowedLevels } from "./levels.ts";
import { planSession, type ActivityLite } from "./session.ts";
import { recommend, type CountRow, type ModuleLite } from "./recommend.ts";

const act = (n: number, module: string, level: string, difficulty = 1, topic = "t"): ActivityLite => ({ id: `a${n}`, module_slug: module, level_code: level, difficulty, topic, external_key: `k${String(n).padStart(3, "0")}` });

describe("levels", () => {
  it("a student works at their level and the one below, never above", () => {
    assert.deepEqual(allowedLevels("N1"), ["N1"]);
    assert.deepEqual(allowedLevels("N3"), ["N2", "N3"]);
    assert.deepEqual(allowedLevels("nonsense"), ["N1"]);
  });
});

describe("planSession", () => {
  const pool = [...Array.from({ length: 6 }, (_, i) => act(i, "m", "N2", 1 + (i % 2))), ...Array.from({ length: 6 }, (_, i) => act(10 + i, "m", "N3", 2)), ...Array.from({ length: 4 }, (_, i) => act(20 + i, "m", "N5", 3)), act(30, "other", "N2")];

  it("keeps to the student's level and the level below, only the requested module", () => {
    const plan = planSession({ activities: pool, progress: [], level: "N3", module: "m", size: 12 });
    assert.ok(plan.activities.every((a) => a.module_slug === "m" && ["N2", "N3"].includes(a.level_code)));
    assert.equal(plan.outOfLevel, false);
    assert.equal(plan.activities.length, 12);
  });

  it("shows unseen items first, then unsolved ones, then solved revision, easier first", () => {
    const progress = [{ activity_id: "a0", attempts: 2, best_stars: 3 }, { activity_id: "a1", attempts: 3, best_stars: 0 }];
    const plan = planSession({ activities: pool.filter((a) => a.level_code === "N2"), progress, level: "N2", module: "m", size: 6 });
    const ids = plan.activities.map((a) => a.id);
    assert.equal(ids.indexOf("a0"), 5, "the solved item comes last");
    assert.equal(ids.indexOf("a1"), 4, "the unsolved item comes before the solved one");
    const difficulties = plan.activities.slice(0, 4).map((a) => a.difficulty);
    assert.deepEqual(difficulties, [...difficulties].sort(), "easier first among unseen items");
  });

  it("a module with nothing at the student's level still opens, at its easiest level, and says so", () => {
    const plan = planSession({ activities: pool, progress: [], level: "N1", module: "m" });
    assert.equal(plan.outOfLevel, true);
    assert.ok(plan.activities.length > 0 && plan.activities.every((a) => a.level_code === "N2"));
  });

  it("can be limited to one topic (one multiplication table) and never repeats an item", () => {
    const tables = Array.from({ length: 10 }, (_, i) => act(100 + i, "tables", "N3", 1, "table de 6")).concat(Array.from({ length: 10 }, (_, i) => act(200 + i, "tables", "N3", 1, "table de 7")));
    const plan = planSession({ activities: tables, progress: [], level: "N3", module: "tables", topic: "table de 6", size: 8 });
    assert.equal(plan.activities.length, 8);
    assert.ok(plan.activities.every((a) => a.topic === "table de 6"));
    assert.equal(new Set(plan.activities.map((a) => a.id)).size, 8);
  });

  it("returns an empty plan, not an error, for an unknown module", () => {
    assert.deepEqual(planSession({ activities: pool, progress: [], level: "N2", module: "none" }).activities, []);
  });
});

describe("recommend", () => {
  const modules: ModuleLite[] = [
    { slug: "reading-syllables", subject_code: "reading", sort_order: 2 }, { slug: "reading-sentences", subject_code: "reading", sort_order: 5 }, { slug: "reading-comprehension", subject_code: "reading", sort_order: 6 },
    { slug: "math-counting", subject_code: "math", sort_order: 7 }, { slug: "math-addition", subject_code: "math", sort_order: 8 },
  ];
  const counts: CountRow[] = modules.map((m) => ({ module_slug: m.slug, level_code: "N2", activities: 20 }));
  const base = { level: "N2", prefs: { subjects: [], goals: [], formats: [] }, modules, counts, progress: [] };
  const slugs = (r: ReturnType<typeof recommend>) => r.map((x) => (x.type === "module" ? x.slug : x.type));

  it("with no history or preferences it offers a reading and a mathematics starter immediately", () => {
    const r = recommend(base);
    assert.deepEqual(slugs(r), ["reading-syllables", "math-counting"]);
    assert.ok(r.every((x) => x.type !== "module" || x.reason === "starter"));
  });

  it("a student who wants to read better sees reading first, with the reason", () => {
    const r = recommend({ ...base, prefs: { subjects: [], goals: ["read_better"], formats: [] } });
    assert.deepEqual(r[0], { type: "module", slug: "reading-syllables", reason: "goal_reading" });
  });

  it("continues the most recent unfinished module first", () => {
    const progress = [
      { module_slug: "math-counting", attempted: 3, correct: 3, mastered: 3, last_at: "2026-12-01T10:00:00Z" },
      { module_slug: "reading-syllables", attempted: 3, correct: 3, mastered: 3, last_at: "2026-12-03T10:00:00Z" },
    ];
    const r = recommend({ ...base, progress });
    assert.deepEqual(r[0], { type: "module", slug: "reading-syllables", reason: "continue" });
  });

  it("offers more practice when under half of the tried activities are solved, without labelling the student", () => {
    const progress = [{ module_slug: "math-addition", attempted: 8, correct: 4, mastered: 3, last_at: "2026-12-01T10:00:00Z" }];
    const r = recommend({ ...base, progress });
    assert.ok(r.some((x) => x.type === "module" && x.slug === "math-addition" && (x.reason === "practice_again" || x.reason === "continue")));
    assert.equal(JSON.stringify(r).match(/weak|poor|bad|faible|nul/i), null);
  });

  it("recommends the natural next module after one that is nearly mastered", () => {
    const progress = [{ module_slug: "reading-sentences", attempted: 18, correct: 20, mastered: 18, last_at: "2026-12-01T10:00:00Z" }];
    const r = recommend({ ...base, progress });
    assert.ok(r.some((x) => x.type === "module" && x.slug === "reading-comprehension" && x.reason === "next_step" && x.from === "reading-sentences"));
  });

  it("memory and concentration goals point to the existing games; the list is capped and has no duplicates", () => {
    const r = recommend({ ...base, prefs: { subjects: ["reading", "math"], goals: ["memory", "read_better", "math"], formats: [] }, limit: 4 });
    assert.ok(r.some((x) => x.type === "games"));
    assert.ok(r.length <= 4);
    assert.equal(new Set(r.map((x) => JSON.stringify(x))).size, r.length);
  });

  it("is deterministic: the same inputs always give the same list", () => {
    const input = { ...base, prefs: { subjects: ["math"], goals: ["math"], formats: [] } };
    assert.deepEqual(recommend(input), recommend(input));
  });

  it("when nothing exists at the student's level it offers the easiest modules that exist rather than nothing", () => {
    const r = recommend({ ...base, level: "N1", counts: modules.map((m) => ({ module_slug: m.slug, level_code: "N4", activities: 10 })) });
    assert.ok(r.length > 0);
  });
});
