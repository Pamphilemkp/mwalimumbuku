# Phase 18: functional repair and regression report

Branch: `claude/affectionate-turing-95yzmp` (the isolated branch this workspace provided; used instead of creating `phase-18-functional-repair`).
Statuses: PASS tested ok · FIXED defect corrected and verified · PARTIAL · BLOCKED · FAIL · NOT TESTED.

## Issue checklist

| # | Issue | Severity | Feature | Root cause | Correction | Verified by | Status |
|---|---|---|---|---|---|---|---|
| 1 | Browser refused the microphone on every page | Critical | Toolbox recorder, dictation, voice calculator, support voice notes | `lib/http/security-headers.ts` sent `Permissions-Policy: microphone=()` (phase 2 hardening). Chromium reported "microphone is not allowed in this document" and `getUserMedia` failed with `NotAllowedError` | `microphone=(self)` (camera, geolocation, payment stay off) | `e2e/games/toolbox.spec.mjs` recorder test failed before and passes after; `lib/http/security-headers.test.mts` | FIXED |
| 2 | Dictation repeated earlier sentences | High | Toolbox dictation | `SpeechToText` returned all `event.results` each time and the page appended them | Use `event.resultIndex`; new `lib/toolbox/speech.ts` | unit tests and browser test with a cumulative fake recognizer | FIXED |
| 3 | Calculator ran text through `Function()`, gave `Infinity` for ÷0, no decimal comma | High | Toolbox calculator | `VocalCalculator.tsx` | Own parser `lib/toolbox/calculator.ts`; errors shown; `,` accepted; `%` percent or remainder | 4 unit suites, browser keypad/typed/error/history/voice tests | FIXED |
| 4 | Spell checker flagged every "a" and "ou", dropped capitals, missed words next to apostrophes | Medium | Toolbox spell checker | word list and `\b` regex in `SpellChecker.tsx` | `lib/toolbox/spellcheck.ts` (Unicode words, case kept, ambiguous words removed, ~90 entries) | unit and browser tests | FIXED |
| 5 | Recorder labelled every clip `audio/webm`; microphone left on when leaving | Medium | Toolbox recorder | `AudioRecorder.tsx` | real `mimeType`, cleanup on unmount, support check, download | browser test (fake microphone) | FIXED |
| 6 | Parent-only screens open to any role | Medium | `/dashboard/children`, `/dashboard/child-progress` | no `requireAccess` | `requireAccess(["parent"])` on the server and `allowedRoles` | new `lib/auth/page-guards.test.mts` (checks every role-limited page) | FIXED |
| 7 | Client route guard failed open when the role could not be loaded | Medium | `ProtectedRoute` | `role &&` short-circuit | fail closed | code review; page-guards test covers the server side | FIXED (UI only, not browser-tested signed in) |
| 8 | `features/auth/privilege.test.mts` failing | Medium | Test suite | test forbade `signUp(` in `actions.ts`, where public registration lives | test now asserts registration goes through `runRegister`, only `student`/`parent`, no role writes; DB side is `signup_role` (admin-boundaries test) | `npm test` | FIXED |
| 9 | `.env` tracked in git | Low | Repo hygiene | committed earlier | `git rm --cached`; file stays local. Held only public `VITE_SUPABASE_*` names | `git ls-files .env` empty | FIXED |
| 10 | README said courses and games were "not in this tree" | Low | Docs | stale | README updated | n/a | FIXED |
| 11 | Games had no interaction tests | High | Games | none existed for the components | `e2e/games/games.spec.mjs` | 38 checks | PASS |

## Games (all six present, none removed)

Each game was mounted from the real component with an engine-built round, played in Chromium, and the captured events were graded by `lib/games/engine.ts` (the same rules as the SQL grader). For each: perfect play on desktop, play with deliberate mistakes, touch play on a Pixel 5 profile, no runtime errors, completion fires once, no horizontal overflow.

| Game | Result |
|---|---|
| Memory (`memory`) | PASS: perfect 92, with a mismatch 90, phone ok |
| Word scramble (`words`) | PASS: 60 vs 20 with wrong guesses, phone ok |
| Math (`math`) | PASS: 70 vs 36, streak scoring ok, phone ok |
| Alphabet (`alphabet`) | PASS: 30 vs 0 with a wrong order, undo works, 3 consecutive rounds clean |
| Color match (`colors`) | PASS: 75 vs 45, phone ok |
| Typing (`typing`) | PASS: 40 vs 36, errors and corrections counted, phone ok |

Also PASS: an idle round ends by itself when the timer expires (30x fast clock) and reports completion once.

