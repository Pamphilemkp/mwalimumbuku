import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { supabaseCookieOptions } from "@/lib/supabase/cookie-options";
import { getSupabasePublicEnv } from "@/lib/supabase/env";
import { SERVER_REQUEST_TIMEOUT_MS, createTimeoutFetch } from "@/lib/supabase/timeout-fetch";

/**
 * Server Supabase client for Server Components, Server Actions, and
 * route handlers. Uses the public publishable key plus the caller cookie.
 */
export async function createClient() {
  const cookieStore = await cookies();
  const { url, publishableKey } = getSupabasePublicEnv();

  return createServerClient(url, publishableKey, {
    cookieOptions: supabaseCookieOptions(),
    global: { fetch: createTimeoutFetch(SERVER_REQUEST_TIMEOUT_MS) },
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => {
            cookieStore.set(name, value, options);
          });
        } catch {
          // setAll from a Server Component can be ignored when proxy.ts
          // refreshes the session cookie on each request.
        }
      },
    },
  });
}
