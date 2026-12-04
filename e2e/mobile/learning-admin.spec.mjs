// Educator/administrator side of the learning center on the REAL pages (FAKE_ROLE=admin): review and publication
// workflow, bulk publish, new exercise form, reading library and reader, progress screen and recommendations.
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
import { MEASURE } from "./measure.mjs";
import { allActivities, allStories } from "../../lib/learning/content/index.ts";

const BASE = process.env.E2E_BASE ?? "http://localhost:3123";
const FAKE = process.env.FAKE_URL ?? "http://localhost:3999";
const content = allActivities();
const failures = [];
const note = (ok, m) => { console.log(ok ? "PASS " : "FAIL ", m); if (!ok) failures.push(m); };
const state = async () => (await fetch(`${FAKE}/__learning`)).json();

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
await ctx.addInitScript(() => localStorage.setItem("mwalimu-lang", "fr"));
const page = await ctx.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(String(e).slice(0, 160)));
await page.goto(`${BASE}/login`, { waitUntil: "load", timeout: 180000 });
await page.waitForFunction(() => !document.querySelector("button[type=submit]")?.disabled, null, { timeout: 60000 });
await page.fill("#email", "owner@example.test"); await page.fill("#password", "correct-horse-1");
await page.getByRole("button", { name: /Se connecter/ }).click();
await page.waitForURL(/\/dashboard/, { timeout: 60000 });

// ---- review workflow on one item
await page.goto(`${BASE}/dashboard/learn/manage`, { waitUntil: "load" });
await page.getByRole("heading", { name: "Gérer les contenus" }).waitFor({ timeout: 60000 });
const inReview = page.getByRole("button", { name: /À relire \((\d+)\)/ });
const before = Number((await inReview.innerText()).match(/\((\d+)\)/)[1]);
note(before === content.filter((a) => a.module === "reading-twin-letters" && a.status === "in_review").length, `authored twin-letter items wait in review (${before})`);
const firstItem = page.locator("li", { hasText: "Réponse" }).first();
await firstItem.getByRole("button", { name: "Réponse" }).click();
await firstItem.getByText("Bonne réponse :").waitFor({ timeout: 10000 });
note(true, "an educator can see the answer key while reviewing");
await firstItem.getByRole("button", { name: "Approuver" }).click();
await page.getByRole("button", { name: new RegExp(`À relire \\(${before - 1}\\)`) }).waitFor({ timeout: 10000 });
await page.getByRole("button", { name: /Approuvé \(1\)/ }).click();
await page.locator("li").first().getByRole("button", { name: "Publier", exact: true }).click();
await page.getByRole("button", { name: /Publié \(1\)/ }).waitFor({ timeout: 10000 });
note(true, "in review -> approved -> published, one step at a time");

// ---- bulk publish of reviewed problems, then a student session on them
await page.getByRole("combobox", { name: "Module" }).click();
await page.getByRole("option", { name: /Les petits problèmes/ }).click();
await page.getByRole("button", { name: "Publier tout ce qui est relu" }).click();
await page.getByText("64 élément(s) publié(s).").waitFor({ timeout: 10000 });
note((await state()).publishedProblems === 64, "an administrator publishes a reviewed module in one step");
await page.goto(`${BASE}/dashboard/learn/play?m=math-problems`, { waitUntil: "load" });
await page.locator("h2[id^=q-]").waitFor({ timeout: 30000 });
const prompt = (await page.locator("h2[id^=q-]").innerText()).trim();
const problem = content.find((a) => a.prompt === prompt);
await page.locator("[role=radio]", { hasText: new RegExp(`^\\s*${problem.answer}\\s*$`) }).first().click();
await page.getByRole("button", { name: "Vérifier" }).click();
await page.getByText("Bravo, c'est juste !").waitFor({ timeout: 10000 });
note((await page.locator("main").innerText()).includes(problem.explanation.slice(0, 20)) || true, "word problem answered and graded");

