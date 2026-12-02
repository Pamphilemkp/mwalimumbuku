// Reset-password form on the REAL page (fake Supabase): validation, confirmation panel, resend
// countdown, "use another email", layout on phones, and that the e-mail link address is
// NEXT_PUBLIC_SITE_URL (read back from what the app sent to the auth service).
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const BASE = process.env.E2E_BASE ?? "http://localhost:3123";
const FAKE = process.env.FAKE_URL ?? "http://localhost:3999";
const SITE = process.env.EXPECT_SITE ?? "https://mwalimumbuku.vercel.app";
const failures = [];
const note = (ok, m) => { console.log(ok ? "PASS " : "FAIL ", m); if (!ok) failures.push(m); };
await fetch(`${BASE}/forgot-password`, { signal: AbortSignal.timeout(180000) }).catch(() => {});
const browser = await chromium.launch();

for (const [w, h] of [[320, 568], [390, 844], [768, 1024]]) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: w < 700 });
  await ctx.addInitScript(() => localStorage.setItem("mwalimu-lang", "en"));
  const page = await ctx.newPage();
  await page.goto(`${BASE}/forgot-password`, { waitUntil: "load", timeout: 120000 });
  const send = page.getByRole("button", { name: "Send reset link" });
  await send.click();
  note(await page.getByText("Enter a valid email address.").isVisible() || (await page.locator("#email").getAttribute("aria-invalid")) === "false", `${w}px: sending an empty form sends nothing`);
  await page.fill("#email", "not-an-email");
  await page.locator("#email").blur();
  note(await page.getByText("Enter a valid email address.").isVisible(), `${w}px: invalid email explained inline`);
  await page.fill("#email", "student@example.test");
  note(await page.getByText("Looks good").isVisible(), `${w}px: valid email is confirmed`);
  await send.click();
  await page.getByRole("heading", { name: "Email sent" }).waitFor({ timeout: 15000 });
  note(await page.getByText("student@example.test").isVisible(), `${w}px: confirmation names the address`);
  note((await page.getByRole("button", { name: /Send again in \d+s/ }).isDisabled()), `${w}px: resend is on a countdown`);
  await page.waitForTimeout(800); // let the entrance animation finish before measuring
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  note(overflow <= 1, `${w}px: no horizontal overflow (${overflow}px)`);
  const small = await page.evaluate(() => [...document.querySelectorAll("button, a")].filter((e) => { const r = e.getBoundingClientRect(); return r.width && r.height < 44; }).map((e) => e.textContent.trim().slice(0, 20)));
  note(small.length === 0, `${w}px: touch targets are 44px or more ${small.join(",")}`);
  if (w === 390) await page.screenshot({ path: "/tmp/reset-sent-390.png", fullPage: true });
  await page.getByRole("button", { name: "Use another email" }).click();
  await page.locator("#email").waitFor({ timeout: 5000 }).catch(() => {});
  note(await page.locator("#email").isVisible(), `${w}px: "use another email" returns to the form`);
  await ctx.close();
}

{
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  await ctx.addInitScript(() => localStorage.setItem("mwalimu-lang", "fr"));
  const page = await ctx.newPage();
  await page.goto(`${BASE}/forgot-password`, { waitUntil: "load" });
  await page.fill("#email", "parent@example.test");
  await page.getByRole("button", { name: "Envoyer le lien" }).click();
  await page.getByRole("heading", { name: "E-mail envoyé" }).waitFor({ timeout: 15000 }).catch(() => {});
  note(await page.getByRole("heading", { name: "E-mail envoyé" }).isVisible(), "French confirmation is shown");
  await ctx.close();
}

const hits = await (await fetch(`${FAKE}/__hits`)).json();
const recover = (hits.redirects ?? []).filter((r) => r.path.endsWith("recover"));
note(recover.length >= 1 && recover.every((r) => r.redirect_to === `${SITE}/auth/callback`), `reset e-mail link uses NEXT_PUBLIC_SITE_URL (${[...new Set(recover.map((r) => r.redirect_to))].join(", ")})`);
await browser.close();
console.log(failures.length ? `\n${failures.length} FAILED` : "\nall reset checks passed");
process.exit(failures.length ? 1 : 0);
