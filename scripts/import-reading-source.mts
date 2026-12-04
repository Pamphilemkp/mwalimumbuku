// Turns a JSON file of reading material into a migration that adds it to the learning center as content
// "to review" (status in_review, origin imported). Nothing is published automatically.
//
//   node --experimental-strip-types scripts/import-reading-source.mts source.json > supabase/migrations/<timestamp>_import_reading.sql
//
// The JSON format is documented in docs/learning-center/source-import.md.
import { readFileSync } from "node:fs";

type Page = { body: string; illustration?: string };
type Story = { slug: string; title: string; summary?: string; cover?: string; readingLevel: number; level?: string; pages: Page[] };
type Question = { prompt: string; options: string[]; answer: string; explanation?: string };
type Passage = { slug: string; title: string; emoji?: string; level?: string; text: string; questions: Question[] };
export type Source = { stories?: Story[]; passages?: Passage[] };

const TAG = "$q$";
const q = (value: string) => {
  if (value.includes(TAG)) throw new Error("text contains the quote tag");
  return `${TAG}${value}${TAG}`;
};
const SLUG = /^[a-z0-9-]{3,80}$/;

/** Checks the whole file first, so a bad import fails with a clear list instead of a half-written migration. */
export function validateSource(source: Source): string[] {
  const problems: string[] = [];
  const seen = new Set<string>();
  for (const s of source.stories ?? []) {
    if (!SLUG.test(s.slug)) problems.push(`story "${s.slug}": slug must be 3-80 lowercase letters, digits or dashes`);
    if (seen.has(s.slug)) problems.push(`story "${s.slug}": duplicate slug`);
    seen.add(s.slug);
    if (!Number.isInteger(s.readingLevel) || s.readingLevel < 1 || s.readingLevel > 6) problems.push(`story "${s.slug}": readingLevel must be 1 to 6`);
    if (!s.title || s.title.length > 120) problems.push(`story "${s.slug}": title is required (max 120)`);
    if (!Array.isArray(s.pages) || s.pages.length < 1 || s.pages.length > 40) problems.push(`story "${s.slug}": 1 to 40 pages`);
    for (const [i, p] of (s.pages ?? []).entries()) if (!p.body || p.body.length > 1200) problems.push(`story "${s.slug}" page ${i + 1}: body is required (max 1200)`);
  }
  for (const p of source.passages ?? []) {
    if (!SLUG.test(p.slug)) problems.push(`passage "${p.slug}": invalid slug`);
    if (!p.text || !p.title) problems.push(`passage "${p.slug}": title and text are required`);
    if (!Array.isArray(p.questions) || p.questions.length === 0) problems.push(`passage "${p.slug}": needs questions`);
    for (const [i, qn] of (p.questions ?? []).entries()) {
      if (!Array.isArray(qn.options) || qn.options.length < 2 || qn.options.length > 6 || new Set(qn.options).size !== qn.options.length) problems.push(`passage "${p.slug}" question ${i + 1}: 2 to 6 distinct options`);
      else if (!qn.options.includes(qn.answer)) problems.push(`passage "${p.slug}" question ${i + 1}: the answer must be one of the options`);
    }
  }
  return problems;
}

export function buildImportSql(source: Source): string {
  const problems = validateSource(source);
  if (problems.length) throw new Error(`The source file has problems:\n- ${problems.join("\n- ")}`);
  const out: string[] = ["-- Imported reading material (status in_review, origin imported). Review and publish it from Apprendre → Gérer les contenus.", ""];
  const stories = source.stories ?? [];
  if (stories.length) {
    out.push(
      "INSERT INTO public.lc_stories (slug, title_fr, summary_fr, cover, reading_level, level_code, status, origin) VALUES",
      stories.map((s) => `  (${q(s.slug)}, ${q(s.title)}, ${q(s.summary ?? "")}, ${q(s.cover ?? "📖")}, ${s.readingLevel}, ${q(s.level ?? (s.readingLevel >= 2 ? "N2" : "N1"))}, 'in_review', 'imported')`).join(",\n"),
      "ON CONFLICT (slug) DO NOTHING;",
      "",
      "INSERT INTO public.lc_story_pages (story_slug, page_no, body, illustration) VALUES",
      stories.flatMap((s) => s.pages.map((p, n) => `  (${q(s.slug)}, ${n + 1}, ${q(p.body)}, ${q(p.illustration ?? "")})`)).join(",\n"),
      "ON CONFLICT (story_slug, page_no) DO NOTHING;",
      "",
    );
  }
  const items = (source.passages ?? []).flatMap((p) => p.questions.map((qn, i) => ({ p, qn, key: `reading-comprehension:${p.slug}:${i + 1}` })));
  if (items.length) {
    out.push(
      "INSERT INTO public.lc_activities (id, external_key, module_slug, kind, level_code, difficulty, topic, objective, instructions, prompt, media, payload, explanation, est_seconds, status, origin) VALUES",
      items.map(({ p, qn, key }) => `  (md5('lc:' || ${q(key)})::uuid, ${q(key)}, 'reading-comprehension', 'choice', ${q(p.level ?? "N2")}, 1, ${q(p.title)}, 'Comprendre un court texte', 'Lis le texte, puis réponds à la question.', ${q(qn.prompt)}, ${p.emoji ? q(p.emoji) : "NULL"}, ${q(JSON.stringify({ options: qn.options, passage: p.text, passageTitle: p.title }))}::jsonb, ${q(qn.explanation ?? "")}, 60, 'in_review', 'imported')`).join(",\n"),
      "ON CONFLICT (external_key) DO NOTHING;",
      "",
      "INSERT INTO public.lc_activity_keys (activity_id, answer) VALUES",
      items.map(({ qn, key }) => `  (md5('lc:' || ${q(key)})::uuid, ${q(JSON.stringify(qn.answer))}::jsonb)`).join(",\n"),
      "ON CONFLICT (activity_id) DO NOTHING;",
      "",
    );
  }
  return out.join("\n");
}

if (process.argv[1]?.endsWith("import-reading-source.mts")) {
  const file = process.argv[2];
  if (!file) {
    console.error("Usage: node --experimental-strip-types scripts/import-reading-source.mts source.json > migration.sql");
    process.exit(2);
  }
  try {
    process.stdout.write(buildImportSql(JSON.parse(readFileSync(file, "utf8")) as Source));
  } catch (error) {
    console.error(String((error as Error).message));
    process.exit(1);
  }
}
