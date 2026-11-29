"use client";

import Link from "next/link";
import { useEffect } from "react";

/**
 * Last-resort error boundary for every route. The message shown to the user is fixed:
 * error text can contain query details or personal data, so only the opaque digest is logged.
 */
export default function RouteError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error("route error", error.digest ?? "no-digest");
  }, [error]);

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-4 px-6 text-center" role="alert">
      <h1 className="font-display text-2xl font-bold">Une erreur est survenue</h1>
      <p className="text-muted-foreground">
        Quelque chose s&apos;est mal passé. Vos données n&apos;ont pas été perdues. Vérifiez votre connexion puis réessayez.
      </p>
      <p className="text-sm text-muted-foreground">Something went wrong. Check your connection and try again.</p>
      <div className="flex w-full flex-col gap-3 sm:flex-row sm:justify-center">
        <button type="button" onClick={reset} className="min-h-12 rounded-md bg-primary px-6 text-base font-medium text-primary-foreground">
          Réessayer / Try again
        </button>
        <Link href="/" className="inline-flex min-h-12 items-center justify-center rounded-md border border-border px-6 text-base font-medium">
          Accueil / Home
        </Link>
      </div>
    </main>
  );
}
