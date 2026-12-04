# Mwalimu Mbuku

Next.js App Router application at the repository root for students, parents, teachers and administrators in the Democratic Republic of Congo. It includes password sign-in with a cookie session, role-based dashboards, courses, lessons, exercises and homework, grades and progress, messaging, support, attendance and live sessions, six server-verified educational games with XP and badges, a toolbox (calculator, spell checker, dictation, text reader, recorder) and an administration area. What was migrated from the earlier Vite app, and how it was verified, is in [PARITY.md](PARITY.md). Phase 18 repairs are in [PHASE_18_REPORT.md](PHASE_18_REPORT.md).

## Local commands

Requires Node.js 20.9 or newer.

```bash
cp .env.example .env.local
npm install
npm run dev
```

The dev server runs at `http://localhost:3000`. `npm run dev` starts Next.js.

```bash
npm run lint
npx tsc --noEmit
npm test
npm run build
```

Tests use the Node.js test runner. They do not call Supabase and they do not use a password.

Browser checks for the six games and the five toolbox tools use the Playwright and Chromium that are already installed in the cloud workspace (they are not project dependencies). They start `next dev`, mount the real components on a temporary test-only page, play them, and remove the page again:

```bash
npm run test:e2e
```

## Environment variables

Set these in `.env.local`. Do not commit that file.

| Name | Previous Vite name |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | `VITE_SUPABASE_URL` |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | `VITE_SUPABASE_PUBLISHABLE_KEY` |

Both are public client settings. `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` is the same public key the previous Vite client passed to Supabase. This app has no privileged server client.

## Sign-in

Password sign-in, sign-out, and password reset run as server actions. The browser does not send a user id or a role. Sign-in uses `signInWithPassword` and `@supabase/ssr` cookies (`getAll` / `setAll`). The browser client does not use `localStorage`.

`/dashboard` and `/holding` require a session. A session with exactly one of `student`, `parent`, `teacher`, or `admin` sees a short confirmation of that role. Missing, duplicate, unrecognized, or failed role checks stay on a holding page and do not open a role dashboard. A role that is not on a page's allow-list stays on the holding page as well.

An expired or invalid session is treated as signed out. Protected pages send the visitor to `/login` with a same-site `next` path. External values are ignored.

Password recovery is `/forgot-password`. The reset link returns to `/auth/callback` on `https://mwalimumbuku.vercel.app`, which exchanges a code or a recovery token and then opens `/reset-password`. A failed or expired link does not open the password form. Signup confirmation returns to `/auth/confirmed` on the same host, then to `/login`. In the Supabase dashboard, set the Site URL to `https://mwalimumbuku.vercel.app` and allow `{origin}/auth/callback` and `{origin}/auth/confirmed`. For a link that works when opened on another device, point the recovery email template at `{origin}/auth/callback?token_hash={{ .TokenHash }}&type=recovery`. The Lovable sender `no-reply@md.lovable-app.email` is the hosted Auth SMTP setting; clear that custom SMTP in the same dashboard so mail no longer leaves from the Lovable address.

Next.js 16 refreshes the session in `proxy.ts` (the supported replacement for `middleware.ts`) by calling `auth.getClaims()`. The app layout and each protected page verify the user and the role again. `proxy.ts` alone is not the authorization boundary.

`/` is the public homepage. It stays in place for a signed-in visitor and does not send them to the dashboard. Anonymous visitors to `/dashboard` and `/holding` go to `/login`. Sign-out checks the error and navigates to `/login` only after success.

Proxy responses, including anonymous redirects, send `Cache-Control: private, no-store`. Auth redirects also send `Referrer-Policy: no-referrer`. Session cookies are readable by the browser client (`httpOnly: false`), `SameSite=Lax`, and `Path=/`. The `Secure` flag is on when `NODE_ENV` is `production`.

Signup at `/signup` is for students and parents. Teacher and admin accounts are not created from that form. The security checklist is [SECURITY.md](SECURITY.md).

## Staging on Vercel

The live site is `https://mwalimumbuku.vercel.app`. Confirmation and password-reset links use that origin.

- Root directory: the repository root
- Framework: Next.js
- `vercel.json` sets the framework to Next.js and does not rewrite routes to `index.html`
- Environment variable names: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
- `NEXT_PUBLIC_SITE_URL` set to `https://mwalimumbuku.vercel.app`
- Use the same values as the existing `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY`
- In Supabase Auth, set the Site URL to `https://mwalimumbuku.vercel.app` and allow `{origin}/auth/callback` and `{origin}/auth/confirmed`

Deploy on `https://mwalimumbuku.vercel.app`.

## Learning center

A level-based library of reading and mathematics exercises, illustrated stories and optional learning preferences, with
server-side grading, progress tracking and a content review workflow. Students open it from **Learn** (or the "J'apprends"
card on their dashboard) and can start an exercise in two taps; nothing has to be filled in first.

- Documentation: [`docs/learning-center/overview.md`](docs/learning-center/overview.md) (start here) ·
  [student guide](docs/learning-center/student-guide.md) · [teacher guide](docs/learning-center/teacher-guide.md) ·
  [administrator guide](docs/learning-center/administrator-guide.md) · [content catalogue](docs/learning-center/content-catalogue.md) ·
  [authoring](docs/learning-center/content-authoring.md) · [technical architecture](docs/learning-center/technical-architecture.md) ·
  [tests](docs/learning-center/testing.md)
- Content lives in `lib/learning/content/`; `node --experimental-strip-types scripts/generate-learning-seed.mts` regenerates
  the seed migration and `scripts/generate-learning-docs.mts` the catalogue (`npm test` fails when either is stale).
- Migrations to apply: `20261204120000_learning_center.sql`, then `20261204120100_learning_center_seed.sql`.
- Text written for the library is seeded **in review**: an educator approves it and an administrator publishes it
  (**Learn → Learning content**) before students see it.

## Roles

The only roles are `student`, `parent`, `teacher`, and `admin`.

Auth email links: see [docs/AUTH_EMAIL_SETUP.md](docs/AUTH_EMAIL_SETUP.md).
