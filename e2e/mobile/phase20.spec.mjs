// Phase 20 browser checks in Chromium device emulation (NOT physical devices): the new exercise
// panel, lesson video player, loaders, homework deadline states and the activity timeline, across
// phone, tablet and desktop sizes. Supabase is mocked by Playwright; nothing leaves the machine.
// Run: node e2e/run.mjs mobile/phase20.spec.mjs [--shots dir]
import { createRequire } from "node:module";
import fs from "node:fs";
import path from "node:path";
const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
import { MEASURE, VIEWPORTS } from "./measure.mjs";
import { mockSupabase, sessionCookie } from "./mock.mjs";

const BASE = process.env.E2E_BASE ?? "http://localhost:3123";
const args = process.argv.slice(2);
const shotsDir = args.includes("--shots") ? args[args.indexOf("--shots") + 1] : null;
if (shotsDir) fs.mkdirSync(shotsDir, { recursive: true });

const browser = await chromium.launch();
const failures = [];
let checks = 0;
const check = (ok, message) => { checks += 1; if (!ok) failures.push(message); };

async function newPage(vp, { lang = "fr", role = "student", reducedMotion } = {}) {
  const context = await browser.newContext({
    viewport: { width: vp.width, height: vp.height }, deviceScaleFactor: 1,
    hasTouch: vp.mobile, isMobile: vp.mobile && vp.width < 700, reducedMotion,
  });
  await context.addCookies([sessionCookie(role)]);
  await context.addInitScript((l) => { if (!localStorage.getItem("mwalimu-lang")) localStorage.setItem("mwalimu-lang", l); }, lang);
  await mockSupabase(context, role);
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e).slice(0, 140)));
  return { context, page, errors };
}

// 1. Layout of the new components at every size.
for (const vp of VIEWPORTS) {
  for (const view of ["components", "loaders"]) {
    const { context, page, errors } = await newPage(vp);
    await page.goto(`${BASE}/e2e-harness/phase20?view=${view}`, { waitUntil: "load" });
    await page.waitForTimeout(500);
    const m = await page.evaluate(MEASURE);
    const label = `${vp.name} ${view}`;
    check(m.overflowX <= 1, `${label}: horizontal overflow ${m.overflowX}px`);
    check(!m.offenderCount, `${label}: ${m.offenderCount} element(s) outside viewport: ${m.offenders.join("; ")}`);
    check(!errors.length, `${label}: runtime errors ${errors.join(" | ")}`);
    if (view === "components") {
      const small = await page.evaluate(() =>
        [...document.querySelectorAll("button, a, input, [role=radio]")]
          .filter((el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && (r.height < 44 || r.width < 44) && !el.closest("[aria-hidden=true]"); })
          .map((el) => `${el.tagName.toLowerCase()}:${(el.textContent || el.getAttribute("aria-label") || "").trim().slice(0, 20)}(${Math.round(el.getBoundingClientRect().width)}x${Math.round(el.getBoundingClientRect().height)})`));
      if (vp.mobile) check(small.length === 0, `${label}: touch targets under 44px: ${small.join(", ")}`);
      if (m.a11yCount) check(false, `${label}: accessibility ${m.a11y.join(" | ")}`);
    }
    if (shotsDir && ["phone-320", "tablet-768"].includes(vp.name)) await page.screenshot({ path: path.join(shotsDir, `${vp.name}-${view}.png`), fullPage: true });
    await context.close();
  }
}

