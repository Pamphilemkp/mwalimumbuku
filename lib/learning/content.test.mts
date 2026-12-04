import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { allActivities, allStories, MODULES, type SeedActivity } from "./content/index.ts";
import { PROBLEM_FACTS } from "./content/math.ts";
import { PASSAGES } from "./content/passages.ts";
import { SOUNDS } from "./content/reading.ts";

const activities = allActivities();
const by = (module: string) => activities.filter((a) => a.module === module);
const cp = (s: string) => [...s].length;

describe("learning content: structure (what the database constraints and the player rely on)", () => {
  it("has unique keys, known modules and levels, and fits every column limit", () => {
    const keys = new Set<string>();
    for (const a of activities) {
      assert.ok(!keys.has(a.key), `duplicate key ${a.key}`);
      keys.add(a.key);
      assert.ok(MODULES.some((m) => m.slug === a.module), `${a.key}: unknown module`);
      assert.match(a.level, /^N[1-6]$/, a.key);
      assert.ok(cp(a.instructions) >= 3 && cp(a.instructions) <= 300, `${a.key}: instructions`);
      assert.ok(cp(a.prompt) >= 1 && cp(a.prompt) <= 600, `${a.key}: prompt`);
      assert.ok(!a.media || cp(a.media) <= 40, `${a.key}: media too long`);
      assert.ok(cp(a.explanation) <= 400 && a.explanation.length > 0, `${a.key}: explanation`);
      assert.ok(cp(a.topic) <= 80 && cp(a.objective) <= 200, `${a.key}: topic/objective`);
    }
    assert.ok(activities.length >= 600, "a substantial library");
  });

  it("every module's items stay inside the module's declared level range", () => {
    for (const m of MODULES) {
      for (const a of by(m.slug)) {
        assert.ok(a.level >= m.levelMin && a.level <= m.levelMax, `${a.key}: ${a.level} outside ${m.levelMin}-${m.levelMax}`);
      }
    }
  });

  it("choice, order and number items are well-formed and the key is always one of the offered answers", () => {
    for (const a of activities) {
      if (a.kind === "choice") {
        const options = a.payload.options as string[];
        assert.ok(Array.isArray(options) && options.length >= 2 && options.length <= 6, `${a.key}: options`);
        assert.equal(new Set(options).size, options.length, `${a.key}: duplicate options`);
        assert.ok(options.includes(a.answer as string), `${a.key}: answer not among options`);
      } else if (a.kind === "order") {
        const tokens = a.payload.tokens as string[];
        const key = a.answer as string[];
        assert.deepEqual([...tokens].sort(), [...key].sort(), `${a.key}: tokens and answer differ`);
        assert.notDeepEqual(tokens, key, `${a.key}: already in order`);
      } else {
        assert.equal(typeof a.answer, "number", `${a.key}`);
      }
    }
  });

  it("only reference material and verified computed content is published; authored text waits for review", () => {
    for (const a of activities) {
      if (a.origin === "authored") assert.equal(a.status, "in_review", `${a.key} must be reviewed first`);
      else assert.equal(a.status, "published", a.key);
    }
  });
});

