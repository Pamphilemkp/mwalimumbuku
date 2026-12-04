// A deployment whose database does NOT have the learning-center migrations yet (the hosted project until they are
// applied) must keep working for every existing user: sign-in, dashboard, existing pages. The learning tables answer
// 404 exactly like PostgREST does for an unknown table; nothing may crash or show the error screen.
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const BASE = process.env.E2E_BASE ?? "http://localhost:3123";
const failures = [];
const note = (ok, m) => { console.log(ok ? "PASS " : "FAIL ", m); if (!ok) failures.push(m); };
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
await ctx.addInitScript(() => localStorage.setItem("mwalimu-lang", "fr"));
const missing = JSON.stringify({ code: "PGRST205", message: "Could not find the table in the schema cache", details: null, hint: null });
await ctx.route(/\/rest\/v1\/(lc_|rpc\/lc_)/, (route) => route.fulfill({ status: 404, headers: { "content-type": "application/json", "access-control-allow-origin": "*" }, body: missing }));
const page = await ctx.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(String(e).slice(0, 160)));
await page.goto(`${BASE}/login`, { waitUntil: "load", timeout: 180000 });
await page.waitForFunction(() => !document.querySelector("button[type=submit]")?.disabled, null, { timeout: 60000 });
await page.fill("#email", "student@example.test"); await page.fill("#password", "correct-horse-1");
await page.getByRole("button", { name: /Se connecter/ }).click();
await page.waitForURL(/\/dashboard/, { timeout: 60000 });
await page.waitForSelector("main", { timeout: 60000 });
await page.waitForTimeout(6000); // react-query retries the failing requests
const body = await page.locator("body").innerText();
note(!/Une erreur est survenue|Something went wrong/.test(body), "the dashboard opens (no error screen) without the learning tables");
note(/Bonjour|Bon après-midi|Bonsoir|Exemple/.test(body), "the existing dashboard content is shown");
note((await page.locator("section[aria-labelledby=learn-card]").count()) === 0, "the learning card hides itself instead of breaking the page");
for (const route of ["/dashboard/courses", "/dashboard/progress", "/dashboard/games", "/dashboard/profile"]) {
  await page.goto(`${BASE}${route}`, { waitUntil: "load" });
  await page.waitForSelector("main", { timeout: 30000 });
  note(!/Une erreur est survenue/.test(await page.locator("body").innerText()), `${route} still works`);
}
await page.goto(`${BASE}/dashboard/learn`, { waitUntil: "load" });
await page.getByRole("button", { name: /Réessayer/ }).waitFor({ timeout: 60000 });
note(true, "/dashboard/learn explains the problem and offers Réessayer instead of crashing");
note(errors.length === 0, `no runtime errors ${errors.join(" | ")}`);
await browser.close();
console.log(failures.length ? `\n${failures.length} FAILED` : "\nall unmigrated-database checks passed");
process.exit(failures.length ? 1 : 0);