// 2. Behaviour on a phone: video, exercises, language.
{
  const vp = VIEWPORTS.find((v) => v.name === "phone-390");
  const { context, page } = await newPage(vp);
  await page.goto(`${BASE}/e2e-harness/phase20?view=components`, { waitUntil: "load" });
  await page.waitForSelector("[data-testid=videos]");

  const players = page.locator("[data-testid=videos] figure");
  check((await players.count()) === 3, `expected 3 embeddable players (watch, youtu.be, Shorts), got ${await players.count()}`);
  check((await page.locator("[data-testid=videos] iframe").count()) === 0, "no iframe should load before the learner taps play");
  await page.locator("[data-testid=videos] figure button").first().click();
  const src = await page.locator("[data-testid=videos] iframe").first().getAttribute("src");
  check(/^https:\/\/www\.youtube-nocookie\.com\/embed\/dQw4w9WgXcQ\?/.test(src ?? "") && /start=30/.test(src ?? ""), `unexpected embed url ${src}`);
  const box = await page.locator("[data-testid=videos] figure > div").nth(2).boundingBox();
  check(box && box.height > box.width, "Shorts player should be portrait");
  const notes = page.locator("[data-testid=videos] [role=note]");
  check((await notes.count()) === 2, `expected 2 non-YouTube notes, got ${await notes.count()}`);
  const links = await page.locator("[data-testid=videos] [role=note] a").evaluateAll((els) => els.map((a) => ({ href: a.href, rel: a.rel })));
  check(links.length === 1 && links[0].href === "https://example.com/video.mp4" && /noopener/.test(links[0].rel), `fallback links wrong: ${JSON.stringify(links)}`);

  // Exercise: pick the right choice and send it once even if tapped twice.
  const first = page.locator("article").first();
  await first.getByRole("radio", { name: /42/ }).click();
  const validate = first.getByRole("button", { name: /Valider/ });
  await validate.dblclick();
  await page.waitForSelector("article >> text=Bonne réponse");
  const sent = await page.evaluate(() => window.__submitted);
  check(sent.length === 1 && sent[0].id === "x1" && sent[0].answer === "42", `exercise should be sent exactly once, got ${JSON.stringify(sent)}`);
  check(await first.getByText("+10 points").isVisible(), "points earned should be shown");
  // Exhausted exercise: no way to answer, history visible.
  const spent = page.locator("article").nth(3);
  check((await spent.getByRole("button", { name: /Valider/ }).count()) === 0, "exhausted exercise must not offer a submit button");
  check((await spent.getByRole("radio").count()) === 0, "exhausted exercise must not offer choices");
  check(await spent.getByText(/Nombre d’essais atteint/).isVisible(), "exhausted exercise should say the limit is reached");
  await spent.getByRole("button", { name: /Mes essais/ }).click();
  check((await spent.locator("li").count()) === 2, "attempt history should list the 2 stored attempts");
  // Wrong answer on the short question shows the retry button and attempts left.
  const short = page.locator("article").nth(2);
  await short.getByLabel("Votre réponse").fill("Lubumbashi");
  await short.getByRole("button", { name: /Valider/ }).click();
  await short.getByText("Pas tout à fait").waitFor();
  check(await short.getByText(/1 essai restant/).isVisible(), "one attempt should be left after a wrong answer");
  check(await short.getByRole("button", { name: /Réessayer/ }).isVisible(), "retry button expected");

  // Language switch and persistence.
  await page.getByTestId("lang").click();
  check(await page.getByRole("heading", { name: "Exercises" }).isVisible(), "headings should switch to English");
  await page.reload({ waitUntil: "load" });
  await page.waitForSelector("[data-testid=videos]");
  check(await page.getByRole("heading", { name: "Exercises" }).isVisible(), "language should persist after reload");
  check((await page.evaluate(() => localStorage.getItem("mwalimu-lang"))) === "en", "language should be stored");
  await context.close();
}

// 3. Reduced motion: loaders must not animate.
{
  const vp = VIEWPORTS.find((v) => v.name === "phone-390");
  const { context, page } = await newPage(vp, { reducedMotion: "reduce" });
  await page.goto(`${BASE}/e2e-harness/phase20?view=loaders`, { waitUntil: "load" });
  await page.waitForTimeout(300);
  const animated = await page.evaluate(() => [...document.querySelectorAll("[role=status] *")].filter((el) => getComputedStyle(el).animationName !== "none").length);
  check(animated === 0, `${animated} loader element(s) still animate with reduced motion`);
  check((await page.locator("[role=status]").count()) >= 2, "loaders should expose role=status");
  await context.close();
}