describe("learning content: reading modules", () => {
  it("twin letters: the missing letter completes the word the picture shows", () => {
    for (const a of by("reading-twin-letters")) {
      const word = a.key.split(":")[1];
      assert.equal(a.prompt.replace("_", a.answer as string), word, a.key);
      assert.equal((a.prompt.match(/_/g) ?? []).length, 1);
      assert.ok(a.media, `${a.key}: needs a picture`);
    }
    for (const letters of ["b", "d", "p", "q", "m", "n", "f", "t"]) assert.ok(by("reading-twin-letters").some((a) => a.answer === letters), `letter ${letters}`);
  });

  it("syllables: the 20 reference words are present, split as supplied, and join into the word", () => {
    const reference = "ba-na-ne to-ma-te é-co-le vé-lo li-vre so-leil ca-mion a-na-nas tor-tue é-lé-phant li-on cro-co-dile man-gue a-vo-cat la-pin pa-pil-lon bal-lon cra-yon en-fant per-ro-quet".split(" ");
    for (const split of reference) {
      const found = by("reading-syllables").find((a) => (a.answer as string[]).join("-") === split);
      assert.ok(found, `missing ${split}`);
      assert.equal(found.origin, "reference");
      assert.equal(found.key, `reading-syllables:${split.replaceAll("-", "")}`);
    }
  });

  it("word and picture: all 18 reference triplets are there and the right word is always offered", () => {
    const first = "poisson maison poule pain voiture arbre chèvre rose vache porte chat clé ours lit chaussette gâteau renard souris".split(" ");
    assert.equal(first.length, 18);
    for (const word of first) {
      const item = by("reading-word-image").find((a) => a.key === `reading-word-image:${word}`);
      assert.ok(item, word);
      assert.equal((item.payload.options as string[]).length, 3);
      assert.equal(item.origin, "reference");
    }
  });

  it("sounds: the correct word contains the sound and no wrong word does", () => {
    assert.deepEqual(Object.keys(SOUNDS).sort(), ["ai", "an", "au", "ch", "eu", "gn", "ill", "in", "on", "ou", "oi", "é"].sort());
    for (const a of by("reading-sounds")) {
      const sound = a.payload.sound as string;
      const options = a.payload.options as string[];
      assert.ok((a.answer as string).includes(sound), `${a.key}: answer lacks ${sound}`);
      for (const wrong of options.filter((o) => o !== a.answer)) {
        for (const bad of SOUNDS[sound].avoid) assert.ok(!wrong.includes(bad), `${a.key}: wrong word « ${wrong} » contains « ${bad} »`);
      }
    }
    for (const sound of Object.keys(SOUNDS)) assert.ok(by("reading-sounds").filter((a) => a.payload.sound === sound).length >= 4, sound);
  });

  it("sentences: the 20 reference sentences are present word for word", () => {
    const reference = ["Maman prépare le pondu.", "Le chat dort sous la table.", "Je vais à l'école à pied.", "Papa lit un livre.", "Nous mangeons du poisson.", "Le fleuve Congo est très grand.", "Kiese joue au ballon avec ses amis.", "Le soleil brille dans le ciel.", "Le coq chante le matin.", "Ma sœur balaie la cour.", "Je mange une mangue sucrée.", "Le bus est plein de monde.", "Il pleut beaucoup aujourd'hui.", "Paul met ses chaussures neuves.", "La chèvre mange de l'herbe.", "Le maître écrit au tableau.", "Je bois de l'eau fraîche.", "La nuit, les étoiles brillent.", "Les enfants chantent en classe.", "Grand-mère vend des bananes au marché."];
    const sentences = by("reading-sentences").map((a) => (a.answer as string[]).join(" "));
    for (const s of reference) assert.ok(sentences.includes(s), s);
  });

  it("comprehension: ten passages with three questions each, every answer in the text's options", () => {
    assert.equal(PASSAGES.length, 10);
    const items = by("reading-comprehension");
    assert.equal(items.length, 30);
    for (const p of PASSAGES) {
      assert.equal(items.filter((a) => a.payload.passageTitle === p.title).length, 3, p.title);
      assert.ok(p.text.length > 150 && p.text.length < 700, `${p.title}: length`);
      for (const q of p.questions) assert.ok(q.options.includes(q.answer), `${p.title}: ${q.q}`);
    }
  });
});

