// Tests ONE account against the Supabase project in your environment, outside the app, so you can tell
// "Supabase rejects these credentials" from "the app has a problem". Nothing is changed or created.
// The password is only sent to your own Supabase project and is never printed.
//
//   Windows (PowerShell):  $env:CHECK_EMAIL="you@example.com"; $env:CHECK_PASSWORD="..."; node --env-file=.env scripts/check-login.mjs
//   macOS / Linux:         CHECK_EMAIL=you@example.com CHECK_PASSWORD='...' node --env-file=.env scripts/check-login.mjs
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const email = process.env.CHECK_EMAIL;
const password = process.env.CHECK_PASSWORD;
if (!url || !key || !email || !password) {
  console.error("Needs NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY (from .env) and CHECK_EMAIL, CHECK_PASSWORD.");
  process.exit(2);
}
console.log(`Project: ${new URL(url).hostname}`);
const res = await fetch(`${url}/auth/v1/token?grant_type=password`, {
  method: "POST",
  headers: { apikey: key, "Content-Type": "application/json" },
  body: JSON.stringify({ email, password }),
});
const body = await res.json().catch(() => ({}));
if (!res.ok) {
  const code = body.error_code ?? body.code ?? res.status;
  console.log(`LOGIN REFUSED by Supabase (HTTP ${res.status}, ${code}): ${body.msg ?? body.error_description ?? body.message ?? ""}`);
  if (code === "invalid_credentials") console.log("=> This project has no user with this email and password (wrong project, never registered here, or a different password).");
  if (code === "email_not_confirmed") console.log("=> The user exists but never confirmed the e-mail. Confirm it in Authentication > Users or resend the confirmation.");
  if (res.status === 429) console.log("=> Rate limited. Wait a few minutes.");
  process.exit(1);
}
console.log("LOGIN OK: Supabase accepts this email and password. If the app still refuses, the problem is in the app/deployment, not the account.");
const auth = { apikey: key, Authorization: `Bearer ${body.access_token}` };
const roles = await (await fetch(`${url}/rest/v1/user_roles?select=role&user_id=eq.${body.user.id}`, { headers: auth })).json().catch(() => null);
const profile = await (await fetch(`${url}/rest/v1/profiles?select=full_name&user_id=eq.${body.user.id}`, { headers: auth })).json().catch(() => null);
console.log(`role rows: ${Array.isArray(roles) ? roles.map((r) => r.role).join(", ") || "NONE (the app will show 'Account not ready')" : "could not be read"}`);
console.log(`profile row: ${Array.isArray(profile) ? (profile.length ? "yes" : "NONE") : "could not be read"}`);
