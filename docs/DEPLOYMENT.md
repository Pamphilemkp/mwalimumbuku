# Deployment and environment (Phase 19)

Names only. Never commit values; set them in the dashboards named below.

## Vercel project (Next.js app)

| Variable | Scope | Where it is read | Notes |
| --- | --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Production, Preview | browser and server (`lib/supabase/env.ts`, `proxy.ts`) | Public. Use a separate Supabase project for Preview. |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Production, Preview | browser and server | Public publishable (anon) key only. |
| `NEXT_PUBLIC_SITE_URL` | Production | `lib/auth/site.ts` | `https://mwalimumbuku.vercel.app`. Confirmation and reset links always use that origin (it is also hard-coded as the fallback), so links from a Preview deployment open the production site. |
| `SERVER_ACTIONS_ALLOWED_ORIGINS` | optional | `next.config.ts` | Comma-separated hosts allowed to call Server Actions when the site is reached through a proxy or tunnel whose host differs from the one the server sees (symptom: "Invalid Server Actions request"). Empty in production by default. |
| `AUTH_EMAIL_LOG_SECRET` | Production, Preview (server only) | `features/auth` via `lib/email` | Shared secret sent to the `record-auth-email` function. Must equal the same variable on Supabase. |

The legacy names `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` are still accepted as fallbacks by `next.config.ts`; remove them once the `NEXT_PUBLIC_` names are set.

No privileged key belongs in Vercel. `SUPABASE_SERVICE_ROLE_KEY` is not read by the Next.js app and must not be added there.

## Supabase project (Edge Functions secrets)

| Secret | Function(s) |
| --- | --- |
| `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_PUBLISHABLE_KEY` | provided by Supabase to every function |
| `SUPABASE_SERVICE_ROLE_KEY` | `check-subscription`, `customer-portal`, `notify-enrollment`, `record-auth-email`, `stripe-webhook` (server side only) |
| `STRIPE_SECRET_KEY` | `create-checkout`, `check-subscription`, `customer-portal` |
| `STRIPE_WEBHOOK_SECRET` | `stripe-webhook` (verifies the signature before any write) |
| `AUTH_EMAIL_LOG_SECRET` | `record-auth-email` (same value as on Vercel) |
| `TEACHER_ACCESS_CODE` | `validate-teacher-code` (the app does not call this function today) |

All eight functions run with `verify_jwt = false` in `supabase/config.toml` and check the caller themselves: six call `auth.getUser` / `getClaims` on the bearer token, `stripe-webhook` verifies the Stripe HMAC signature with a replay window, and `record-auth-email` compares a shared secret.

## Supabase Auth settings (dashboard)

- Site URL `https://mwalimumbuku.vercel.app`; allowed redirects `{origin}/auth/callback` and `{origin}/auth/confirmed`.
- Recovery e-mail template: `{origin}/auth/callback?token_hash={{ .TokenHash }}&type=recovery`.
- Clear the custom SMTP that still points at the Lovable sender.

## Before the first production deploy of Phase 19

1. Take a backup or point-in-time restore marker of the production database.
2. Review and apply, in order: `20261129120000_points_once.sql`, then `20261129120100_hot_path_indexes.sql`. Nothing is applied automatically. For a large `results` table create the indexes with `CREATE INDEX CONCURRENTLY` outside a transaction.
3. Run the read-only check in `PHASE_19_REPORT.md` to see whether any student already has repeated exercise points.
4. Confirm the storage bucket settings listed under "Storage" in the report.
5. Deploy to a Preview, open it on a real phone and a real tablet, and walk through sign-up, a course, an exercise, a game and the toolbox.

## Health check

`GET /api/health` returns `{"status":"ok"}` without touching the database, for uptime monitors. It does not prove Supabase is reachable.

## CI

`.github/workflows/ci.yml` runs typecheck, lint, unit and database tests, a build and a dependency audit on every pull request, then the browser tests. Recommended branch protection for `main`: require the `checks` and `browser` jobs, require one review, block force-pushes, and require branches to be up to date.
