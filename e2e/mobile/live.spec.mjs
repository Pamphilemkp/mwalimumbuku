// Connection check against the REAL Supabase project named in NEXT_PUBLIC_SUPABASE_URL.
// Read-only: it opens the pages and submits a sign-in with credentials that cannot exist, which
// proves the browser reaches the auth service and shows its answer. No account is created.
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const BASE = process.env.E2E_BASE ?? "http://localhost:3123";
const failures = [];
const note = (ok, m) => { console.log(ok ? "PASS " : "FAIL ", m); if (!ok) failures.push(m); };
for (const p of ["/login", "/dashboard"]) await fetch(BASE + p, { redirect: "manual", signal: AbortSignal.timeout(180000) }).catch(() => {});
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
const page = await ctx.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(String(e).slice(0, 160)));
const authCalls = [];
page.on("response", (r) => { if (r.url().includes("/auth/v1/")) authCalls.push(`${r.status()} ${new URL(r.url()).pathname}`); });

await page.goto(`${BASE}/login`, { waitUntil: "load", timeout: 120000 });
note((await page.getByText(/non configuré|not configured/).count()) === 0, "no 'authentication not configured' banner");
await page.getByRole("button", { name: /Se connecter/ }).waitFor();
await page.waitForFunction(() => !document.querySelector("button[type=submit]")?.disabled, null, { timeout: 60000 });
await page.fill("#email", "nobody-" + Date.now() + "@example.invalid");
await page.fill("#password", "wrong-password-123");
await page.getByRole("button", { name: /Se connecter/ }).click();
await page.waitForTimeout(6000);
const toast = [await page.locator("body").innerText()];
await page.screenshot({ path: "/tmp/live-login.png" });
note(authCalls.some((c) => c.startsWith("400") && c.includes("/token")), `browser reached Supabase Auth and got its answer (${authCalls.join(", ")})`);
note(/mot de passe incorrect|incorrect email/i.test(toast.join(" ")), "the error from Supabase is shown to the person");
note(new URL(page.url()).pathname === "/login", "stays on the sign-in page after a failed sign-in");

await page.goto(`${BASE}/dashboard`, { waitUntil: "load" });
await page.waitForTimeout(2500);
note(new URL(page.url()).pathname === "/login", "signed-out /dashboard goes to sign-in");
for (const p of ["/signup", "/forgot-password", "/"]) {
  const res = await page.goto(BASE + p, { waitUntil: "load" });
  note(res.status() === 200, `${p} opens (${res.status()})`);
}
note(errors.length === 0, `no runtime errors ${errors.join(" | ")}`);
await browser.close();
console.log(failures.length ? `\n${failures.length} FAILED` : "\nall live checks passed");
process.exit(failures.length ? 1 : 0);
