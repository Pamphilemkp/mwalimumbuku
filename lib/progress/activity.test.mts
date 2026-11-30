import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { buildActivity, groupByDay, type ActivityLabels } from "./activity.ts";

const labels: ActivityLabels = { exercise: "Exercise", homework: "Homework", badge: "Badge", game: "Game", lesson: "Lesson", late: "Late", graded: "Graded", correct: "Correct", incorrect: "Incorrect", gameXp: "Game XP" };

describe("activity feed", () => {
  const feed = buildActivity(
    {
      attempts: [
        { id: "a1", created_at: "2026-12-01T10:00:00Z", is_correct: false, points_earned: 0, question: "2+2 ?" },
        { id: "a2", created_at: "2026-12-01T10:05:00Z", is_correct: true, points_earned: 10, question: "2+2 ?" },
      ],
      homework: [
        { id: "h1", created_at: "2026-12-02T08:00:00Z", is_late: true, status: "graded", grade: 14, title: "Devoir 1" },
        { id: "h2", created_at: "2026-11-30T08:00:00Z", is_late: false, status: "pending", grade: null, title: null },
      ],
      badges: [{ id: "b1", earned_at: "2026-12-01T11:00:00Z", name: "Premier pas" }],
      games: [{ id: "g1", created_at: "2026-12-01T12:00:00Z", amount: 25 }, { id: "g2", created_at: "2026-12-01T12:30:00Z", amount: -25 }],
      lessons: [{ id: "l1", completed_at: "2026-12-01T09:00:00Z", title: "Les fractions" }],
    },
    labels,
  );

  it("is newest first and skips reversals", () => {
    assert.deepEqual(feed.map((i) => i.id), ["homework-h1", "game-g1", "badge-b1", "exercise-a2", "exercise-a1", "lesson-l1", "homework-h2"]);
  });

  it("states what really happened", () => {
    const byId = Object.fromEntries(feed.map((i) => [i.id, i]));
    assert.equal(byId["exercise-a2"].points, 10);
    assert.equal(byId["exercise-a1"].tone, "bad");
    assert.equal(byId["homework-h1"].detail, "Graded 14/100 · Late");
    assert.equal(byId["homework-h1"].tone, "warning");
    assert.equal(byId["homework-h2"].title, "Homework");
    assert.equal(byId["homework-h2"].detail, undefined);
    assert.equal(byId["game-g1"].points, 25);
  });

  it("groups by day", () => {
    const groups = groupByDay(feed, (iso) => iso.slice(0, 10));
    assert.deepEqual(groups.map((g) => [g.day, g.items.length]), [["2026-12-02", 1], ["2026-12-01", 5], ["2026-11-30", 1]]);
  });

  it("ignores rows with unreadable dates", () => {
    const odd = buildActivity({ attempts: [{ id: "x", created_at: "not a date", is_correct: true, points_earned: 1, question: null }], homework: [], badges: [], games: [], lessons: [] }, labels);
    assert.equal(odd.length, 0);
  });
});
