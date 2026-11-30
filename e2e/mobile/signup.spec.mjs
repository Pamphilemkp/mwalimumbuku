// The full-information registration form. The server cannot reach Supabase in this test, so the
// result is an error message; what is checked is the form itself and that nothing the user typed is lost.
// Run: node e2e/run.mjs mobile/signup.spec.mjs
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { chromium, devices } = require("playwright");
const BASE = process.env.E2E_BASE ?? "http://localhost:3123";
let total = 0, failed = 0;
const check = (n, ok, d = "") => { total += 1; if (!ok) failed += 1; console.log(`${ok ? "PASS" : "FAIL"}  ${n}${ok || !d ? "" : ` — ${d}`}`); };
const browser = await chromium.launch();

for (const [path, role, title] of [["/signup", "student", "all fields"], ["/signup/student", "student", "student page"], ["/signup/parent", "parent", "parent page"]]) {
  const ctx = await browser.newContext({ ...devices["Pixel 5"] });
  await ctx.addInitScript(() => localStorage.setItem("mwalimu-lang", "fr"));
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e).slice(0, 150)));
  await page.goto(BASE + path, { waitUntil: "networkidle" });
  const fields = await page.locator("form input:not([type=hidden]), form textarea, form button[role=combobox]").count();
  check(`${path}: asks for the full set of information (${fields} fields)`, fields >= (role === "student" ? 18 : 12), `fields=${fields}`);
  check(`${path}: has sections for identity, contact and ${role === "student" ? "school and guardian" : "parent details"}`, (await page.getByText(role === "student" ? "Scolarité" : "Informations parent").count()) > 0 && (await page.getByText("Coordonnées").count()) > 0);
  check(`${path}: every field has a label`, (await page.evaluate(() => [...document.querySelectorAll("form input:not([type=hidden]), form textarea")].filter((el) => !(el.id && document.querySelector(`label[for="${el.id}"]`))).length)) === 0);
  if (path === "/signup/parent") check("/signup/parent: the parent type is preselected", (await page.locator("form").innerText()).includes("Parent"));

  // Empty submit is stopped by the form's own checks.
  await page.locator("button[type=submit]").click();
  await page.waitForTimeout(400);
  check(`${path}: an empty form is not submitted`, page.url().includes("signup"));

  if (path === "/signup/student") {
    await page.fill("#email", "ada@example.test");
    await page.fill("#password", "motdepasse-solide-1");
    const text = page.locator("form input[type=text], form input:not([type])");
    const n = await text.count();
    for (let i = 0; i < n; i += 1) { const el = text.nth(i); if (await el.isVisible() && !(await el.inputValue())) await el.fill(i === 0 ? "Ada Lovelace" : i === 1 ? "+243810000000" : "Kinshasa").catch(() => {}); }
    await page.locator("button[type=submit]").click();
    await page.waitForTimeout(2500);
    check("/signup/student: the typed email and password are still there after a failed attempt", (await page.inputValue("#email")) === "ada@example.test" && (await page.inputValue("#password")).length > 0);
    check("/signup/student: no crash when the server cannot be reached", errors.length === 0, errors.join(" | "));
  }
  await ctx.close();
}
await browser.close();
console.log(`\n${total - failed}/${total} checks passed`);
process.exit(failed ? 1 : 0);
