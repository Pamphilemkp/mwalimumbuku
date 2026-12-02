import { supabaseConfigured } from "@/lib/supabase/env";

function missingNames(): string[] {
  return [
    process.env.NEXT_PUBLIC_SUPABASE_URL ? null : "NEXT_PUBLIC_SUPABASE_URL",
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ? null : "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
  ].filter((name): name is string => name !== null);
}

/**
 * Shown on the sign-in and sign-up pages when the deployment has no Supabase variables (typically a
 * Vercel Preview where they were only added for Production). Server component: reads the variables
 * at request time and shows nothing when everything is configured.
 */
export function ConfigNotice() {
  if (supabaseConfigured()) return null;
  return (
    <p role="alert" className="bg-destructive/10 px-4 py-3 text-center text-sm text-foreground">
      Service d&apos;authentification non configuré / Authentication is not configured. Missing: {missingNames().join(", ")}.
      Vercel → Settings → Environment Variables → enable Production, Preview and Development, then redeploy.
    </p>
  );
}
