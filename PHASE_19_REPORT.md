# Phase 19: production readiness report

Branch `claude/affectionate-turing-95yzmp` (the isolated branch this workspace provided; used instead of creating `phase-19-production-readiness`). Base: `main` at `b9592d4` (Phase 18 merged as PR #15).

Statuses: PASS verified with evidence · FIXED defect corrected and verified · PARTIAL improved, limits remain · BLOCKED needs access or a decision I do not have · FAIL tested and failed · NOT TESTED no verification.

**All browser testing is Chromium device emulation on a cloud machine. No physical phone or tablet was used.** Supabase was never contacted: sessions and data were faked inside the browser, so nothing below says anything about the hosted database, Stripe or e-mail.

## 1. Executive summary

**Assessment: B. CONDITIONALLY READY for a controlled pilot, not for an open launch.** No known critical defect remains in the code I could test, but the conditions in section 16 must be met first, mainly: apply and review the two migrations, walk through real accounts on a staging project on real phones, and decide on the public course-files bucket and the time zone.

What changed:

- **Mobile-first shell.** The dashboard now has a bottom navigation bar (four main sections per role plus "Plus"), a focus-managed drawer for the rest, 44 px controls, safe-area and dynamic-viewport handling. The cause of horizontal overflow on most screens (a flex main column without `min-w-0`) is fixed.
- **Tested layouts.** 315 screen/viewport combinations (4 roles, 35 screens, 9 viewport sizes from 320 px to 1280 px including phone landscape and tablet portrait/landscape) are clean in one run. A further 117 public/sign-in combinations are clean. Before the work, the same quick matrix had 12 of 48 clean and 1,148 controls under 44 px.
- **Data integrity.** Exercise points could be counted up to three times by repeating a correct answer (attempt limit defaults to 3 and every screen sums `results.points_earned`). Fixed in a migration and tested.
- **Performance.** Public information pages are prerendered and ship 24–33 % less JavaScript. The server handles 500 simulated visitors with 0 failures where `main` needed seconds per page. Sign-in and sign-up first loads got 11–16 % heavier (trade-off, section 9).
- **Reliability.** Request timeouts, error boundaries, loading states, a health endpoint, a route guard that no longer bounces valid users.
- **CI.** A GitHub Actions workflow now exists. It has not run (no Actions runner here).

## 2. Architecture overview (verified from the code)

Next.js 16 App Router at the repository root; React 19; Supabase (Postgres with RLS, Auth, Storage, eight Edge Functions) accessed from the browser with the publishable key and from server components with cookies; Stripe through Edge Functions. `proxy.ts` refreshes the session and sets security headers; protected pages re-check the role on the server (`requireAccess`). No service-role key is read by the Next.js app (searched: 0 references). UI libraries: Radix, Tailwind, framer-motion, react-query, recharts, lucide.

## 3. Phase 18 verification

| Claim | Verified how | Result |
|---|---|---|
| PR #15 merged | GitHub: merged at 10:55 UTC, merge commit `b9592d4` | PASS |
| Lint 0/0, typecheck, tests | Re-run on this branch after all Phase 19 changes | PASS (lint 0 errors, 0 warnings; 148 unit/database tests) |
| Six games and five toolbox tools work | `npm run test:e2e` games and toolbox suites re-run after the provider and layout changes | PASS (38/38 and 28/28) |
| Automated review findings on PR #15 | Read the review: moderate risk, two valid points | FIXED: microphone could stay open if the recorder closed while the permission prompt was open; a valid parent could be redirected before the role loaded (now a pure, unit-tested guard) |
| "Embeds without foreign keys" fix (parents, submissions, live sessions) | Code and types read; hosted database not queried | PARTIAL (unchanged, still unconfirmed against the hosted database) |

## 4. Mobile-first work

Principal changes (files in section 14):

- `src/components/DashboardLayout.tsx`: bottom navigation (`data-bottom-nav`) with per-role primary items (student: Accueil, Cours, Jeux, Boîte à outils; parent: Accueil, Mes enfants, Progression, Messages; teacher: Accueil, Mes cours, Soumissions, Messages; admin: Accueil, Utilisateurs, Structure, Analytique) and "Plus" opening the drawer. Drawer is `inert` when closed, closes on Escape and on route change, locks body scroll, returns focus, is `min(18rem, 85vw)` wide. Desktop keeps the sticky sidebar from 1024 px.
- `app/globals.css`: on touch devices every button, select, textarea and text input has a 44 px minimum and inputs use 16 px text (stops iOS zoom); visible `:focus-visible` ring; `prefers-reduced-motion` support.
- `app/layout.tsx`: `viewport` with `viewport-fit=cover` and theme colour; `min-h-dvh` everywhere instead of `min-h-screen`/`h-screen`; Apple icon and web app title.
- `app/manifest.ts` and icons: the site can be added to a phone home screen (standalone display). This is install metadata only; **there is no offline mode and none was claimed**.
- Notifications popover and support panel fit the screen and sit above the bottom bar (`env(safe-area-inset-bottom)`); the support button overlapping the "Plus" item was found by screenshot and is now a failing check.
- Messages: on phones the conversation list and the chat are separate views with a back button and a `dvh` height.
- Public header: finger-sized links, a menu that cannot run off the screen; the mission page now uses the shared header.
- Many screens: wrapping header rows, `min-w-0`, truncated file names, contained filter chips.
- Accessibility fixes found by the new checks: icon buttons without names (profile, courses admin, live sessions), unlabelled fields and switches (profile, admin settings, announcements, course creation).

## 5. Routes tested on phones and tablets (emulation)

Roles and screens (all rendered inside the real dashboard shell with long French text and long names as fixtures):

- Student (15): home, courses, assignments, grades, progress, badges, games menu, toolbox, forum, messages, support, profile, subscription, docs, mood.
- Parent (6): home, children, child progress, parent role, messages, profile.
- Teacher (7): home, courses, results, students, submissions, live sessions, course creation.
- Admin (7): home, users, courses, analytics, settings, assign teachers, announcements.
- Public and sign-in (13): `/`, `/login`, `/signup`, `/signup/student`, `/signup/parent`, `/forgot-password`, `/schools`, `/parents`, `/students`, `/about`, `/mission`, `/how-it-works`, `/contact`.

Course lesson view, onboarding, the game screens in their live (server-verified) form and the checkout were not in the matrix; games and toolbox were tested separately (section 11).

## 6. Viewport results

Viewports (CSS px): phone 320×568, 360×740, 390×844, 430×932; phone landscape 844×390; tablet portrait 600×960 and 768×1024; tablet landscape 1024×768; desktop 1280×800. Touch input and the mobile user-agent were emulated below 700 px.

Per screen the browser checks: no horizontal page overflow; no element outside the viewport unless inside a deliberately scrolling container; navigation rendered; shell controls (header, drawer, bottom bar) at least 43 px; content not hidden behind the bottom bar; floating support button not overlapping the bar; no runtime errors; every control has a name, every field a label, images have alt text, page has a language and a heading.

| Matrix | Result |
|---|---|
| Dashboard screens × 9 viewports (315 combinations), one run on the final code | **315/315 clean (re-run on the final commit after the last code change)** |
| Public and sign-in pages × 9 viewports (117 combinations) | **117/117 clean** |
| Same dashboard matrix before the work (quick, 48 combinations) | 12/48 clean; page overflow up to 550 px; 1,148 controls under 44 px |

Informational (not failing): 234 content controls under 44 px and 297 text nodes under 11 px across all 315 combinations. Most are small chips and table icon buttons on non-touch (desktop-size) viewports and inline text links; the global 44 px rule applies on coarse pointers.

Screenshots of representative screens are in `docs/phase19/screenshots/` (taken from the same runs, dev server, so the small round "N" at the bottom-left is the Next.js development indicator and does not exist in production).

## 7. Touch interaction

PASS (emulated): all six games and all five toolbox tools were played by touch on a Pixel 5 profile (38 and 28 checks), including drawing a card, answering, typing, recording; no function depends on hover. Not tested: physical keyboards on phones, on-screen-keyboard resizing, real speech recognition, real microphone hardware.

## 8. Security audit

| Area | Finding | Status |
|---|---|---|
| RLS | New test reads every migration: all 51 public tables enable RLS; none disable it; every table has a policy except four on a reviewed list that are written by server functions or the service role (`payment_events`, `email_deliveries`, `game_attempts`, `stripe_customer_links`; I confirmed `stripe_customer_links` is only written by the webhook function) | PASS (from migration text and PGlite tests; the hosted project was not inspected) |
| Anonymous access | Only `INSERT` on `contact_messages` is granted to `anon`; no function is executable by `anon` | PASS (test) |
| Role checks | 16 role-limited dashboard pages check the role on the server with the same list as the UI; `children`, `child-progress`, `my-role` parent-only; admin screens admin-only | PASS (test, from Phase 18 and extended) |
| Secrets | Service-role key is used only in Edge Functions; the Next.js app never reads it; the only `dangerouslySetInnerHTML` is the static chart stylesheet | PASS |
| Edge Functions | All eight have `verify_jwt = false` but check the caller: six verify the bearer token, `stripe-webhook` verifies the Stripe HMAC with a replay window, `record-auth-email` compares a shared secret | PASS (read, not executed) |
| `validate-teacher-code` | Authenticated, constant-time compare, but returned raw internal error text and has no attempt limit. The app does not call it. Error text now generic | FIXED (error); PARTIAL (no rate limit; recommend deleting the function) |
| Points | Exercise points could be earned repeatedly (see section 11) | FIXED |
| Session/role guard | Client guard waits for the role, then fails closed | FIXED |
| Microphone | Stream released if the recorder is closed while the prompt is open | FIXED |
| Storage | `homework-files`: private, 5 MB, PDF/JPEG/PNG/WebP, owner and teacher policies. `support-files`: made private in Phase 17. **`course-materials`: still public, so any course file (including premium courses) is readable by anyone who has or can guess the URL** | PARTIAL: not changed because switching to signed URLs breaks the public URLs stored in `course_materials.file_url` and needs the hosted data; recommended before launch |
| Rate limiting | In-memory limiter, per server instance (documented, unchanged) | PARTIAL |
| Headers | Frame, MIME, referrer, permissions (microphone only for the site); no script CSP | PARTIAL |
| Dependencies | `npm audit` for production dependencies: 0 high, 2 moderate (`postcss-selector-parser` via `@tailwindcss/typography`, build-time) | PASS at "high" |

No credential was printed, committed or used. `.env` stays untracked.

## 9. Performance

Method: production build, Chromium with DevTools throttling (Slow 4G ≈1.6 Mbit/s with 562 ms round trip, CPU ×4), Pixel 5 profile, cold cache. Numbers are relative to each other on this shared machine; they are not phone benchmarks. Both builds were measured the same way without the test pages.

| Route | JS (KB, transferred) main → now | Load (ms) main → now | Total blocking time (ms) main → now |
|---|---|---|---|
| Home `/` | 374 → **252** (−33 %) | 4465 → **3416** | 220 → **111** |
| `/students` | 325 → **248** (−24 %) | 3785 → **3212** | 119 → **56** |
| `/login` | 367 → 407 (**+11 %**) | 4111 → 4648 | 139 → 170 |
| `/signup` | 326 → 377 (**+16 %**) | 3783 → 4579 | 201 → 180 |

`main` = median of 3 runs, now = median of 5 runs. Largest contentful paint of the static pages stayed about 1.6 s. Layout shift 0 on all of them.

What I did: public information pages prerendered and cacheable (they were all rendered per request because the root layout forced dynamic rendering; the proxy also marked them `no-store`); they skip the account providers; the support panel is imported only after sign-in; LazyMotion on the landing pages; logo 208 KB → 7 KB; favicon 208 KB → 0.6 KB; messages and forum lists are capped (300/200/100 rows); support and message polling pause in background tabs.

**Trade-off I accepted and could not remove:** to keep the account libraries (Supabase client, data cache, toasts) off the information pages they are loaded through a dynamic import, which adds about 30 KB to the first visit of `/login` and `/signup` (a static import measured 385 KB on `/login` against 393 KB for `main`, by adding up every script in the page HTML, a different measure from the table). Returning users have those files cached. If sign-in speed matters more than landing-page speed, revert `src/providers.tsx` to a static import.

Not measured: dashboards on real data (only mocked data), image-heavy course content, real mobile CPUs. The dashboard JavaScript is about 400 KB transferred on every signed-in route (React and Next ≈145 KB, Supabase ≈70 KB, the rest UI libraries); route-level splitting of recharts is already in place (it is not loaded outside the screens that draw charts).

## 10. Low-bandwidth and unreliable networks

- Requests time out after 30 s in the browser (10 s on the server) instead of hanging, except file transfers; react-query retries twice and the screens already show error states.
- Smaller assets and fewer requests on public pages (above); no new large dependency.
- Not verified: whether every form keeps what the user typed after a failed request (react-query keeps form state in the page, but I did not test each form).
- **Not done on purpose:** offline mode and background sync. The verified games, grading and payments need the server, so an offline layer would be cosmetic. The web manifest only enables "add to home screen".
- Not done: server-side pagination for admin lists (`AdminUsers`, results). They still load every row and paginate in the browser; this is a scalability and data-use risk at several thousand students.

## 11. Database integrity

Migrations (not applied anywhere; review before applying):

1. `20261129120000_points_once.sql`: `check_answer` now earns only the improvement over the student's earlier attempts at the same exercise (sum of earlier increments), under the existing per-user, per-exercise advisory lock. Tested in PGlite: partial 5, improved +5, repeated correct +0, total 10. Existing rows are not rewritten. Rollback: re-apply the function from `20261125160000_courses_and_assessment.sql`.
2. `20261129120100_hot_path_indexes.sql`: 16 `CREATE INDEX IF NOT EXISTS` on columns used by RLS and dashboards (`results(user_id, exercise_id)`, `notifications(user_id, created_at)`, `messages` sender/receiver, `lessons`, `exercises`, `user_badges`, `live_sessions`, and others). No constraint, no data change. For a large live `results` table create them with `CONCURRENTLY`. Rollback: `DROP INDEX IF EXISTS` each name. Their effect on speed was **not measured** (no database).

Verified idempotency already in place: game attempts and XP use unique idempotency keys; exercise attempts are limited and serialised.

**Check historical data before launch** (read-only; students who may already have repeated points):

```sql
select user_id, exercise_id, count(*) as correct_attempts, sum(points_earned) as points
from public.results where is_correct
group by user_id, exercise_id having count(*) > 1
order by points desc;
```

## 12. Reliability and error handling

`app/error.tsx` and `app/global-error.tsx` (fixed, bilingual message; only the opaque digest is logged), `app/(app)/dashboard/loading.tsx`, `GET /api/health` (no database call), request timeouts, stable route guard, `error.tsx` and not-found already existed. No external monitoring was added; `console.error` goes to Vercel logs. A paid monitoring service is not proposed.

## 13. External integrations

| Integration | Verified | Status |
|---|---|---|
| Supabase Auth/DB/Storage | Code and migrations read; never contacted | NOT TESTED against a live project |
| Stripe (checkout, portal, webhook) | Webhook signature logic unit-tested in Phase 17; nothing executed here | NOT TESTED |
| E-mail (auth mail log, enrollment mail) | Code read; no provider configured in the repo | NOT TESTED |
| Vercel | Preview deployment for PR #15 reported Ready by the Vercel bot; configuration read (`vercel.json`) | PARTIAL |
| Google Fonts | Fetched at build time by `next/font` (builds here succeeded) | PASS |

## 14. Deployment and environment

See `docs/DEPLOYMENT.md` (variable names only, where each is set, release checklist, branch-protection recommendation). Required names: Vercel `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `NEXT_PUBLIC_SITE_URL`, `AUTH_EMAIL_LOG_SECRET`; Supabase function secrets `SUPABASE_SERVICE_ROLE_KEY`, `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `AUTH_EMAIL_LOG_SECRET`, `TEACHER_ACCESS_CODE`. The auth link origin is hard-coded to the production domain, so previews send links to production. Nothing was deployed or changed on Vercel or Supabase.

## 15. Tests executed

| Check | Result |
|---|---|
| `npm run typecheck` | PASS |
| `npm run lint` | PASS (0 errors, 0 warnings) |
| `npm test` (unit and in-process Postgres) | PASS, 148 of 148 |
| `npm run build` | PASS (placeholder Supabase values) |
| Games browser suite (6 games, desktop and phone) | 38/38 PASS |
| Toolbox browser suite (5 tools, phone layout) | 28/28 PASS |
| Public pages × 9 viewports | 117/117 PASS |
| Dashboard matrix × 9 viewports | 315/315 clean (re-run on the final commit after the last code change) |
| Performance (public routes, production build, throttled) | measured, section 9 |
| Load test (local production build) | section 16 |
| GitHub Actions workflow | NOT RUN (no runner here); YAML written and reviewed only |

New tests: RLS coverage (5), points-once (extends the courses test), route guard (5), timeout fetch (4), cache headers (1), plus the browser suites. The runner for the browser suites installs nothing: it uses the Playwright already present here, and CI installs it with `--no-save`.

## 16. Load test (what it does and does not show)

Tool: `e2e/load/load.mjs`, dependency-free, refuses non-local hosts. Target: one local `next start` process (4 vCPUs shared with the load generator, 16 GB RAM). Each virtual user loops: request one of 11 pages (public pages plus `/dashboard` redirects) and three static assets, think 1 s ±50 %. Ramp 10 s, steady 40 s. **Supabase and the database were not involved**, so this says nothing about 500 students signing in, answering exercises or playing games.

| Virtual users | Page requests | Failed | Page p50 / p95 / p99 | Asset p95 | Total throughput |
|---|---|---|---|---|---|
| 100 | 4,499 | 0 | 4 / 15 / 25 ms | 14 ms | 350 req/s |
| 250 | 10,735 | 0 | 8 / 36 / 68 ms | 45 ms | 834 req/s |
| **500** | 15,451 | 0 | 57 / 270 / 530 ms | 379 ms | 1,199 req/s |
| 500 on `main` (same machine, same script) | 8,405 | 0 | 1,089 / 2,076 / 2,285 ms | 832 ms | 639 req/s |

Conclusion allowed by the evidence: the Next.js layer serves 500 simultaneous simulated visitors of the public and sign-in pages without errors on one small process, much faster than before because those pages are now static. **No claim is made that the platform supports 500 concurrent students.** Practical plan for that claim: create a Supabase staging project with synthetic accounts, seed 500 students, and run a scripted scenario (sign in, open dashboard, list courses, answer 3 exercises, one game start/submit, one message) against a Vercel preview wired to staging, watching Supabase connection counts and slow-query logs; the new `load.mjs` needs an authenticated scenario added for that (`--allow-remote` exists for a dedicated staging host only).

## 17. Remaining risks and blockers

1. Hosted Supabase state unknown: whether earlier migrations (Phases 13–17) and the new two are applied, whether the foreign keys assumed by some embeds exist, whether storage settings match. BLOCKED (access).
2. Real signed-in flows never run end to end (registration, e-mail confirmation, exercises, homework upload, payments). BLOCKED (accounts, staging).
3. No physical device testing; Safari/iOS and older Android WebViews untested. BLOCKED.
4. `course-materials` bucket is public (section 8).
5. Daily XP and streak day boundary and session times use `Asia/Nicosia`; DRC needs Africa/Kinshasa or Africa/Lubumbashi. Needs a decision and a migration. BLOCKED (decision).
6. Admin lists are not paginated on the server; polling remains (messages 15 s, notifications 30 s, paused in background tabs).
7. `/login` and `/signup` first-load JavaScript is higher than before (section 9).
8. In-memory rate limiting, no script CSP, `validate-teacher-code` unused and unthrottled.
9. Points already duplicated before the fix are not corrected automatically.
10. The CI workflow has not run; branch protection must be enabled in GitHub settings by an owner.

## 18. Files, migrations, commits

Migrations: `supabase/migrations/20261129120000_points_once.sql`, `supabase/migrations/20261129120100_hot_path_indexes.sql`.

Main files: `src/components/DashboardLayout.tsx`, `NotificationBell.tsx`, `support/SupportWidget.tsx`, `AudioRecorder.tsx`, `ProtectedRoute.tsx`; `lib/auth/route-guard.ts`; `lib/supabase/timeout-fetch.ts`; `lib/http/security-headers.ts`; `proxy.ts`; `src/providers.tsx`, `src/app-providers.tsx`; `app/layout.tsx`, `app/globals.css`, `app/error.tsx`, `app/global-error.tsx`, `app/manifest.ts`, `app/api/health/route.ts`, `app/(app)/dashboard/loading.tsx`; about 40 screens under `src/screens`; `features/public/site-chrome.tsx`; `public/` assets; `supabase/tests/rls-coverage.test.mts`; `e2e/mobile`, `e2e/perf`, `e2e/load`, `e2e/run.mjs`; `.github/workflows/ci.yml`; `docs/DEPLOYMENT.md`.

Commits: `bdeea35` Award exercise points once, add hot-path indexes, close review finding; `9a868db` Mobile-first app shell and responsive fixes for phones and tablets; `c98a1e1` Faster first load: static public pages, lighter providers, small asset; `3b215e3` Viewport, icons and manifest metadata; shared public header on the mis; `61c2acd` CI workflow, performance and load tooling, support button clears the n; plus the commit adding this report and the screenshots

Pull request: see the pull request that carries this file (opened against `main`, not merged)

## 19. Acceptance checklist

| # | Area | Status | Note |
|---|---|---|---|
| 1 | Existing functionality | PASS | 148 tests, games 38/38, toolbox 28/28 after all changes |
| 2 | Mobile-first experience | FIXED | new shell, bottom navigation, drawer; emulation only |
| 3 | Phone responsiveness | PASS (emulated) | 5 phone sizes incl. landscape, all screens clean |
| 4 | Tablet responsiveness | PASS (emulated) | 600, 768, 1024; shell switches at 1024; no tablet-specific content layouts beyond the shared grid |
| 5 | Viewport fitting, layout stability | FIXED | overflow cause fixed; CLS 0 on public pages |
| 6 | Touch and accessibility | PARTIAL | 44 px rule, names, labels, focus, reduced motion; no screen-reader test, no contrast audit |
| 7 | Mobile performance | PARTIAL | public pages −24–33 % JS; login/signup +11–16 %; dashboards unchanged |
| 8 | Low-bandwidth use | PARTIAL | timeouts, smaller assets, bounded lists; no offline, no server pagination |
| 9 | Authentication and authorization | PASS | guards verified; hosted state NOT TESTED |
| 10 | Database security and integrity | PARTIAL | RLS verified from SQL; points fix and indexes need review and application |
| 11 | API and input security | PARTIAL | edge functions read, not run; no new input surface added |
| 12 | File and storage security | PARTIAL | public course-files bucket remains |
| 13 | General performance and scalability | PARTIAL | web tier measured; database tier not |
| 14 | Reliability and error handling | FIXED | boundaries, timeouts, loading, health |
| 15 | External integrations | NOT TESTED | Supabase, Stripe, e-mail |
| 16 | Automated testing | PASS | see section 15 |
| 17 | Device and responsive testing | PARTIAL | emulation only |
| 18 | Deployment configuration | PARTIAL | reviewed and documented; no deploy |
| 19 | Monitoring and operational readiness | PARTIAL | health endpoint and logs; no alerting |