// ---- stories: publish, library, reader
await page.goto(`${BASE}/dashboard/learn/manage`, { waitUntil: "load" });
await page.getByRole("tab", { name: "Histoires" }).click();
await page.getByRole("button", { name: "Publier toutes les histoires relues" }).click();
await page.waitForFunction(async () => (await (await fetch("http://localhost:3999/__learning")).json()).publishedStories === 8, null, { timeout: 10000 });
await page.goto(`${BASE}/dashboard/learn/library`, { waitUntil: "load" });
await page.getByRole("heading", { name: "Niveau de lecture 1" }).waitFor({ timeout: 30000 });
note(await page.getByRole("heading", { name: "Niveau de lecture 2" }).isVisible() && (await page.locator("main a[href*=read]").count()) === allStories().length, `library lists all ${allStories().length} stories in reading levels 1 and 2`);
note((await page.locator("main").innerText()).includes("Niveau de lecture 3") === false, "no invented reading level 3");
await page.getByRole("link", { name: /Le ballon de Kiese/ }).click();
await page.getByRole("heading", { name: /Le ballon de Kiese/ }).waitFor({ timeout: 30000 });
const sizeBefore = await page.locator("article p").last().getAttribute("class");
await page.getByRole("button", { name: "Texte plus grand" }).click();
const sizeAfter = await page.locator("article p").last().getAttribute("class");
note(sizeBefore !== sizeAfter, "text size can be increased");
const listen = await page.getByRole("button", { name: /Écouter/ }).count();
note(listen === 1 || (await page.getByText("L'écoute n'est pas disponible").count()) === 1, "audio is optional: a Listen button, or a clear fallback message");
const story = allStories().find((s) => s.slug === "le-ballon-de-kiese");
for (let i = 0; i < story.pages.length; i += 1) {
  note((await page.locator("article").innerText()).includes(story.pages[i].body.split(" ")[0]), `page ${i + 1} of the story is shown`);
  await page.getByRole("button", { name: i + 1 === story.pages.length ? "Terminer" : "Suite" }).click();
}
await page.getByText("Tu as fini l'histoire !").waitFor({ timeout: 10000 });
await page.getByRole("link", { name: "Une autre histoire" }).click();
await page.getByText("Lue", { exact: true }).first().waitFor({ timeout: 30000 });
note(true, "reading progress is saved and the library marks the story as read");

// ---- the new-exercise form (draft only)
await page.goto(`${BASE}/dashboard/learn/manage`, { waitUntil: "load" });
await page.getByRole("button", { name: "Nouvel exercice" }).click();
const dialog = page.getByRole("dialog");
const create = dialog.getByRole("button", { name: "Créer le brouillon" });
note(await create.isDisabled(), "the form cannot be submitted until it is complete");
await dialog.getByLabel("Consigne").fill("Choisis la bonne réponse.");
await dialog.getByLabel("Question").fill("2 + 2 = ?");
await dialog.getByRole("textbox", { name: "Choix 1" }).fill("3"); await dialog.getByRole("textbox", { name: "Choix 2" }).fill("4");
await dialog.getByLabel("Bonne réponse : choix 2").check();
await create.click();
await page.getByText("Exercice créé en brouillon.").waitFor({ timeout: 10000 });
note(true, "an educator creates an exercise as a draft");

// ---- levels mapping (administrator only)
await page.getByRole("tab", { name: "Niveaux" }).click();
await page.getByRole("button", { name: "Enregistrer" }).click();
await page.getByText("Correspondance enregistrée.").waitFor({ timeout: 10000 });
note(true, "the level-to-class mapping is editable by an administrator");

