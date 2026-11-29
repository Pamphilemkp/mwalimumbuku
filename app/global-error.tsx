"use client";

import { useEffect } from "react";

/** Used only when the root layout itself fails, so it cannot rely on providers or Tailwind. */
export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error("global error", error.digest ?? "no-digest");
  }, [error]);

  return (
    <html lang="fr">
      <body style={{ fontFamily: "system-ui, sans-serif", margin: 0, minHeight: "100dvh", display: "flex", alignItems: "center", justifyContent: "center", padding: 24, textAlign: "center" }}>
        <main role="alert" style={{ maxWidth: 420 }}>
          <h1 style={{ fontSize: 24 }}>Une erreur est survenue / Something went wrong</h1>
          <p>Vérifiez votre connexion puis réessayez. Check your connection and try again.</p>
          <button type="button" onClick={reset} style={{ minHeight: 48, padding: "0 24px", fontSize: 16, borderRadius: 6, border: 0, background: "#10b981", color: "#fff" }}>
            Réessayer / Try again
          </button>
        </main>
      </body>
    </html>
  );
}
