# Authentication email setup (Mwalimu Mbuku)

Emails and their links are produced by Supabase Auth, not by this code base. The application
always sends `emailRedirectTo` / `redirectTo` built from `NEXT_PUBLIC_SITE_URL`
(see `lib/auth/site.ts`), but Supabase only honours it when the URL is on its allow-list; otherwise it
falls back to the project's **Site URL**.

Verified on project `wuiafqhxgchvhsglzlwd` with `scripts/check-auth-config.mjs`: the Site URL was
`http://localhost:3000` and the production redirect URLs were not allow-listed, so links in
emails did not point to the production site. This must be fixed in the dashboard.

## Dashboard steps (Authentication → URL Configuration)

1. **Site URL**: `https://mwalimumbuku.vercel.app`
2. **Redirect URLs** (add all):
   - `https://mwalimumbuku.vercel.app/auth/callback`
   - `https://mwalimumbuku.vercel.app/auth/confirmed`
   - `http://localhost:3000/auth/callback` and `http://localhost:3000/auth/confirmed` (local development only)
   - Vercel previews, if wanted: `https://*-pamphilemkp.vercel.app/**` (check your team slug)
3. **Authentication → Email Templates**: read each template (Confirm signup, Invite, Magic link,
   Change email, Reset password). Links must use `{{ .ConfirmationURL }}` (or `{{ .SiteURL }}`) and the
   wording must say Mwalimu Mbuku. Remove anything that names another product.
4. **Authentication → SMTP Settings**: the built-in mailer is heavily rate limited and meant for testing. For real
   users configure a custom SMTP provider with a sender such as `no-reply@<your domain>`.
5. Set `NEXT_PUBLIC_SITE_URL=https://mwalimumbuku.vercel.app` in Vercel (Production). Locally use `http://localhost:3000`.

## Verify

```bash
NODE_USE_ENV_PROXY=1 node scripts/check-auth-config.mjs
```

The script is read-only. It probes the Auth verify endpoint with an invalid token and reads the redirect
`Location`, so it needs no secret. Every line must read PASS. It does **not** send email.

## Flows and what is verified

| Flow | In code | Verified |
| --- | --- | --- |
| Sign-up confirmation | `emailRedirectTo` = `<site>/auth/callback` | Redirect target checked by script; actual delivery needs a real mailbox |
| Password recovery | `redirectTo` = `<site>/auth/callback?next=/reset-password` | Same |
| Expired / invalid link | `/auth/callback` and `/auth/confirmed` are route handlers; failures go to a holding page (`features/auth/holding-view.tsx`) and reset links show "invalid or has expired" (English only) | Not tested in a browser |
| Magic link, OAuth, email change | Not offered by the product UI | n/a |

Real email delivery was not tested end to end by the developer environment (no mailbox or Supabase
admin token available). After applying the dashboard changes, register with a test address and confirm that
the link opens `https://mwalimumbuku.vercel.app/...`.

## Vercel Preview deployments

Vercel keeps separate variables for Production, Preview and Development. If
`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` and `NEXT_PUBLIC_SITE_URL` were added only
for Production, a Preview build has none of them and sign-in cannot work. The sign-in, sign-up and
forgot-password pages now say so in a red banner instead of failing with a server error. Fix: Vercel →
Project → Settings → Environment Variables → tick **Preview** for the three variables, then redeploy
(variables are read at build time for `NEXT_PUBLIC_*`). For previews, also add the preview URL pattern to
Supabase → Authentication → URL Configuration → Redirect URLs.
