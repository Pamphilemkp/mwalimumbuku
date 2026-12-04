// A tiny stand-in for Supabase Auth + REST for the redirect-loop test. It accepts every token on
// /auth/v1/user (so the server believes the visitor is signed in) and makes the refresh endpoint
// hang, which is what a slow or unreachable auth service looks like to the browser.
import http from "node:http";
import { FIXTURES } from "./mock.mjs";
import { createLearningState, handleRest, handleRpc } from "./fake-learning.mjs";

const uid = "11111111-1111-4111-8111-111111111111";
const ROLE = process.env.FAKE_ROLE ?? "student";
const learning = createLearningState(process.env.FAKE_ROLE ?? "student");
const HANG_REFRESH = process.env.FAKE_HANG_REFRESH === "1";
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
function makeSession(ttl = 3600) {
  const exp = Math.floor(Date.now() / 1000) + ttl;
  const user = { id: uid, aud: "authenticated", role: "authenticated", email: "student@example.test", app_metadata: {}, user_metadata: { full_name: "Élève Exemple" }, created_at: new Date().toISOString(), updated_at: new Date().toISOString() };
  const jwt = `${b64({ alg: "HS256", typ: "JWT" })}.${b64({ sub: uid, role: "authenticated", exp, aud: "authenticated", email: user.email, user_metadata: user.user_metadata, session_id: "s1", aal: "aal1" })}.sig`;
  return { access_token: jwt, refresh_token: "refresh", token_type: "bearer", expires_in: ttl, expires_at: exp, user };
}

const port = Number(process.env.FAKE_PORT ?? 3999);
const hits = { token: 0, user: 0 };

http.createServer((req, res) => {
  const url = new URL(req.url, `http://localhost:${port}`);
  const cors = { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*", "content-type": "application/json" };
  if (req.method === "OPTIONS") { res.writeHead(204, cors); return res.end(); }
  if (url.pathname === "/__hits") { res.writeHead(200, cors); return res.end(JSON.stringify(hits)); }
  if (url.pathname === "/auth/v1/user") { hits.user += 1; res.writeHead(200, cors); return res.end(JSON.stringify({ id: uid, aud: "authenticated", role: "authenticated", email: "student@example.test", user_metadata: { full_name: "Élève" }, app_metadata: {} })); }
  if (url.pathname === "/auth/v1/token" && url.searchParams.get("grant_type") === "password") { hits.password = (hits.password ?? 0) + 1; res.writeHead(200, cors); return res.end(JSON.stringify(makeSession())); }
  if (url.pathname === "/auth/v1/token" && !HANG_REFRESH) { hits.refresh = (hits.refresh ?? 0) + 1; res.writeHead(200, cors); return res.end(JSON.stringify(makeSession())); }
  if (url.pathname === "/auth/v1/recover" || url.pathname === "/auth/v1/signup") {
    (hits.redirects ??= []).push({ path: url.pathname, redirect_to: url.searchParams.get("redirect_to") });
    res.writeHead(200, cors);
    return res.end(url.pathname.endsWith("signup") ? JSON.stringify({ id: uid, email: "new@example.test", identities: [{}], user_metadata: {} }) : "{}");
  }
  if (url.pathname === "/functions/v1/admin-create-user") {
    let raw = "";
    req.on("data", (c) => { raw += c; });
    req.on("end", () => {
      const body = JSON.parse(raw || "{}");
      (hits.created ??= []).push({ ...body, password: body.password ? "<set>" : undefined, auth: Boolean(req.headers.authorization) });
      res.writeHead(200, cors);
      res.end(body.email === "taken@example.test"
        ? JSON.stringify({ status: "failed", code: "exists", message: "An account with this email already exists." })
        : JSON.stringify({ status: "created", userId: uid, email: String(body.email).toLowerCase(), role: body.role }));
    });
    return;
  }
  if (url.pathname === "/auth/v1/logout") { res.writeHead(204, cors); return res.end(); }
  if (url.pathname === "/auth/v1/token") { hits.token += 1; if (req.headers.origin) return; /* the browser waits forever */ res.writeHead(400, cors); return res.end(JSON.stringify({ error: "invalid_grant" })); /* the server fails fast */ }
  if (url.pathname === "/auth/v1/.well-known/jwks.json") { res.writeHead(200, cors); return res.end(JSON.stringify({ keys: [] })); }
  if (url.pathname === "/__learning") { res.writeHead(200, cors); return res.end(JSON.stringify({ attempts: learning.attempts.length, publishedStories: learning.stories.filter((x) => x.status === "published").length, publishedProblems: learning.activities.filter((x) => x.module_slug === "math-problems" && x.status === "published").length, notifications: learning.notifications, prefs: learning.prefs })); }
  const learningTable = url.pathname.startsWith("/rest/v1/") ? url.pathname.split("/")[3] : "";
  const isLearningRpc = url.pathname.startsWith("/rest/v1/rpc/lc_");
  if (isLearningRpc || learningTable.startsWith("lc_")) {
    let raw = "";
    req.on("data", (c) => { raw += c; });
    req.on("end", () => {
      const body = raw ? JSON.parse(raw) : {};
      if (isLearningRpc) {
        const out = handleRpc(learning, url.pathname.split("/")[4], body);
        if (out && typeof out === "object" && out.error) { res.writeHead(400, cors); return res.end(JSON.stringify(out.error)); }
        res.writeHead(200, cors); return res.end(JSON.stringify(out ?? null));
      }
      const out = handleRest(learning, learningTable, url.searchParams, req.method, body, false);
      if (!out) { res.writeHead(404, cors); return res.end(JSON.stringify({ code: "42P01", message: "unknown table" })); }
      const object = (req.headers["accept"] ?? "").includes("vnd.pgrst.object");
      if (req.method !== "GET" && req.method !== "HEAD") { res.writeHead(out.status ?? 204, cors); return res.end(); }
      if (object) {
        if (!out.rows.length) { res.writeHead(406, cors); return res.end(JSON.stringify({ code: "PGRST116", message: "0 rows", details: "", hint: "" })); }
        res.writeHead(200, cors); return res.end(JSON.stringify(out.rows[0]));
      }
      res.writeHead(200, { ...cors, "content-range": `0-${Math.max(out.rows.length - 1, 0)}/${out.rows.length}` });
      res.end(JSON.stringify(out.rows));
    });
    return;
  }
  if (url.pathname.startsWith("/rest/v1/user_roles")) { res.writeHead(200, cors); return res.end(JSON.stringify([{ role: ROLE }])); }
  if (url.pathname.startsWith("/rest/v1/")) {
    const table = url.pathname.split("/")[3];
    if (url.pathname.includes("/rpc/")) { res.writeHead(200, cors); return res.end("[]"); }
    const rows = FIXTURES[table] ?? [];
    const object = (req.headers["accept"] ?? "").includes("vnd.pgrst.object");
    if (req.method !== "GET") { res.writeHead(201, cors); return res.end("[]"); }
    if (object) { if (!rows.length) { res.writeHead(406, cors); return res.end(JSON.stringify({ code: "PGRST116", message: "0 rows", details: "", hint: "" })); } res.writeHead(200, cors); return res.end(JSON.stringify(rows[0])); }
    res.writeHead(200, { ...cors, "content-range": `0-${Math.max(rows.length - 1, 0)}/${rows.length}` }); return res.end(JSON.stringify(rows));
  }
  res.writeHead(200, cors); res.end("{}");
}).listen(port, () => console.log(`fake supabase on ${port}`));
