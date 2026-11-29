// Copies the test harness into the app, starts `next dev`, runs the browser
// checks, then removes the harness again. Needs Playwright and Chromium.
import { spawn } from "node:child_process";
import { copyFileSync, mkdirSync, rmSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const target = path.join(root, "app/e2e-harness");
const port = process.env.E2E_PORT ?? "3123";

mkdirSync(target, { recursive: true });
copyFileSync(path.join(root, "e2e/games/harness-page.tsx"), path.join(target, "page.tsx"));
mkdirSync(path.join(target, "toolbox"), { recursive: true });
copyFileSync(path.join(root, "e2e/games/harness-toolbox.tsx"), path.join(target, "toolbox/page.tsx"));

const server = spawn("npx", ["next", "dev", "-p", port], {
  cwd: root,
  env: {
    ...process.env,
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL ?? "https://example.supabase.co",
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "test-key",
  },
  stdio: "ignore",
});

function cleanup() {
  server.kill("SIGTERM");
  rmSync(target, { recursive: true, force: true });
}
process.on("exit", cleanup);
process.on("SIGINT", () => process.exit(130));

async function ready() {
  for (let i = 0; i < 90; i += 1) {
    try {
      const r = await fetch(`http://localhost:${port}/e2e-harness?game=math`);
      if (r.ok) return;
    } catch {}
    await new Promise((r) => setTimeout(r, 1000));
  }
  throw new Error("dev server did not start");
}

try {
  await ready();
  const which = process.argv[2] ?? "games.spec.mjs";
  const run = spawn("node", [path.join(root, "e2e/games", which)], {
    stdio: "inherit",
    env: { ...process.env, E2E_BASE: `http://localhost:${port}` },
  });
  const code = await new Promise((resolve) => run.on("exit", resolve));
  process.exitCode = code ?? 1;
} finally {
  cleanup();
}
