import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { guardDecision } from "./route-guard.ts";

const base = { loading: false, isReady: true, hasUser: true, role: "parent", roleLoading: false };

describe("client route guard", () => {
  it("waits while the session or the role is loading", () => {
    assert.equal(guardDecision({ ...base, loading: true }), "wait");
    assert.equal(guardDecision({ ...base, isReady: false }), "wait");
    assert.equal(guardDecision({ ...base, role: null, roleLoading: true, allowedRoles: ["parent"] }), "wait");
  });

  it("does not send a valid parent away before the role has loaded", () => {
    assert.equal(guardDecision({ ...base, role: null, roleLoading: true, allowedRoles: ["parent"] }), "wait");
    assert.equal(guardDecision({ ...base, role: "parent", allowedRoles: ["parent"] }), "allow");
  });

  it("sends anonymous visitors to sign-in", () => {
    assert.equal(guardDecision({ ...base, hasUser: false, role: null }), "login");
  });

  it("fails closed for a role-limited page without a usable role", () => {
    assert.equal(guardDecision({ ...base, role: null, allowedRoles: ["admin"] }), "deny");
    assert.equal(guardDecision({ ...base, role: "student", allowedRoles: ["admin"] }), "deny");
    assert.equal(guardDecision({ ...base, role: "admin", allowedRoles: ["admin", "teacher"] }), "allow");
  });

  it("lets any signed-in user through a page that does not limit roles", () => {
    assert.equal(guardDecision({ ...base, role: null }), "allow");
    assert.equal(guardDecision({ ...base, role: "student" }), "allow");
  });
});
