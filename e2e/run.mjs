// Copies the test harness into the app, starts `next dev`, runs the browser
// checks, then removes the harness again. Needs Playwright and Chromium.
import { spawn } from "node:child_process";
import { copyFileSync, mkdirSync, rmSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const target = path.join(root, "app/e2e-harness");
const port = process.env.E2E_PORT ?? "3123";

mkdirSync(target, { recursive: true });
copyFileSync(path.join(root, "e2e/games/harness-page.tsx"), path.join(target, "page.tsx"));
mkdirSync(path.join(target, "dashboard"), { recursive: true });
copyFileSync(path.join(root, "e2e/mobile/harness-dashboard.tsx"), path.join(target, "dashboard/page.tsx"));
mkdirSync(path.join(target, "gamespage"), { recursive: true });
copyFileSync(path.join(root, "e2e/games/harness-gamespage.tsx"), path.join(target, "gamespage/page.tsx"));
mkdirSync(path.join(target, "toolbox"), { recursive: true });
copyFileSync(path.join(root, "e2e/games/harness-toolbox.tsx"), path.join(target, "toolbox/page.tsx"));

mkdirSync(path.join(target, "phase20"), { recursive: true });
copyFileSync(path.join(root, "e2e/mobile/harness-phase20.tsx"), path.join(target, "phase20/page.tsx"));

const server = spawn("npx", ["next", "dev", "-p", port], {
  cwd: root,
  env: {
    ...process.env,
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL ?? "https://example.supabase.co",
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "test-key",
  },
  stdio: "ignore",
  detached: true,
});

function cleanup() {
  // The dev server is a child of npx: stop the whole process group so no server keeps the port.
  try { process.kill(-server.pid, "SIGTERM"); } catch {}
  rmSync(target, { recursive: true, force: true });
  // Generated type files still name the removed test pages and would break `npm run typecheck`.
  // The server may still be flushing files for a moment after it is stopped, so retry and never fail the run.
  for (const dir of [".next/dev", ".next/types"]) {
    try { rmSync(path.join(root, dir), { recursive: true, force: true, maxRetries: 10, retryDelay: 300 }); } catch {}
  }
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
  const which = process.argv[2] ?? "games/games.spec.mjs";
  const specPath = which.includes("/") ? path.join(root, "e2e", which) : path.join(root, "e2e/games", which);
  const run = spawn("node", [specPath, ...process.argv.slice(3)], {
    stdio: "inherit",
    env: { ...process.env, E2E_BASE: `http://localhost:${port}` },
  });
  const code = await new Promise((resolve) => run.on("exit", resolve));
  process.exitCode = code ?? 1;
} finally {
  cleanup();
}
