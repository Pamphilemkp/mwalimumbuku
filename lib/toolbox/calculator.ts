/**
 * Safe arithmetic for the toolbox calculator. It parses the expression
 * itself and never evaluates text as code.
 *
 * Accepted: digits, `.` or `,` as the decimal mark, + - * / × ÷ x, `%`,
 * parentheses and unary minus. `%` after a number with nothing to its right
 * (`50%`, `200*10%`) is a percentage; `%` between two operands (`10%3`) is a
 * remainder, as before.
 */

export type CalcResult = { ok: true; value: number; text: string } | { ok: false; reason: "empty" | "syntax" | "divide-by-zero" | "range" };

type Token = { kind: "num"; value: number } | { kind: "op"; value: string };

function tokenize(input: string): Token[] | null {
  const source = input
    .replace(/[×xX]/g, "*")
    .replace(/÷/g, "/")
    .replace(/[−–]/g, "-");
  const tokens: Token[] = [];
  let i = 0;
  while (i < source.length) {
    const ch = source[i];
    if (/\s/.test(ch)) {
      i += 1;
    } else if (/[0-9.,]/.test(ch)) {
      let j = i;
      while (j < source.length && /[0-9.,]/.test(source[j])) j += 1;
      const raw = source.slice(i, j).replace(/,/g, ".");
      if (!/^(\d+\.?\d*|\.\d+)$/.test(raw)) return null;
      tokens.push({ kind: "num", value: Number(raw) });
      i = j;
    } else if ("+-*/%()".includes(ch)) {
      tokens.push({ kind: "op", value: ch });
      i += 1;
    } else {
      return null;
    }
  }
  return tokens;
}

export function formatNumber(value: number): string {
  const rounded = Number(value.toPrecision(12));
  return Object.is(rounded, -0) ? "0" : String(rounded);
}

class Failure extends Error {
  reason: "syntax" | "divide-by-zero";
  constructor(reason: "syntax" | "divide-by-zero") {
    super(reason);
    this.reason = reason;
  }
}

export function calculate(input: string): CalcResult {
  if (!input.trim()) return { ok: false, reason: "empty" };
  const parsed = tokenize(input);
  if (!parsed || parsed.length === 0) return { ok: false, reason: "syntax" };
  const tokens: Token[] = parsed;
  let pos = 0;
  const peek = () => tokens[pos];
  const isOp = (t: Token | undefined, v: string) => t?.kind === "op" && t.value === v;
  const startsOperand = (t: Token | undefined) => t?.kind === "num" || isOp(t, "(");

  function expression(): number {
    let left = term();
    while (isOp(peek(), "+") || isOp(peek(), "-")) {
      const op = (tokens[pos++] as { value: string }).value;
      const right = term();
      left = op === "+" ? left + right : left - right;
    }
    return left;
  }

  function term(): number {
    let left = unary();
    for (;;) {
      const t = peek();
      if (isOp(t, "*") || isOp(t, "/")) {
        pos += 1;
        const right = unary();
        if (t && (t as { value: string }).value === "/") {
          if (right === 0) throw new Failure("divide-by-zero");
          left /= right;
        } else {
          left *= right;
        }
      } else if (isOp(t, "%") && startsOperand(tokens[pos + 1])) {
        pos += 1;
        const right = unary();
        if (right === 0) throw new Failure("divide-by-zero");
        left %= right;
      } else {
        return left;
      }
    }
  }

  function unary(): number {
    if (isOp(peek(), "-")) {
      pos += 1;
      return -unary();
    }
    if (isOp(peek(), "+")) {
      pos += 1;
      return unary();
    }
    let value = primary();
    while (isOp(peek(), "%") && !startsOperand(tokens[pos + 1])) {
      pos += 1;
      value /= 100;
    }
    return value;
  }

  function primary(): number {
    const t = tokens[pos];
    if (t?.kind === "num") {
      pos += 1;
      return t.value;
    }
    if (isOp(t, "(")) {
      pos += 1;
      const inner = expression();
      if (!isOp(peek(), ")")) throw new Failure("syntax");
      pos += 1;
      return inner;
    }
    throw new Failure("syntax");
  }

  try {
    const value = expression();
    if (pos !== tokens.length) return { ok: false, reason: "syntax" };
    if (!Number.isFinite(value) || Math.abs(value) >= 1e15) return { ok: false, reason: "range" };
    return { ok: true, value, text: formatNumber(value) };
  } catch (error) {
    if (error instanceof Failure) return { ok: false, reason: error.reason };
    throw error;
  }
}
