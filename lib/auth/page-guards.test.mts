import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";

const ROOT = path.resolve(import.meta.dirname, "../..");
const DASHBOARD = path.join(ROOT, "app/(app)/dashboard");

function pages(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = path.join(dir, name);
    if (statSync(full).isDirectory()) return pages(full);
    return name === "page.tsx" ? [full] : [];
  });
}

const roles = (text: string | undefined) => (text ? [...text.matchAll(/"(\w+)"/g)].map((m) => m[1]).sort().join(",") : "");

describe("dashboard page guards", () => {
  const all = pages(DASHBOARD).map((file) => ({ file: path.relative(ROOT, file), source: readFileSync(file, "utf8") }));

  it("every page that limits roles in the UI also checks the role on the server with the same list", () => {
    const limited = all.filter((page) => /allowedRoles=\{\[/.test(page.source));
    assert.ok(limited.length >= 16, `expected role-limited pages, found ${limited.length}`);
    for (const page of limited) {
      const ui = roles(page.source.match(/allowedRoles=\{\[([^\]]*)\]/)?.[1]);
      const server = roles(page.source.match(/requireAccess\(\[([^\]]*)\]/)?.[1]);
      assert.notEqual(server, "", `${page.file} limits roles in the UI but has no requireAccess`);
      assert.equal(server, ui, `${page.file}: server roles (${server}) differ from UI roles (${ui})`);
    }
  });

  it("parent-only screens are parent-only on the server", () => {
    for (const name of ["children", "child-progress", "my-role"]) {
      const page = all.find((item) => item.file.endsWith(`dashboard/${name}/page.tsx`));
      assert.ok(page, `${name} page exists`);
      assert.match(page.source, /requireAccess\(\["parent"\]\)/, `${name} must require the parent role`);
    }
  });

  it("administration screens require the admin role", () => {
    for (const name of ["users", "settings", "assign-teachers", "manage-courses", "analytics", "announcements"]) {
      const page = all.find((item) => item.file.endsWith(`dashboard/${name}/page.tsx`));
      assert.ok(page, `${name} page exists`);
      assert.match(page.source, /requireAccess\(\["admin"\]\)/, `${name} must require the admin role`);
    }
  });
});