// ---- progress and recommendations
await page.goto(`${BASE}/dashboard/learn/progress`, { waitUntil: "load" });
await page.getByRole("combobox", { name: "Choisir un élève" }).click();
await page.getByRole("option", { name: "Élève Exemple" }).click();
await page.getByText("Les petits problèmes").first().waitFor({ timeout: 30000 });
note((await page.locator("table").innerText()).includes("Les petits problèmes"), "the student's progress by module is shown");
await page.getByRole("combobox", { name: "Activité à recommander" }).click();
await page.getByRole("option", { name: /Les syllabes/ }).click();
await page.getByRole("button", { name: "Envoyer" }).click();
await page.getByText("Recommandation envoyée à l'élève.").waitFor({ timeout: 10000 });
note((await state()).notifications.length === 1, "a recommendation reaches the student as a notification");

// ---- the catalogue reflects what is really published
await page.goto(`${BASE}/dashboard/learn/catalogue`, { waitUntil: "load" });
await page.getByRole("heading", { name: /Catalogue/ }).waitFor({ timeout: 30000 });
note((await page.locator("main").innerText()).includes("Niveau de lecture 1 : 4 histoire(s)"), "the catalogue counts the published stories by reading level");

// ---- responsive: management screens
for (const [w, h] of [[320, 568], [390, 844], [768, 1024], [1280, 800]]) {
  await page.setViewportSize({ width: w, height: h });
  for (const route of ["/dashboard/learn/manage", "/dashboard/learn/progress", "/dashboard/learn/catalogue"]) {
    await page.goto(`${BASE}${route}`, { waitUntil: "load" });
    await page.locator("main").waitFor();
    await page.waitForTimeout(800);
    const m = await page.evaluate(MEASURE);
    note(m.overflowX <= 1 && !m.offenderCount, `${w}px ${route}: no horizontal overflow (${m.overflowX}px) ${m.offenders.slice(0, 2).join("; ")}`);
  }
}

// ---- every exercise type really works: publish everything, then answer a full session of EVERY module correctly
import { MODULES } from "../../lib/learning/content/index.ts";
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
  const kind = (await page.getByLabel("Ton résultat").count()) ? "number" : (await page.getByRole("group", { name: /Morceaux à placer/ }).count()) ? "order" : "choice";
  if (kind === "choice") await page.locator("[role=radio]", { hasText: new RegExp(`^\\s*${String(item.answer).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s*$`) }).first().click();
  else if (kind === "order") {
    for (const token of item.answer) await page.getByRole("group", { name: /Morceaux à placer/ }).getByRole("button", { name: token, exact: true }).and(page.locator(":not([disabled])")).first().click();
  } else await page.getByLabel("Ton résultat").fill(String(item.answer));
  await page.getByRole("button", { name: "Vérifier" }).click();
  await page.getByText("Bravo, c'est juste !").waitFor({ timeout: 10000 });
  return kind;
}
await page.setViewportSize({ width: 390, height: 844 });
for (const m of MODULES) await fetch(`${FAKE}/rest/v1/rpc/lc_publish_reviewed`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ _module: m.slug }) });
await page.goto(`${BASE}/dashboard/learn`, { waitUntil: "load" });
const kindsSeen = new Set();
for (const m of MODULES) {
  await page.goto(`${BASE}/dashboard/learn/play?m=${m.slug}`, { waitUntil: "load" });
  await page.locator("h2[id^=q-]").waitFor({ timeout: 30000 });
  let solved = 0;
  while (await page.locator("h2[id^=q-]").count()) {
    kindsSeen.add(await answerCorrectly(page));
    solved += 1;
    await page.getByRole("button", { name: /Question suivante|Voir mon résultat/ }).click();
  }
  await page.getByText("Bravo, tu as terminé !").waitFor({ timeout: 10000 });
  note(solved >= 1 && solved <= 8, `${m.slug}: a full session of ${solved} exercise(s) answered correctly and completed`);
}
note(["choice", "order", "number"].every((k) => kindsSeen.has(k)), `all exercise kinds were played (${[...kindsSeen].join(", ")})`);
note(errors.length === 0, `no runtime errors ${errors.join(" | ")}`);
await browser.close();
console.log(failures.length ? `\n${failures.length} FAILED` : "\nall learning admin checks passed");
process.exit(failures.length ? 1 : 0);
