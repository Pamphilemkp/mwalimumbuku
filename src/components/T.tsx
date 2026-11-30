"use client";

import { useLanguage } from "@/src/i18n/LanguageContext";

/** Inline French/English text for server components, which cannot read the visitor's language. */
export function T({ fr, en }: { fr: string; en: string }) {
  const { tr } = useLanguage();
  return <>{tr(fr, en)}</>;
}
