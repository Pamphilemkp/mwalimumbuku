"use client";

import { useLanguage } from "@/features/landing/language";
import { authCopy } from "@/features/auth/copy";
import type { RoleResolution } from "@/services/auth/get-role";

export function HoldingView({ resolution }: { resolution: RoleResolution | null }) {
  const { lang } = useLanguage();
  const status = resolution && resolution.status !== "ok" ? resolution.status : "error";
  const copy = authCopy[lang].holding[status];

  return (
    <section className="mx-auto w-full max-w-2xl px-4 py-8">
      <h1 className="text-2xl font-semibold tracking-tight">{copy.title}</h1>
      <p className="mt-4 text-base leading-relaxed text-muted-foreground">{copy.body}</p>
    </section>
  );
}
