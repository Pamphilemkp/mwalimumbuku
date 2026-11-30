import type { NextConfig } from "next";
import { baselineSecurityHeaders } from "./lib/http/security-headers";

/**
 * Server Actions (sign-in, registration, games) refuse a request whose Origin differs from the
 * host the server sees, which happens behind a tunnel or a cloud workspace URL and shows up as
 * "Invalid Server Actions request". In production nothing extra is allowed unless you list hosts
 * in SERVER_ACTIONS_ALLOWED_ORIGINS (comma separated, e.g. "app.example.com"). In development the
 * common tunnel and workspace hosts are allowed so `npm run dev` works through them.
 */
const extraOrigins = (process.env.SERVER_ACTIONS_ALLOWED_ORIGINS ?? "")
  .split(",")
  .map((value) => value.trim())
  .filter(Boolean);
const developmentOrigins =
  process.env.NODE_ENV === "production"
    ? []
    : ["localhost:3000", "127.0.0.1:3000", "*.app.github.dev", "*.github.dev", "*.gitpod.io", "*.ngrok-free.app", "*.ngrok.app", "*.loca.lt", "*.trycloudflare.com", "*.vercel.app"];

const nextConfig: NextConfig = {
  experimental: { serverActions: { allowedOrigins: [...developmentOrigins, ...extraOrigins] } },
  env: {
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL ?? process.env.VITE_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? process.env.VITE_SUPABASE_PUBLISHABLE_KEY,
  },
  poweredByHeader: false,
  reactStrictMode: true,
  agentRules: false,
  async headers() {
    return [
      {
        source: "/:path*",
        headers: baselineSecurityHeaders(),
      },
    ];
  },
};

export default nextConfig;
