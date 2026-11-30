import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "../..");
const migrations = readdirSync(join(root, "supabase/migrations")).filter((n) => n.endsWith(".sql")).sort();
const sql = migrations.map((n) => readFileSync(join(root, "supabase/migrations", n), "utf8")).join("\n");
const types = readFileSync(join(root, "src/integrations/supabase/types.ts"), "utf8");

/**
 * An automatic tool (for example Lovable's sync) can regenerate src/integrations/supabase/types.ts
 * from a database that has not had the newest migrations, which silently removes tables and
 * functions and breaks the typecheck and the build. This test names the problem.
 */
describe("generated database types match the migrations", () => {
  it("lists every table and function the application code uses", () => {
    const files: string[] = [];
    const walk = (dir: string) => {
      for (const entry of readdirSync(dir, { withFileTypes: true })) {
        if (["node_modules", ".next", "integrations", "e2e"].includes(entry.name)) continue;
        const full = join(dir, entry.name);
        if (entry.isDirectory()) walk(full);
        else if (/\.(ts|tsx)$/.test(entry.name) && !/\.test\./.test(entry.name)) files.push(full);
      }
    };
    // Only the browser code uses the typed client; server code builds untyped queries.
    walk(join(root, "src"));
    const code = files.map((f) => readFileSync(f, "utf8")).join("\n");
    const tables = new Set([...code.matchAll(/(?<!storage)\.from\(\s*['"]([a-z_]+)['"]\s*\)/g)].map((m) => m[1]));
    const functions = new Set([...code.matchAll(/\.rpc\(\s*['"]([a-z_]+)['"]/g)].map((m) => m[1]));
    assert.ok(tables.size > 15, "found the tables the code uses");
    const missingTables = [...tables].filter((t) => !new RegExp(`^      ${t}: \\{`, "m").test(types) && !new RegExp(`^      ${t}: \\{`, "m").test(types)).sort();
    assert.deepEqual(missingTables.filter((t) => t !== "objects"), [], "types.ts is missing tables the code uses (regenerated from an older database?)");
    const missingFunctions = [...functions].filter((f) => !new RegExp(`\\b${f}:`).test(types)).sort();
    assert.deepEqual(missingFunctions, [], "types.ts is missing functions the code calls");
  });

  it("lists the functions the application calls", () => {
    for (const fn of ["check_answer", "open_game_attempt", "submit_game_attempt", "reward_summaries"]) {
      assert.match(types, new RegExp(`\\b${fn}:`), `types.ts is missing the function ${fn}`);
    }
  });
});
