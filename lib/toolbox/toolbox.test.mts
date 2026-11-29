import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { calculate } from "./calculator.ts";
import { appendText, newTranscript, spokenToExpression } from "./speech.ts";
import { applyAll, applyCorrection, findMisspellings } from "./spellcheck.ts";

const value = (input: string) => {
  const result = calculate(input);
  assert.equal(result.ok, true, `${input} should calculate`);
  return result.ok ? result.text : "";
};
const reason = (input: string) => {
  const result = calculate(input);
  assert.equal(result.ok, false, `${input} should fail`);
  return result.ok ? "" : result.reason;
};

describe("toolbox calculator", () => {
  it("respects operator precedence and parentheses", () => {
    assert.equal(value("25 + 30 × 2"), "85");
    assert.equal(value("(25 + 30) × 2"), "110");
    assert.equal(value("100 ÷ 4 ÷ 5"), "5");
    assert.equal(value("2 - 3 - 4"), "-5");
    assert.equal(value("-(2 + 3) × 2"), "-10");
  });

  it("handles decimals, decimal commas and floating-point noise", () => {
    assert.equal(value("0.1 + 0.2"), "0.3");
    assert.equal(value("2,5 × 4"), "10");
    assert.equal(value("10 ÷ 3"), "3.33333333333");
  });

  it("treats % as a percentage or a remainder depending on position", () => {
    assert.equal(value("50%"), "0.5");
    assert.equal(value("200 × 10%"), "20");
    assert.equal(value("10 % 3"), "1");
  });

  it("reports errors instead of returning Infinity or running code", () => {
    assert.equal(reason("5 ÷ 0"), "divide-by-zero");
    assert.equal(reason("5 % 0"), "divide-by-zero");
    assert.equal(reason("5 +"), "syntax");
    assert.equal(reason("(2 + 3"), "syntax");
    assert.equal(reason("2 3"), "syntax");
    assert.equal(reason("alert(1)"), "syntax");
    assert.equal(reason("process.exit()"), "syntax");
    assert.equal(reason("   "), "empty");
    assert.equal(reason("99999999 × 99999999"), "range");
  });
});

describe("toolbox speech helpers", () => {
  it("keeps only the new part of a continuous transcript", () => {
    const results = [{ 0: { transcript: "bonjour " } }, { 0: { transcript: "tout le monde" } }];
    assert.equal(newTranscript(results, 0), "bonjour tout le monde");
    assert.equal(newTranscript(results, 1), "tout le monde");
    assert.equal(newTranscript(results, 2), "");
  });

  it("appends dictated text without a leading space or repeats", () => {
    assert.equal(appendText("", "bonjour"), "bonjour");
    assert.equal(appendText("bonjour", " le monde "), "bonjour le monde");
    assert.equal(appendText("bonjour", "   "), "bonjour");
  });

  it("turns spoken French and English arithmetic into an expression", () => {
    assert.equal(spokenToExpression("25 plus 30 fois 2"), "25 + 30 × 2");
    assert.equal(spokenToExpression("100 divisé par 4"), "100 ÷ 4");
    assert.equal(spokenToExpression("12 moins 5 égale"), "12 - 5");
    assert.equal(spokenToExpression("9 times 8 equals"), "9 × 8");
    assert.equal(spokenToExpression("3 virgule 5 plus 1"), "3.5 + 1");
    assert.equal(spokenToExpression("50 pour cent"), "50 %");
  });
});

describe("toolbox spell checker", () => {
  it("flags missing accents and counts repeats", () => {
    const found = findMisspellings("Apres l'ecole, apres le cours, la lecon.");
    assert.deepEqual(
      found.map((item) => [item.original, item.replacement, item.count]),
      [["apres", "après", 2], ["ecole", "école", 1], ["lecon", "leçon", 1]],
    );
  });

  it("does not flag valid everyday words", () => {
    assert.deepEqual(findMisspellings("Il a mangé ou bu. Tu as des ou des a."), []);
  });

  it("keeps capitalization when fixing", () => {
    assert.equal(applyCorrection("Ecole et ECOLE et ecole", "ecole", "école"), "École et ÉCOLE et école");
    assert.equal(applyAll("Apres la lecon, je suis tres content"), "Après la leçon, je suis très content");
  });

  it("does not touch words that only contain a flagged word", () => {
    assert.equal(applyCorrection("apresmidi tres", "apres", "après"), "apresmidi tres");
  });
});
