"use client";

/**
 * Test-only page (copied to app/e2e-harness/gamespage/page.tsx by e2e/run.mjs). It renders the real
 * games page, but with fake server calls chosen by ?mode=. `down` answers like a database that has
 * not been migrated; `denied` answers like a signed-out caller.
 */
import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import GamesPage, { type GamesApi } from "@/src/screens/dashboard/GamesPage";

function Inner() {
  const mode = useSearchParams().get("mode") ?? "down";
  const api: GamesApi = {
    start: async () => {
      if (mode === "throws") throw new Error("Invalid Server Actions request.");
      return mode === "denied"
        ? { ok: false, message: "Connectez-vous pour jouer." }
        : { ok: false, message: "Les jeux vérifiés sont indisponibles pour le moment.", unavailable: true };
    },
    submit: async () => ({ ok: false, message: "unreachable" }),
  };
  return (
    <div className="mx-auto max-w-2xl p-3">
      <GamesPage api={api} />
    </div>
  );
}

export default function Page() {
  return (
    <Suspense fallback={null}>
      <Inner />
    </Suspense>
  );
}
