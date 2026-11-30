"use client";

import dynamic from "next/dynamic";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

/**
 * Public information pages are prerendered, never touch the session and have no cached data, so
 * they skip the account providers (Supabase client, data cache, toasts, tooltips, support panel)
 * and do not download that code. Every other route loads them through one dynamic import.
 */
export const NO_PROVIDER_PATHS: readonly string[] = [
  "/", "/about", "/contact", "/how-it-works", "/mission", "/parents", "/schools", "/students",
];

const AppProviders = dynamic(() => import("@/src/app-providers"));

export function ProductProviders({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  if (NO_PROVIDER_PATHS.includes(pathname)) return <>{children}</>;
  return <AppProviders>{children}</AppProviders>;
}
