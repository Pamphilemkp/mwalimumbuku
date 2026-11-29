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
    instance = createBrowserClient<Database>(
      process.env.NEXT_PUBLIC_SUPABASE_URL ?? "",
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "",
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
