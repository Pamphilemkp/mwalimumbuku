// Lists user-visible string literals that are not routed through translations.
// Usage: node scripts/find-literals.mjs [--max N]   (exit 1 if more than N, default 0)
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

const ROOTS = ["src/screens", "src/components", "features"];
const SKIP = /(DocsPage|ConfigNotice|ui\/loading|\.test\.|\/ui\/|translations|copy\.ts|\/landing\/|\.d\.ts|actions\.ts|auth\/(register|sign|update|request|require|redirect|privilege))/;
// Brand names, URLs, sample values and codes are the same in both languages.
const ALLOWED = /^(Mwalimu( Mbuku)?|Premium|Admin|Email|Mobile Money|Jean Dupont|Homework 1|STU-[^ ]*( ou nom\.\.\.)?|https?:\/\/.*|Swahili|Lingala|[A-Z][A-Za-z0-9]*(, [A-Z][A-Za-z0-9]*)+)$/;
const maxArg = process.argv.indexOf("--max");
const max = maxArg > 0 ? Number(process.argv[maxArg + 1]) : 0;

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) walk(path, out);
    else if (/\.tsx$/.test(name) && !SKIP.test(path)) out.push(path);
  }
  return out;
}

const hits = [];
for (const root of ROOTS) {
  for (const file of walk(root)) {
    const lines = readFileSync(file, "utf8").split("\n");
    lines.forEach((line, i) => {
      const trimmed = line.trim();
      if (/^(import|\/\/|\*|\/\*)/.test(trimmed) || /className=|href=|key=/.test(trimmed) && !/>[^<{]*[A-Za-z]{3,}[^<{]*</.test(trimmed)) return;
      const found = [];
      // text between tags: >Hello world<
      for (const m of line.matchAll(/>([^<>{}=]*[A-Za-zÀ-ÿ]{3,}[^<>{}=]*)</g)) if (/\s|^[A-Z]/.test(m[1].trim()) && !/^\s*$/.test(m[1])) found.push(m[1].trim());
      // text alone on a line, or after an icon: `Terminer`, `<Icon /> Suivant`
      const alone = trimmed.match(/^(?:<[A-Za-z][^>]*\/>\s*)?([A-ZÀ-Ý«][^<>{}=;()]*[a-zà-ÿ.!?:…])\s*(?:<[A-Za-z][^>]*\/>)?$/);
      if (alone && /^[A-ZÀ-Ý«]/.test(alone[1]) && !/^(return|const|let|import|export|case|default|type|interface|function|if|else|for|while|await|throw)\b/.test(alone[1]) && !/[a-z]\.[a-z]/.test(alone[1])) found.push(alone[1]);
      const afterIcon = trimmed.match(/\/>\s*([A-ZÀ-Ý][^<>{}=;]*[a-zà-ÿ.!?:…])\s*$/);
      if (afterIcon) found.push(afterIcon[1]);
      // attributes
      for (const m of line.matchAll(/\b(placeholder|title|aria-label|alt|label)="([^"{]*[A-Za-zÀ-ÿ]{3,}[^"]*)"/g)) found.push(m[2]);
      // toasts
      for (const m of line.matchAll(/toast\.(?:error|success|info|warning)\(\s*['"`]([^'"`$]*[A-Za-z]{3,}[^'"`]*)['"`]/g)) found.push(m[1]);
      for (const text of found) if (!ALLOWED.test(text) && !/search\.length|^Promise$|as Record$|\\$|[&|]{2}|\bRecord\b|isLoading|\bvoid\b/.test(text)) hits.push(`${file}:${i + 1}: ${text}`);
    });
  }
}
console.log(hits.join("\n"));
console.error(`\n${hits.length} literal(s) outside translations`);
if (hits.length > max) process.exit(1);
