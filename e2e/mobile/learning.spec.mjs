// The student's learning journey in a real browser on the REAL pages, against the fake Supabase that serves the real
// content (FAKE_ROLE=student). Chromium device emulation, not physical devices.
//   node --experimental-strip-types e2e/mobile/fake-supabase.mjs &
//   NEXT_PUBLIC_SUPABASE_URL=http://localhost:3999 node e2e/run.mjs mobile/learning.spec.mjs
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
import { MEASURE, VIEWPORTS } from "./measure.mjs";
import { allActivities } from "../../lib/learning/content/index.ts";

const BASE = process.env.E2E_BASE ?? "http://localhost:3123";
const FAKE = process.env.FAKE_URL ?? "http://localhost:3999";
const content = allActivities();
const failures = [];
const note = (ok, m) => { console.log(ok ? "PASS " : "FAIL ", m); if (!ok) failures.push(m); };
const state = async () => (await fetch(`${FAKE}/__learning`)).json();

const browser = await chromium.launch();
async function open(vp = { width: 390, height: 844, mobile: true }) {
  const ctx = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, hasTouch: vp.mobile, isMobile: vp.mobile && vp.width < 700 });
  await ctx.addInitScript(() => localStorage.setItem("mwalimu-lang", "fr"));
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e).slice(0, 160)));
  return { ctx, page, errors };
}
async function login(page) {
  await page.goto(`${BASE}/login`, { waitUntil: "load", timeout: 180000 });
  await page.waitForFunction(() => !document.querySelector("button[type=submit]")?.disabled, null, { timeout: 60000 });
  await page.fill("#email", "student@example.test"); await page.fill("#password", "correct-horse-1");
  await page.getByRole("button", { name: /Se connecter/ }).click();
  await page.waitForURL(/\/dashboard/, { timeout: 60000 });
}
const text = (page) => page.locator("main").innerText();

/** Answers the question on screen correctly, using the real answer key of the content. Returns the kind. */
async function answerCorrectly(page) {
  const prompt = (await page.locator("h2[id^=q-]").innerText()).trim();
  const media = (await page.locator("[role=img]").first().innerText().catch(() => "")).trim();
  const passage = await page.locator("article").first().innerText().catch(() => "");
  const candidates = content.filter((a) => a.prompt === prompt && (!media || a.media === media || (a.media ?? "").startsWith(media)));
  const item0 = candidates.find((a) => !a.payload.passage || passage.includes(a.payload.passage.slice(0, 30))) ?? candidates[0];
  if (!candidates.length) throw new Error(`no content item for "${prompt}" ${media}`);
  // Ordering exercises share one prompt: identify the exercise by the pieces on screen.
  const pieces = (await page.getByRole("group", { name: /Morceaux à placer/ }).getByRole("button").allInnerTexts()).map((t) => t.trim()).sort();
  const byPieces = pieces.length ? candidates.find((a) => a.kind === "order" && JSON.stringify([...a.answer].sort()) === JSON.stringify(pieces)) : undefined;
  // Choice exercises can share a prompt too (e.g. "the biggest number"): identify them by the options on screen.
  const optionTexts = (await page.locator("[role=radio]").allInnerTexts()).map((t) => t.trim()).sort();
  const byOptions = optionTexts.length ? candidates.find((a) => a.kind === "choice" && JSON.stringify([...a.payload.options].sort()) === JSON.stringify(optionTexts) && (!a.payload.passage || passage.includes(a.payload.passage.slice(0, 30)))) : undefined;
  const item = pieces.length ? byPieces : optionTexts.length ? byOptions ?? item0 : item0;
  if (!item) throw new Error(`no content item for "${prompt}" ${media}`);
  // The kind is read from the screen itself (the same prompt can exist as a choice and as a typed answer).
  const kind = (await page.getByLabel("Ton résultat").count()) ? "number" : (await page.getByRole("group", { name: /Morceaux à placer/ }).count()) ? "order" : "choice";
  if (kind === "choice") await page.locator("[role=radio]", { hasText: new RegExp(`^\\s*${String(item.answer).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s*$`) }).first().click();
  else if (kind === "order") {
    for (const token of item.answer) await page.getByRole("group", { name: /Morceaux à placer/ }).getByRole("button", { name: token, exact: true }).and(page.locator(":not([disabled])")).first().click();
  } else await page.getByLabel("Ton résultat").fill(String(item.answer));
  await page.getByRole("button", { name: "Vérifier" }).click();
  await page.getByText("Bravo, c'est juste !").waitFor({ timeout: 10000 });
  return kind;
}
async function finishSession(page, total) {
  for (let i = 0; i < total; i += 1) {
    await answerCorrectly(page);
    await page.getByRole("button", { name: /Question suivante|Voir mon résultat/ }).click();
  }
  await page.getByText("Bravo, tu as terminé !").waitFor({ timeout: 10000 });
}

