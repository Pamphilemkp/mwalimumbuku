import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { parsePublicRole, runRegister } from "./register.ts";

describe("parsePublicRole", () => {
  it("allows a student or a parent and rejects every other role", () => {
    assert.equal(parsePublicRole("student"), "student");
    assert.equal(parsePublicRole("parent"), "parent");
    assert.equal(parsePublicRole("teacher"), null);
    assert.equal(parsePublicRole("admin"), null);
    assert.equal(parsePublicRole("school_admin"), null);
  });
});

describe("runRegister", () => {
  it("uses the same accepted response when the address is already registered", async () => {
    let calls = 0;
    const result = await runRegister(
      {
        consume: () => ({ allowed: true }),
        signUp: async () => {
          calls += 1;
          return { error: { name: "AuthApiError", status: 422 } };
        },
      },
      {
        role: "student",
        email: "Ada@Example.com",
        password: "longpassword",
        fullName: "Ada L",
        address: "203.0.113.10",
        redirectTo: "https://mwalimumbuku.vercel.app/auth/confirmed",
      },
    );
    assert.equal(calls, 1);
    assert.equal(result.status, "accepted");
    if (result.status === "accepted") {
      assert.equal(result.message.toLowerCase().includes("ada@example.com"), false);
      assert.equal(result.message.toLowerCase().includes("already"), false);
    }
  });

  it("does not call the provider for a teacher role or a short password", async () => {
    let calls = 0;
    const deps = {
      consume: () => ({ allowed: true as const }),
      signUp: async () => {
        calls += 1;
        return { error: null };
      },
    };
    const teacher = await runRegister(deps, {
      role: "teacher",
      email: "a@example.com",
      password: "longpassword",
      fullName: "Ada L",
      address: "203.0.113.10",
      redirectTo: "https://mwalimumbuku.vercel.app/auth/confirmed",
    });
    const short = await runRegister(deps, {
      role: "parent",
      email: "a@example.com",
      password: "short",
      fullName: "Ada L",
      address: "203.0.113.10",
      redirectTo: "https://mwalimumbuku.vercel.app/auth/confirmed",
    });
    assert.equal(teacher.status, "failed");
    assert.equal(short.status, "failed");
    assert.equal(calls, 0);
  });

  it("passes a valid profile to sign-up and refuses an invalid one before any call", async () => {
    let seen: unknown = "unset";
    const deps = {
      consume: () => ({ allowed: true as const }),
      signUp: async (input: { profile: unknown }) => {
        seen = input.profile;
        return { error: null };
      },
    };
    const base = { role: "student", email: "ada@example.com", password: "longpassword", fullName: "Ada L", address: "203.0.113.11", redirectTo: "https://mwalimumbuku.vercel.app/auth/confirmed" };
    const good = { phone: "+243810000000", city: "Kinshasa", schoolName: "EP Lumière", classLevel: "6ème" };
    const ok = await runRegister(deps, { ...base, profile: good });
    assert.equal(ok.status, "accepted");
    assert.equal((seen as { city: string }).city, "Kinshasa");

    seen = "unset";
    const bad = await runRegister(deps, { ...base, address: "203.0.113.12", profile: { ...good, schoolName: "" } });
    assert.equal(bad.status, "failed");
    assert.equal(seen, "unset");

    const plain = await runRegister(deps, { ...base, address: "203.0.113.13" });
    assert.equal(plain.status, "accepted");
    assert.equal(seen, null);
  });

  it("does not say a confirmation e-mail is on its way when Supabase's e-mail rate limit is reached", async () => {
    const result = await runRegister(
      {
        consume: () => ({ allowed: true }),
        signUp: async () => ({ error: { name: "AuthApiError", status: 429 } }),
      },
      { role: "student", email: "a@example.com", password: "correct-horse-1", fullName: "Ada Lovelace", address: "1.1.1.9", redirectTo: "https://staging.example/auth/confirmed" },
    );
    assert.equal(result.status, "failed");
    if (result.status === "failed") assert.equal(result.code, "limited");
  });

  it("names the cause when Supabase reports that the e-mail or the database step failed", async () => {
    const run = (detail: string) =>
      runRegister(
        { consume: () => ({ allowed: true }), signUp: async () => ({ error: { name: "AuthApiError", status: 500, code: "unexpected_failure", detail } }) },
        { role: "student", email: "a@example.com", password: "correct-horse-1", fullName: "Ada Lovelace", address: "1.1.1.8", redirectTo: "https://staging.example/auth/confirmed" },
      );
    const mail = await run("Error sending confirmation email");
    const database = await run("Database error saving new user");
    const other = await run("something else");
    assert.match(mail.status === "failed" ? mail.message : "", /confirmation e-mail could not be sent/);
    assert.match(database.status === "failed" ? database.message : "", /server setup problem/);
    assert.match(other.status === "failed" ? other.message : "", /unavailable right now/);
  });
});
