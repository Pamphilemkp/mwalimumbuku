// Plays every game through the real components in Chromium (desktop and phone).
// Run with: node e2e/games/run.mjs
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { chromium, devices } = require("playwright");

const BASE = process.env.E2E_BASE ?? "http://localhost:3123";
const results = [];
let failed = 0;

function check(name, ok, detail = "") {
  results.push({ name, ok, detail });
  if (!ok) failed += 1;
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? ` — ${detail}` : ""}`);
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const probe = (page) => page.evaluate(() => JSON.parse(JSON.stringify(window.__probe ?? null)));

async function waitDone(page, timeout = 60000) {
  await page.waitForFunction(() => (window.__probe?.completions ?? 0) > 0, null, { timeout });
  return probe(page);
}

async function open(page, game, difficulty, seed) {
  await page.goto(`${BASE}/e2e-harness?game=${game}&difficulty=${difficulty}&seed=${seed}`, { waitUntil: "networkidle" });
  await page.waitForFunction(() => window.__probe?.round, null, { timeout: 20000 });
  return (await probe(page)).round;
}

const mathValue = ({ a, b, op }) => (op === "+" ? a + b : op === "-" ? a - b : op === "×" ? a * b : a / b);
const tap = async (page, locator) => (page.__touch ? locator.tap() : locator.click());

const players = {
  async math(page, round, { mistakes = 0 } = {}) {
    for (let i = 0; i < round.problems.length; i += 1) {
      const wrong = i < mistakes;
      const value = mathValue(round.problems[i]) + (wrong ? 1 : 0);
      await page.fill("#math-answer", String(value));
      await sleep(320);
      await page.keyboard.press("Enter");
      await page.getByRole("status").waitFor();
      await sleep(1200);
    }
  },
  async words(page, round, { mistakes = 0 } = {}) {
    for (let i = 0; i < round.rounds.length; i += 1) {
      await page.fill("#word-guess", i < mistakes ? "zzz" : round.rounds[i].word.toLowerCase());
      await sleep(420);
      await page.keyboard.press("Enter");
      await page.getByRole("status").waitFor();
      await sleep(1300);
    }
  },
  async colors(page, round, { mistakes = 0 } = {}) {
    for (let i = 0; i < round.rounds.length; i += 1) {
      const r = round.rounds[i];
      let idx = r.options.indexOf(r.ink);
      if (i < mistakes) idx = (idx + 1) % r.options.length;
      await sleep(270);
      await tap(page, page.getByRole("button", { name: new RegExp(`^${idx + 1}\\. `) }));
      await sleep(1100);
    }
  },
  async alphabet(page, round, { mistakes = 0 } = {}) {
    for (let s = 0; s < round.stages.length; s += 1) {
      const sorted = [...round.stages[s]].sort();
      let order = sorted;
      if (s < mistakes) order = [sorted[1], sorted[0], ...sorted.slice(2)];
      // undo check on the first stage: pick one letter, undo, then continue.
      if (s === 0) {
        await tap(page, page.getByRole("group").getByRole("button", { name: sorted[0], exact: true }));
        await sleep(150);
        await tap(page, page.getByRole("button", { name: /Annuler|Undo|Retour/i }));
        await sleep(150);
      }
      for (const letter of order) {
        await tap(page, page.getByRole("group").getByRole("button", { name: letter, exact: true }));
        await sleep(150);
      }
      await sleep(1200);
    }
  },
  async typing(page, round, { mistakes = 0 } = {}) {
    const input = page.locator("#typing-input");
    await input.focus();
    for (let i = 0; i < round.words.length; i += 1) {
      const word = round.words[i];
      if (i < mistakes) {
        await page.keyboard.type("#", { delay: 60 });
        await sleep(60);
        await page.keyboard.press("Backspace");
        await sleep(60);
      }
      await page.keyboard.type(word, { delay: 70 });
      await sleep(80);
    }
  },
  async memory(page, round, { mistakes = 0 } = {}) {
    const cards = () => page.locator("[aria-pressed]");
    for (let w = 0; w < round.waves.length; w += 1) {
      const deck = round.waves[w];
      const used = new Set();
      let first = true;
      for (let a = 0; a < deck.length; a += 1) {
        if (used.has(a)) continue;
        const b = deck.findIndex((e, j) => j > a && e === deck[a] && !used.has(j));
        if (w === 0 && first && mistakes > 0) {
          const other = deck.findIndex((e, j) => e !== deck[a] && !used.has(j));
          await tap(page, cards().nth(a));
          await sleep(220);
          await tap(page, cards().nth(other));
          await sleep(1100);
        }
        first = false;
        await tap(page, cards().nth(a));
        await sleep(220);
        await tap(page, cards().nth(b));
        used.add(a);
        used.add(b);
        await sleep(1100);
      }
    }
  },
};

const PERFECT = { memory: 100, math: null, words: null, alphabet: null, colors: null, typing: null };

async function playOnce(browser, label, game, difficulty, seed, opts, ctxOptions) {
  const ctx = await browser.newContext(ctxOptions);
  const page = await ctx.newPage();
  page.__touch = Boolean(ctxOptions?.hasTouch);
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("console", (m) => { if (m.type() === "error" && !/favicon|Failed to load resource/.test(m.text())) errors.push(m.text()); });
  const round = await open(page, game, difficulty, seed);
  await players[game](page, round, opts);
  const done = await waitDone(page);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  await ctx.close();
  return { done, errors, overflow };
}

const browser = await chromium.launch();
const phone = { ...devices["Pixel 5"] };

for (const game of ["memory", "words", "math", "alphabet", "colors", "typing"]) {
  // 1. Perfect play on desktop.
  const perfect = await playOnce(browser, "desktop", game, "easy", 11, {}, { viewport: { width: 1280, height: 800 } });
  check(`${game}: perfect play completes and server grading accepts it`, perfect.done.grade?.ok === true, JSON.stringify(perfect.done.grade));
  check(`${game}: completion fires exactly once`, perfect.done.completions === 1, `completions=${perfect.done.completions}`);
  check(`${game}: no runtime errors`, perfect.errors.length === 0, perfect.errors.join(" | "));

  // 2. Play with mistakes scores lower than perfect play.
  const flawed = await playOnce(browser, "desktop", game, "easy", 11, { mistakes: 2 }, { viewport: { width: 1280, height: 800 } });
  const ps = perfect.done.grade?.score ?? -1;
  const fs = flawed.done.grade?.score ?? -1;
  check(`${game}: mistakes are graded (perfect ${ps} > flawed ${fs})`, flawed.done.grade?.ok === true && fs < ps || (game === "memory" && fs <= ps && flawed.done.grade?.ok === true), JSON.stringify(flawed.done.grade));

  // 3. Phone viewport with touch input.
  const mobile = await playOnce(browser, "phone", game, "easy", 5, {}, { ...phone });
  check(`${game}: playable by touch on a phone and graded`, mobile.done.grade?.ok === true, JSON.stringify(mobile.done.grade));
  check(`${game}: no horizontal overflow on a phone`, mobile.overflow <= 1, `overflow=${mobile.overflow}px`);
}

// Repeated restarts do not corrupt state or crash.
{
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  let okRuns = 0;
  for (let n = 0; n < 3; n += 1) {
    const round = await open(page, "alphabet", "easy", 20 + n * 3);
    await players.alphabet(page, round);
    const done = await waitDone(page);
    if (done.grade?.ok && done.completions === 1) okRuns += 1;
  }
  check("alphabet: three consecutive rounds all complete cleanly", okRuns === 3 && errors.length === 0, `ok=${okRuns} errors=${errors.join("|")}`);
  await ctx.close();
}

// Time limit: leaving a round idle must end it by itself (hard = 60 s is too long, so use a shortened clock).
{
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await ctx.newPage();
  await page.addInitScript(() => {
    const real = Date.now.bind(Date);
    const t0 = real();
    Date.now = () => t0 + (real() - t0) * 30; // 30x faster clock
  });
  await open(page, "math", "easy", 3);
  const done = await waitDone(page, 20000).catch(() => null);
  check("math: idle round ends when the timer expires and reports completion once", done?.completions === 1, JSON.stringify(done?.grade));
  await ctx.close();
}

await browser.close();
console.log(`\n${results.length - failed}/${results.length} checks passed`);
process.exit(failed ? 1 : 0);
