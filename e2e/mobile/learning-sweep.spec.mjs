// Plays one full session, answered correctly, in each module named in MODULES (comma separated; default: all 12).
// Used to cover modules in separate runs: the full sweep inside learning-admin.spec.mjs takes a long time.
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
import { allActivities, MODULES } from "../../lib/learning/content/index.ts";

const BASE = process.env.E2E_BASE ?? "http://localhost:3123";
const FAKE = process.env.FAKE_URL ?? "http://localhost:3999";
const content = allActivities();
const failures = [];
const note = (ok, m) => { console.log(ok ? "PASS " : "FAIL ", m); if (!ok) failures.push(m); };
const wanted = (process.env.MODULES ?? MODULES.map((m) => m.slug).join(",")).split(",");

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
await ctx.addInitScript(() => localStorage.setItem("mwalimu-lang", "fr"));
const page = await ctx.newPage();
await page.goto(`${BASE}/login`, { waitUntil: "load", timeout: 180000 });
await page.waitForFunction(() => !document.querySelector("button[type=submit]")?.disabled, null, { timeout: 60000 });
await page.fill("#email", "owner@example.test"); await page.fill("#password", "correct-horse-1");
await page.getByRole("button", { name: /Se connecter/ }).click();
await page.waitForURL(/\/dashboard/, { timeout: 60000 });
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

for (const m of MODULES) await fetch(`${FAKE}/rest/v1/rpc/lc_publish_reviewed`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ _module: m.slug }) });
const kinds = new Set();
for (const slug of wanted) {
  await page.goto(`${BASE}/dashboard/learn/play?m=${slug}`, { waitUntil: "load" });
  await page.locator("h2[id^=q-]").waitFor({ timeout: 60000 });
  let solved = 0;
  while (await page.locator("h2[id^=q-]").count()) {
    kinds.add(await answerCorrectly(page));
    solved += 1;
    await page.getByRole("button", { name: /Question suivante|Voir mon résultat/ }).click();
  }
  await page.getByText("Bravo, tu as terminé !").waitFor({ timeout: 10000 });
  note(solved >= 1 && solved <= 8, `${slug}: a full session of ${solved} exercise(s) answered correctly and completed`);
}
await browser.close();
console.log(failures.length ? `\n${failures.length} FAILED` : `\nall sweep checks passed (kinds: ${[...kinds].join(", ")})`);
process.exit(failures.length ? 1 : 0);
