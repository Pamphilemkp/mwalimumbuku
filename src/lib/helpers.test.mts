import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { errorMessage } from "./errors.ts";
import { mergeKnown } from "./form.ts";
import { ageInYears, isInFuture } from "./time.ts";

describe("form and error helpers", () => {
  it("reads a message from errors, Supabase error objects and strings", () => {
    assert.equal(errorMessage(new Error("boom")), "boom");
    assert.equal(errorMessage({ message: "row level security", code: "42501" }), "row level security");
    assert.equal(errorMessage("plain"), "plain");
    assert.equal(errorMessage(null, "Erreur"), "Erreur");
    assert.equal(errorMessage({ message: "" }, "fallback"), "fallback");
  });

  it("merges loaded rows into a form without nulls or wrong types", () => {
    const base = { name: "", city: "Kinshasa", years: 0 };
    const merged = mergeKnown(base, { name: "Amina", city: null, years: "x", extra: 1 }, { years: 4 });
    assert.deepEqual(merged, { name: "Amina", city: "Kinshasa", years: 4 });
    assert.deepEqual(mergeKnown(base, null, undefined), base);
  });

  it("computes ages and future dates from an explicit clock", () => {
    const now = Date.UTC(2026, 10, 29);
    assert.equal(ageInYears("2016-11-30", now), 9);
    assert.equal(ageInYears("2016-11-28", now), 10);
    assert.equal(ageInYears("", now), null);
    assert.equal(ageInYears("not a date", now), null);
    assert.equal(isInFuture("2026-12-01T10:00:00Z", now), true);
    assert.equal(isInFuture("2026-11-01T10:00:00Z", now), false);
  });
});