// ---- A. dashboard: learning is one tap away, nothing to fill in first
{
  const { ctx, page, errors } = await open();
  await login(page);
  await page.waitForSelector("section[aria-labelledby=learn-card]", { timeout: 60000 });
  note(await page.getByRole("link", { name: "Lecture" }).first().isVisible() && await page.getByRole("link", { name: "Mathématiques" }).first().isVisible(), "dashboard shows Reading and Mathematics buttons immediately");
  note((await page.locator("section[aria-labelledby=learn-card]").innerText()).includes("Niveau 2"), "the student's level is shown (from the school/class or the default)");
  const t = await page.locator("section[aria-labelledby=learn-card]").innerText();
  note(/Pour commencer|Continue|Pour mieux lire/.test(t), "recommended activities are shown with a reason");

  // ---- B. reading in two taps: Reading -> Start
  await page.locator("section[aria-labelledby=learn-card]").getByRole("link", { name: "Lecture" }).click();
  await page.waitForURL(/learn\/module\?m=reading-/);
  await page.getByRole("link", { name: "Commencer" }).click();
  await page.waitForURL(/learn\/play\?m=reading-/);
  await page.locator("h2[id^=q-]").waitFor();
  note(true, "reading exercise reached in two taps from the dashboard");

  // ---- C. a full syllable-ordering session, all correct
  await page.goto(`${BASE}/dashboard/learn/play?m=reading-syllables`, { waitUntil: "load" });
  await page.locator("h2[id^=q-]").waitFor({ timeout: 30000 });
  await finishSession(page, 8);
  note((await text(page)).includes("Tu as réussi 8 exercice(s) sur 8"), "session summary: 8 of 8 solved");
  note(/24/.test(await text(page)), "stars: 3 per first-try answer (24)");
  const afterC = await state();
  note(afterC.attempts === 8, `the server recorded 8 attempts (${afterC.attempts})`);

  // ---- D. a wrong answer gets encouragement; the second mistake shows the answer and the reason
  await page.goto(`${BASE}/dashboard/learn/play?m=math-tables&topic=${encodeURIComponent("table de 6")}`, { waitUntil: "load" });
  await page.locator("h2[id^=q-]").waitFor({ timeout: 30000 });
  const prompt = (await page.locator("h2[id^=q-]").innerText()).trim();
  const item = content.find((a) => a.prompt === prompt && a.module === "math-tables");
  const wrong = item.payload.options.find((o) => o !== item.answer);
  await page.getByRole("radio", { name: wrong, exact: true }).click();
  await page.getByRole("button", { name: "Vérifier" }).click();
  await page.getByText(/Pas tout à fait/).waitFor();
  note(!(await text(page)).includes(`La bonne réponse : ${item.answer}`), "after the first mistake the answer is not revealed");
  await page.getByRole("button", { name: "Réessayer" }).click();
  await page.getByRole("radio", { name: wrong, exact: true }).click();
  await page.getByRole("button", { name: "Vérifier" }).click();
  await page.getByText("La bonne réponse :").waitFor();
  note((await text(page)).includes(String(item.answer)) && (await text(page)).includes("="), "after the second mistake the right answer and the explanation appear");
  note(await page.getByRole("button", { name: /Question suivante/ }).isVisible(), "the student can move on");
  const noColorOnly = await page.locator("[role=radio]", { hasText: new RegExp(`^\\s*${item.answer}\\s*$`) }).locator("svg").count();
  note(noColorOnly >= 1, "the correct option is marked with an icon, not only a colour");

  // ---- E. numeric answers (mixed tables) at level 4, chosen in the preferences
  await page.goto(`${BASE}/dashboard/learn/preferences`, { waitUntil: "load" });
  await page.getByRole("radio", { name: "Niveau 4", exact: true }).click();
  await page.getByRole("button", { name: "Enregistrer" }).click();
  await page.getByText("C'est enregistré !").waitFor({ timeout: 10000 });
  await page.goto(`${BASE}/dashboard/learn/play?m=math-tables&topic=${encodeURIComponent("tables mélangées")}`, { waitUntil: "load" });
  await page.locator("h2[id^=q-]").waitFor({ timeout: 30000 });
  const kind = await answerCorrectly(page);
  note(kind === "number", "a number exercise accepts a typed result and grades it");

  // ---- F. preferences: predefined choices, optional, saved, and they drive the recommendations
  await page.goto(`${BASE}/dashboard/learn/preferences`, { waitUntil: "load" });
  await page.getByRole("checkbox", { name: "Lecture", exact: true }).click();
  await page.getByRole("checkbox", { name: "Je veux mieux lire" }).click();
  await page.getByRole("button", { name: "Enregistrer" }).click();
  await page.getByText("C'est enregistré !").waitFor({ timeout: 10000 });
  const prefs = (await state()).prefs;
  note(prefs.subjects.includes("reading") && prefs.goals.includes("read_better"), "preferences are stored on the server");
  await page.goto(`${BASE}/dashboard/learn`, { waitUntil: "load" });
  await page.getByText("Pour mieux lire").first().waitFor({ timeout: 30000 });
  note(true, "a student who wants to read better sees reading recommended first, with the reason");
  note(await page.getByRole("link", { name: /Passer, aller aux exercices/ }).count() === 0, "skipping preferences is never required (no gate on the learning home)");

  // ---- G. library: unreviewed stories are not shown to students
  await page.goto(`${BASE}/dashboard/learn/library`, { waitUntil: "load" });
  await page.getByText("Les histoires arrivent bientôt.").waitFor({ timeout: 30000 });
  note(true, "stories awaiting review are hidden from students");

  // ---- H. role boundary
  await page.goto(`${BASE}/dashboard/learn/manage`, { waitUntil: "load" });
  await page.waitForTimeout(2500);
  note(!(await page.locator("body").innerText()).includes("Gérer les contenus"), "a student cannot open the content-management screen");
  note(errors.length === 0, `no runtime errors during the journey ${errors.join(" | ")}`);
  await ctx.close();
}

