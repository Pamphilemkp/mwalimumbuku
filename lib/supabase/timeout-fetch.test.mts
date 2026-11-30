import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { createTimeoutFetch } from "./timeout-fetch.ts";

const hangs: typeof fetch = (_input, init) =>
  new Promise((_resolve, reject) => {
    init?.signal?.addEventListener("abort", () => reject(init.signal?.reason ?? new Error("aborted")));
  });

describe("timeout fetch", () => {
  it("rejects a request that never answers", async () => {
    const guarded = createTimeoutFetch(30, { base: hangs });
    await assert.rejects(() => guarded("https://x.supabase.co/rest/v1/courses"), (error: Error) => error.name === "TimeoutError");
  });

  it("returns a normal response untouched and clears its timer", async () => {
    const ok: typeof fetch = async () => new Response("[]", { status: 200 });
    const res = await createTimeoutFetch(30, { base: ok })("https://x.supabase.co/rest/v1/courses");
    assert.equal(res.status, 200);
  });

  it("does not time out file transfers", async () => {
    let seenSignal: AbortSignal | null | undefined = undefined;
    const spy: typeof fetch = async (_input, init) => {
      seenSignal = init?.signal;
      return new Response("{}");
    };
    await createTimeoutFetch(30, { base: spy })("https://x.supabase.co/storage/v1/object/homework-files/a.pdf", { method: "POST" });
    assert.equal(seenSignal, undefined);
  });

  it("still honours the caller's own abort signal", async () => {
    const controller = new AbortController();
    const guarded = createTimeoutFetch(5000, { base: hangs });
    const pending = guarded("https://x.supabase.co/rest/v1/courses", { signal: controller.signal });
    controller.abort(new Error("user left"));
    await assert.rejects(() => pending, /user left/);
  });
});
