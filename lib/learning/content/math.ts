import { rng, type SeedActivity } from "./types.ts";

const computed = { origin: "computed", status: "published" } as const;
const authored = { origin: "authored", status: "in_review" } as const;

/** Four distinct, positive numeric options that include the answer. */
function numericOptions(answer: number, near: number[], r: ReturnType<typeof rng>): number[] {
  const set = new Set<number>([answer]);
  for (const candidate of [...near, answer + 1, answer - 1, answer + 2, answer - 2, answer + 10, answer - 10, answer + 3]) {
    if (set.size >= 4) break;
    if (candidate >= 0 && Number.isInteger(candidate)) set.add(candidate);
  }
  return r.shuffle([...set]);
}

// ------------------------------------------------------------------ Je compte
const OBJECTS: [string, string][] = [["🥭", "mangues"], ["🍌", "bananes"], ["⚽", "ballons"], ["🐟", "poissons"], ["⭐", "étoiles"], ["🐔", "poules"], ["🍊", "oranges"], ["✏️", "crayons"], ["🌸", "fleurs"], ["🐢", "tortues"]];

export function counting(): SeedActivity[] {
  const r = rng(701);
  const out: SeedActivity[] = [];
  for (let n = 1; n <= 15; n += 1) {
    for (let k = 0; k < 3; k += 1) {
      const [emoji, noun] = OBJECTS[(n * 3 + k) % OBJECTS.length];
      out.push({
        key: `math-counting:${n}:${k}`,
        module: "math-counting",
        kind: "choice",
        level: "N1",
        difficulty: n <= 5 ? 1 : n <= 10 ? 2 : 3,
        topic: n <= 5 ? "jusqu'à 5" : n <= 10 ? "jusqu'à 10" : "jusqu'à 15",
        objective: "Compter des objets",
        instructions: "Compte les images, puis touche le bon nombre.",
        prompt: `Combien y a-t-il de ${noun} ?`,
        media: emoji.repeat(n),
        payload: { options: numericOptions(n, [n + 1, n - 1, n + 2], r).filter((x) => x >= 1 && x <= 16).map(String) },
        answer: String(n),
        explanation: `Il y a ${n} ${noun}. Touche chaque image en comptant : 1, 2, 3… jusqu'à ${n}.`,
        seconds: 20,
        ...computed,
      });
    }
  }
  return out;
}

// ------------------------------------------------------------------ additions / soustractions
function tensUnits(a: number, b: number, op: "+" | "-"): string {
  if (a <= 20 && b <= 10) {
    if (op === "+") return a % 10 + b >= 10 && a < 10 + 0 ? `${a} + ${b} = ${a + b}.` : a + b > 10 && a < 10 ? `${a} + ${b} : on va jusqu'à 10 puis on ajoute le reste → ${a + b}.` : `${a} + ${b} = ${a + b}.`;
    return `${a} − ${b} = ${a - b}.`;
  }
  const [ta, ua] = [Math.floor(a / 10) * 10, a % 10];
  const [tb, ub] = [Math.floor(b / 10) * 10, b % 10];
  if (op === "+") return `${a} + ${b} : ${ta} + ${tb} = ${ta + tb} ; ${ua} + ${ub} = ${ua + ub} ; ${ta + tb} + ${ua + ub} = ${a + b}.`;
  return `${a} − ${b} : on enlève d'abord les dizaines ${a} − ${tb} = ${a - tb}, puis les unités ${a - tb} − ${ub} = ${a - b}.`;
}

type Range = { slug: "math-addition" | "math-subtraction"; op: "+" | "-" };

