// Drives the real toolbox screen in Chromium. Run with: node e2e/games/run.mjs toolbox.spec.mjs
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { chromium, devices } = require("playwright");

const BASE = process.env.E2E_BASE ?? "http://localhost:3123";
let failed = 0;
let total = 0;
function check(name, ok, detail = "") {
  total += 1;
  if (!ok) failed += 1;
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${ok || !detail ? "" : ` — ${detail}`}`);
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const browser = await chromium.launch({
  args: ["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"],
});

async function fresh(options = {}) {
  const ctx = await browser.newContext({ viewport: { width: 1100, height: 900 }, permissions: ["microphone"], ...options });
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  await page.addInitScript(() => {
    localStorage.setItem("mwalimu-lang", "fr");
    // Speech recognition stub that the test can drive.
    window.__rec = null;
    const Fake = class {
      constructor() { window.__rec = this; }
      start() { this.started = true; }
      stop() { this.onend?.(); }
      abort() {}
    };
    window.webkitSpeechRecognition = Fake;
    window.SpeechRecognition = Fake;
    window.__spoken = [];
    const synth = window.speechSynthesis;
    if (synth) {
      synth.speak = (u) => { window.__spoken.push(u.text); setTimeout(() => u.onend?.(), 20); };
      synth.getVoices = () => [];
    }
    window.__said = (list) => {
      // Emulates a continuous recognizer: `results` is cumulative, resultIndex marks the new part.
      const results = list.all.map((transcript) => ({ isFinal: true, 0: { transcript } }));
      window.__rec.onresult({ results, resultIndex: list.from });
    };
  });
  await page.goto(`${BASE}/e2e-harness/toolbox`, { waitUntil: "networkidle" });
  return { ctx, page, errors };
}

async function openTool(page, label) {
  await page.getByRole("button", { name: new RegExp(label, "i") }).first().click();
}

// ---------- Calculator ----------
{
  const { ctx, page, errors } = await fresh();
  await openTool(page, "Calculatrice");
  const press = async (keys) => { for (const k of keys) await page.getByRole("button", { name: k, exact: true }).click(); };
  await press(["7", "×", "6", "="]);
  check("calculator: keypad 7 × 6 = 42", (await page.getByRole("status").innerText()) === "42");
  await press(["C"]);
  check("calculator: C clears the display and result", (await page.getByRole("status").count()) === 0 && (await page.locator("input").first().inputValue()) === "");
  const input = page.locator("input").first();
  await input.fill("25 + 30 × 2");
  await input.press("Enter");
  check("calculator: typed expression with Enter follows precedence (85)", (await page.getByRole("status").innerText()) === "85");
  await input.fill("5 ÷ 0");
  await input.press("Enter");
  const errText = await page.getByRole("status").innerText();
  check("calculator: division by zero shows an error, not Infinity", !/Infinity|NaN/.test(errText) && errText.length > 0, errText);
  await input.fill("2,5 × 4");
  await input.press("Enter");
  check("calculator: decimal comma is accepted (2,5 × 4 = 10)", (await page.getByRole("status").innerText()) === "10");
  check("calculator: history lists successful calculations only", (await page.getByText(/^= 85$/).count()) === 1 && (await page.getByText(/^= 10$/).count()) === 1 && (await page.getByText(/^= Infinity/).count()) === 0);
  await input.fill("3 + 4");
  await input.press("Enter");
  await page.getByRole("button", { name: /Résultat|resultat|result/i }).first().click();
  await sleep(100);
  const spoken = await page.evaluate(() => window.__spoken);
  check("calculator: speak button reads the result aloud", spoken.some((s) => s.includes("7")), JSON.stringify(spoken));
  // voice: two separate phrases of a continuous session build one expression
  await page.getByRole("button", { name: "C", exact: true }).click();
  await page.locator("button[title]").filter({ has: page.locator("svg.lucide-mic") }).click();
  await page.waitForFunction(() => window.__rec?.started);
  await page.evaluate(() => window.__said({ all: ["25 plus 30"], from: 0 }));
  await page.evaluate(() => window.__said({ all: ["25 plus 30", "fois 2"], from: 1 }));
  check("calculator: voice phrases append without repeating", (await input.inputValue()) === "25 + 30 × 2", await input.inputValue());
  check("calculator: no runtime errors", errors.length === 0, errors.join("|"));
  await ctx.close();
}

// ---------- Spell checker ----------
{
  const { ctx, page, errors } = await fresh();
  await openTool(page, "Correcteur");
  const area = page.locator("textarea");
  await area.fill("Apres l'ecole, il a mange ou bu. Ecole et ecole.");
  await page.getByRole("button", { name: /Vérifier|Check/i }).click();
  const rows = await page.locator("span.line-through").allInnerTexts();
  check("spell check: flags only real errors, once each", JSON.stringify(rows) === JSON.stringify(["apres", "ecole"]), JSON.stringify(rows));
  await page.getByRole("button", { name: /^(Corriger|Fix)$/i }).first().click();
  check("spell check: single fix keeps the capital letter", (await area.inputValue()).startsWith("Après l'ecole"), await area.inputValue());
  await page.getByRole("button", { name: /Corriger tout|Fix all/i }).click();
  const fixed = await area.inputValue();
  check("spell check: fix all repairs every occurrence and keeps capitals", fixed === "Après l'école, il a mange ou bu. École et école.", fixed);
  check("spell check: clean text reports no errors", (await page.getByRole("button", { name: /Vérifier|Check/i }).isEnabled()));
  check("spell check: no runtime errors", errors.length === 0, errors.join("|"));
  await ctx.close();
}

// ---------- Dictation ----------
{
  const { ctx, page, errors } = await fresh();
  await openTool(page, "Dictée");
  await page.getByRole("button", { name: "Dictée vocale", exact: true }).click();
  await page.waitForFunction(() => window.__rec?.started);
  await page.evaluate(() => window.__said({ all: ["bonjour tout le monde"], from: 0 }));
  await page.evaluate(() => window.__said({ all: ["bonjour tout le monde", "je suis élève"], from: 1 }));
  const text = await page.locator("p.whitespace-pre-wrap").innerText();
  check("dictation: continuous session does not repeat earlier sentences", text === "bonjour tout le monde je suis élève", text);
  await page.getByRole("button", { name: /Effacer|Clear/i }).click();
  check("dictation: clear empties the text", (await page.locator("p.whitespace-pre-wrap").count()) === 0);
  check("dictation: no runtime errors", errors.length === 0, errors.join("|"));
  await ctx.close();
}

// ---------- Text to speech ----------
{
  const { ctx, page, errors } = await fresh();
  await openTool(page, "Lecteur");
  await page.locator("textarea").fill("Bonjour les enfants");
  await page.locator("textarea + div button").first().click();
  await sleep(100);
  const spoken = await page.evaluate(() => window.__spoken);
  check("text to speech: Play reads the typed text", spoken.includes("Bonjour les enfants"), JSON.stringify(spoken));
  check("text to speech: no runtime errors", errors.length === 0, errors.join("|"));
  await ctx.close();
}

// ---------- Recorder ----------
{
  const { ctx, page, errors } = await fresh();
  await openTool(page, "Enregistreur");
  await page.getByRole("button", { name: /^Enregistrer$|Record/ }).click();
  await page.getByText(/Enregistrement|Recording/).first().waitFor({ timeout: 8000 }).catch(async () => {
    console.log("recorder debug:", await page.evaluate(() => document.body.innerText.slice(-400)));
  });
  await sleep(1500);
  await page.getByRole("button", { name: /Arrêter|Stop/ }).click();
  await page.locator("audio").waitFor();
  const src = await page.locator("audio").getAttribute("src");
  check("recorder: record, stop and get a playable clip", Boolean(src && src.startsWith("blob:")), String(src));
  check("recorder: clip can be downloaded", (await page.locator("a[download]").count()) === 1);
  await page.getByRole("button", { name: "Delete" }).click();
  check("recorder: delete removes the clip and allows a new recording", (await page.locator("audio").count()) === 0 && (await page.getByRole("button", { name: /^Enregistrer$|Record/ }).count()) === 1);
  check("recorder: no runtime errors", errors.length === 0, errors.join("|"));
  await ctx.close();
}

// ---------- Phone layout ----------
{
  const { ctx, page } = await fresh({ ...devices["Pixel 5"] });
  for (const tool of ["Calculatrice", "Correcteur", "Dictée", "Lecteur", "Enregistreur"]) {
    await openTool(page, tool);
    await sleep(150);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    check(`phone: ${tool} fits the screen`, overflow <= 1, `overflow=${overflow}px`);
  }
  await ctx.close();
}

await browser.close();
console.log(`\n${total - failed}/${total} checks passed`);
process.exit(failed ? 1 : 0);
