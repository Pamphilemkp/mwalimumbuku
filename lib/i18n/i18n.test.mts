import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import test from "node:test";
import { PHRASES, translatePhrase } from "../../src/i18n/phrases.ts";
import { translations } from "../../src/i18n/translations.ts";

function paths(value: unknown, prefix = ""): string[] {
  if (value === null || typeof value !== "object") return [prefix];
  return Object.entries(value).flatMap(([key, child]) => paths(child, prefix ? `${prefix}.${key}` : key));
}

test("French and English translation files define exactly the same keys", () => {
  const fr = new Set(paths(translations.fr));
  const en = new Set(paths(translations.en));
  assert.deepEqual([...fr].filter((key) => !en.has(key)), [], "keys missing in English");
  assert.deepEqual([...en].filter((key) => !fr.has(key)), [], "keys missing in French");
});

test("no translation value is empty", () => {
  for (const lang of ["fr", "en"] as const) {
    const empty = paths(translations[lang]).filter((path) => {
      const value = path.split(".").reduce<unknown>((node, key) => (node as Record<string, unknown>)[key], translations[lang]);
      return typeof value === "string" && value.trim() === "";
    });
    assert.deepEqual(empty, [], `${lang}: empty values`);
  }
});

test("phrase table: every pair has both sides and lookups work both ways", () => {
  for (const [fr, en] of PHRASES) {
    assert.ok(fr.trim() && en.trim(), `empty side in ${fr} / ${en}`);
  }
  assert.equal(translatePhrase("Enregistrer", "en"), "Save");
  assert.equal(translatePhrase("Save", "fr"), "Enregistrer");
  assert.equal(translatePhrase("Texte d'un élève", "en"), "Texte d'un élève", "unknown text is left as written");
});

test("screens contain no fixed text outside the translation tables", () => {
  const run = spawnSync("node", ["scripts/find-literals.mjs"], { encoding: "utf8" });
  assert.equal(run.status, 0, run.stdout + run.stderr);
});
