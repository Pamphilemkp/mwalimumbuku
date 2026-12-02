// Redirect-loop / blinking check against the REAL server pages (not the harness).
// The server accepts the session; the browser cannot refresh it in time (auth endpoint hangs).
// Before the fix this bounced /dashboard -> /login -> /dashboard forever with the loader flashing.
// Needs the fake Supabase from fake-supabase.mjs on FAKE_PORT and the dev server pointed at it:
//   node e2e/mobile/fake-supabase.mjs &
//   NEXT_PUBLIC_SUPABASE_URL=http://localhost:3999 node e2e/run.mjs mobile/loop.spec.mjs
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { chromium } = require("playwright");

const BASE = process.env.E2E_BASE ?? "http://localhost:3123";
const uid = "11111111-1111-4111-8111-111111111111";
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
const exp = Math.floor(Date.now() / 1000) + 45; // inside the refresh margin: the browser must refresh
const jwt = `${b64({ alg: "HS256", typ: "JWT" })}.${b64({ sub: uid, role: "authenticated", exp, aud: "authenticated", email: "student@example.test", user_metadata: { full_name: "Élève" } })}.sig`;
const session = { access_token: jwt, refresh_token: "refresh", token_type: "bearer", expires_in: 45, expires_at: exp, user: { id: uid, aud: "authenticated", role: "authenticated", email: "student@example.test", app_metadata: {}, user_metadata: { full_name: "Élève" }, created_at: new Date().toISOString() } };

// The dev server compiles pages on first use; warm them so the 15 s window measures behaviour, not compile time.
for (const p of ["/login", "/dashboard"]) await fetch(`${BASE}${p}`, { redirect: "manual", signal: AbortSignal.timeout(120000) }).catch(() => {});

const browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
await context.addCookies([{ name: "sb-localhost-auth-token", value: "base64-" + b64(session), domain: "localhost", path: "/" }]);
const page = await context.newPage();
const visited = [];
page.on("crash", () => console.log("PAGE CRASHED"));
page.on("close", () => console.log("PAGE CLOSED"));
page.on("framenavigated", (f) => { if (f === page.mainFrame()) visited.push(new URL(f.url()).pathname + new URL(f.url()).search); });
await page.goto(`${BASE}/dashboard`, { waitUntil: "commit", timeout: 60000 }).catch((e) => console.log("goto:", String(e).slice(0, 200)));
await page.waitForTimeout(15000).catch((e) => console.log("wait:", String(e).slice(0, 120)));
const loginVisits = visited.filter((p) => p.startsWith("/login")).length;
const dashVisits = visited.filter((p) => p.startsWith("/dashboard")).length;
console.log("navigations:", visited.join(" -> "));
const failures = [];
if (loginVisits + dashVisits > 4) failures.push(`redirect loop: ${loginVisits + dashVisits} navigations between /dashboard and /login`);
const last = visited.at(-1) ?? "";
const form = await page.locator("input[type=email]").count().catch((e) => { console.log("count failed:", String(e).slice(0, 80)); return 0; });
const main = await page.locator("main").count().catch(() => 0);
if (!(form > 0 || main > 0)) failures.push(`nothing usable on screen after 15s at ${last} (still loading?)`);
await browser.close();
for (const f of failures) console.log("FAIL ", f);
console.log(failures.length ? "loop test FAILED" : "loop test passed");
process.exit(failures.length ? 1 : 0);