function arithmetic({ slug, op }: Range): SeedActivity[] {
  const r = rng(op === "+" ? 801 : 802);
  const out: SeedActivity[] = [];
  const add = (a: number, b: number, level: string, difficulty: 1 | 2 | 3, topic: string, kind: "choice" | "number", visual: boolean, i: number) => {
    const answer = op === "+" ? a + b : a - b;
    const near = op === "+" ? [a - b > 0 ? a - b : answer + 1, answer + 10, answer - 1] : [a + b, answer + 1, answer - 1, answer + 10];
    out.push({
      key: `${slug}:${topic}:${kind}:${i}`,
      module: slug,
      kind,
      level,
      difficulty,
      topic,
      objective: op === "+" ? "Additionner" : "Soustraire",
      instructions: kind === "number" ? "Calcule dans ta tête, puis écris le résultat." : "Calcule, puis touche le bon résultat.",
      prompt: `${a} ${op === "+" ? "+" : "−"} ${b} = ?`,
      media: visual ? `${"🍎".repeat(a)} ${op === "+" ? "+" : "−"} ${"🍎".repeat(b)}` : undefined,
      payload: kind === "choice" ? { options: numericOptions(answer, near, r).map(String) } : {},
      answer: kind === "choice" ? String(answer) : answer,
      explanation: tensUnits(a, b, op),
      seconds: kind === "number" ? 40 : 25,
      ...computed,
    });
  };
  let i = 0;
  // up to 10 (with pictures)
  for (let k = 0; k < 14; k += 1) {
    const a = r.int(op === "+" ? 1 : 2, 9);
    const b = op === "+" ? r.int(1, 10 - a) : r.int(1, a - 1);
    if (op === "+" ? a + b <= 10 : a <= 10) add(a, b, "N1", 1, "jusqu'à 10", "choice", true, i += 1);
  }
  // up to 20
  for (let k = 0; k < 18; k += 1) {
    const a = op === "+" ? r.int(2, 12) : r.int(11, 20);
    const b = op === "+" ? r.int(2, 20 - a) : r.int(2, Math.min(9, a - 1));
    add(a, b, "N2", k < 9 ? 1 : 2, "jusqu'à 20", "choice", false, i += 1);
  }
  // up to 100 without carry / borrow
  for (let k = 0; k < 14; k += 1) {
    if (op === "+") {
      const ua = r.int(0, 4); const ub = r.int(0, 5);
      add(r.int(1, 6) * 10 + ua, r.int(1, 3) * 10 + ub, "N3", 1, "jusqu'à 100, sans retenue", "choice", false, i += 1);
    } else {
      const ua = r.int(3, 9); const ub = r.int(0, ua);
      add(r.int(4, 9) * 10 + ua, r.int(1, 3) * 10 + ub, "N3", 1, "jusqu'à 100, sans retenue", "choice", false, i += 1);
    }
  }
  // up to 100 with carry / borrow
  for (let k = 0; k < 14; k += 1) {
    if (op === "+") {
      const ua = r.int(5, 9); const ub = r.int(10 - ua, 9);
      add(r.int(1, 5) * 10 + ua, r.int(1, 3) * 10 + ub, "N3", 2, "jusqu'à 100, avec retenue", "choice", false, i += 1);
    } else {
      const ua = r.int(0, 4); const ub = r.int(ua + 1, 9);
      add(r.int(5, 9) * 10 + ua, r.int(1, 4) * 10 + ub, "N3", 2, "jusqu'à 100, avec retenue", "choice", false, i += 1);
    }
  }
  // mixed practice, the student types the result
  for (let k = 0; k < 10; k += 1) {
    if (op === "+") add(r.int(15, 69), r.int(15, 29), "N3", 3, "pratique mixte", "number", false, i += 1);
    else add(r.int(50, 99), r.int(11, 49), "N3", 3, "pratique mixte", "number", false, i += 1);
  }
  return out;
}

export const addition = () => arithmetic({ slug: "math-addition", op: "+" });
export const subtraction = () => arithmetic({ slug: "math-subtraction", op: "-" });

// ------------------------------------------------------------------ Plus grand, plus petit
function placeNote(a: number, b: number): string {
  if (a === b) return `${a} et ${b} sont le même nombre : ${a} = ${b}.`;
  const sa = String(a); const sb = String(b);
  if (sa.length !== sb.length) return `${a > b ? a : b} a plus de chiffres, donc ${a > b ? `${a} > ${b}` : `${a} < ${b}`}.`;
  const names = ["unités", "dizaines", "centaines", "milliers"];
  for (let i = 0; i < sa.length; i += 1) {
    if (sa[i] !== sb[i]) {
      const place = names[sa.length - 1 - i];
      return `On compare les ${place} : ${sa[i]} et ${sb[i]}. ${sa[i] > sb[i] ? `${a} > ${b}` : `${a} < ${b}`}.`;
    }
  }
  return "";
}

export function compare(): SeedActivity[] {
  const r = rng(901);
  const out: SeedActivity[] = [];
  const ranges: [string, number, number, string, 1 | 2 | 3][] = [["jusqu'à 20", 1, 20, "N1", 1], ["jusqu'à 100", 10, 100, "N2", 1], ["jusqu'à 1000", 100, 999, "N3", 2], ["jusqu'à 10 000", 1000, 9999, "N4", 3]];
  for (const [topic, lo, hi, level, difficulty] of ranges) {
    for (let k = 0; k < 14; k += 1) {
      const a = r.int(lo, hi);
      const b = k % 5 === 0 ? a : k % 2 === 0 ? Math.min(hi, a + r.int(1, 9)) : r.int(lo, hi);
      const answer = a < b ? "<" : a > b ? ">" : "=";
      out.push({
        key: `math-compare:${topic}:${k}`,
        module: "math-compare",
        kind: "choice",
        level,
        difficulty,
        topic,
        objective: "Comparer deux nombres",
        instructions: "Touche le signe qui convient : plus petit <, plus grand > ou égal =.",
        prompt: `${a} ? ${b}`,
        payload: { options: ["<", ">", "="] },
        answer,
        explanation: placeNote(a, b),
        seconds: 15,
        ...computed,
      });
    }
    for (let k = 0; k < 4; k += 1) {
      const set = new Set<number>();
      while (set.size < 3) set.add(r.int(lo, hi));
      const nums = [...set];
      const big = Math.max(...nums);
      out.push({
        key: `math-compare:${topic}:max:${k}`,
        module: "math-compare",
        kind: "choice",
        level,
        difficulty,
        topic: `${topic} : le plus grand`,
        objective: "Trouver le plus grand nombre",
        instructions: "Touche le plus grand nombre.",
        prompt: "Quel est le plus grand nombre ?",
        payload: { options: nums.map(String) },
        answer: String(big),
        explanation: `${big} est le plus grand : ${[...nums].sort((x, y) => x - y).join(" < ")}.`,
        seconds: 15,
        ...computed,
      });
    }
  }
  return out;
}