// 4. Homework deadline states and activity timeline in the real dashboard shell.
for (const vp of VIEWPORTS.filter((v) => ["phone-320", "phone-390", "tablet-768", "desktop-1280"].includes(v.name))) {
  const { context, page, errors } = await newPage(vp);
  await page.goto(`${BASE}/e2e-harness/dashboard?screen=StudentAssignmentsPage`, { waitUntil: "load" });
  await page.waitForSelector("text=devoir fermé", { timeout: 20000 });
  await page.getByText("devoir fermé").click();
  check((await page.locator("input[type=file]").count()) === 0, `${vp.name}: a closed assignment must not show an upload control`);
  check(await page.getByText(/n’accepte pas les remises en retard/).isVisible(), `${vp.name}: closed notice missing`);
  await page.getByText("devoir en retard autorisé").click();
  await page.waitForSelector("input[type=file]", { timeout: 5000 }).catch(() => {});
  check((await page.locator("input[type=file]").count()) === 1, `${vp.name}: a late-allowed assignment should show exactly one upload control`);
  check(await page.getByText(/sera marqué « en retard »|marqué « en retard »/).isVisible(), `${vp.name}: late notice missing`);
  const m1 = await page.evaluate(MEASURE);
  check(m1.overflowX <= 1 && !m1.offenderCount, `${vp.name} homework: overflow ${m1.overflowX}px / ${m1.offenders.join("; ")}`);

  await page.goto(`${BASE}/e2e-harness/dashboard?screen=ProgressPage`, { waitUntil: "load" });
  await page.waitForSelector("#activity-heading", { timeout: 20000 });
  check(await page.getByRole("group", { name: /Filtrer l’activité/ }).isVisible(), `${vp.name}: activity filters missing`);
  const before = await page.locator("#activity-heading ~ div ol li, section[aria-labelledby=activity-heading] li").count();
  check(before >= 3, `${vp.name}: expected timeline entries (exercises, badge, lesson, game), got ${before}`);
  await page.getByRole("button", { name: "Succès" }).click();
  const badges = await page.locator("section[aria-labelledby=activity-heading] li").count();
  check(badges === 1, `${vp.name}: badge filter should leave 1 entry, got ${badges}`);
  const filterH = await page.getByRole("button", { name: "Tout" }).evaluate((el) => el.getBoundingClientRect().height);
  check(filterH >= 44, `${vp.name}: filter chips under 44px (${filterH})`);
  const m2 = await page.evaluate(MEASURE);
  check(m2.overflowX <= 1 && !m2.offenderCount, `${vp.name} activity: overflow ${m2.overflowX}px / ${m2.offenders.join("; ")}`);
  check(!errors.length, `${vp.name}: runtime errors ${errors.join(" | ")}`);
  if (shotsDir && vp.name === "phone-390") await page.screenshot({ path: path.join(shotsDir, "phone-390-activity.png"), fullPage: true });
  await context.close();
}

// 5. No loading loop or blinking: the loader appears at most once while the page loads, and
//    auth events for the same signed-in user (token refresh, returning to the tab) never swap the
//    page for the loader again or remount the screen.
{
  const vp = VIEWPORTS.find((v) => v.name === "phone-390");
  const { context, page } = await newPage(vp);
  await page.addInitScript(() => {
    window.__loader = { shown: 0, mainRemoved: 0 };
    const isLoader = (n) => n.nodeType === 1 && (n.matches?.(".animate-spin") || n.querySelector?.(".animate-spin.rounded-full"));
    new MutationObserver((records) => {
      for (const r of records) {
        for (const n of r.addedNodes) if (isLoader(n) && n.closest?.("main") === null) window.__loader.shown += 1;
        for (const n of r.removedNodes) if (n.nodeType === 1 && (n.tagName === "MAIN" || n.querySelector?.("main"))) window.__loader.mainRemoved += 1;
      }
    }).observe(document, { childList: true, subtree: true });
  });
  await page.goto(`${BASE}/e2e-harness/dashboard?screen=StudentHome`, { waitUntil: "load" });
  await page.waitForSelector("main", { timeout: 20000 });
  await page.waitForTimeout(1500);
  const settled = await page.evaluate(() => ({ ...window.__loader }));
  for (let i = 0; i < 3; i += 1) {
    await page.evaluate(() => { document.dispatchEvent(new Event("visibilitychange")); window.dispatchEvent(new Event("focus")); window.dispatchEvent(new Event("online")); });
    await page.waitForTimeout(800);
  }
  const after = await page.evaluate(() => ({ ...window.__loader }));
  check(settled.shown <= 2, `loader should appear at most once or twice while loading, appeared ${settled.shown} times`);
  check(after.shown === settled.shown, `returning to the tab must not show the loader again (${settled.shown} -> ${after.shown})`);
  check(after.mainRemoved === settled.mainRemoved, `returning to the tab must not remount the page (${settled.mainRemoved} -> ${after.mainRemoved})`);
  check((await page.locator("main").count()) >= 1, "page content should still be on screen");
  await context.close();
}

await browser.close();
for (const f of failures) console.log("FAIL ", f);
console.log(`\n${checks - failures.length}/${checks} checks passed`);
process.exit(failures.length ? 1 : 0);
