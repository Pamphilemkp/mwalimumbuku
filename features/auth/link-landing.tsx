"use client";

import { useEffect } from "react";

export const AUTH_INTENT_KEY = "mwalimu-auth-intent";

/** Remember which e-mail the person just asked for, in case the link lands on an unexpected page. */
export function rememberAuthIntent(type: "recovery" | "signup") {
  try {
    localStorage.setItem(AUTH_INTENT_KEY, JSON.stringify({ type, at: Date.now() }));
  } catch {
    // storage can be unavailable (private mode); the fallback below still works
  }
}

function readIntent(): "recovery" | "signup" | null {
  try {
    const raw = localStorage.getItem(AUTH_INTENT_KEY);
    if (!raw) return null;
    const value = JSON.parse(raw) as { type?: string; at?: number };
    if (typeof value.at !== "number" || Date.now() - value.at > 2 * 60 * 60 * 1000) return null;
    return value.type === "recovery" || value.type === "signup" ? value.type : null;
  } catch {
    return null;
  }
}

/**
 * Safety net for e-mail links. A link should land on /auth/callback or /auth/confirmed, but when
 * the address is not on the Supabase Redirect URLs list, Supabase sends the person to the Site URL
 * instead, with the result in the address (`?code=` on success, `#error_code=` on failure). This
 * component, mounted once in the root layout, picks those up and sends them to the right place,
 * so a link never ends on a home page that silently ignores it.
 */
export function AuthLinkLanding() {
  useEffect(() => {
    const { pathname, search, hash } = window.location;
    if (pathname.startsWith("/auth/")) return;
    const query = new URLSearchParams(search);
    const fragment = new URLSearchParams(hash.replace(/^#/, ""));

    const errorCode = fragment.get("error_code") ?? query.get("error_code");
    if (errorCode) {
      const kind = readIntent() === "signup" ? "signup" : "recovery";
      window.location.replace(`/login?notice=link-${errorCode === "otp_expired" || errorCode === "access_denied" ? "expired" : "invalid"}&from=${kind}`);
      return;
    }

    const code = query.get("code");
    if (code && pathname === "/") {
      const target = readIntent() === "recovery" ? "/auth/callback" : "/auth/confirmed";
      window.location.replace(`${target}?code=${encodeURIComponent(code)}`);
    }
  }, []);
  return null;
}