// ------------------------------------------------------------------ Les tables de multiplication
function tableNote(t: number, m: number): string {
  if (m === 1) return `${t} × 1 = ${t}.`;
  if (m <= 5) return `${t} × ${m} = ${Array(m).fill(t).join(" + ")} = ${t * m}.`;
  return `${t} × ${m} = (${t} × 5) + (${t} × ${m - 5}) = ${t * 5} + ${t * (m - 5)} = ${t * m}.`;
}

export function tables(): SeedActivity[] {
  const r = rng(1001);
  const out: SeedActivity[] = [];
  const level = (t: number) => (t <= 5 || t === 10 ? "N3" : "N4");
  const diff = (t: number): 1 | 2 | 3 => ([1, 2, 5, 10].includes(t) ? 1 : [3, 4].includes(t) ? 2 : 3);
  for (let t = 1; t <= 10; t += 1) {
    for (let m = 1; m <= 10; m += 1) {
      const answer = t * m;
      out.push({
        key: `math-tables:${t}:${m}`,
        module: "math-tables",
        kind: "choice",
        level: level(t),
        difficulty: diff(t),
        topic: `table de ${t}`,
        objective: `Connaître la table de ${t}`,
        instructions: `Table de ${t} : choisis le bon résultat.`,
        prompt: `${t} × ${m} = ?`,
        payload: { options: numericOptions(answer, [t * (m + 1), t * (m - 1), (t + 1) * m, t + m], r).map(String), table: t },
        answer: String(answer),
        explanation: tableNote(t, m),
        seconds: 15,
        ...computed,
      });
    }
  }
  for (let k = 0; k < 24; k += 1) {
    const t = r.int(2, 10); const m = r.int(2, 10);
    out.push({
      key: `math-tables:mixed:${k}`,
      module: "math-tables",
      kind: "number",
      level: "N4",
      difficulty: 3,
      topic: "tables mélangées",
      objective: "Connaître les tables de 1 à 10",
      instructions: "Écris le résultat.",
      prompt: `${t} × ${m} = ?`,
      payload: {},
      answer: t * m,
      explanation: tableNote(t, m),
      seconds: 20,
      ...computed,
    });
  }
  return out;
}

// ------------------------------------------------------------------ Les petits problèmes
const NAMES: [string, "il" | "elle"][] = [["Kiese", "elle"], ["Mbala", "il"], ["Néma", "elle"], ["Tshala", "elle"], ["Ilunga", "il"], ["Fiston", "il"], ["Malu", "elle"], ["Kalala", "il"]];
const FRUITS = ["mangues", "bananes", "oranges", "avocats", "ananas"];
const ANIMALS = ["poules", "chèvres", "canards", "moutons"];

/** Facts used only by tests to recompute every answer independently of the generator. */
export type ProblemFact = { key: string; op: "add" | "sub" | "mul" | "div" | "change"; a: number; b: number; c?: number; answer: number };
export const PROBLEM_FACTS: ProblemFact[] = [];

