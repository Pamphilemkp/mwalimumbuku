export type Kind = "choice" | "order" | "number";
export type Origin = "reference" | "computed" | "authored" | "imported";
export type Status = "draft" | "in_review" | "approved" | "published" | "archived";

/** One activity as it is stored: what students see (payload) and the key only the database holds (answer). */
export type SeedActivity = {
  key: string;
  module: string;
  kind: Kind;
  level: string;
  difficulty: 1 | 2 | 3;
  topic: string;
  objective: string;
  instructions: string;
  prompt: string;
  media?: string;
  payload: Record<string, unknown>;
  answer: unknown;
  explanation: string;
  origin: Origin;
  status: Status;
  seconds: number;
};

export type SeedModule = {
  slug: string;
  subject: "reading" | "math";
  titleFr: string;
  titleEn: string;
  objectiveFr: string;
  objectiveEn: string;
  skill: string;
  icon: string;
  levelMin: string;
  levelMax: string;
  sort: number;
};

export type SeedStory = {
  slug: string;
  title: string;
  summary: string;
  cover: string;
  readingLevel: 1 | 2;
  level: string;
  origin: Origin;
  status: Status;
  pages: { body: string; illustration: string }[];
};

/** Small deterministic generator: the same seed always gives the same content, so the migration is stable. */
export function rng(seed: number) {
  let a = seed >>> 0;
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    int: (min: number, max: number) => min + Math.floor(next() * (max - min + 1)),
    pick: <T>(list: readonly T[]): T => list[Math.floor(next() * list.length)],
    shuffle: <T>(list: readonly T[]): T[] => {
      const copy = [...list];
      for (let i = copy.length - 1; i > 0; i -= 1) {
        const j = Math.floor(next() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
      }
      return copy;
    },
  };
}

/** Shuffle until the order differs from the original (for ordering activities). */
export function shuffledDifferent<T>(list: readonly T[], seed: number): T[] {
  const r = rng(seed);
  for (let i = 0; i < 20; i += 1) {
    const out = r.shuffle(list);
    if (out.some((item, index) => item !== list[index])) return out;
  }
  return [...list].reverse();
}

export const MODULES: SeedModule[] = [
  { slug: "reading-twin-letters", subject: "reading", titleFr: "Les lettres jumelles", titleEn: "Twin letters", objectiveFr: "Distinguer les lettres qui se ressemblent : b, d, p, q ; m, n ; f, t.", objectiveEn: "Tell apart letters that look alike: b, d, p, q; m, n; f, t.", skill: "discrimination visuelle", icon: "🔤", levelMin: "N1", levelMax: "N2", sort: 1 },
  { slug: "reading-syllables", subject: "reading", titleFr: "Les syllabes", titleEn: "Syllables", objectiveFr: "Assembler des syllabes pour former des mots.", objectiveEn: "Put syllables together to build words.", skill: "assemblage de syllabes", icon: "🧩", levelMin: "N1", levelMax: "N3", sort: 2 },
  { slug: "reading-word-image", subject: "reading", titleFr: "Le mot et l'image", titleEn: "The word and the picture", objectiveFr: "Associer un mot écrit à son image et distinguer des mots qui se ressemblent.", objectiveEn: "Match a written word to its picture and tell similar words apart.", skill: "lecture de mots", icon: "🖼️", levelMin: "N1", levelMax: "N2", sort: 3 },
  { slug: "reading-sounds", subject: "reading", titleFr: "Les sons", titleEn: "Sounds", objectiveFr: "Reconnaître les sons et les groupes de lettres : ou, on, an, oi, ch, in, é, eu, gn, ai, au, ill.", objectiveEn: "Recognise sounds and letter groups: ou, on, an, oi, ch, in, é, eu, gn, ai, au, ill.", skill: "phonologie", icon: "👂", levelMin: "N2", levelMax: "N3", sort: 4 },
  { slug: "reading-sentences", subject: "reading", titleFr: "Les phrases", titleEn: "Sentences", objectiveFr: "Remettre des mots dans l'ordre pour former une phrase qui a du sens.", objectiveEn: "Put words in order to make a sentence that makes sense.", skill: "construction de phrases", icon: "📝", levelMin: "N2", levelMax: "N4", sort: 5 },
  { slug: "reading-comprehension", subject: "reading", titleFr: "Je lis et je comprends", titleEn: "I read and I understand", objectiveFr: "Lire un court texte et répondre à des questions.", objectiveEn: "Read a short text and answer questions.", skill: "compréhension de lecture", icon: "📚", levelMin: "N2", levelMax: "N5", sort: 6 },
  { slug: "math-counting", subject: "math", titleFr: "Je compte", titleEn: "I count", objectiveFr: "Compter des objets et comprendre les quantités (jusqu'à 15).", objectiveEn: "Count objects and understand quantities (up to 15).", skill: "dénombrement", icon: "🔢", levelMin: "N1", levelMax: "N1", sort: 7 },
  { slug: "math-addition", subject: "math", titleFr: "Les additions", titleEn: "Addition", objectiveFr: "S'entraîner à additionner : jusqu'à 10, 20 puis 100.", objectiveEn: "Practise adding: up to 10, 20 and then 100.", skill: "addition", icon: "➕", levelMin: "N1", levelMax: "N3", sort: 8 },
  { slug: "math-subtraction", subject: "math", titleFr: "Les soustractions", titleEn: "Subtraction", objectiveFr: "S'entraîner à soustraire : jusqu'à 10, 20 puis 100.", objectiveEn: "Practise subtracting: up to 10, 20 and then 100.", skill: "soustraction", icon: "➖", levelMin: "N1", levelMax: "N3", sort: 9 },
  { slug: "math-compare", subject: "math", titleFr: "Plus grand, plus petit", titleEn: "Bigger, smaller", objectiveFr: "Comparer des nombres avec <, > et =.", objectiveEn: "Compare numbers with <, > and =.", skill: "comparaison de nombres", icon: "⚖️", levelMin: "N1", levelMax: "N4", sort: 10 },
  { slug: "math-tables", subject: "math", titleFr: "Les tables de multiplication", titleEn: "Multiplication tables", objectiveFr: "Apprendre les tables de 1 à 10, une table à la fois puis en mélange.", objectiveEn: "Learn the tables from 1 to 10, one at a time and then mixed.", skill: "multiplication", icon: "✖️", levelMin: "N3", levelMax: "N4", sort: 11 },
  { slug: "math-problems", subject: "math", titleFr: "Les petits problèmes", titleEn: "Little problems", objectiveFr: "Comprendre une situation et choisir la bonne opération.", objectiveEn: "Understand a situation and choose the right operation.", skill: "résolution de problèmes", icon: "🧮", levelMin: "N2", levelMax: "N5", sort: 12 },
];
