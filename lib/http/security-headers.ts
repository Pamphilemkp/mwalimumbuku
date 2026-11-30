export const PROXY_CACHE_CONTROL = "private, no-store";

export const BASELINE_SECURITY_HEADERS = [
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(self), geolocation=(), payment=()" },
] as const;

export function baselineSecurityHeaders(): { key: string; value: string }[] {
  return BASELINE_SECURITY_HEADERS.map((header) => ({
    key: header.key,
    value: header.value,
  }));
}

/**
 * Pages that are prerendered at build time and identical for every visitor. They may be cached
 * by the CDN, which keeps the landing and information pages fast on slow mobile networks and
 * off the server when many students arrive at once. Everything else (sign-in, dashboards,
 * auth callbacks) stays `private, no-store`.
 */
export const PUBLIC_STATIC_PATHS: readonly string[] = [
  "/", "/about", "/contact", "/how-it-works", "/mission", "/parents", "/schools", "/students",
  "/signup", "/signup/student", "/signup/parent", "/forgot-password",
];

export function isPublicStaticPath(pathname: string): boolean {
  return PUBLIC_STATIC_PATHS.includes(pathname);
}

export function applyProxyResponseHeaders(
  headers: { set(name: string, value: string): void },
  pathname?: string,
): void {
  if (!pathname || !isPublicStaticPath(pathname)) headers.set("Cache-Control", PROXY_CACHE_CONTROL);
  for (const header of BASELINE_SECURITY_HEADERS) {
    headers.set(header.key, header.value);
  }
}

/** Auth redirects must not leak the one-time code through Referer. */
export function applyAuthNavigationHeaders(headers: { set(name: string, value: string): void }): void {
  applyProxyResponseHeaders(headers);
  headers.set("Referrer-Policy", "no-referrer");
}
