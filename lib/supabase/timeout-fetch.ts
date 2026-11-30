/**
 * A fetch that gives up after a deadline, so a stalled mobile connection ends in a clear
 * error the screen can show instead of an endless spinner. File transfers are not limited
 * here because a photo or recording on a slow link can legitimately take longer.
 */
export function createTimeoutFetch(
  timeoutMs: number,
  options: { base?: typeof fetch; skip?: RegExp } = {},
): typeof fetch {
  const base = options.base ?? ((...args: Parameters<typeof fetch>) => fetch(...args));
  const skip = options.skip ?? /\/storage\/v1\/object\//;
  return async (input, init) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    if (skip.test(url)) return base(input, init);
    const controller = new AbortController();
    const caller = init?.signal;
    const onAbort = () => controller.abort(caller?.reason);
    if (caller) {
      if (caller.aborted) controller.abort(caller.reason);
      else caller.addEventListener("abort", onAbort, { once: true });
    }
    const timer = setTimeout(() => controller.abort(new DOMException("Request timed out", "TimeoutError")), timeoutMs);
    try {
      return await base(input, { ...init, signal: controller.signal });
    } finally {
      clearTimeout(timer);
      caller?.removeEventListener("abort", onAbort);
    }
  };
}

export const BROWSER_REQUEST_TIMEOUT_MS = 30_000;
export const SERVER_REQUEST_TIMEOUT_MS = 10_000;
