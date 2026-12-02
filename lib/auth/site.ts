export const VERCEL_SITE_ORIGIN = "https://mwalimumbuku.vercel.app";
export const SIGNUP_CONFIRM_PATH = "/auth/confirmed";
export const RECOVERY_CALLBACK_PATH = "/auth/callback";

function isLovableHost(hostname: string): boolean {
  const host = hostname.toLowerCase();
  return host === "lovable.app" || host.endsWith(".lovable.app") || host.endsWith(".lovable.dev");
}

/**
 * This project's own Vercel deployments: the production domain, preview deployments
 * (mwalimumbuku-git-<branch>-<team>.vercel.app, mwalimumbuku-<hash>-<team>.vercel.app) and the team
 * alias (mwalimumbuku-<team>.vercel.app). A person testing on one of these must get e-mail links
 * that come back to that same address, otherwise the link opens a different deployment.
 */
function isOwnDeploymentHost(hostname: string): boolean {
  return /^mwalimumbuku[a-z0-9-]*\.vercel\.app$/i.test(hostname);
}

function isLocalHost(hostname: string): boolean {
  return hostname === "localhost" || hostname === "127.0.0.1";
}

function parseOrigin(value: string | null | undefined, production: boolean): string | null {
  if (!value || value.trim().length === 0) return null;
  let url: URL;
  try {
    url = new URL(value.trim());
  } catch {
    return null;
  }
  if (url.username || url.password) return null;
  if (url.protocol !== "https:" && url.protocol !== "http:") return null;
  if (production && url.protocol !== "https:") return null;
  if (!production && url.protocol === "http:" && !isLocalHost(url.hostname)) return null;
  return url.origin;
}

/**
 * Origin written into confirmation and recovery emails.
 * NEXT_PUBLIC_SITE_URL wins whenever it is set (a Lovable host is refused). Without it, localhost
 * is kept in development and this project's own Vercel deployments keep their own address;
 * anything else becomes the production Vercel domain.
 * Supabase still only honours the address when it is on its Redirect URLs list.
 */
export function authEmailOrigin(input: {
  siteUrl: string | undefined;
  requestOrigin: string | null;
  production: boolean;
}): string {
  // NEXT_PUBLIC_SITE_URL decides, always. When a custom domain is bought, changing that one
  // variable moves every e-mail link to it. Only a Lovable address is refused.
  const configured = parseOrigin(input.siteUrl, input.production);
  if (configured && !isLovableHost(new URL(configured).hostname)) return configured;

  // Not configured: local development keeps localhost, this project's own Vercel deployments keep
  // their own address so a preview still works, everything else goes to the production default.
  const own = parseOrigin(input.requestOrigin, input.production);
  if (own && isOwnDeploymentHost(new URL(own).hostname)) return own;

  const request = parseOrigin(input.requestOrigin, input.production);
  if (!input.production && request && isLocalHost(new URL(request).hostname)) return request;

  return VERCEL_SITE_ORIGIN;
}
