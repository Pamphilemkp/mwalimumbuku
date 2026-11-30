"use client";

import type { ReactNode } from "react";
import { useLanguage } from "@/features/landing/language";
import { authCopy } from "@/features/auth/copy";

export function AuthCard({ view, children }: { view: keyof typeof authCopy.en.cards; children: ReactNode }) {
  const { lang } = useLanguage();
  const { title, lede } = authCopy[lang].cards[view];
  return (
    <main className="flex min-h-dvh items-center justify-center px-4 py-10">
      <div className="w-full max-w-md rounded-lg border border-border bg-card p-6 shadow-sm sm:p-8">
        <p className="text-sm font-medium text-primary">Mwalimu Mbuku</p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight">{title}</h1>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{lede}</p>
        {children}
      </div>
    </main>
  );
}