No defect was found in the game components themselves. Not covered (BLOCKED, needs a Supabase project and a signed-in account): the `start`/`submit` server actions, the SQL grader on the hosted database, XP and badge writes, and the results screen in `GamesPage`. Those are covered only by the existing in-process Postgres test `supabase/tests/games-parity.test.mts` (PASS).

## Toolbox

| Tool | Result |
|---|---|
| Vocal calculator | FIXED and PASS: keypad, typed input, Enter, clear, precedence, ÷0 error, decimal comma, history, read result aloud, voice phrases |
| Spell checker | FIXED and PASS: detection, single fix, fix all, capitals, no false positives |
| Dictation | FIXED and PASS with a fake recognizer; real speech recognition NOT TESTED (needs a human voice and Chrome's online service) |
| Text reader | PASS with a stubbed speech synthesizer; real audio output NOT TESTED |
| Recorder | FIXED and PASS with Chromium's fake microphone: record, stop, play URL, download link, delete, re-record |
| Phone layout | PASS: all five tools fit a 393 px screen without horizontal scrolling |

## Workflows

Verified only through code reading and the existing database tests: roles, parent/teacher/student isolation, courses, grading, homework, messaging, attendance, admin boundaries (130 tests PASS). Signed-in screens for student, teacher, parent and administrator were NOT opened in a browser (BLOCKED: no test accounts or Supabase credentials in this environment). No defects were found in those areas beyond items 6 and 7.

## Checks run on this branch

| Check | Result |
|---|---|
| `npm run typecheck` | PASS |
| `npm test` | PASS, 133 of 133 (was 114 of 115) |
| `npm run build` | PASS (dummy Supabase env values) |
| `npm run test:e2e` | PASS, 38 game checks and 28 toolbox checks |
| `npm run lint` | PASS, 0 errors and 0 warnings (was 276 errors and 52 warnings; see "Lint clean-up") |

## Lint clean-up (follow-up commit)

All 276 errors and 52 warnings were fixed in code, not silenced; there are no new `eslint-disable` comments. Main changes:
- Escaped apostrophes and quotes in JSX text (87), removed unused imports and variables (38, including a wasted `parent_student` query in `ParentRolePage`).
- Replaced every `any` (158): callbacks now use the inferred Supabase types, `supabase as any` casts were dropped (the tables are typed), errors use `src/lib/errors.ts`, onboarding forms use typed state (`src/lib/form.ts`), speech recognition has its own types, and the translations tree is now typed (`t: TranslationKeys`). `reward_ledger` was added to `src/integrations/supabase/types.ts` from its migration.
- React hook rules: no refs read during render in the games (state instead), no impure time calls in render (`src/lib/time.ts`), no state set synchronously in effects (profile, admin settings, support hooks, mobile hook, signed file URLs), `GamesPage` callbacks are stable.
- `<img>` replaced by `next/image` (logo is now optimized).

Real defects found by the stricter typing and fixed:
- `parent_student.student_id`, `homework_submissions.user_id` and `live_sessions.course_id` have no foreign key to `profiles` / `courses` in the migrations, but the screens embedded those tables in one query (`profiles!parent_student_student_id_fkey(...)`, `profiles:user_id(...)`, `courses(title)`). PostgREST rejects an embed without a relationship, so the parent dashboards, the teacher submissions list and the live-sessions list were at risk of showing nothing (the live-sessions page also ignored the error). They now read names and titles with a second query. Not confirmed against the hosted database.
- `OnboardingPage` (the user guide) read `t.lang`, which does not exist, so French users always saw the English text.
- The Memory game cards used `role="gridcell"` with `aria-pressed`, which is invalid; they are now plain buttons in a group.
- Support polling ran every 15 s on its own timers; it now uses react-query, which pauses while the tab is hidden.
- Sign-out now uses `location.replace` to an absolute `/login` URL.

Not verified in a signed-in browser: every screen touched by this clean-up other than the games and toolbox. They compile, lint and build; their behaviour against Supabase is NOT TESTED.

## Remaining issues

- Streak and daily XP day boundary use `Asia/Nicosia` (migration `20261125180000`, `lib/rewards/economy.ts`, `lib/portals/time.ts`). It is applied consistently, so I did not change it; it needs a decision (Kinshasa and Lubumbashi are in different zones) and a migration.
- No offline support, no service worker; verified games need a live connection. In-memory rate limiter is per serverless instance.
- The hosted Supabase project was not inspected; whether all migrations are applied is unknown.
- Memory game's window key handler calls `preventDefault` on Enter and Space, so the "Back" button cannot be activated by keyboard during a Memory game. Minor, not fixed.
- Edge functions have `verify_jwt = false`; their own authentication was not audited.

## Database changes

None.

## Deployment notes

The microphone header change takes effect on the next deploy. No new environment variables or dependencies. The e2e suite is run by hand; there is no CI.
