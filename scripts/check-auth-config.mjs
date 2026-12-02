// Read-only check of a Supabase project's Auth redirect settings. It needs only the public URL and
// publishable key. GoTrue's verify endpoint redirects an invalid link to the requested address when
// that address is on the allow-list, and to the project's Site URL when it is not, so the Location
// header shows both settings without any private credential.
//
//   NEXT_PUBLIC_SUPABASE_URL=https://<ref>.supabase.co \
//   NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=<key> \
//   node scripts/check-auth-config.mjs [https://mwalimumbuku.vercel.app]
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const site = (process.argv[2] ?? process.env.NEXT_PUBLIC_SITE_URL ?? "https://mwalimumbuku.vercel.app").replace(/\/$/, "");
if (!url || !key) {
  console.error("Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY.");
  process.exit(2);
}

async function locationFor(redirectTo) {
  const res = await fetch(`${url}/auth/v1/verify?token=invalid&type=signup&redirect_to=${encodeURIComponent(redirectTo)}`, { redirect: "manual", headers: { apikey: key } });
  return res.headers.get("location") ?? "";
}

const results = [];
const check = (name, ok, detail) => { results.push(ok); console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? `\n        ${detail}` : ""}`); };

// 1. The Site URL: what an unlisted address falls back to.
const fallback = await locationFor("https://unlisted.invalid/x");
const siteUrl = fallback.split("#")[0].replace(/\/$/, "");
check("Site URL is the production site", siteUrl === site, `Site URL is "${siteUrl}", expected "${site}". Dashboard: Authentication > URL Configuration > Site URL.`);
check("No Lovable address anywhere in the Site URL", !/lovable\.(app|dev)/i.test(fallback), fallback);

// 2. Every redirect the app uses must be on the allow-list.
for (const path of ["/auth/callback", "/auth/confirmed"]) {
  const loc = await locationFor(`${site}${path}`);
  check(`Redirect URL allowed: ${site}${path}`, loc.startsWith(`${site}${path}`), `Link would go to "${loc.split("#")[0]}". Dashboard: Authentication > URL Configuration > Redirect URLs, add ${site}${path}.`);
}

// 3. Local development.
const local = await locationFor("http://localhost:3000/auth/callback");
check("Redirect URL allowed for local development: http://localhost:3000/auth/callback", local.startsWith("http://localhost:3000/auth/callback"), "Optional: only needed to test e-mail links on a developer machine.");

// 4. Safety: an arbitrary site must NOT be allowed.
const evil = await locationFor("https://evil.example/x");
check("An unrelated address is refused (no wildcard open redirect)", !evil.startsWith("https://evil.example"), evil.split("#")[0]);

// 5. Sign-up settings that change what users experience.
const settings = await (await fetch(`${url}/auth/v1/settings`, { headers: { apikey: key } })).json();
console.log(`INFO  e-mail confirmation required: ${settings.mailer_autoconfirm ? "no (auto-confirm is ON)" : "yes"}; sign-ups open: ${!settings.disable_signup}`);

console.log(`\n${results.filter(Boolean).length}/${results.length} checks passed`);
process.exit(results.every(Boolean) ? 0 : 1);
