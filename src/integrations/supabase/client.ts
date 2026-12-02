"use client";

import { createBrowserClient } from "@supabase/ssr";
import { supabaseCookieOptions } from "@/lib/supabase/cookie-options";
import { BROWSER_REQUEST_TIMEOUT_MS, createTimeoutFetch } from "@/lib/supabase/timeout-fetch";
import type { Database } from "./types";

type Client = ReturnType<typeof createBrowserClient<Database>>;

let instance: Client | null = null;

function client(): Client {
  if (!instance) {
    // NEXT_PUBLIC_* values are read here, on first use in the browser. Creating the client when
    // this module is imported made `next build` fail wherever the variables are not set, because
    // pages that are now prerendered import this file on the server.
    // A deployment without the variables (for example a Vercel Preview where they were only added
    // for Production) must still open: the pages show a notice and sign-in fails with a clear error.
    // The library throws on an empty URL or key, which used to crash every page that mounts the
    // auth provider ("Something went wrong"). With a placeholder it only fails when a request is
    // actually made, and restoring a session needs no request when none is stored.
    instance = createBrowserClient<Database>(
      process.env.NEXT_PUBLIC_SUPABASE_URL || "https://supabase-not-configured.invalid",
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || "not-configured",
      {
        cookieOptions: supabaseCookieOptions(),
        global: { fetch: createTimeoutFetch(BROWSER_REQUEST_TIMEOUT_MS) },
      },
    );
  }
  return instance;
}

/** The browser client, created lazily. Using it without the public variables still throws, but at the call, not at import. */
export const supabase: Client = new Proxy({} as Client, {
  get(_target, property) {
    const real = client();
    const value = Reflect.get(real, property, real);
    return typeof value === "function" ? value.bind(real) : value;
  },
});