export function problems(): SeedActivity[] {
  PROBLEM_FACTS.length = 0;
  const r = rng(1101);
  const out: SeedActivity[] = [];
  const emit = (key: string, level: string, difficulty: 1 | 2 | 3, topic: string, text: string, answer: number, near: number[], explanation: string, fact: Omit<ProblemFact, "key" | "answer">, media: string) => {
    PROBLEM_FACTS.push({ key, answer, ...fact });
    out.push({
      key: `math-problems:${key}`, module: "math-problems", kind: "choice", level, difficulty, topic,
      objective: "Choisir la bonne opération", instructions: "Lis le problème. Réfléchis : quelle opération faut-il faire ?",
      prompt: text, media, payload: { options: numericOptions(answer, near, r).map(String) }, answer: String(answer),
      explanation, seconds: 60, ...authored,
    });
  };
  for (let i = 0; i < 8; i += 1) {
    const [name, p] = r.pick(NAMES); const fruit = r.pick(FRUITS); const a = r.int(3, 9); const b = r.int(2, 10);
    emit(`fruits-add-${i}`, "N2", 1, "fruits : addition", `${name} a ${a} ${fruit}. ${p === "elle" ? "Sa maman" : "Son papa"} lui en donne ${b} de plus. Combien de ${fruit} a-t-${p} maintenant ?`, a + b, [a - b > 0 ? a - b : a + b + 1, a * b], `On ajoute : ${a} + ${b} = ${a + b}.`, { op: "add", a, b }, "🧺");
  }
  for (let i = 0; i < 8; i += 1) {
    const animal = r.pick(ANIMALS); const a = r.int(8, 20); const b = r.int(2, a - 2);
    emit(`animals-sub-${i}`, "N2", 1, "animaux : soustraction", `Dans la cour, il y a ${a} ${animal}. ${b} s'en vont. Combien de ${animal} reste-t-il dans la cour ?`, a - b, [a + b, a - b + 1], `Il en part : on enlève. ${a} − ${b} = ${a - b}.`, { op: "sub", a, b }, "🐔");
  }
  for (let i = 0; i < 8; i += 1) {
    const a = r.int(12, 45); const b = r.int(10, 40);
    emit(`school-add-${i}`, "N3", 2, "fournitures : addition", `Le maître a ${a} crayons dans une boîte et ${b} crayons dans une autre boîte. Combien de crayons a-t-il en tout ?`, a + b, [a - b > 0 ? a - b : a + b + 10, a + b - 10], `On rassemble : ${a} + ${b} = ${a + b}.`, { op: "add", a, b }, "✏️");
  }
  for (let i = 0; i < 8; i += 1) {
    const [name] = r.pick(NAMES); const price = r.pick([200, 300, 400, 500, 600, 700]);
    emit(`money-sub-${i}`, "N3", 2, "argent : soustraction", `Un cahier coûte ${price} FC. ${name} donne 1000 FC au vendeur. Combien le vendeur lui rend-il ?`, 1000 - price, [1000 + price, price], `Le vendeur rend la différence : 1000 − ${price} = ${1000 - price} FC.`, { op: "sub", a: 1000, b: price }, "💵");
  }
  for (let i = 0; i < 8; i += 1) {
    const rows = r.int(3, 8); const per = r.int(4, 9);
    emit(`rows-mul-${i}`, "N3", 2, "groupes : multiplication", `Dans la classe, il y a ${rows} rangées de ${per} élèves. Combien d'élèves y a-t-il en tout ?`, rows * per, [rows + per, rows * per + per], `${rows} groupes de ${per} : ${rows} × ${per} = ${rows * per}.`, { op: "mul", a: rows, b: per }, "🏫");
  }
  for (let i = 0; i < 8; i += 1) {
    const k = r.int(4, 10); const m = r.int(3, 9);
    emit(`sweets-mul-${i}`, "N4", 2, "courses : multiplication", `Un sachet contient ${k} bonbons. On achète ${m} sachets. Combien de bonbons cela fait-il ?`, k * m, [k + m, k * m - k], `${m} sachets de ${k} bonbons : ${m} × ${k} = ${k * m}.`, { op: "mul", a: m, b: k }, "🍬");
  }
  for (let i = 0; i < 8; i += 1) {
    const [name] = r.pick(NAMES); const g = r.int(2, 6); const q = r.int(2, 6);
    emit(`share-div-${i}`, "N4", 2, "partage : division", `${name} partage ${g * q} mangues entre ${g} amis, avec le même nombre pour chacun. Combien de mangues reçoit chaque ami ?`, q, [g * q - g, g + q, q + 1], `On partage en parts égales : ${g * q} ÷ ${g} = ${q}, car ${g} × ${q} = ${g * q}.`, { op: "div", a: g * q, b: g }, "🥭");
  }
  for (let i = 0; i < 8; i += 1) {
    const k = r.int(2, 5); const price = r.pick([100, 150, 200, 250, 300]);
    const spent = k * price;
    const pay = Math.ceil((spent + 1) / 500) * 500;
    emit(`pens-change-${i}`, "N5", 3, "courses : deux étapes", `Kalala achète ${k} stylos à ${price} FC chacun. Il paie avec ${pay} FC. Combien le vendeur lui rend-il ?`, pay - spent, [spent, pay - price, pay + spent], `Étape 1 : ${k} × ${price} = ${spent} FC. Étape 2 : ${pay} − ${spent} = ${pay - spent} FC.`, { op: "change", a: k, b: price, c: pay }, "🖊️");
  }
  return out;
}
