/** Helpers for dictation and the vocal calculator. */

type ResultLike = { isFinal?: boolean; 0: { transcript: string } };

/**
 * A continuous recognizer reports every result so far in `event.results`.
 * Only the results from `resultIndex` on are new. Returning the whole list
 * each time repeated earlier sentences in the dictation box.
 */
export function newTranscript(results: ArrayLike<ResultLike>, resultIndex: number): string {
  const parts: string[] = [];
  for (let i = Math.max(0, resultIndex); i < results.length; i += 1) {
    const text = results[i]?.[0]?.transcript?.trim();
    if (text) parts.push(text);
  }
  return parts.join(" ");
}

export function appendText(previous: string, addition: string): string {
  const next = addition.trim();
  if (!next) return previous;
  return previous.trim() ? `${previous.trimEnd()} ${next}` : next;
}

const SPOKEN: [RegExp, string][] = [
  [/\bmultipli[ée]+\s+par\b/g, " × "],
  [/\bdivis[ée]+\s+par\b/g, " ÷ "],
  [/\bdivided\s+by\b/g, " ÷ "],
  [/\bmultiplied\s+by\b/g, " × "],
  [/\b(plus|and)\b/g, " + "],
  [/\b(moins|minus)\b/g, " - "],
  [/\b(fois|times)\b/g, " × "],
  [/\bsur\b/g, " ÷ "],
  [/\b(virgule|point|comma)\b/g, "."],
  [/(?<=\s)(?:[ée]gale?s?|equals?|is)(?=\s)/g, " "],
  [/\bpour\s*cent\b|\bpercent\b/g, "%"],
];

/** Turns "25 plus 30 fois 2" into "25 + 30 × 2". Digits pass through. */
export function spokenToExpression(spoken: string): string {
  let text = ` ${spoken.toLowerCase()} `;
  for (const [pattern, replacement] of SPOKEN) text = text.replace(pattern, replacement);
  return text
    .replace(/(\d)\s*\.\s*(\d)/g, "$1.$2")
    .replace(/[^0-9+\-×÷*/().%\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}
