// A tiny stand-in for Supabase Auth + REST for the redirect-loop test. It accepts every token on
// /auth/v1/user (so the server believes the visitor is signed in) and makes the refresh endpoint
// hang, which is what a slow or unreachable auth service looks like to the browser.
import http from "node:http";

const port = Number(process.env.FAKE_PORT ?? 3999);
const uid = "11111111-1111-4111-8111-111111111111";
const hits = { token: 0, user: 0 };

http.createServer((req, res) => {
  const url = new URL(req.url, `http://localhost:${port}`);
  const cors = { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*", "content-type": "application/json" };
  if (req.method === "OPTIONS") { res.writeHead(204, cors); return res.end(); }
  if (url.pathname === "/__hits") { res.writeHead(200, cors); return res.end(JSON.stringify(hits)); }
  if (url.pathname === "/auth/v1/user") { hits.user += 1; res.writeHead(200, cors); return res.end(JSON.stringify({ id: uid, aud: "authenticated", role: "authenticated", email: "student@example.test", user_metadata: { full_name: "Élève" }, app_metadata: {} })); }
  if (url.pathname === "/auth/v1/token") { hits.token += 1; if (req.headers.origin) return; /* the browser waits forever */ res.writeHead(400, cors); return res.end(JSON.stringify({ error: "invalid_grant" })); /* the server fails fast */ }
  if (url.pathname === "/auth/v1/.well-known/jwks.json") { res.writeHead(200, cors); return res.end(JSON.stringify({ keys: [] })); }
  if (url.pathname.startsWith("/rest/v1/user_roles")) { res.writeHead(200, cors); return res.end(JSON.stringify([{ role: "student" }])); }
  if (url.pathname.startsWith("/rest/v1/")) { res.writeHead(200, { ...cors, "content-range": "0-0/0" }); return res.end("[]"); }
  res.writeHead(200, cors); res.end("{}");
}).listen(port, () => console.log(`fake supabase on ${port}`));
