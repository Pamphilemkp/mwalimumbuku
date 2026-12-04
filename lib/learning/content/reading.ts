import { rng, shuffledDifferent, type SeedActivity } from "./types.ts";

const base = { origin: "authored", status: "in_review" } as const;

// ------------------------------------------------------------------ Les lettres jumelles
// word, emoji, the letter that is hidden. Only one of the offered letters makes a real word.
const TWIN: { group: "bdpq" | "mn" | "ft"; word: string; emoji: string; letter: string }[] = [
  ...[["ballon", "🎈"], ["banane", "🍌"], ["bateau", "⛵"], ["bonbon", "🍬"], ["bébé", "👶"]].map(([word, emoji]) => ({ group: "bdpq" as const, word, emoji, letter: "b" })),
  ...[["dent", "🦷"], ["doigt", "☝️"], ["dé", "🎲"], ["drapeau", "🚩"], ["dauphin", "🐬"]].map(([word, emoji]) => ({ group: "bdpq" as const, word, emoji, letter: "d" })),
  ...[["pomme", "🍎"], ["poule", "🐔"], ["pied", "🦶"], ["porte", "🚪"], ["poisson", "🐟"], ["plume", "🪶"], ["pizza", "🍕"]].map(([word, emoji]) => ({ group: "bdpq" as const, word, emoji, letter: "p" })),
  ...[["masque", "🎭"], ["casque", "⛑️"], ["disque", "💿"], ["moustique", "🦟"], ["bouquet", "💐"], ["raquette", "🎾"]].map(([word, emoji]) => ({ group: "bdpq" as const, word, emoji, letter: "q" })),
  ...[["maison", "🏠"], ["mouton", "🐑"], ["mangue", "🥭"]].map(([word, emoji]) => ({ group: "mn" as const, word, emoji, letter: "m" })),
  ...[["lune", "🌙"], ["nez", "👃"], ["nuage", "☁️"], ["nid", "🪺"]].map(([word, emoji]) => ({ group: "mn" as const, word, emoji, letter: "n" })),
  ...[["feu", "🔥"], ["fleur", "🌸"], ["fromage", "🧀"], ["fraise", "🍓"], ["fourmi", "🐜"]].map(([word, emoji]) => ({ group: "ft" as const, word, emoji, letter: "f" })),
  ...[["tomate", "🍅"], ["tigre", "🐯"], ["tortue", "🐢"], ["tambour", "🥁"], ["tasse", "☕"], ["train", "🚆"], ["tulipe", "🌷"]].map(([word, emoji]) => ({ group: "ft" as const, word, emoji, letter: "t" })),
];

const SHAPE: Record<string, string> = {
  b: "Le b a sa tige à gauche et son ventre à droite.",
  d: "Le d a son ventre à gauche et sa tige à droite.",
  p: "Le p a sa tige qui descend et son ventre en haut à droite.",
  q: "Le q a sa tige qui descend et son ventre en haut à gauche.",
  m: "Le m a trois jambes : deux bosses.",
  n: "Le n a deux jambes : une bosse.",
  f: "Le f a une barre en haut qui se courbe et une barre au milieu.",
  t: "Le t est une petite croix : une barre droite et une barre au milieu.",
};

export function twinLetters(): SeedActivity[] {
  const r = rng(101);
  return TWIN.flatMap((item, index) => {
    const at = item.word.indexOf(item.letter);
    const blank = `${item.word.slice(0, at)}_${item.word.slice(at + 1)}`;
    const pair = item.group === "bdpq" ? ("bd".includes(item.letter) ? ["b", "d"] : ["p", "q"]) : item.group === "mn" ? ["m", "n"] : ["f", "t"];
    const quad = item.group === "bdpq" ? ["b", "d", "p", "q"] : pair;
    const make = (options: string[], difficulty: 1 | 2 | 3, suffix: string): SeedActivity => ({
      key: `reading-twin-letters:${item.word}:${suffix}`,
      module: "reading-twin-letters",
      kind: "choice",
      level: difficulty === 1 ? "N1" : "N2",
      difficulty,
      topic: item.group === "bdpq" ? "b d p q" : item.group === "mn" ? "m n" : "f t",
      objective: "Distinguer des lettres qui se ressemblent",
      instructions: "Regarde l'image. Quelle lettre manque ?",
      prompt: blank,
      media: item.emoji,
      payload: { options: r.shuffle(options) },
      answer: item.letter,
      explanation: `Le mot est « ${item.word} » : il s'écrit avec la lettre « ${item.letter} ». ${SHAPE[item.letter]}`,
      seconds: 20,
      ...base,
    });
    const items = [make(pair, 1, "a")];
    if (quad.length === 4 && index % 2 === 0) items.push(make(quad, 2, "b"));
    return items;
  });
}

