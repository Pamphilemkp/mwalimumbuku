// Public and sign-in pages at phone, tablet and desktop sizes (Chromium emulation).
// Run: node e2e/run.mjs mobile/public.spec.mjs [--shots dir]
import { createRequire } from "node:module";
import fs from "node:fs";
import path from "node:path";
const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
import { MEASURE, VIEWPORTS } from "./measure.mjs";

const BASE = process.env.E2E_BASE ?? "http://localhost:3123";
const args = process.argv.slice(2);
const shotsDir = args.includes("--shots") ? args[args.indexOf("--shots") + 1] : null;
if (shotsDir) fs.mkdirSync(shotsDir, { recursive: true });

const ROUTES = ["/", "/login", "/signup", "/signup/student", "/signup/parent", "/forgot-password", "/schools", "/parents", "/students", "/about", "/mission", "/how-it-works", "/contact"];
const browser = await chromium.launch();
const failures = [];
let total = 0;
let small = 0;
let smallText = 0;

for (const vp of VIEWPORTS) {
  const ctx = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, hasTouch: vp.mobile, isMobile: vp.mobile && vp.width < 700 });
  await ctx.route(/example\.supabase\.co/, (route) => route.fulfill({ status: 200, contentType: "application/json", body: "{}", headers: { "access-control-allow-origin": "*" } }));
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e).slice(0, 120)));
  for (const route of ROUTES) {
    total += 1;
    const res = await page.goto(BASE + route, { waitUntil: "load" });
    await page.mouse.wheel(0, 20000);
    await page.waitForTimeout(1200);
    await page.mouse.wheel(0, -20000);
    await page.waitForTimeout(300);
    const m = await page.evaluate(MEASURE);
    small += m.smallTargets.length;
    smallText += m.smallText;
    const problems = [];
    if (!res || res.status() >= 400) problems.push(`HTTP ${res?.status()}`);
    if (m.overflowX > 1) problems.push(`page overflows horizontally by ${m.overflowX}px`);
    if (m.offenderCount) problems.push(`${m.offenderCount} element(s) outside viewport: ${m.offenders.join("; ")}`);
    if (vp.mobile && m.smallTargets.length) problems.push(`touch targets under 44px: ${m.smallTargets.map((t) => `${t.text || t.tag}(${t.w}x${t.h})`).slice(0, 6).join(", ")}`);
    if (m.a11yCount) problems.push(`accessibility: ${m.a11y.join(" | ")}`);
    if (errors.length) problems.push(`runtime errors: ${errors.splice(0).join(" | ")}`);
    if (problems.length) failures.push(`${vp.name} ${route}: ${problems.join(" ; ")}`);
    if (shotsDir && (vp.name === "phone-390" || vp.name === "tablet-768" || vp.name === "phone-320") && ["/", "/login", "/signup"].includes(route)) {
      await page.screenshot({ path: path.join(shotsDir, `${vp.name}-public${route.replace(/\//g, "_") || "_home"}.png`) });
    }
  }
  await ctx.close();
}
await browser.close();
for (const f of failures) console.log("FAIL ", f);
console.log(`\n${total - failures.length}/${total} page/viewport combinations clean; informational: ${small} small controls, ${smallText} tiny text nodes`);
process.exit(failures.length ? 1 : 0);
