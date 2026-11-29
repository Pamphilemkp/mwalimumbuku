"use client";

import { createBrowserClient } from "@supabase/ssr";
import { supabaseCookieOptions } from "@/lib/supabase/cookie-options";
import { BROWSER_REQUEST_TIMEOUT_MS, createTimeoutFetch } from "@/lib/supabase/timeout-fetch";
import type { Database } from "./types";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "";

export const supabase = createBrowserClient<Database>(url, publishableKey, {
  cookieOptions: supabaseCookieOptions(),
  global: { fetch: createTimeoutFetch(BROWSER_REQUEST_TIMEOUT_MS) },
});