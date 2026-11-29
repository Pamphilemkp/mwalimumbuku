import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import assert from "node:assert/strict";

const ROOT = path.resolve(import.meta.dirname, "../..");

describe("privilege boundaries", () => {
  it("loads the role for the verified user id only", () => {
    const source = readFileSync(path.join(ROOT, "services/auth/session.ts"), "utf8");
    assert.match(source, /bindVerifiedUser\(identity\?\.userId \?\? null, null\)/);
    assert.match(source, /getRoleForUser\(userId\)/);
    assert.equal(source.includes("searchParams"), false);
  });

  it("does not accept a role or another user id in sign-in, recovery and callback code", () => {
    const files = [
      "features/auth/sign-in.ts",
      "features/auth/request-password-reset.ts",
      "features/auth/update-password.ts",
      "app/auth/callback/route.ts",
    ];
    const forbidden = ["user_roles", "signUp(", "auth.admin", "raw_user_meta_data"];
    for (const file of files) {
      const source = readFileSync(path.join(ROOT, file), "utf8");
      for (const needle of forbidden) {
        assert.equal(source.includes(needle), false, `${file} contains ${needle}`);
      }
    }
  });

  it("limits public registration to student and parent and never writes roles directly", () => {
    // Registration is the only caller of signUp. It must go through runRegister,
    // which accepts only student and parent, and must not touch the roles table
    // or use the admin API. The role in sign-up metadata is not trusted by the
    // database: user_roles is assigned by a trigger (`signup_role` in the 20261126120000 migration, covered by supabase/tests/admin-boundaries.test.mts).
    const actions = readFileSync(path.join(ROOT, "features/auth/actions.ts"), "utf8");
    assert.match(actions, /runRegister\(/);
    for (const needle of ["user_roles", "auth.admin", "raw_user_meta_data"]) {
      assert.equal(actions.includes(needle), false, `features/auth/actions.ts contains ${needle}`);
    }
    assert.equal(actions.split("signUp(").length - 1, 1, "only the registration call may use signUp(");
    const register = readFileSync(path.join(ROOT, "features/auth/register.ts"), "utf8");
    assert.match(register, /value === "student" \|\| value === "parent"/);
    assert.equal(register.includes("admin"), false);
    assert.equal(register.includes("teacher"), false);
  });
});