// ------------------------------------------------------------------ Les syllabes
const SYLL: { syllables: string[]; emoji: string; ref: boolean }[] = [
  ["ba-na-ne", "🍌"], ["to-ma-te", "🍅"], ["é-co-le", "🏫"], ["vé-lo", "🚲"], ["li-vre", "📚"], ["so-leil", "☀️"], ["ca-mion", "🚚"], ["a-na-nas", "🍍"], ["tor-tue", "🐢"], ["é-lé-phant", "🐘"],
  ["li-on", "🦁"], ["cro-co-dile", "🐊"], ["man-gue", "🥭"], ["a-vo-cat", "🥑"], ["la-pin", "🐰"], ["pa-pil-lon", "🦋"], ["bal-lon", "🎈"], ["cra-yon", "✏️"], ["en-fant", "🧒"], ["per-ro-quet", "🦜"],
].map(([w, emoji]) => ({ syllables: w.split("-"), emoji, ref: true })).concat(
  [["cho-co-lat", "🍫"], ["ci-tron", "🍋"], ["pou-let", "🍗"], ["pois-son", "🐟"], ["ba-teau", "⛵"], ["mou-ton", "🐑"], ["ca-nard", "🦆"], ["che-val", "🐴"], ["ro-se", "🌹"], ["ma-man", "👩"],
   ["fro-mage", "🧀"], ["fu-sée", "🚀"], ["gâ-teau", "🍰"], ["sou-ris", "🐭"], ["ba-lai", "🧹"], ["lu-ne", "🌙"], ["é-toi-le", "⭐"], ["a-vion", "✈️"], ["pa-ra-pluie", "☔"], ["ro-bi-net", "🚰"]]
    .map(([w, emoji]) => ({ syllables: w.split("-"), emoji, ref: false })),
);

export function syllables(): SeedActivity[] {
  return SYLL.map((item, index) => {
    const n = item.syllables.length;
    const word = item.syllables.join("");
    const difficulty = n <= 2 ? 1 : n === 3 ? 2 : 3;
    return {
      key: `reading-syllables:${word}`,
      module: "reading-syllables",
      kind: "order" as const,
      level: n <= 2 ? "N1" : n === 3 ? "N2" : "N3",
      difficulty: difficulty as 1 | 2 | 3,
      topic: `${n} syllabes`,
      objective: "Assembler des syllabes pour former un mot",
      instructions: "Touche les syllabes dans le bon ordre pour écrire le mot de l'image.",
      prompt: "Quel est ce mot ?",
      media: item.emoji,
      payload: { tokens: shuffledDifferent(item.syllables, 200 + index), joiner: "" },
      answer: item.syllables,
      explanation: `Le mot est « ${word} » : ${item.syllables.join(" – ")}.`,
      seconds: 30,
      origin: item.ref ? ("reference" as const) : ("authored" as const),
      status: item.ref ? ("published" as const) : ("in_review" as const),
    };
  });
}

// ------------------------------------------------------------------ Le mot et l'image
const TRIPLETS: { words: [string, string, string]; emoji: [string, string?, string?] }[] = [
  { words: ["poisson", "poison", "boisson"], emoji: ["🐟"] },
  { words: ["maison", "raison", "saison"], emoji: ["🏠"] },
  { words: ["poule", "boule", "foule"], emoji: ["🐔"] },
  { words: ["pain", "bain", "main"], emoji: ["🍞", "🛁", "✋"] },
  { words: ["voiture", "toiture", "ceinture"], emoji: ["🚗"] },
  { words: ["arbre", "ombre", "sabre"], emoji: ["🌳"] },
  { words: ["chèvre", "lèvre", "fièvre"], emoji: ["🐐", "👄"] },
  { words: ["rose", "rase", "ruse"], emoji: ["🌹"] },
  { words: ["vache", "tache", "hache"], emoji: ["🐄", undefined, "🪓"] },
  { words: ["porte", "poste", "forte"], emoji: ["🚪"] },
  { words: ["chat", "chant", "char"], emoji: ["🐱"] },
  { words: ["clé", "clou", "blé"], emoji: ["🔑", "🔩", "🌾"] },
  { words: ["ours", "tours", "cours"], emoji: ["🐻"] },
  { words: ["lit", "lot", "riz"], emoji: ["🛏️", undefined, "🍚"] },
  { words: ["chaussette", "chouette", "sucette"], emoji: ["🧦", "🦉", "🍭"] },
  { words: ["gâteau", "bateau", "râteau"], emoji: ["🍰", "⛵"] },
  { words: ["renard", "canard", "regard"], emoji: ["🦊", "🦆", "👀"] },
  { words: ["souris", "sourire", "sourcil"], emoji: ["🐭", "😀"] },
];

