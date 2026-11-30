import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { authCopy, frenchAuthMessages, translateAuthMessage } from "./copy.ts";

test("every English server message of the auth actions has a French translation", () => {
  const known = new Set(frenchAuthMessages());
  for (const file of ["register", "request-password-reset", "sign-in", "sign-out", "update-password"]) {
    const source = readFileSync(new URL(`./${file}.ts`, import.meta.url), "utf8");
    for (const match of source.matchAll(/^const [A-Z_]+ =\s*\n?\s*"([^"]+)";/gm)) {
      assert.ok(known.has(match[1]), `${file}: no French text for "${match[1]}"`);
    }
  }
});

test("translation keeps English and falls back to the original for unknown text", () => {
  assert.equal(translateAuthMessage("Those passwords do not match.", "en"), "Those passwords do not match.");
  assert.equal(translateAuthMessage("Those passwords do not match.", "fr"), "Les mots de passe ne correspondent pas.");
  assert.equal(translateAuthMessage("Something new", "fr"), "Something new");
});

test("both languages define the same keys", () => {
  assert.deepEqual(Object.keys(authCopy.fr).sort(), Object.keys(authCopy.en).sort());
  assert.deepEqual(Object.keys(authCopy.fr.holding).sort(), Object.keys(authCopy.en.holding).sort());
});
