import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { exerciseStatus, lessonSummary } from "./progress.ts";

const row = (n: number, ok: boolean, points: number) => ({ is_correct: ok, points_earned: points, answer: `a${n}`, created_at: `2026-12-01T10:0${n}:00Z` });

describe("exercise status", () => {
  it("counts attempts against the teacher's limit", () => {
    const s = exerciseStatus([row(1, false, 0)], 3);
    assert.deepEqual([s.attempts, s.remaining, s.finished, s.correct], [1, 2, false, false]);
  });

  it("is finished when solved, even with attempts left", () => {
    const s = exerciseStatus([row(1, false, 0), row(2, true, 10)], 5);
    assert.deepEqual([s.finished, s.correct, s.points, s.remaining], [true, true, 10, 3]);
  });

  it("is finished, unsolved, when the limit is used up", () => {
    const s = exerciseStatus([row(1, false, 0), row(2, false, 0)], 2);
    assert.deepEqual([s.finished, s.correct, s.remaining], [true, false, 0]);
  });

  it("adds the increments of partial credit and ignores repeated zero rows", () => {
    const s = exerciseStatus([row(1, false, 5), row(2, true, 5), row(3, true, 0)], 5);
    assert.equal(s.points, 10);
  });

  it("orders attempts by time and falls back to 3 attempts", () => {
    const s = exerciseStatus([row(2, true, 10), row(1, false, 0)], undefined);
    assert.equal(s.last?.answer, "a2");
    assert.equal(s.limit, 3);
    assert.equal(exerciseStatus(undefined, 0).limit, 3);
    assert.equal(exerciseStatus(undefined, 3).attempts, 0);
  });

  it("summarizes a lesson", () => {
    const done = exerciseStatus([row(1, true, 10)], 3);
    const open = exerciseStatus([row(1, false, 0)], 3);
    const sum = lessonSummary([done, open], 20);
    assert.deepEqual([sum.total, sum.finished, sum.solved, sum.points, sum.complete], [2, 1, 1, 10, false]);
    assert.equal(lessonSummary([done, exerciseStatus([row(1, false, 0), row(2, false, 0), row(3, false, 0)], 3)], 20).complete, true);
    assert.equal(lessonSummary([], 0).complete, false);
  });
});
