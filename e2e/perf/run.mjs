// Builds with the test harness pages, starts a production server, runs perf.mjs, then cleans up.
import { spawn, spawnSync } from "node:child_process";
import { copyFileSync, mkdirSync, rmSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const target = path.join(root, "app/e2e-harness");
const port = process.env.E2E_PORT ?? "3200";
const env = {
  ...process.env,
  NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL ?? "https://example.supabase.co",
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "test-key",
};
// HARNESS=0 builds without the test pages, which is the build that is actually deployed.
if (process.env.HARNESS !== "0") {
  mkdirSync(path.join(target, "dashboard"), { recursive: true });
  copyFileSync(path.join(root, "e2e/mobile/harness-dashboard.tsx"), path.join(target, "dashboard/page.tsx"));
}
let server;
const cleanup = () => { try { if (server) process.kill(-server.pid, "SIGTERM"); } catch {} rmSync(target, { recursive: true, force: true }); try { rmSync(path.join(root, ".next"), { recursive: true, force: true, maxRetries: 10, retryDelay: 300 }); } catch {} };
process.on("exit", cleanup);
try {
  const build = spawnSync("npx", ["next", "build"], { cwd: root, env, stdio: "inherit" });
  if (build.status !== 0) throw new Error("build failed");
  server = spawn("npx", ["next", "start", "-p", port], { cwd: root, env, stdio: "ignore", detached: true });
  for (let i = 0; i < 60; i += 1) {
    try { if ((await fetch(`http://localhost:${port}/robots.txt`)).ok) break; } catch {}
    await new Promise((r) => setTimeout(r, 1000));
  }
  const which = process.argv[2] ?? "perf/perf.mjs";
  const run = spawn("node", [path.join(root, "e2e", which)], { stdio: "inherit", env: { ...env, E2E_BASE: `http://localhost:${port}` } });
  process.exitCode = await new Promise((r) => run.on("exit", r));
} finally {
  cleanup();
}