export function wordImage(): SeedActivity[] {
  const r = rng(303);
  return TRIPLETS.flatMap((triplet) =>
    triplet.words.flatMap((word, i) => {
      const emoji = triplet.emoji[i];
      if (!emoji) return [];
      const reference = i === 0;
      return [{
        key: `reading-word-image:${word}`,
        module: "reading-word-image",
        kind: "choice" as const,
        level: "N1",
        difficulty: (i === 0 ? 1 : 2) as 1 | 2 | 3,
        topic: triplet.words.join(" / "),
        objective: "Associer un mot écrit à son image",
        instructions: "Regarde l'image. Touche le mot qui lui correspond.",
        prompt: "Quel mot va avec l'image ?",
        media: emoji,
        payload: { options: r.shuffle([...triplet.words]) },
        answer: word,
        explanation: `L'image montre « ${word} ». Attention aux mots qui se ressemblent : ${triplet.words.filter((w) => w !== word).map((w) => `« ${w} »`).join(" et ")} sont d'autres mots.`,
        seconds: 20,
        origin: reference ? ("reference" as const) : ("authored" as const),
        status: reference ? ("published" as const) : ("in_review" as const),
      }];
    }),
  );
}

// ------------------------------------------------------------------ Les sons
export const SOUNDS: Record<string, { contains: [string, string][]; avoid: string[] }> = {
  ou: { contains: [["bouche", "👄"], ["loup", "🐺"], ["roue", "🛞"], ["mouton", "🐑"], ["souris", "🐭"], ["jour", "🌞"]], avoid: ["ou"] },
  on: { contains: [["ballon", "🎈"], ["maison", "🏠"], ["savon", "🧼"], ["citron", "🍋"], ["bonbon", "🍬"], ["melon", "🍈"]], avoid: ["on", "om"] },
  an: { contains: [["maman", "👩"], ["banane", "🍌"], ["orange", "🍊"], ["plante", "🌱"], ["manteau", "🧥"], ["éléphant", "🐘"]], avoid: ["an", "en", "am", "em"] },
  oi: { contains: [["oiseau", "🐦"], ["poisson", "🐟"], ["voiture", "🚗"], ["étoile", "⭐"], ["trois", "3️⃣"], ["roi", "👑"]], avoid: ["oi", "oy"] },
  ch: { contains: [["chat", "🐱"], ["chien", "🐶"], ["cheval", "🐴"], ["chaussure", "👟"], ["vache", "🐄"], ["bouche", "👄"]], avoid: ["ch"] },
  in: { contains: [["lapin", "🐰"], ["jardin", "🌿"], ["matin", "🌅"], ["sapin", "🌲"], ["moulin", "⚙️"], ["cousin", "🧒"]], avoid: ["in", "im", "yn"] },
  "é": { contains: [["bébé", "👶"], ["école", "🏫"], ["vélo", "🚲"], ["café", "☕"], ["été", "☀️"], ["fée", "🧚"]], avoid: ["é", "è", "ê", "er", "ez", "ai", "et", "ë"] },
  eu: { contains: [["feu", "🔥"], ["bleu", "💙"], ["fleur", "🌸"], ["heure", "🕐"], ["neuf", "9️⃣"], ["peur", "😨"]], avoid: ["eu", "œu", "œ"] },
  gn: { contains: [["montagne", "⛰️"], ["champignon", "🍄"], ["ligne", "📏"], ["agneau", "🐑"], ["baignoire", "🛁"], ["araignée", "🕷️"]], avoid: ["gn"] },
  ai: { contains: [["lait", "🥛"], ["chaise", "🪑"], ["fraise", "🍓"], ["balai", "🧹"], ["maison", "🏠"], ["mais", "🌽"]], avoid: ["ai", "ei", "è", "ê", "et"] },
  au: { contains: [["auto", "🚗"], ["jaune", "💛"], ["chaud", "🔥"], ["haut", "🔝"], ["sauter", "🤸"], ["autre", "➡️"]], avoid: ["au", "eau", "o", "ô"] },
  ill: { contains: [["fille", "👧"], ["famille", "👪"], ["papillon", "🦋"], ["coquillage", "🐚"], ["billet", "🎫"], ["grenouille", "🐸"], ["abeille", "🐝"]], avoid: ["ill"] },
};

