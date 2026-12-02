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

## "Email link is invalid or has expired" after clicking a link

Seen on a preview deployment: the e-mail link was
`…supabase.co/auth/v1/verify?token=pkce_…&type=recovery&redirect_to=https://<preview>.vercel.app/`
and the browser ended on `https://<preview>.vercel.app/?error=access_denied&error_code=otp_expired…`.

What it means:

1. **`redirect_to` was the site root, not `/auth/callback`.** The app always asks for
   `<address>/auth/callback` (recovery) or `<address>/auth/confirmed` (sign-up). Supabase only keeps that
   address when it is on **Authentication → URL Configuration → Redirect URLs**; otherwise it silently
   falls back to the **Site URL**. A root `redirect_to` therefore means the exact address was not
   allow-listed. Adding only the site root is not enough: add the paths, or a wildcard:
   - `https://mwalimumbuku-pamphile-musondas-projects.vercel.app/**` (your preview/team alias)
   - `https://mwalimumbuku.vercel.app/**` (production)
   - `http://localhost:3000/**` (local development)
2. **`otp_expired`** is Supabase's answer when the token was already used or is older than the
   expiry. Common causes: the mail provider's link scanner opened the link first, the link was clicked
   twice, a newer e-mail was requested (it cancels the older link), or *Authentication → Providers →
   Email → OTP expiry* is very short. Use the newest e-mail, click it once, and open it in the same browser
   where you asked for the reset (the sign-in proof for this flow is stored in that browser).

What the app does now (code):

- E-mail links go back to the address you are actually using when it is this project's own Vercel
  deployment (`mwalimumbuku*.vercel.app`) or localhost; before, preview requests were rewritten to the
  production address, which is the one that was not allow-listed.
- If Supabase still sends a link to the Site URL root, the app picks it up: an expired/invalid link ends on
  `/login` with a clear message (French or English); a `?code=` is forwarded to `/auth/callback`
  (password reset) or `/auth/confirmed` (sign-up), chosen from the e-mail you last asked for in this browser.

Note: the e-mail named project `wjgitvuvgjzgxsxvgjyt`. Earlier work used other project references
(`wuiafqhxgchvhsglzlwd`, `juoyxunkhokvgazqcqah`). The Vercel environment variables must point at the
project whose dashboard you edited, otherwise the dashboard changes have no effect.

## Which address goes into e-mail links

Every reset and sign-up e-mail link is built from **`NEXT_PUBLIC_SITE_URL`** (`https://mwalimumbuku.vercel.app`
today), whatever address the person used to request it. When you buy a domain, change that one variable
(Vercel → Environment Variables, all environments, then redeploy) and add the new domain to Supabase
→ Authentication → URL Configuration (Site URL and `https://<new domain>/**` under Redirect URLs).
Only when the variable is empty does the app fall back to localhost (development), this project's own
Vercel address, or `https://mwalimumbuku.vercel.app`. A Lovable address is never used.

## "Invalid login" and no e-mails arriving

**Invalid login with a password you know is right.** Accounts live inside one Supabase project. If
you registered while the app pointed at another project (`juoyxunkhokvgazqcqah`, `wjgitvuvgjzgxsxvgjyt`,
…), that account does not exist in `wuiafqhxgchvhsglzlwd` and Supabase answers "Invalid login credentials". Check
Authentication → Users in the project the app uses. If the user is not listed, register again (or
move the users). An account that is listed but unconfirmed gives "Email not confirmed" instead.

**No e-mails.** Supabase's built-in mailer is for testing: a very low hourly limit (a handful of e-mails
per hour for the whole project) and, on the free plan, it only delivers to addresses of your own
organisation's team. Once the limit is hit, Supabase answers 429 ("email rate limit exceeded") and later
5xx "Error sending … email"; nothing is delivered. The app now reports these instead of saying "email sent".
Fix: Authentication → Emails → **SMTP Settings** → enable custom SMTP with a provider (Resend, Brevo,
Postmark, Gmail SMTP for small tests) and a verified sender address, then raise Authentication → Rate
Limits → "Rate limit for sending emails". Look at Logs → Auth for the exact error of a failed send.
