// The real games page with fake server calls: when the verified-game functions are missing,
// every game must still start and be playable in practice mode. Run: node e2e/run.mjs games/practice.spec.mjs
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { chromium, devices } = require("playwright");

const BASE = process.env.E2E_BASE ?? "http://localhost:3123";
let total = 0, failed = 0;
const check = (name, ok, detail = "") => { total += 1; if (!ok) failed += 1; console.log(`${ok ? "PASS" : "FAIL"}  ${name}${ok || !detail ? "" : ` — ${detail}`}`); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const GAMES = ["memory", "words", "math", "alphabet", "colors", "typing"];

const browser = await chromium.launch();

async function open(mode, options) {
  const ctx = await browser.newContext(options);
  await ctx.addInitScript(() => localStorage.setItem("mwalimu-lang", "fr"));
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e).slice(0, 150)));
  await page.goto(`${BASE}/e2e-harness/gamespage?mode=${mode}`, { waitUntil: "networkidle" });
  return { ctx, page, errors };
}

// 1. Every game starts in practice mode, on a phone, and the practice notice is shown.
{
  const { ctx, page, errors } = await open("down", { ...devices["Pixel 5"] });
  for (let i = 0; i < GAMES.length; i += 1) {
    await page.locator("div.grid > button").nth(i).tap();
    await page.getByRole("button", { name: /^(Commencer|Jouer|Démarrer|Lancer)/i }).first().tap().catch(async () => { await page.locator("button.h-12.gap-2").first().tap(); });
    const note = await page.getByRole("note").first().waitFor({ timeout: 8000 }).then(() => true).catch(() => false);
    // Every game shows the countdown timer once a round is running.
    const playing = (await page.locator('[aria-live="polite"] span.font-mono').count()) > 0;
    check(`${GAMES[i]}: starts in practice mode when the server functions are missing`, note && playing);
    await page.getByRole("button", { name: /Retour|Back|←/ }).first().tap();
    await sleep(300);
  }
  check("no runtime errors while starting all six games", errors.length === 0, errors.join(" | "));
  await ctx.close();
}

// 2. A full math round is playable and ends with a practice score and no XP claim.
{
  const { ctx, page, errors } = await open("down", { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  await page.locator("div.grid > button").nth(2).tap();
  await page.locator("button.h-12.gap-2").first().tap();
  await page.locator("#math-answer").waitFor({ timeout: 8000 });
  for (let step = 0; step < 5; step += 1) {
    await page.waitForFunction((n) => /\d/.test(document.body.innerText), step);
    const expr = await page.evaluate(() => {
      const spans = [...document.querySelectorAll("span.text-2xl")].map((e) => e.textContent.trim());
      return spans.slice(0, 3);
    });
    const [a, op, b] = [Number(expr[0]), expr[1], Number(expr[2])];
    const value = op === "+" ? a + b : op === "-" ? a - b : op === "×" ? a * b : a / b;
    await page.fill("#math-answer", String(value));
    await sleep(350);
    await page.keyboard.press("Enter");
    await sleep(1300);
  }
  const finished = await page.getByText(/Mode entraînement : ce score/).waitFor({ timeout: 10000 }).then(() => true).catch(() => false);
  const score = Number((await page.locator("p.text-5xl").innerText().catch(() => "-1")).trim());
  check("math: a full practice round finishes with the practice notice", finished);
  check("math: perfect play scores 70 in practice mode (same rule as the server)", score === 70, `score=${score}`);
  check("math: practice mode claims no XP, level or streak", (await page.getByText(/Score vérifié/).count()) === 0);
  await page.getByRole("button", { name: /Rejouer|Play again/i }).tap();
  check("math: play again starts another practice round", await page.locator("#math-answer").waitFor({ timeout: 8000 }).then(() => true).catch(() => false));
  check("no runtime errors during a full round", errors.length === 0, errors.join(" | "));
  await ctx.close();
}

// 3. A signed-out caller is not given practice mode: it must sign in.
{
  const { ctx, page } = await open("denied", { viewport: { width: 390, height: 844 } });
  await page.locator("div.grid > button").nth(2).click();
  await page.locator("button.h-12.gap-2").first().click();
  const alert = await page.getByRole("alert").first().innerText().catch(() => "");
  check("signed-out caller sees the sign-in message and no game starts", /Connectez-vous/.test(alert) && (await page.locator("#math-answer").count()) === 0, alert);
  await ctx.close();
}

// 4. A server call that throws (blocked request, lost connection) must not crash the page.
{
  const { ctx, page, errors } = await open("throws", { viewport: { width: 390, height: 844 } });
  await page.locator("div.grid > button").nth(2).click();
  await page.locator("button.h-12.gap-2").first().click();
  const started = await page.locator("#math-answer").waitFor({ timeout: 8000 }).then(() => true).catch(() => false);
  check("a thrown server call falls back to practice mode instead of crashing", started && errors.length === 0, errors.join(" | "));
  await ctx.close();
}

await browser.close();
console.log(`\n${total - failed}/${total} checks passed`);
process.exit(failed ? 1 : 0);
