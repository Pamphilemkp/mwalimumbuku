import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const dir = join(dirname(fileURLToPath(import.meta.url)), "../migrations");
const files = readdirSync(dir).filter((name) => name.endsWith(".sql")).sort();
const sql = files.map((name) => readFileSync(join(dir, name), "utf8")).join("\n");

function tablesIn(pattern: RegExp): Set<string> {
  return new Set([...sql.matchAll(pattern)].map((m) => m[1].toLowerCase()));
}

const created = tablesIn(/create\s+table\s+(?:if\s+not\s+exists\s+)?public\.(\w+)/gi);
for (const dropped of tablesIn(/drop\s+table\s+(?:if\s+exists\s+)?public\.(\w+)/gi)) created.delete(dropped);
const secured = tablesIn(/alter\s+table\s+(?:only\s+)?public\.(\w+)\s+enable\s+row\s+level\s+security/gi);
const policies = tablesIn(/create\s+policy\s+(?:"[^"]+"|\w+)\s+on\s+public\.(\w+)/gi);

describe("row level security coverage (read from the migrations)", () => {
  it("enables row level security on every table created in the public schema", () => {
    assert.ok(created.size >= 40, `expected the real schema, found ${created.size} tables`);
    const missing = [...created].filter((table) => !secured.has(table)).sort();
    assert.deepEqual(missing, []);
  });

  it("never turns row level security off or forces it off", () => {
    assert.equal(/disable\s+row\s+level\s+security/i.test(sql), false);
    assert.equal(/no\s+force\s+row\s+level\s+security/i.test(sql), false);
  });

  it("gives every table at least one policy, except tables written only by trusted functions", () => {
    // Tables with RLS and no policy are readable and writable by nobody except SECURITY DEFINER
    // functions and the service role. This list is reviewed: each is written only server-side.
    const serverOnly = new Set(["payment_events", "email_deliveries", "game_attempts", "stripe_customer_links", "lc_activity_keys"]);
    const unprotected = [...created].filter((table) => !policies.has(table) && !serverOnly.has(table)).sort();
    assert.deepEqual(unprotected, []);
  });

  it("exposes anonymous write access only to the public contact form", () => {
    const anonGrants = [...sql.matchAll(/grant\s+([\w, ]+?)\s+on\s+(?:table\s+)?public\.(\w+)\s+to\s+[^;]*\banon\b/gi)];
    assert.deepEqual(
      anonGrants.map((m) => `${m[1].toLowerCase().trim()} on ${m[2].toLowerCase()}`),
      ["insert on contact_messages"],
    );
  });

  it("does not grant privileged functions to anonymous callers", () => {
    const anonExecute = [...sql.matchAll(/grant\s+execute\s+on\s+function\s+[^;]*\bto\s+[^;]*\banon\b/gi)];
    assert.deepEqual(anonExecute.map((m) => m[0].slice(0, 80)), []);
  });
});