// ---- I. weak network: failure shows a retry, and retrying works
{
  const { ctx, page } = await open();
  await login(page);
  await ctx.route("**/rest/v1/lc_modules*", (route) => route.abort());
  await page.goto(`${BASE}/dashboard/learn`, { waitUntil: "load" });
  await page.getByRole("button", { name: /Réessayer/ }).waitFor({ timeout: 60000 });
  note(true, "a failed load shows an understandable error with a retry button");
  await ctx.unroute("**/rest/v1/lc_modules*");
  await page.getByRole("button", { name: /Réessayer/ }).click();
  await page.getByText("Centre d'apprentissage").first().waitFor({ timeout: 30000 });
  await page.getByRole("heading", { name: "Lecture", exact: true }).waitFor({ timeout: 30000 });
  note(true, "retrying loads the learning center");
  await ctx.close();
}

// ---- J. responsive: every learning screen at phone, tablet and desktop sizes
for (const vp of VIEWPORTS.filter((v) => ["phone-320", "phone-390", "phone-landscape-844", "tablet-768", "tablet-landscape-1024", "desktop-1280"].includes(v.name))) {
  const { ctx, page, errors } = await open(vp);
  await login(page);
  for (const route of ["/dashboard/learn", "/dashboard/learn/module?m=math-tables", "/dashboard/learn/play?m=reading-word-image", "/dashboard/learn/preferences", "/dashboard/learn/help", "/dashboard/learn/catalogue", "/dashboard/learn/library"]) {
    await page.goto(`${BASE}${route}`, { waitUntil: "load" });
    await page.locator("main").waitFor({ timeout: 30000 });
    await page.waitForTimeout(1200);
    const m = await page.evaluate(MEASURE);
    const small = vp.mobile ? await page.evaluate(() => [...document.querySelectorAll("main button, main a")].filter((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && r.height < 40 && !e.closest("[aria-hidden=true]"); }).map((e) => (e.textContent || e.getAttribute("aria-label") || "").trim().slice(0, 20))) : [];
    note(m.overflowX <= 1 && !m.offenderCount, `${vp.name} ${route}: no horizontal overflow (${m.overflowX}px) ${m.offenders.slice(0, 2).join("; ")}`);
    note(small.length === 0, `${vp.name} ${route}: touch targets are 40px or more ${small.join(",")}`);
  }
  await page.goto(`${BASE}/dashboard`, { waitUntil: "load" });
  await page.waitForSelector("section[aria-labelledby=learn-card]", { timeout: 30000 });
  const d = await page.evaluate(MEASURE);
  note(d.overflowX <= 1 && !d.offenderCount, `${vp.name} /dashboard with the learning card: no horizontal overflow (${d.overflowX}px) ${d.offenders.slice(0, 2).join("; ")}`);
  note(errors.length === 0, `${vp.name}: no runtime errors ${errors.join(" | ")}`);
  await ctx.close();
}

await browser.close();
console.log(failures.length ? `\n${failures.length} FAILED` : "\nall learning checks passed");
process.exit(failures.length ? 1 : 0);
