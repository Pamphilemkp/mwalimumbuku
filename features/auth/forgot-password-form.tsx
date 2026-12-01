"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import { requestPasswordResetAction } from "@/features/auth/actions";
import { rememberAuthIntent } from "@/features/auth/link-landing";
import { useLanguage } from "@/features/landing/language";
import { authCopy, translateAuthMessage } from "@/features/auth/copy";

export function ForgotPasswordForm() {
  const { lang } = useLanguage();
  const c = authCopy[lang];
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [accepted, setAccepted] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setAccepted(null);
    setPending(true);

    try {
      rememberAuthIntent("recovery");
      const result = await requestPasswordResetAction({ email });
      if (result.status === "failed") {
        setError(translateAuthMessage(result.message, lang));
        setPending(false);
        return;
      }
      setAccepted(translateAuthMessage(result.message, lang));
      setPending(false);
    } catch {
      setError(translateAuthMessage("Password recovery is unavailable right now. Try again in a few minutes.", lang));
      setPending(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="mt-6 space-y-4" noValidate>
      <div>
        <label htmlFor="email" className="block text-sm font-medium">
          {c.email}
        </label>
        <input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          inputMode="email"
          maxLength={254}
          required
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-base outline-none ring-ring focus:ring-2"
        />
      </div>
      {error ? (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : null}
      {accepted ? (
        <p role="status" className="text-sm leading-relaxed text-muted-foreground">
          {accepted}
        </p>
      ) : null}
      <button
        type="submit"
        disabled={pending}
        className="min-h-11 w-full rounded-md bg-primary px-4 py-2.5 text-base font-medium text-primary-foreground disabled:opacity-60"
      >
        {pending ? c.sending : c.sendLink}
      </button>
      <p className="text-sm">
        <Link href="/login" className="inline-flex min-h-11 items-center font-medium text-primary underline-offset-2 hover:underline">
          {c.backToSignIn}
        </Link>
      </p>
    </form>
  );
}
