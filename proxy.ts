import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { sessionFromClaims } from "@/lib/auth/claims";
import { anonymousMustSignIn, loginNextPath } from "@/lib/auth/routes";
import { applyProxyResponseHeaders } from "@/lib/http/security-headers";
import { supabaseCookieOptions } from "@/lib/supabase/cookie-options";
import { getSupabasePublicEnv } from "@/lib/supabase/env";

/**
 * Next.js 16 renamed middleware.ts to proxy.ts and the exported function
 * from middleware() to proxy(). The proxy runs on the Node.js runtime.
 * https://nextjs.org/docs/app/guides/upgrading/version-16
 *
 * Session refresh follows the Supabase App Router SSR guide: cookie
 * getAll/setAll, then auth.getClaims() so the access token is verified
 * and refreshed before Server Components read it.
 *
 * An expired or invalid token is treated as no session. The homepage
 * stays public. proxy.ts is not the authorization boundary. Protected
 * pages load the session and the user_roles row again and fail closed.
 */

function copySessionHeaders(from: NextResponse, to: NextResponse) {
  from.cookies.getAll().forEach((cookie) => {
    to.cookies.set(cookie);
  });
  for (const header of ["cache-control", "expires", "pragma"]) {
    const value = from.headers.get(header);
    if (value) to.headers.set(header, value);
  }
}

function seal(response: NextResponse, pathname: string): NextResponse {
  applyProxyResponseHeaders(response.headers, pathname);
  return response;
}

function loginRedirect(request: NextRequest): NextResponse {
  const loginUrl = request.nextUrl.clone();
  loginUrl.pathname = "/login";
  loginUrl.search = "";
  const next = loginNextPath(request.nextUrl.pathname);
  if (next) loginUrl.searchParams.set("next", next);
  const redirectResponse = NextResponse.redirect(loginUrl);
  return redirectResponse;
}

export async function proxy(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request });

  let url: string;
  let publishableKey: string;
  try {
    ({ url, publishableKey } = getSupabasePublicEnv());
  } catch {
    if (anonymousMustSignIn(request.nextUrl.pathname)) {
      return seal(loginRedirect(request), request.nextUrl.pathname);
    }
    return seal(supabaseResponse, request.nextUrl.pathname);
  }

  const supabase = createServerClient(url, publishableKey, {
    cookieOptions: supabaseCookieOptions(),
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headers) {
        cookiesToSet.forEach(({ name, value }) => {
          request.cookies.set(name, value);
        });
        supabaseResponse = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) => {
          supabaseResponse.cookies.set(name, value, options);
        });
        Object.entries(headers).forEach(([key, value]) => {
          supabaseResponse.headers.set(key, value);
        });
      },
    },
  });

  const { data, error } = await supabase.auth.getClaims();
  const hasUser = sessionFromClaims(error, data?.claims?.sub).hasUser;

  if (!hasUser && anonymousMustSignIn(request.nextUrl.pathname)) {
    const redirectResponse = loginRedirect(request);
    copySessionHeaders(supabaseResponse, redirectResponse);
    return seal(redirectResponse, request.nextUrl.pathname);
  }

  return seal(supabaseResponse, request.nextUrl.pathname);
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|manifest.webmanifest|api/health|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
