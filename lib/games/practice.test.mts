import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { mathValue } from "./engine.ts";
import { finishPractice, startPractice } from "./practice.ts";

describe("practice mode", () => {
  it("builds the same round for the same seed and rejects unknown games", () => {
    const a = startPractice("math", "easy", 42, 1000);
    const b = startPractice("math", "easy", 42, 5000);
    assert.deepEqual(a?.round, b?.round);
    assert.equal(startPractice("chess", "easy", 1, 0), null);
    assert.equal(startPractice("math", "impossible", 1, 0), null);
  });

  it("scores a played round with the server rules and grants no XP", () => {
    const start = startPractice("math", "easy", 42, 0);
    assert.ok(start && start.round.game === "math");
    const answers = start.round.problems.map((p) => String(mathValue(p)));
    const atMs = answers.map((_, i) => 400 + i * 1200);
    const done = finishPractice(start, { game: "math", answers, atMs }, 400 + answers.length * 1200);
    assert.equal(done.message, undefined);
    assert.equal(done.score, 70); // 10+12+14+16+18, same as the server grader
    assert.equal(done.xpGranted, 0);
    assert.equal(done.level, 1);
    assert.equal(done.streak, 0);
    assert.equal(done.practice, true);
  });

  it("ignores a score claimed by the client and rejects impossible timing", () => {
    const start = startPractice("math", "easy", 42, 0);
    assert.ok(start && start.round.game === "math");
    const answers = start.round.problems.map(() => "0");
    const atMs = answers.map((_, i) => 400 + i * 1200);
    const cheat = finishPractice(start, { game: "math", answers, atMs, score: 9999, xp: 9999 }, 10_000);
    assert.ok(cheat.score < 100);
    const impossible = finishPractice(start, { game: "math", answers, atMs: answers.map(() => 5) }, 10_000);
    assert.equal(impossible.score, 0);
    assert.ok(impossible.message);
  });
});
