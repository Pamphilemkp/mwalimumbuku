import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { runAdminCreateUser, type CreateUserDeps } from "../../supabase/functions/admin-create-user/logic.ts";

function deps(over: Partial<CreateUserDeps> = {}) {
  const log: string[] = [];
  const base: CreateUserDeps = {
    consume: () => ({ allowed: true }),
    configured: true,
    createAuthUser: async (i) => { log.push(`create:${i.email}:${i.signupRole}`); return { id: "u1", error: null }; },
    assignRole: async (id, role) => { log.push(`role:${id}:${role}`); return { error: null }; },
    deleteAuthUser: async (id) => { log.push(`delete:${id}`); },
    audit: async (e) => { log.push(`audit:${e.summary}`); },
  };
  return { d: { ...base, ...over }, log };
}
const valid = { actorId: "admin-1", actorIsAdmin: true, email: "New.Teacher@Example.com", password: "Correct-Horse-9", fullName: "  Ada   Lovelace ", role: "teacher" };

describe("runAdminCreateUser", () => {
  it("refuses everyone who is not a verified administrator, before touching anything", async () => {
    const { d, log } = deps();
    for (const input of [{ ...valid, actorIsAdmin: false }, { ...valid, actorId: null }]) {
      const result = await runAdminCreateUser(d, input);
      assert.equal(result.status === "failed" && result.code, "forbidden");
    }
    assert.deepEqual(log, []);
  });

  it("creates a teacher: confirmed user as student first, then the teacher role, then an audit entry without the e-mail", async () => {
    const { d, log } = deps();
    const result = await runAdminCreateUser(d, valid);
    assert.deepEqual(result, { status: "created", userId: "u1", email: "new.teacher@example.com", role: "teacher" });
    assert.deepEqual(log, ["create:new.teacher@example.com:student", "role:u1:teacher", "audit:Created a teacher account"]);
  });

  it("creates students and parents through the signup trigger, with no extra role step", async () => {
    for (const role of ["student", "parent"] as const) {
      const { d, log } = deps();
      const result = await runAdminCreateUser(d, { ...valid, role });
      assert.equal(result.status, "created");
      assert.equal(log.some((line) => line.startsWith("role:")), false);
      assert.ok(log[0].endsWith(`:${role}`));
    }
  });

  it("never lets the role be admin or anything unknown", async () => {
    for (const role of ["admin", "school_admin", "", undefined, 5]) {
      const { d, log } = deps();
      const result = await runAdminCreateUser(d, { ...valid, role });
      assert.equal(result.status === "failed" && result.code, "invalid");
      assert.deepEqual(log, []);
    }
  });

  it("validates name, email and password", async () => {
    const { d } = deps();
    for (const patch of [{ email: "nope" }, { password: "short" }, { fullName: "A" }, { fullName: "x\u0000y" }, { password: "x".repeat(73) }]) {
      const result = await runAdminCreateUser(d, { ...valid, ...patch });
      assert.equal(result.status === "failed" && result.code, "invalid");
    }
  });

  it("reports an existing e-mail, a missing server key and the rate limit", async () => {
    const exists = await runAdminCreateUser(deps({ createAuthUser: async () => ({ id: null, error: { status: 422, code: "email_exists" } }) }).d, valid);
    assert.equal(exists.status === "failed" && exists.code, "exists");
    const notConfigured = await runAdminCreateUser(deps({ configured: false }).d, valid);
    assert.equal(notConfigured.status === "failed" && notConfigured.code, "not_configured");
    const limited = await runAdminCreateUser(deps({ consume: () => ({ allowed: false, retryAfterMs: 1 }) as never }).d, valid);
    assert.equal(limited.status === "failed" && limited.code, "limited");
  });

  it("removes the new Auth user again when the teacher role cannot be set", async () => {
    const { d, log } = deps({ assignRole: async () => ({ error: { message: "boom" } }) });
    const result = await runAdminCreateUser(d, valid);
    assert.equal(result.status === "failed" && result.code, "unavailable");
    assert.ok(log.includes("delete:u1"), "no half-created account is left behind");
    assert.equal(log.some((line) => line.startsWith("audit:")), false);
  });

  it("does not put the password in anything it returns", async () => {
    const { d } = deps();
    assert.equal(JSON.stringify(await runAdminCreateUser(d, valid)).includes("Correct-Horse-9"), false);
  });
});
