// A deployment WITHOUT the Supabase variables (a Vercel Preview where they were only set for
// Production) must still open every public page: no "Something went wrong" screen, and the auth
// pages must say what is missing. Run with the variables empty:
//   NEXT_PUBLIC_SUPABASE_URL= NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY= VITE_SUPABASE_URL= VITE_SUPABASE_PUBLISHABLE_KEY= node e2e/run.mjs mobile/noenv.spec.mjs
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const BASE = process.env.E2E_BASE ?? "http://localhost:3123";
const failures = [];
const note = (ok, m) => { console.log(ok ? "PASS " : "FAIL ", m); if (!ok) failures.push(m); };
const browser = await chromium.launch();
for (const path of ["/", "/login", "/signup", "/signup/parent", "/forgot-password", "/dashboard", "/about"]) {
  const page = await (await browser.newContext({ viewport: { width: 390, height: 844 } })).newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e).slice(0, 120)));
  const res = await page.goto(BASE + path, { waitUntil: "load", timeout: 120000 });
  await page.waitForTimeout(2500);
  const text = await page.locator("body").innerText();
  const authPage = ["/login", "/signup", "/signup/parent", "/forgot-password", "/dashboard"].includes(path);
  note(res.status() === 200 && !/Something went wrong|Une erreur est survenue/.test(text), `${path} opens without the error screen (HTTP ${res.status()})`);
  if (authPage) note(/NEXT_PUBLIC_SUPABASE_URL/.test(text) && /not configured|non configuré/.test(text), `${path} names the missing variables`);
  note(errors.length === 0, `${path} has no browser errors ${errors.join(" | ")}`);
  await page.context().close();
}
await browser.close();
console.log(failures.length ? `\n${failures.length} FAILED` : "\nall no-env checks passed");
process.exit(failures.length ? 1 : 0);