describe("learning content: mathematics modules (every answer is recomputed independently)", () => {
  it("counting: the number of pictures is the answer", () => {
    const items = by("math-counting");
    assert.ok(items.length >= 40);
    for (const a of items) assert.equal([...(a.media ?? "")].filter((c) => c !== "️").length, Number(a.answer), a.key);
    assert.ok(items.every((a) => Number(a.answer) >= 1 && Number(a.answer) <= 15));
  });

  const parse = (prompt: string) => prompt.match(/^(\d+) ([+−]) (\d+) = \?$/)!;

  it("addition: results are correct and stay in the stated range", () => {
    for (const a of by("math-addition")) {
      const m = parse(a.prompt);
      const sum = Number(m[1]) + Number(m[3]);
      assert.equal(m[2], "+");
      assert.equal(Number(a.answer), sum, a.key);
      if (a.topic === "jusqu'à 10") assert.ok(sum <= 10, a.key);
      if (a.topic === "jusqu'à 20") assert.ok(sum <= 20, a.key);
      if (a.topic.startsWith("jusqu'à 100")) assert.ok(sum <= 100, a.key);
    }
  });

  it("subtraction: results are correct and never negative", () => {
    for (const a of by("math-subtraction")) {
      const m = parse(a.prompt);
      const diff = Number(m[1]) - Number(m[3]);
      assert.equal(m[2], "−");
      assert.ok(diff >= 0, `${a.key}: negative`);
      assert.equal(Number(a.answer), diff, a.key);
    }
  });

  it("comparison: the sign is right, equal cases exist, options are < > =", () => {
    const items = by("math-compare");
    for (const a of items.filter((x) => /\?/.test(x.prompt) && !x.topic.includes("plus grand"))) {
      const [l, r] = a.prompt.split(" ? ").map(Number);
      assert.equal(a.answer, l < r ? "<" : l > r ? ">" : "=", a.key);
    }
    for (const a of items.filter((x) => x.topic.includes("plus grand"))) {
      const nums = (a.payload.options as string[]).map(Number);
      assert.equal(Number(a.answer), Math.max(...nums), a.key);
    }
    assert.ok(items.some((a) => a.answer === "="), "includes equality");
    assert.ok(items.some((a) => a.answer === "<") && items.some((a) => a.answer === ">"));
  });

  it("tables: all 100 products of 1 to 10 exist once, plus mixed practice", () => {
    const items = by("math-tables");
    for (let t = 1; t <= 10; t += 1) {
      for (let m = 1; m <= 10; m += 1) {
        const item = items.find((a) => a.key === `math-tables:${t}:${m}`);
        assert.ok(item, `${t} × ${m}`);
        assert.equal(Number(item.answer), t * m);
        assert.equal(item.prompt, `${t} × ${m} = ?`);
      }
    }
    const mixed = items.filter((a) => a.topic === "tables mélangées");
    assert.ok(mixed.length >= 20);
    for (const a of mixed) {
      const [t, m] = a.prompt.replace(" = ?", "").split(" × ").map(Number);
      assert.equal(a.answer, t * m);
    }
  });

  it("problems: the stored answer equals the independently recomputed one, with whole, positive results", () => {
    const items = by("math-problems");
    assert.equal(PROBLEM_FACTS.length, items.length);
    for (const f of PROBLEM_FACTS) {
      const expected = f.op === "add" ? f.a + f.b : f.op === "sub" ? f.a - f.b : f.op === "mul" ? f.a * f.b : f.op === "div" ? f.a / f.b : (f.c as number) - f.a * f.b;
      assert.equal(f.answer, expected, f.key);
      assert.ok(Number.isInteger(expected) && expected > 0, `${f.key}: ${expected}`);
      const item = items.find((a) => a.key === `math-problems:${f.key}`)!;
      assert.equal(item.answer, String(expected));
      assert.ok(item.explanation.includes(String(expected)), `${f.key}: explanation names the result`);
    }
    for (const op of ["add", "sub", "mul", "div", "change"]) assert.ok(PROBLEM_FACTS.some((f) => f.op === op), op);
  });
});

describe("learning content: reading library", () => {
  it("has only the reading levels that exist (1 and 2), every story paged and within limits", () => {
    const stories = allStories();
    assert.ok(stories.length >= 6);
    assert.deepEqual([...new Set(stories.map((s) => s.readingLevel))].sort(), [1, 2], "no invented level 3");
    const slugs = new Set<string>();
    for (const s of stories) {
      assert.ok(!slugs.has(s.slug)); slugs.add(s.slug);
      assert.ok(s.pages.length >= 4 && s.pages.length <= 40, s.slug);
      for (const p of s.pages) assert.ok(p.body.length > 5 && p.body.length <= 1200, s.slug);
      assert.equal(s.status, "in_review", "authored stories wait for review");
    }
  });
});
