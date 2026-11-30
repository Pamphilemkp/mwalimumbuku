import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { homeworkWindow } from "./deadline.ts";

const due = "2026-12-01T10:00:00Z";
const at = (iso: string) => new Date(iso);

describe("homework window", () => {
  it("is open until the deadline, to the second", () => {
    assert.equal(homeworkWindow({ dueDate: due, allowLate: false, now: at("2026-12-01T09:59:59Z") }), "open");
    assert.equal(homeworkWindow({ dueDate: due, allowLate: false, now: at("2026-12-01T10:00:00Z") }), "open");
  });

  it("closes after the deadline when late work is not allowed", () => {
    assert.equal(homeworkWindow({ dueDate: due, allowLate: false, now: at("2026-12-01T10:00:01Z") }), "closed");
  });

  it("accepts late work, flagged, when it is allowed or the setting is unknown (older assignments)", () => {
    assert.equal(homeworkWindow({ dueDate: due, allowLate: true, now: at("2026-12-02T00:00:00Z") }), "late-allowed");
    assert.equal(homeworkWindow({ dueDate: due, allowLate: null, now: at("2026-12-02T00:00:00Z") }), "late-allowed");
    assert.equal(homeworkWindow({ dueDate: due, allowLate: undefined, now: at("2026-12-02T00:00:00Z") }), "late-allowed");
  });

  it("is not affected by the local time zone of the offset used to write the deadline", () => {
    // 11:00 in Kinshasa (UTC+1) is 10:00 UTC.
    assert.equal(homeworkWindow({ dueDate: "2026-12-01T11:00:00+01:00", allowLate: false, now: at("2026-12-01T10:00:01Z") }), "closed");
    assert.equal(homeworkWindow({ dueDate: "2026-12-01T11:00:00+01:00", allowLate: false, now: at("2026-12-01T09:59:00Z") }), "open");
  });

  it("does not block on an unreadable deadline", () => {
    assert.equal(homeworkWindow({ dueDate: "garbage", allowLate: false }), "open");
  });
});
