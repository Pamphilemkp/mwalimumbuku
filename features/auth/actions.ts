"use server";

import { headers } from "next/headers";
import { clientAddress } from "@/lib/auth/client-address";
import { sessionFromClaims } from "@/lib/auth/claims";
import { authRateLimiter } from "@/lib/auth/limiter";
import { configuredSiteUrl, resolvePublicOrigin } from "@/lib/auth/origin";
import { authEmailOrigin, SIGNUP_CONFIRM_PATH } from "@/lib/auth/site";
import { createClient } from "@/lib/supabase/server";
import { runRegister, type PublicRole } from "@/features/auth/register";
import { runRequestPasswordReset } from "@/features/auth/request-password-reset";
import { emailOutcome, isRecordableEmailOutcome, type EmailOutcome } from "@/lib/email/delivery";
import { runSignIn } from "@/features/auth/sign-in";
import { runSignOut } from "@/features/auth/sign-out";
import { runUpdatePassword } from "@/features/auth/update-password";

async function recordAuthEmail(outcome: EmailOutcome) {
  const secret = process.env.AUTH_EMAIL_LOG_SECRET;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!secret || !url || !isRecordableEmailOutcome(outcome)) return;
  if (outcome.kind === "notification") return;
  try {
    await fetch(new URL("/functions/v1/record-auth-email", url), {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-email-log-secret": secret,
      },
      body: JSON.stringify({ kind: outcome.kind, status: outcome.status, detail: outcome.detail }),
    });
  } catch {
    // The auth response stays the same when the outcome log is unreachable.
  }
}

function failureOf(
  error: { name?: string; status?: number; code?: string; message?: string } | null,
  context?: string,
): { name?: string; status?: number; code?: string; detail?: string } | null {
  if (!error) return null;
  const failure = {
    name: typeof error.name === "string" ? error.name : undefined,
    status: typeof error.status === "number" ? error.status : undefined,
    code: typeof error.code === "string" ? error.code : undefined,
    // Supabase's own wording for server-side failures ("Error sending confirmation email",
    // "Database error saving new user"). It never contains the visitor's address.
    detail: typeof error.message === "string" ? error.message.slice(0, 120) : undefined,
  };
  if (context && (failure.status === undefined || failure.status >= 400)) {
    // Shown in the server log so a failing deployment can be diagnosed; nothing personal is included.
    console.error(`${context} failed`, { status: failure.status, code: failure.code, detail: failure.detail });
  }
  return failure;
}

export async function signInAction(input: { email?: string; password?: string; next?: string }) {
  const headerList = await headers();
  return runSignIn(
    {
      consume: authRateLimiter,
      signInWithPassword: async (email, password) => {
        const supabase = await createClient();
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        return { error: failureOf(error) };
      },
    },
    {
      email: input?.email,
      password: input?.password,
      next: input?.next,
      address: clientAddress(headerList.get("x-forwarded-for")),
    },
  );
}

export async function signOutAction() {
  return runSignOut(async () => {
    const supabase = await createClient();
    const { error } = await supabase.auth.signOut();
    return { error: failureOf(error) };
  });
}

export async function requestPasswordResetAction(input: { email?: string }) {
  const headerList = await headers();
  const production = process.env.NODE_ENV === "production";
  const requestOrigin = resolvePublicOrigin({
    siteUrl: undefined,
    forwardedHost: headerList.get("x-forwarded-host"),
    forwardedProto: headerList.get("x-forwarded-proto"),
    host: headerList.get("host"),
    production,
  });
  const origin = authEmailOrigin({
    siteUrl: configuredSiteUrl(),
    requestOrigin,
    production,
  });

  return runRequestPasswordReset(
    {
      consume: authRateLimiter,
      resetPasswordForEmail: async (email, redirectTo) => {
        const supabase = await createClient();
        const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo });
        return { error: failureOf(error, "password reset request") };
      },
      recordDelivery: recordAuthEmail,
    },
    {
      email: input?.email,
      address: clientAddress(headerList.get("x-forwarded-for")),
    },
    origin,
  );
}

export async function updatePasswordAction(input: { password?: string; confirm?: string }) {
  const headerList = await headers();
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();
  const hasSession = sessionFromClaims(error, data?.claims?.sub).hasUser;

  return runUpdatePassword(
    {
      consume: authRateLimiter,
      updatePassword: async (password) => {
        const client = await createClient();
        const { error: updateError } = await client.auth.updateUser({ password });
        return { error: failureOf(updateError) };
      },
      signOut: async () => {
        const client = await createClient();
        const { error: signOutError } = await client.auth.signOut();
        return { error: failureOf(signOutError) };
      },
    },
    {
      password: input?.password,
      confirm: input?.confirm,
      address: clientAddress(headerList.get("x-forwarded-for")),
      hasSession,
    },
  );
}

export async function registerAccountAction(input: {
  role?: PublicRole;
  email?: string;
  password?: string;
  fullName?: string;
  profile?: unknown;
}) {
  const headerList = await headers();
  const production = process.env.NODE_ENV === "production";
  const requestOrigin = resolvePublicOrigin({
    siteUrl: undefined,
    forwardedHost: headerList.get("x-forwarded-host"),
    forwardedProto: headerList.get("x-forwarded-proto"),
    host: headerList.get("host"),
    production,
  });
  const origin = authEmailOrigin({
    siteUrl: configuredSiteUrl(),
    requestOrigin,
    production,
  });

  return runRegister(
    {
      consume: authRateLimiter,
      signUp: async ({ email, password, fullName, role, profile, redirectTo }) => {
        const supabase = await createClient();
        const { error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            // `signup_profile` is copied to the profile tables on first sign-in, then removed.
            data: profile ? { full_name: fullName, role, signup_profile: profile } : { full_name: fullName, role },
            emailRedirectTo: redirectTo,
          },
        });
        const failure = failureOf(error, "sign-up");
        await recordAuthEmail(emailOutcome("auth_signup", failure));
        return { error: failure };
      },
    },
    {
      role: input?.role,
      email: input?.email,
      password: input?.password,
      fullName: input?.fullName,
      profile: input?.profile,
      address: clientAddress(headerList.get("x-forwarded-for")),
      redirectTo: `${origin}${SIGNUP_CONFIRM_PATH}`,
    },
  );
}
