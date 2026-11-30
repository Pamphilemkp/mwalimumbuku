// Measures page weight and timing on a PRODUCTION build under emulated Slow 4G and a 4x slower CPU
// (Chromium DevTools throttling on a shared cloud machine: relative numbers, not a phone benchmark).
// Run: node e2e/perf/run.mjs   (builds, starts `next start`, runs this file, cleans up)
import { createRequire } from "node:module";
import fs from "node:fs";
const require = createRequire(import.meta.url);
const { chromium, devices } = require("playwright");
import { mockSupabase, sessionCookie } from "../mobile/mock.mjs";

const BASE = process.env.E2E_BASE ?? "http://localhost:3200";
const RUNS = Number(process.env.RUNS ?? 3);
const SLOW_4G = { offline: false, downloadThroughput: (1.6 * 1024 * 1024 * 0.9) / 8, uploadThroughput: (750 * 1024 * 0.9) / 8, latency: 150 * 3.75 };
const ROUTES = [
  { name: "home", path: "/" },
  { name: "login", path: "/login" },
  { name: "signup", path: "/signup" },
  { name: "students page", path: "/students" },
  { name: "student dashboard (mock data)", path: "/e2e-harness/dashboard?screen=StudentHome", role: "student" },
  { name: "games menu (mock data)", path: "/e2e-harness/dashboard?screen=GamesPage", role: "student" },
  { name: "toolbox (mock data)", path: "/e2e-harness/dashboard?screen=ToolboxPage", role: "student" },
  { name: "teacher dashboard (mock data)", path: "/e2e-harness/dashboard?screen=TeacherHome", role: "teacher" },
];

const ACTIVE = process.env.ROUTES_ONLY === "public" ? ROUTES.filter((r) => !r.role) : ROUTES;
const median = (a) => [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)];
const browser = await chromium.launch();
const rows = [];
for (const route of ACTIVE) {
  const runs = [];
  for (let i = 0; i < RUNS; i += 1) {
    const ctx = await browser.newContext({ ...devices["Pixel 5"] });
    if (route.role) { await ctx.addCookies([sessionCookie(route.role)]); await mockSupabase(ctx, route.role); await ctx.addInitScript(() => localStorage.setItem("mwalimu-lang", "fr")); }
    const page = await ctx.newPage();
    const cdp = await ctx.newCDPSession(page);
    await cdp.send("Network.enable");
    await cdp.send("Network.emulateNetworkConditions", SLOW_4G);
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
    let js = 0, total = 0, count = 0, img = 0, font = 0, css = 0;
    const types = new Map();
    cdp.on("Network.responseReceived", (e) => types.set(e.requestId, e.type));
    cdp.on("Network.loadingFinished", (e) => {
      const type = types.get(e.requestId);
      const bytes = e.encodedDataLength ?? 0;
      total += bytes; count += 1;
      if (type === "Script") js += bytes; else if (type === "Image") img += bytes; else if (type === "Font") font += bytes; else if (type === "Stylesheet") css += bytes;
    });
    await page.addInitScript(() => {
      window.__m = { lcp: 0, cls: 0, tbt: 0 };
      new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__m.lcp = e.startTime; }).observe({ type: "largest-contentful-paint", buffered: true });
      new PerformanceObserver((l) => { for (const e of l.getEntries()) if (!e.hadRecentInput) window.__m.cls += e.value; }).observe({ type: "layout-shift", buffered: true });
      new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__m.tbt += Math.max(0, e.duration - 50); }).observe({ type: "longtask", buffered: true });
    });
    const t0 = Date.now();
    await page.goto(BASE + route.path, { waitUntil: "load", timeout: 120000 });
    const loadMs = Date.now() - t0;
    await page.waitForTimeout(2500);
    const m = await page.evaluate(() => ({ ...window.__m, dcl: performance.timing.domContentLoadedEventEnd - performance.timing.navigationStart }));
    runs.push({ js, total, count, img, font, css, loadMs, lcp: m.lcp, cls: m.cls, tbt: m.tbt, dcl: m.dcl });
    await ctx.close();
  }
  const pick = (k) => median(runs.map((r) => r[k]));
  rows.push({ route: route.name, jsKB: pick("js") / 1024, totalKB: pick("total") / 1024, requests: pick("count"), imgKB: pick("img") / 1024, fontKB: pick("font") / 1024, cssKB: pick("css") / 1024, lcpMs: pick("lcp"), loadMs: pick("loadMs"), tbtMs: pick("tbt"), cls: pick("cls") });
}
await browser.close();
const f = (n, d = 0) => n.toFixed(d);
console.log(`Emulated Pixel 5, Slow 4G (1.6 Mbit/s, 562 ms RTT incl. multiplier), CPU x4, cold cache, median of ${RUNS} runs`);
console.log("route | JS KB | total KB | requests | images KB | fonts KB | LCP ms | load ms | TBT ms | CLS");
for (const r of rows) console.log(`${r.route} | ${f(r.jsKB)} | ${f(r.totalKB)} | ${f(r.requests)} | ${f(r.imgKB)} | ${f(r.fontKB)} | ${f(r.lcpMs)} | ${f(r.loadMs)} | ${f(r.tbtMs)} | ${f(r.cls, 3)}`);
fs.writeFileSync(process.env.PERF_OUT ?? "/tmp/perf.json", JSON.stringify(rows, null, 1));
