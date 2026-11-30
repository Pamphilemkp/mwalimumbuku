// End-to-end sign-in flow through the REAL pages and a fake Supabase (fake-supabase.mjs):
// home, sign in, dashboard, home again while signed in, /login while signed in, reload, sign out.
// It fails on redirect loops, repeated loaders and navigations that never settle.
//   node e2e/mobile/fake-supabase.mjs &
//   NEXT_PUBLIC_SUPABASE_URL=http://localhost:3999 node e2e/run.mjs mobile/flow.spec.mjs
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { chromium } = require("playwright");

const BASE = process.env.E2E_BASE ?? "http://localhost:3123";
const failures = [];
const note = (ok, message) => { console.log(ok ? "PASS " : "FAIL ", message); if (!ok) failures.push(message); };

for (const p of ["/", "/login", "/dashboard"]) await fetch(`${BASE}${p}`, { redirect: "manual", signal: AbortSignal.timeout(180000) }).catch(() => {});

const browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
const page = await context.newPage();
const navs = [];
page.on("framenavigated", (f) => { if (f === page.mainFrame()) navs.push(new URL(f.url()).pathname); });
// Router bookkeeping (history.replaceState) also fires "framenavigated"; real page loads and
// redirects are document requests, so those are what is counted as navigation.
const docs = [];
page.on("request", (r) => { if (r.resourceType() === "document") docs.push(new URL(r.url()).pathname); });
const errors = [];
page.on("pageerror", (e) => errors.push(String(e).slice(0, 160)));
await page.addInitScript(() => {
  window.__loaders = 0;
  // The splash is one overlay; every time it is (re)added to the page counts as one appearance.
  const isSplash = (el) => el.matches?.("div.fixed.inset-0[aria-busy=true]");
  const count = (n) => { if (n.nodeType === 1 && (isSplash(n) || n.querySelector?.("div.fixed.inset-0[aria-busy=true]"))) window.__loaders += 1; };
  new MutationObserver((rs) => rs.forEach((r) => r.addedNodes.forEach(count))).observe(document, { childList: true, subtree: true });
});

async function settle(ms = 4000) { const before = docs.length; await page.waitForTimeout(ms); return docs.length - before; }
const loaders = () => page.evaluate(() => window.__loaders).catch(() => -1);

// 1. anonymous home
await page.goto(`${BASE}/`, { waitUntil: "load", timeout: 120000 });
let extra = await settle(3000);
note(extra === 0 && (await page.locator("h1").count()) > 0, `home (signed out) stays put and shows content (extra navigations: ${extra})`);

// 2. sign in
await page.goto(`${BASE}/login`, { waitUntil: "load", timeout: 120000 });
await page.fill("#email", "student@example.test");
await page.fill("#password", "correct-horse-1");
navs.length = 0;
await page.getByRole("button", { name: /Se connecter/ }).click();
await page.waitForURL(/\/dashboard/, { timeout: 60000 }).catch(() => {});
extra = await settle(5000);
note(page.url().includes("/dashboard"), `sign-in lands on the dashboard (at ${new URL(page.url()).pathname})`);
note(navs.length <= 4, `sign-in takes few navigations (${navs.join(" > ")})`);
note((await page.locator("main").count()) > 0 && (await page.getByText("Chargement").count()) === 0, "dashboard content is shown, no loader left on screen");

// 3. home while signed in
navs.length = 0;
await page.goto(`${BASE}/`, { waitUntil: "load" });
extra = await settle(4000);
note(extra === 0 && new URL(page.url()).pathname === "/" && (await page.locator("h1").count()) > 0, `home while signed in is stable (extra navigations: ${extra})`);

// 4. /login while signed in goes to the dashboard once
navs.length = 0;
await page.goto(`${BASE}/login`, { waitUntil: "load" }).catch(() => {});
await settle(5000);
note(new URL(page.url()).pathname.startsWith("/dashboard") && navs.length <= 3, `/login while signed in redirects once (${navs.join(" > ")})`);

// 5. reload the dashboard: loader appears at most once
await page.goto(`${BASE}/dashboard`, { waitUntil: "load" });
await page.waitForSelector("main", { timeout: 30000 }).catch(() => {});
await page.waitForTimeout(3000);
const l = await loaders();
note(l >= 0 && l <= 2, `dashboard reload shows the splash at most twice (server + app hand-over), got ${l}`);
note(new URL(page.url()).pathname === "/dashboard", "dashboard reload stays on the dashboard");

// 6. return to the tab does not reload or blink
const before = await loaders();
await page.evaluate(() => { document.dispatchEvent(new Event("visibilitychange")); window.dispatchEvent(new Event("focus")); });
await page.waitForTimeout(2000);
note((await loaders()) === before, "returning to the tab does not show the loader again");

note(errors.length === 0, `no runtime errors ${errors.join(" | ")}`);
await browser.close();
console.log(failures.length ? `\n${failures.length} FAILED` : "\nall flow checks passed");
process.exit(failures.length ? 1 : 0);
