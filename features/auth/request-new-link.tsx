"use client";

import Link from "next/link";
import { useLanguage } from "@/features/landing/language";
import { authCopy } from "@/features/auth/copy";

export function RequestNewLink() {
  const { lang } = useLanguage();
  return (
    <p className="mt-6 text-sm">
      <Link href="/forgot-password" className="inline-flex min-h-11 items-center font-medium text-primary underline-offset-2 hover:underline">
        {authCopy[lang].requestNewLink}
      </Link>
    </p>
  );
}
