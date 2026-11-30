// Full route audit through the REAL app and the fake Supabase: for the role given in AUDIT_ROLE
// (the fake server must run with the same FAKE_ROLE), sign in through the login form and open
// every page. A page fails when it answers an error, ends on an error screen, leaves the splash
// on screen, redirects more than twice, or throws in the browser.
import { createRequire } from "node:module";
import { readdirSync, statSync } from "node:fs";
import path from "node:path";
const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const BASE = process.env.E2E_BASE ?? "http://localhost:3123";
const role = process.env.AUDIT_ROLE ?? "student";
const root = path.resolve("app/(app)/dashboard");

function routes(dir, prefix = "/dashboard") {
  const out = [];
  for (const name of readdirSync(dir)) {
    const full = path.join(dir, name);
    if (!statSync(full).isDirectory()) continue;
    const seg = name.startsWith("[") ? "c1" : name;
    if (readdirSync(full).includes("page.tsx")) out.push(`${prefix}/${seg}`);
    out.push(...routes(full, `${prefix}/${seg}`));
  }
  return out;
}
const pages = ["/dashboard", ...routes(root)];

const browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
const page = await context.newPage();
await page.goto(`${BASE}/login`, { waitUntil: "load", timeout: 180000 });
await page.fill("#email", `${role}@example.test`);
await page.fill("#password", "correct-horse-1");
await page.getByRole("button", { name: /Se connecter/ }).click();
await page.waitForURL(/\/dashboard/, { timeout: 60000 });

const failures = [];
for (const route of [...new Set(pages)]) {
  const docs = [];
  const errors = [];
  const onReq = (r) => { if (r.resourceType() === "document") docs.push(new URL(r.url()).pathname); };
  const onErr = (e) => errors.push(String(e).slice(0, 140));
  page.on("request", onReq); page.on("pageerror", onErr);
  let status = 0;
  const res = await page.goto(`${BASE}${route}`, { waitUntil: "load", timeout: 120000 }).catch((e) => { errors.push("goto " + String(e).slice(0, 80)); return null; });
  status = res?.status() ?? 0;
  await page.waitForTimeout(3500);
  const finalPath = new URL(page.url()).pathname;
  const splash = await page.locator("div.fixed.inset-0[aria-busy=true]").count();
  const errorScreen = await page.getByText(/Une erreur est survenue/).count();
  const notFound = await page.getByText(/Page introuvable/).count();
  const hasMain = await page.locator("main").count();
  const problems = [];
  if (status >= 400) problems.push(`HTTP ${status}`);
  if (docs.length > 3) problems.push(`${docs.length} document loads (${docs.join(" > ")})`);
  if (splash) problems.push("splash still on screen after 3.5 s");
  if (errorScreen) problems.push("error screen");
  if (notFound) problems.push("404 screen");
  if (!hasMain && finalPath.startsWith("/dashboard")) problems.push("no <main> content");
  if (errors.length) problems.push("browser errors: " + [...new Set(errors)].join(" | "));
  page.off("request", onReq); page.off("pageerror", onErr);
  console.log(problems.length ? "FAIL " : "ok   ", route, finalPath !== route ? `-> ${finalPath}` : "", problems.join("; "));
  if (problems.length) failures.push(route);
}
await browser.close();
console.log(`\n${role}: ${new Set(pages).size - failures.length}/${new Set(pages).size} pages clean`);
process.exit(failures.length ? 1 : 0);
