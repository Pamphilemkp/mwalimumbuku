// Writes docs/learning-center/content-catalogue.md from lib/learning/content, so the catalogue always describes the
// content that is really seeded. `npm test` fails when the committed file is out of date.
// Run: node --experimental-strip-types scripts/generate-learning-docs.mts
import { writeFileSync } from "node:fs";
import { allActivities, allStories, MODULES } from "../lib/learning/content/index.ts";

export function buildCatalogue(): string {
  const activities = allActivities();
  const stories = allStories();
  const levels = ["N1", "N2", "N3", "N4", "N5", "N6"];
  const kind: Record<string, string> = { choice: "choix", order: "ordre", number: "nombre saisi" };
  const origin: Record<string, string> = { reference: "source fournie", computed: "calculé et vérifié par test", authored: "rédigé pour la bibliothèque" };
  const lines: string[] = [
    "# Catalogue de la bibliothèque éducative",
    "",
    "> Généré par `scripts/generate-learning-docs.mts` à partir de `lib/learning/content`. Ne pas modifier à la main.",
    "> Il décrit le contenu **fourni avec la livraison** (la graine de la base). Ce qui est réellement visible par les élèves",
    "> dépend du statut de publication : voir l'écran *Apprendre → Catalogue* qui lit la base en direct.",
    "",
    "Les niveaux **N1 à N6** sont une échelle de travail configurable, **pas un programme officiel**. Voir [administrator-guide.md](administrator-guide.md).",
    "",
    "## Résumé",
    "",
    `- ${activities.length} exercices dans ${MODULES.length} modules (${MODULES.filter((m) => m.subject === "reading").length} de lecture, ${MODULES.filter((m) => m.subject === "math").length} de mathématiques).`,
    `- ${activities.filter((a) => a.status === "published").length} exercices **publiés d'emblée** (source fournie ou calculés et vérifiés) ; ${activities.filter((a) => a.status === "in_review").length} **à relire** avant publication (texte rédigé pour la bibliothèque).`,
    `- ${stories.length} histoires illustrées (niveaux de lecture ${[...new Set(stories.map((s) => s.readingLevel))].sort().join(" et ")}), toutes **à relire**.`,
    "- Types d'exercice : choix (une réponse parmi plusieurs), ordre (remettre des syllabes ou des mots dans l'ordre), nombre saisi.",
    "- Formats d'apprentissage : exercices interactifs, histoires illustrées, lecture à voix haute (si l'appareil le permet), jeux éducatifs (existants). Les vidéos ne font pas partie de cette bibliothèque.",
    "",
    "## Modules",
    "",
    "| Module | Matière | Objectif | Compétence | Niveaux | Exercices | Publiés | Types |",
    "| --- | --- | --- | --- | --- | ---: | ---: | --- |",
  ];
  for (const m of MODULES) {
    const items = activities.filter((a) => a.module === m.slug);
    const kinds = [...new Set(items.map((a) => kind[a.kind]))].join(", ");
    lines.push(`| ${m.icon} ${m.titleFr} (\`${m.slug}\`) | ${m.subject === "reading" ? "Lecture" : "Mathématiques"} | ${m.objectiveFr} | ${m.skill} | ${m.levelMin}–${m.levelMax} | ${items.length} | ${items.filter((a) => a.status === "published").length} | ${kinds} |`);
  }
  lines.push("", "## Exercices par module et par niveau", "", `| Module | ${levels.join(" | ")} |`, `| --- | ${levels.map(() => "---:").join(" | ")} |`);
  for (const m of MODULES) lines.push(`| ${m.titleFr} | ${levels.map((l) => activities.filter((a) => a.module === m.slug && a.level === l).length || "–").join(" | ")} |`);
  lines.push("", "## Difficulté", "", "Chaque exercice a une difficulté 1 à 3 **dans son niveau** (1 = découverte, 3 = plus exigeant). Exemples :", "", "| Module | Difficulté 1 | Difficulté 2 | Difficulté 3 |", "| --- | --- | --- | --- |");
  const examples: Record<string, [string, string, string]> = {
    "reading-syllables": ["mots de 2 syllabes", "mots de 3 syllabes", "mots de 4 syllabes ou plus"],
    "reading-sentences": ["phrases de 5 mots ou moins", "6 à 7 mots", "8 mots ou plus"],
    "math-counting": ["jusqu'à 5", "jusqu'à 10", "jusqu'à 15"],
    "math-addition": ["jusqu'à 10 / 20 sans retenue", "jusqu'à 20 avec passage de la dizaine ; jusqu'à 100 sans retenue", "jusqu'à 100 avec retenue, résultat à saisir"],
    "math-tables": ["tables de 1, 2, 5 et 10", "tables de 3 et 4", "tables de 6 à 9 et mélange saisi"],
    "math-problems": ["une opération, petits nombres", "une opération, nombres plus grands", "deux étapes (monnaie)"],
  };
  for (const [slug, [a, b, c]] of Object.entries(examples)) lines.push(`| ${MODULES.find((m) => m.slug === slug)?.titleFr} | ${a} | ${b} | ${c} |`);
  lines.push("", "## Origine du contenu", "", "| Origine | Exercices | Statut à la livraison |", "| --- | ---: | --- |");
  for (const [key, label] of Object.entries(origin)) {
    const items = activities.filter((a) => a.origin === key);
    lines.push(`| ${label} | ${items.length} | ${items[0]?.status === "published" ? "publié" : "à relire"} |`);
  }
  lines.push("", "## Contenus issus de la source fournie", "", "Mots, syllabes, triplets et phrases fournis dans la demande, repris tels quels :", "", `- **Les syllabes** : ${activities.filter((a) => a.module === "reading-syllables" && a.origin === "reference").length} mots (ba-na-ne, to-ma-te, é-co-le, … per-ro-quet).`, `- **Le mot et l'image** : ${activities.filter((a) => a.module === "reading-word-image" && a.origin === "reference").length} triplets (poisson / poison / boisson, … souris / sourire / sourcil) ; les autres mots des triplets qui ont une image sont proposés à relire.`, `- **Les phrases** : ${activities.filter((a) => a.module === "reading-sentences" && a.origin === "reference").length} phrases (Maman prépare le pondu., … Grand-mère vend des bananes au marché.).`, "", "> Le fichier source `indexbfrom claude.html` n'était pas disponible au moment du développement : les dix textes de compréhension et les histoires de la source ne sont **pas** repris mot pour mot. Voir [source-import.md](source-import.md).", "", "## Histoires", "", "| Titre | Niveau de lecture | Niveau | Pages | Statut |", "| --- | :---: | :---: | ---: | --- |");
  for (const s of stories) lines.push(`| ${s.cover} ${s.title} | ${s.readingLevel} | ${s.level} | ${s.pages.length} | ${s.status === "published" ? "publié" : "à relire"} |`);
  lines.push("", "## Textes de compréhension", "", "| Texte | Niveau | Questions |", "| --- | :---: | ---: |");
  const titles = new Map<string, { level: string; n: number }>();
  for (const a of activities.filter((x) => x.module === "reading-comprehension")) {
    const t = a.payload.passageTitle as string;
    titles.set(t, { level: a.level, n: (titles.get(t)?.n ?? 0) + 1 });
  }
  for (const [title, v] of titles) lines.push(`| ${title} | ${v.level} | ${v.n} |`);
  lines.push("", "## Préférences proposées à l'élève", "", "Matières : lecture, mathématiques, français, anglais, sciences, culture générale (seules la lecture et les mathématiques ont du contenu ici). Objectifs : mieux lire, comprendre ce que je lis, orthographe, écriture, mathématiques, mémoire, concentration, apprendre à mon rythme. Formats : exercices, jeux, histoires, audio, vidéos, un mélange.", "");
  return lines.join("\n");
}

if (process.argv[1]?.endsWith("generate-learning-docs.mts")) {
  writeFileSync(new URL("../docs/learning-center/content-catalogue.md", import.meta.url), buildCatalogue());
  console.log("catalogue written");
}
