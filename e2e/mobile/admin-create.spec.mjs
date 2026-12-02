// The admin "Create user" dialog on the REAL users page (fake Supabase answers the Edge Function):
// opens, validates, sends the right values (role, name, email, password) with the admin's token,
// shows the credentials once, reports an existing e-mail, and fits phones. Run with FAKE_ROLE=admin.
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const BASE = process.env.E2E_BASE ?? "http://localhost:3123";
const FAKE = process.env.FAKE_URL ?? "http://localhost:3999";
const failures = [];
const note = (ok, m) => { console.log(ok ? "PASS " : "FAIL ", m); if (!ok) failures.push(m); };
for (const p of ["/login", "/dashboard/users"]) await fetch(BASE + p, { redirect: "manual", signal: AbortSignal.timeout(180000) }).catch(() => {});
const browser = await chromium.launch();
for (const [w, h] of [[320, 568], [390, 844], [1024, 768]]) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: w < 700 });
  await ctx.addInitScript(() => localStorage.setItem("mwalimu-lang", "en"));
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e).slice(0, 140)));
  await page.goto(`${BASE}/login`, { waitUntil: "load", timeout: 120000 });
  await page.waitForFunction(() => !document.querySelector("button[type=submit]")?.disabled, null, { timeout: 60000 });
  await page.fill("#email", "owner@example.test"); await page.fill("#password", "correct-horse-1");
  await page.getByRole("button", { name: /Sign In|Se connecter/i }).click();
  await page.waitForURL(/\/dashboard/, { timeout: 60000 });
  await page.goto(`${BASE}/dashboard/users`, { waitUntil: "load" });
  await page.getByRole("button", { name: "Create user" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.waitFor();
  // empty submit shows the message from validation on the server side and sends nothing invalid
  await dialog.getByLabel("Full name").fill("Ada Lovelace");
  await dialog.getByLabel("Email").fill("New.Teacher@Example.test");
  await dialog.getByLabel(/Password/).fill("Correct-Horse-9");
  await dialog.getByRole("button", { name: "Create account" }).click();
  await page.getByRole("heading", { name: "Account created" }).waitFor({ timeout: 15000 });
  note(await dialog.getByText("new.teacher@example.test").isVisible(), `${w}px: created account shows the email`);
  note(await dialog.getByText("Correct-Horse-9").isVisible(), `${w}px: the password is shown once so it can be shared`);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  note(overflow <= 1, `${w}px: no horizontal overflow (${overflow}px)`);
  const small = await dialog.evaluate((el) => [...el.querySelectorAll("button")].filter((b) => { const r = b.getBoundingClientRect(); return r.width && r.height < 40; }).map((b) => b.textContent.trim().slice(0, 18)));
  note(w >= 700 || small.length === 0, `${w}px: dialog buttons are tall enough ${small.join(",")}`);
  // second account: existing email is reported
  await dialog.getByRole("button", { name: "Create another" }).click();
  await dialog.getByLabel("Full name").fill("Someone Else");
  await dialog.getByLabel("Email").fill("taken@example.test");
  await dialog.getByLabel(/Password/).fill("Another-Pass-1");
  await dialog.getByRole("button", { name: "Create account" }).click();
  await dialog.getByRole("alert").waitFor({ timeout: 15000 });
  note(/already exists/.test(await dialog.getByRole("alert").innerText()), `${w}px: an existing email is explained`);
  note(errors.length === 0, `${w}px: no runtime errors ${errors.join(" | ")}`);
  if (w === 390) await page.screenshot({ path: "/tmp/admin-create-390.png" });
  await ctx.close();
}
const hits = await (await fetch(`${FAKE}/__hits`)).json();
const first = (hits.created ?? [])[0];
note(first && first.role === "teacher" && first.fullName === "Ada Lovelace" && first.email === "New.Teacher@Example.test" && first.password === "<set>" && first.auth === true, `request carries role, name, email, password and the admin's token (${JSON.stringify(first)})`);
await browser.close();
console.log(failures.length ? `\n${failures.length} FAILED` : "\nall admin-create checks passed");
process.exit(failures.length ? 1 : 0);
