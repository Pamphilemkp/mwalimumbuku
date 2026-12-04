import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildCatalogue } from "../../scripts/generate-learning-docs.mts";
import { buildImportSql, validateSource } from "../../scripts/import-reading-source.mts";

const root = join(dirname(fileURLToPath(import.meta.url)), "../..");

describe("learning center documentation", () => {
  it("the catalogue is exactly what the content generates (run scripts/generate-learning-docs.mts)", () => {
    assert.equal(readFileSync(join(root, "docs/learning-center/content-catalogue.md"), "utf8"), buildCatalogue());
  });

  it("every documented guide exists, has real content and links only to files that exist", () => {
    const files = ["overview", "content-catalogue", "student-guide", "teacher-guide", "administrator-guide", "content-authoring", "recommendations", "progress-tracking", "technical-architecture", "testing", "source-import"];
    for (const name of files) {
      const path = join(root, `docs/learning-center/${name}.md`);
      assert.ok(existsSync(path), name);
      const text = readFileSync(path, "utf8");
      assert.ok(text.length > 800, `${name} is substantial`);
      for (const [, target] of text.matchAll(/\]\(([a-z-]+\.md)\)/g)) assert.ok(existsSync(join(root, "docs/learning-center", target)), `${name} links to missing ${target}`);
    }
  });

  it("the README points to the learning center documentation", () => {
    assert.match(readFileSync(join(root, "README.md"), "utf8"), /docs\/learning-center\/overview\.md/);
  });
});

describe("import-reading-source", () => {
  const good = {
    stories: [{ slug: "mon-histoire", title: "Mon histoire", readingLevel: 1, pages: [{ body: "Une page." }, { body: "Deux pages.", illustration: "🌞" }] }],
    passages: [{ slug: "un-texte", title: "Un texte", text: "Un court texte.", questions: [{ prompt: "Q ?", options: ["a", "b"], answer: "a" }] }],
  };

  it("turns a valid file into review-only content that never publishes", () => {
    const sql = buildImportSql(good);
    assert.match(sql, /'in_review', 'imported'/);
    assert.ok(!/'published'/.test(sql), "nothing is published by an import");
    assert.match(sql, /ON CONFLICT \(slug\) DO NOTHING/);
    assert.match(sql, /lc_activity_keys/);
  });

  it("rejects the whole file, with a list, when anything is wrong (no half-written migration)", () => {
    const bad = { stories: [{ slug: "X", title: "", readingLevel: 9, pages: [] }], passages: [{ slug: "ok-slug", title: "t", text: "x", questions: [{ prompt: "q", options: ["a", "b"], answer: "c" }] }] };
    const problems = validateSource(bad);
    assert.ok(problems.length >= 4);
    assert.throws(() => buildImportSql(bad), /problems/);
  });
});
