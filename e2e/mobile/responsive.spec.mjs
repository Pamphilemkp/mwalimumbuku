// Responsive and touch checks of the real dashboard shell and screens at phone, tablet and
// desktop sizes, in Chromium device emulation (NOT physical devices). Supabase is mocked.
// Run: node e2e/run.mjs mobile/responsive.spec.mjs [--shots dir] [--quick]
import { createRequire } from "node:module";
import fs from "node:fs";
import path from "node:path";
const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
import { MEASURE, VIEWPORTS } from "./measure.mjs";
import { mockSupabase, sessionCookie } from "./mock.mjs";

const BASE = process.env.E2E_BASE ?? "http://localhost:3123";
const args = process.argv.slice(2);
const shotsDir = args.includes("--shots") ? args[args.indexOf("--shots") + 1] : null;
const quick = args.includes("--quick");
const only = args.includes("--only") ? args[args.indexOf("--only") + 1].split(",") : null;
if (shotsDir) fs.mkdirSync(shotsDir, { recursive: true });

const ROUTES = {
  student: ["StudentHome", "CourseBrowser", "StudentAssignmentsPage", "StudentGradesPage", "ProgressPage", "BadgesPage", "GamesPage", "ToolboxPage", "ForumPage", "MessagesPage", "SupportPage", "ProfilePage", "SubscriptionPage", "DocsPage", "MoodPage"],
  parent: ["ParentHome", "ChildrenPage", "ChildProgress", "ParentRolePage", "MessagesPage", "ProfilePage"],
  teacher: ["TeacherHome", "TeacherCourses", "TeacherResults", "TeacherStudentsPage", "TeacherSubmissionsPage", "TeacherLiveSessionsPage", "CreateCourse"],
  admin: ["AdminHome", "AdminUsers", "AdminCourses", "AdminAnalytics", "AdminSettingsPage", "AdminAssignTeacherPage", "AdminAnnouncementsPage"],
};

const browser = await chromium.launch();
const report = [];
const failures = [];
const viewports = quick ? VIEWPORTS.filter((v) => ["phone-320", "phone-390", "tablet-768", "desktop-1280"].includes(v.name)) : VIEWPORTS;
const allRoles = quick ? { student: ROUTES.student.slice(0, 6), parent: ROUTES.parent.slice(0, 2), teacher: ROUTES.teacher.slice(0, 2), admin: ROUTES.admin.slice(0, 2) } : ROUTES;
const roles = only ? Object.fromEntries(Object.entries(allRoles).map(([r, list]) => [r, list.filter((x) => only.includes(x))]).filter(([, list]) => list.length)) : allRoles;

for (const vp of viewports) {
  for (const [role, screens] of Object.entries(roles)) {
    const context = await browser.newContext({
      viewport: { width: vp.width, height: vp.height }, deviceScaleFactor: 1,
      hasTouch: vp.mobile, isMobile: vp.mobile && vp.width < 700,
    });
    await context.addCookies([sessionCookie(role)]);
    await context.addInitScript(() => localStorage.setItem("mwalimu-lang", "fr"));
    await mockSupabase(context, role);
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push(String(e).slice(0, 120)));
    for (const screen of screens) {
      await page.goto(`${BASE}/e2e-harness/dashboard?screen=${screen}`, { waitUntil: "load" });
      await page.waitForSelector("main", { timeout: 20000 }).catch(() => {});
      await page.waitForTimeout(700);
      const m = await page.evaluate(MEASURE);
      const row = { viewport: vp.name, role, screen, ...m, errors: errors.splice(0) };
      report.push(row);
      const problems = [];
      if (m.overflowX > 1) problems.push(`page overflows horizontally by ${m.overflowX}px`);
      if (m.offenderCount) problems.push(`${m.offenderCount} element(s) outside viewport: ${m.offenders.join("; ")}`);
      if (!m.hasNav) problems.push("no navigation rendered");
      if (m.hiddenBehindNav) problems.push("content can sit behind the bottom navigation");
      if (m.fabOverlapsNav) problems.push("the floating support button overlaps the bottom navigation");
      const shellSmall = m.smallTargets.filter((t) => t.shell);
      if (vp.mobile && shellSmall.length) problems.push(`shell touch targets under 44px: ${shellSmall.map((t) => `${t.text || t.tag}(${t.w}x${t.h})`).join(", ")}`);
      if (m.a11yCount) problems.push(`accessibility: ${m.a11y.join(" | ")}`);
      if (row.errors.length) problems.push(`runtime errors: ${row.errors.join(" | ")}`);
      row.problems = problems;
      if (problems.length) failures.push(`${vp.name} ${role}/${screen}: ${problems.join(" ; ")}`);
      if (shotsDir && (screen === screens[0] || vp.name.includes("320") || vp.name === "tablet-768")) {
        await page.screenshot({ path: path.join(shotsDir, `${vp.name}-${role}-${screen}.png`), fullPage: false });
      }
    }
    await context.close();
  }
}
await browser.close();

fs.writeFileSync(process.env.E2E_REPORT ?? "/tmp/responsive-report.json", JSON.stringify(report, null, 1));
const body = report.filter((r) => !r.problems.length).length;
for (const f of failures) console.log("FAIL ", f);
const smallBody = report.reduce((n, r) => n + r.smallTargets.filter((t) => !t.shell).length, 0);
console.log(`\n${body}/${report.length} screen/viewport combinations clean (overflow, nav, shell touch targets, runtime errors)`);
console.log(`informational: ${smallBody} content controls under 44px across all combinations; ${report.reduce((n, r) => n + r.smallText, 0)} text nodes under 11px`);
process.exit(failures.length ? 1 : 0);
