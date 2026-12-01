import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { parseEmail, parseNewPassword, parsePasswordForSignIn } from "./validation.ts";
import { resolvePublicOrigin } from "./origin.ts";
import { authEmailOrigin, VERCEL_SITE_ORIGIN } from "./site.ts";

describe("parseEmail", () => {
  it("accepts a normal address and rejects control characters", () => {
    assert.equal(parseEmail("  A@Example.com "), "a@example.com");
    assert.equal(parseEmail("a@b"), null);
    assert.equal(parseEmail("a@b.com\n"), null);
    assert.equal(parseEmail(""), null);
  });
});

describe("passwords", () => {
  it("allows a short existing password at sign-in and requires 8 characters for a new one", () => {
    assert.equal(parsePasswordForSignIn("short"), "short");
    assert.equal(parsePasswordForSignIn(""), null);
    assert.equal(parsePasswordForSignIn("x".repeat(73)), null);
    assert.equal(parseNewPassword("short"), null);
    assert.equal(parseNewPassword("longpassword"), "longpassword");
    assert.equal(parseNewPassword(`long\npassword`), null);
  });
});

describe("resolvePublicOrigin", () => {
  it("prefers the configured site and rejects a production http host", () => {
    assert.equal(
      resolvePublicOrigin({
        siteUrl: "https://staging.example",
        forwardedHost: "evil.example",
        forwardedProto: "https",
        host: "evil.example",
        production: true,
      }),
      "https://staging.example",
    );
    assert.equal(
      resolvePublicOrigin({
        siteUrl: undefined,
        forwardedHost: "app.example",
        forwardedProto: "http",
        host: "app.example",
        production: true,
      }),
      null,
    );
    assert.equal(
      resolvePublicOrigin({
        siteUrl: "https://evil.example/phish",
        forwardedHost: null,
        forwardedProto: null,
        host: null,
        production: true,
      }),
      null,
    );
  });
});

describe("authEmailOrigin", () => {
  it("sends production mail to the Vercel domain and drops a Lovable host", () => {
    assert.equal(
      authEmailOrigin({
        siteUrl: "https://mwalimumbuku.lovable.app",
        requestOrigin: "https://mwalimumbuku.lovable.app",
        production: true,
      }),
      VERCEL_SITE_ORIGIN,
    );
    assert.equal(
      authEmailOrigin({
        siteUrl: undefined,
        requestOrigin: "https://someone-elses-app.vercel.app",
        production: true,
      }),
      VERCEL_SITE_ORIGIN,
    );
    assert.equal(
      authEmailOrigin({
        siteUrl: "https://mwalimumbuku.vercel.app",
        requestOrigin: "https://mwalimumbuku-pamphile-musondas-projects.vercel.app",
        production: true,
      }),
      "https://mwalimumbuku.vercel.app",
      "NEXT_PUBLIC_SITE_URL wins even when the request came from a preview address",
    );
    assert.equal(
      authEmailOrigin({
        siteUrl: "https://www.my-new-domain.org",
        requestOrigin: "https://mwalimumbuku.vercel.app",
        production: true,
      }),
      "https://www.my-new-domain.org",
      "a new custom domain set in NEXT_PUBLIC_SITE_URL is used for every e-mail link",
    );
    assert.equal(
      authEmailOrigin({
        siteUrl: undefined,
        requestOrigin: "https://mwalimumbuku-pamphile-musondas-projects.vercel.app",
        production: true,
      }),
      "https://mwalimumbuku-pamphile-musondas-projects.vercel.app",
      "without NEXT_PUBLIC_SITE_URL a project preview keeps its own address",
    );
    assert.equal(
      authEmailOrigin({
        siteUrl: "https://mwalimumbuku.vercel.app",
        requestOrigin: "https://evil.example",
        production: true,
      }),
      VERCEL_SITE_ORIGIN,
    );
  });

  it("keeps a configured https origin and localhost in development", () => {
    assert.equal(
      authEmailOrigin({
        siteUrl: "https://staging.example",
        requestOrigin: "https://evil.example",
        production: true,
      }),
      "https://staging.example",
    );
    assert.equal(
      authEmailOrigin({
        siteUrl: undefined,
        requestOrigin: "http://localhost:3000",
        production: false,
      }),
      "http://localhost:3000",
    );
  });
});
