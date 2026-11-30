// Dependency-free load generator for the Next.js server (pages, proxy and static assets).
// It does NOT exercise Supabase: point it only at a local or staging build, never at production,
// and never with real accounts. Example:
//   npm run build && npx next start -p 3200 &
//   node e2e/load/load.mjs --base http://localhost:3200 --users 500 --duration 60 --ramp 15
const arg = (name, fallback) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > -1 ? process.argv[i + 1] : fallback;
};
const BASE = arg("base", "http://localhost:3200");
const USERS = Number(arg("users", 100));
const DURATION = Number(arg("duration", 30)) * 1000;
const RAMP = Number(arg("ramp", 10)) * 1000;
const THINK = Number(arg("think", 1000));
if (!/^http:\/\/(localhost|127\.0\.0\.1)/.test(BASE) && !process.argv.includes("--allow-remote")) {
  console.error("Refusing to load-test a non-local host. Pass --allow-remote only for a dedicated staging site.");
  process.exit(2);
}

const PAGES = ["/", "/login", "/signup", "/students", "/parents", "/schools", "/how-it-works", "/about", "/mission", "/dashboard", "/dashboard/courses"];
const samples = [];
const errors = new Map();
let assets = [];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function hit(path, kind) {
  const t0 = performance.now();
  try {
    const res = await fetch(BASE + path, { redirect: "manual", headers: { "user-agent": "load-test", "accept-encoding": "gzip" } });
    const body = await res.arrayBuffer();
    const ms = performance.now() - t0;
    const ok = res.status < 400;
    samples.push({ kind, ms, ok, bytes: body.byteLength, status: res.status });
    if (!ok) errors.set(`${res.status} ${path}`, (errors.get(`${res.status} ${path}`) ?? 0) + 1);
    return { text: (kind === "page" || kind === "warmup") && res.status === 200 ? Buffer.from(body).toString("utf8") : "", ok };
  } catch (error) {
    samples.push({ kind, ms: performance.now() - t0, ok: false, bytes: 0, status: 0 });
    const key = `network ${String(error.cause?.code ?? error.message).slice(0, 40)}`;
    errors.set(key, (errors.get(key) ?? 0) + 1);
    return { text: "", ok: false };
  }
}

async function discoverAssets() {
  const { text } = await hit("/", "warmup");
  samples.length = 0;
  assets = [...new Set([...text.matchAll(/\/_next\/static\/[^"')\s]+\.(?:js|css)/g)].map((m) => m[0]))].slice(0, 6);
}

async function student(id, stopAt) {
  await sleep((RAMP * id) / USERS);
  while (performance.now() < stopAt) {
    const page = PAGES[Math.floor(Math.random() * PAGES.length)];
    await hit(page, "page");
    for (const asset of assets.slice(0, 3)) await hit(asset, "asset");
    await sleep(THINK * (0.5 + Math.random()));
  }
}

const pct = (arr, p) => (arr.length ? arr[Math.min(arr.length - 1, Math.floor((p / 100) * arr.length))] : 0);
await discoverAssets();
const start = performance.now();
const stopAt = start + RAMP + DURATION;
const sampler = setInterval(() => {}, 1000);
await Promise.all(Array.from({ length: USERS }, (_, i) => student(i, stopAt)));
clearInterval(sampler);
const wall = (performance.now() - start) / 1000;

for (const kind of ["page", "asset"]) {
  const rows = samples.filter((s) => s.kind === kind);
  const ms = rows.map((s) => s.ms).sort((a, b) => a - b);
  const failed = rows.filter((s) => !s.ok).length;
  console.log(`${kind.padEnd(5)} requests=${rows.length} failed=${failed} (${((failed / Math.max(rows.length, 1)) * 100).toFixed(2)}%) p50=${pct(ms, 50).toFixed(0)}ms p95=${pct(ms, 95).toFixed(0)}ms p99=${pct(ms, 99).toFixed(0)}ms max=${(ms.at(-1) ?? 0).toFixed(0)}ms`);
}
console.log(`virtual users=${USERS} ramp=${RAMP / 1000}s steady=${DURATION / 1000}s wall=${wall.toFixed(0)}s total requests=${samples.length} (${(samples.length / wall).toFixed(0)} req/s)`);
if (errors.size) console.log("errors:", Object.fromEntries(errors));