/** Words that contain none of the sounds above in a confusing way: safe wrong answers. */
export const NEUTRAL = ["table", "livre", "stylo", "radio", "lapis", "pluie", "singe", "tapis", "sac", "fil", "mur", "rue", "pied", "lune", "nuit", "sel", "sol", "bus", "dos", "vite", "mare", "rire", "dire", "cube", "vert", "ver", "banc"];

export function sounds(): SeedActivity[] {
  const r = rng(404);
  return Object.entries(SOUNDS).flatMap(([sound, data]) =>
    data.contains.slice(0, 4).map(([word, emoji], i) => {
      const pool = NEUTRAL.filter((w) => !data.avoid.some((bad) => w.includes(bad)));
      const wrong = r.shuffle(pool).slice(0, 2);
      return {
        key: `reading-sounds:${sound}:${word}`,
        module: "reading-sounds",
        kind: "choice" as const,
        level: sound.length === 1 || ["ou", "on", "an", "ch"].includes(sound) ? "N2" : "N3",
        difficulty: (i < 2 ? 1 : 2) as 1 | 2 | 3,
        topic: `son « ${sound} »`,
        objective: `Reconnaître le son « ${sound} »`,
        instructions: "Lis les trois mots. Touche celui où tu entends le son demandé.",
        prompt: `Quel mot contient le son « ${sound} » ?`,
        media: emoji,
        payload: { options: r.shuffle([word, ...wrong]), sound },
        answer: word,
        explanation: `Dans « ${word} », on écrit « ${sound} » et on entend le son « ${sound} ».`,
        seconds: 25,
        ...base,
      };
    }),
  );
}

// ------------------------------------------------------------------ Les phrases
const REF_SENTENCES = [
  "Maman prépare le pondu.", "Le chat dort sous la table.", "Je vais à l'école à pied.", "Papa lit un livre.", "Nous mangeons du poisson.",
  "Le fleuve Congo est très grand.", "Kiese joue au ballon avec ses amis.", "Le soleil brille dans le ciel.", "Le coq chante le matin.", "Ma sœur balaie la cour.",
  "Je mange une mangue sucrée.", "Le bus est plein de monde.", "Il pleut beaucoup aujourd'hui.", "Paul met ses chaussures neuves.", "La chèvre mange de l'herbe.",
  "Le maître écrit au tableau.", "Je bois de l'eau fraîche.", "La nuit, les étoiles brillent.", "Les enfants chantent en classe.", "Grand-mère vend des bananes au marché.",
];
const NEW_SENTENCES = [
  "Le marché de Kinshasa est très animé.", "Ma mère cuisine du manioc.", "Le petit garçon range son cartable.", "Mon père conduit un taxi.", "Les poules picorent dans la cour.",
  "Nous jouons au football après la classe.", "La pirogue traverse le fleuve.", "Le papillon vole au-dessus des fleurs.", "Tshala porte une robe jaune.", "Le chien garde la maison.",
  "Ilunga arrose le jardin le soir.", "La maîtresse lit une histoire aux enfants.", "Il fait chaud à midi.", "Mon frère répare son vélo.", "Les mangues sont mûres en été.",
  "J'aime écouter la radio avec grand-père.", "Le train arrive à la gare.", "Les élèves rangent leurs cahiers.", "La lune éclaire le village.", "Je lave mes mains avant de manger.",
];

export function sentences(): SeedActivity[] {
  return [...REF_SENTENCES.map((s) => ({ s, ref: true })), ...NEW_SENTENCES.map((s) => ({ s, ref: false }))].map(({ s, ref }, index) => {
    const tokens = s.split(" ");
    const n = tokens.length;
    return {
      key: `reading-sentences:${index + 1}`,
      module: "reading-sentences",
      kind: "order" as const,
      level: n <= 5 ? "N2" : n <= 7 ? "N3" : "N4",
      difficulty: (n <= 5 ? 1 : n <= 7 ? 2 : 3) as 1 | 2 | 3,
      topic: `${n} mots`,
      objective: "Construire une phrase qui a du sens",
      instructions: "Touche les mots dans le bon ordre pour écrire la phrase.",
      prompt: "Remets les mots dans l'ordre.",
      media: undefined,
      payload: { tokens: shuffledDifferent(tokens, 500 + index), joiner: " " },
      answer: tokens,
      explanation: `La phrase est : « ${s} ». Une phrase commence par une majuscule et finit par un point.`,
      seconds: 40,
      origin: ref ? ("reference" as const) : ("authored" as const),
      status: ref ? ("published" as const) : ("in_review" as const),
    };
  });
}
