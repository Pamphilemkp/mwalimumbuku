import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { parseSignupProfile, signupProfileRows } from "./signup-profile.ts";

const student = { phone: "+243810000000", city: "Kinshasa", schoolName: "EP Lumière", classLevel: "6ème", subjectsInterest: "maths, français", weakSubjects: " sciences ,", guardianEmail: "tuteur@example.com" };

describe("signup profile", () => {
  it("accepts a complete student profile and trims lists", () => {
    const p = parseSignupProfile("student", student);
    assert.ok(p);
    assert.equal(p.country, "RDC");
    const rows = signupProfileRows("student", p, "Amina K", "u1");
    assert.deepEqual(rows.student?.subjects_of_interest, ["maths", "français"]);
    assert.deepEqual(rows.student?.weak_subjects, ["sciences"]);
    assert.equal(rows.profile.onboarding_completed, true);
    assert.equal(rows.parent, null);
  });

  it("requires phone and city, and school and class for students only", () => {
    assert.equal(parseSignupProfile("student", { ...student, phone: "" }), null);
    assert.equal(parseSignupProfile("student", { ...student, city: " " }), null);
    assert.equal(parseSignupProfile("student", { ...student, schoolName: "" }), null);
    assert.ok(parseSignupProfile("parent", { phone: "1", city: "Goma" }));
  });

  it("builds the parent rows", () => {
    const p = parseSignupProfile("parent", { phone: "1", city: "Goma", occupation: "Infirmière", relationship: "mother", numChildren: "3" });
    assert.ok(p);
    const rows = signupProfileRows("parent", p, "Marie", "u2");
    assert.equal(rows.parent?.relationship_to_child, "mother");
    assert.equal(rows.parent?.number_of_children, 3);
    assert.equal(rows.student, null);
  });

  it("rejects bad values instead of storing them", () => {
    assert.equal(parseSignupProfile("student", { ...student, preferredLanguage: "de" }), null);
    assert.equal(parseSignupProfile("student", { ...student, dateOfBirth: "2999-01-01" }), null);
    assert.equal(parseSignupProfile("student", { ...student, dateOfBirth: "05/04/2012" }), null);
    assert.equal(parseSignupProfile("student", { ...student, guardianEmail: "nope" }), null);
    assert.equal(parseSignupProfile("student", { ...student, academicGoals: "x".repeat(501) }), null);
    assert.equal(parseSignupProfile("student", { ...student, phone: "12\u0000" }), null);
    assert.equal(parseSignupProfile("parent", { phone: "1", city: "Goma", numChildren: 99 }), null);
    assert.equal(parseSignupProfile("student", null), null);
    assert.equal(parseSignupProfile("student", [student]), null);
  });

  it("carries no role and ignores unknown fields", () => {
    const p = parseSignupProfile("student", { ...student, role: "admin", is_admin: true });
    assert.ok(p);
    assert.equal(JSON.stringify(p).includes("admin"), false);
  });
});
