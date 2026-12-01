// E-mail link landings on the REAL pages (fake Supabase): an expired link that Supabase sends to
// the Site URL must end on the sign-in page with a clear message, and a `?code=` that lands on the
// home page must be forwarded to the right auth route instead of being ignored.
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const BASE = process.env.E2E_BASE ?? "http://localhost:3123";
const failures = [];
const note = (ok, m) => { console.log(ok ? "PASS " : "FAIL ", m); if (!ok) failures.push(m); };
for (const p of ["/", "/login"]) await fetch(`${BASE}${p}`, { signal: AbortSignal.timeout(180000) }).catch(() => {});
const browser = await chromium.launch();

async function open(url, { intent, lang } = {}) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  await ctx.addInitScript(([i, l]) => {
    if (i) localStorage.setItem("mwalimu-auth-intent", JSON.stringify({ type: i, at: Date.now() }));
    if (l) localStorage.setItem("mwalimu-lang", l);
  }, [intent, lang]);
  const page = await ctx.newPage();
  const docs = [];
  page.on("request", (r) => { if (r.resourceType() === "document") docs.push(new URL(r.url()).pathname + new URL(r.url()).search); });
  await page.goto(BASE + url, { waitUntil: "load", timeout: 120000 });
  await page.waitForTimeout(4000);
  return { ctx, page, docs };
}

{
  const { ctx, page } = await open("/?error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid+or+has+expired#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid+or+has+expired&sb=");
  note(new URL(page.url()).pathname === "/login", `expired link ends on /login (at ${page.url()})`);
  note((await page.getByText(/invalide ou a expiré/).count()) === 1, "French expired-link message is shown");
  await ctx.close();
}
{
  const { ctx, page } = await open("/#error=access_denied&error_code=otp_expired", { lang: "en" });
  note((await page.getByText(/invalid or has expired/).count()) === 1, "English expired-link message is shown");
  await ctx.close();
}
{
  const { ctx, docs, page } = await open("/?code=abcdefgh12345678", { intent: "recovery" });
  note(docs.some((d) => d.startsWith("/auth/callback?code=")), `recovery code on the home page goes to /auth/callback (${docs.join(" > ")})`);
  note(new URL(page.url()).pathname.startsWith("/reset-password"), `...and ends on the reset page (${new URL(page.url()).pathname})`);
  await ctx.close();
}
{
  const { ctx, docs } = await open("/?code=abcdefgh12345678", { intent: "signup" });
  note(docs.some((d) => d.startsWith("/auth/confirmed?code=")), `signup code on the home page goes to /auth/confirmed (${docs.join(" > ")})`);
  await ctx.close();
}
{
  const { ctx, docs } = await open("/about");
  note(docs.length === 1, "a normal page is not redirected");
  await ctx.close();
}
await browser.close();
console.log(failures.length ? `\n${failures.length} FAILED` : "\nall link checks passed");
process.exit(failures.length ? 1 : 0);
