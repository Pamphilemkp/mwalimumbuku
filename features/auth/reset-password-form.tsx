"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { updatePasswordAction } from "@/features/auth/actions";
import { useLanguage } from "@/features/landing/language";
import { authCopy, translateAuthMessage } from "@/features/auth/copy";

export function ResetPasswordForm() {
  const { lang } = useLanguage();
  const c = authCopy[lang];
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setPending(true);

    try {
      const result = await updatePasswordAction({ password, confirm });
      if (result.status === "failed") {
        setError(translateAuthMessage(result.message, lang));
        setPending(false);
        return;
      }
      router.refresh();
      router.push("/login?notice=password-updated");
    } catch {
      setError(translateAuthMessage("The password could not be changed right now. Try again in a few minutes.", lang));
      setPending(false);
    }
  }

  return (
    <form method="post" onSubmit={onSubmit} className="mt-6 space-y-4" noValidate>
      <div>
        <label htmlFor="password" className="block text-sm font-medium">
          {c.newPassword}
        </label>
        <input
          id="password"
          name="password"
          type="password"
          autoComplete="new-password"
          minLength={8}
          maxLength={72}
          required
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-base outline-none ring-ring focus:ring-2"
        />
      </div>
      <div>
        <label htmlFor="confirm" className="block text-sm font-medium">
          {c.confirmPassword}
        </label>
        <input
          id="confirm"
          name="confirm"
          type="password"
          autoComplete="new-password"
          minLength={8}
          maxLength={72}
          required
          value={confirm}
          onChange={(event) => setConfirm(event.target.value)}
          className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-base outline-none ring-ring focus:ring-2"
        />
      </div>
      {error ? (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : null}
      <button
        type="submit"
        disabled={pending}
        className="w-full rounded-md bg-primary px-4 py-2.5 text-base font-medium text-primary-foreground disabled:opacity-60"
      >
        {pending ? c.saving : c.savePassword}
      </button>
      <p className="text-sm">
        <Link href="/forgot-password" className="font-medium text-primary underline-offset-2 hover:underline">
          {c.requestNewLink}
        </Link>
      </p>
    </form>
  );
}
