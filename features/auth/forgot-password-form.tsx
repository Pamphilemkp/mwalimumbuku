"use client";

import { FormEvent, useEffect, useState } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import { ArrowLeft, CheckCircle2, Loader2, Mail, RotateCw } from "lucide-react";
import { requestPasswordResetAction } from "@/features/auth/actions";
import { rememberAuthIntent } from "@/features/auth/link-landing";
import { useLanguage } from "@/features/landing/language";
import { authCopy, translateAuthMessage } from "@/features/auth/copy";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const COOLDOWN_SECONDS = 60;

/**
 * Password-reset request. After "Send" the form is replaced by a confirmation that names the
 * address, lists the next steps and offers "send again" with a countdown (so the button cannot be
 * hammered and the person sees something happen). The server answer is deliberately the same
 * whether or not the account exists; the wording here follows that.
 */
export function ForgotPasswordForm() {
  const { lang } = useLanguage();
  const c = authCopy[lang];
  const [email, setEmail] = useState("");
  const [touched, setTouched] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<"idle" | "sending" | "sent">("idle");
  const [cooldown, setCooldown] = useState(0);
  const [resent, setResent] = useState(false);
  const [resending, setResending] = useState(false);

  const trimmed = email.trim();
  const valid = EMAIL_PATTERN.test(trimmed);
  const showInvalid = touched && trimmed.length > 0 && !valid;

  const counting = cooldown > 0;
  useEffect(() => {
    if (!counting) return;
    const timer = setInterval(() => setCooldown((n) => Math.max(0, n - 1)), 1000);
    return () => clearInterval(timer);
  }, [counting]);

  async function send(isResend: boolean, address: string) {
    setError(null);
    if (isResend) setResending(true);
    else setStatus("sending");
    try {
      rememberAuthIntent("recovery");
      const result = await requestPasswordResetAction({ email: address });
      if (result.status === "failed") {
        setError(translateAuthMessage(result.message, lang));
        if (!isResend) setStatus("idle");
        return;
      }
      setStatus("sent");
      setCooldown(COOLDOWN_SECONDS);
      setResent(isResend);
    } catch {
      setError(translateAuthMessage("Password recovery is unavailable right now. Try again in a few minutes.", lang));
      if (!isResend) setStatus("idle");
    } finally {
      setResending(false);
    }
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setTouched(true);
    // Read the field itself: text typed before the page finished loading is in the input but not yet in state.
    const typed = String(new FormData(event.currentTarget).get("email") ?? "").trim();
    if (typed !== email) setEmail(typed);
    if (!EMAIL_PATTERN.test(typed) || status === "sending") return;
    void send(false, typed);
  }

  return (
    <div className="mt-6">
      <AnimatePresence mode="wait" initial={false}>
        {status !== "sent" ? (
          <motion.form
            key="form"
            method="post"
            onSubmit={onSubmit}
            noValidate
            className="space-y-4"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.2 }}
          >
            <div>
              <label htmlFor="email" className="block text-sm font-medium">
                {c.email}
              </label>
              <div className="relative mt-1">
                <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
                <input
                  id="email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  inputMode="email"
                  autoFocus
                  maxLength={254}
                  required
                  placeholder={c.emailPlaceholder}
                  value={email}
                  aria-invalid={showInvalid}
                  aria-describedby="email-hint"
                  onChange={(event) => setEmail(event.target.value)}
                  onBlur={() => setTouched(true)}
                  className={`min-h-12 w-full rounded-lg border bg-background py-2 pl-10 pr-10 text-base outline-none transition-colors focus:ring-2 ${
                    showInvalid ? "border-destructive ring-destructive/30" : valid ? "border-primary/60 ring-ring" : "border-input ring-ring"
                  }`}
                />
                {valid ? <CheckCircle2 className="absolute right-3 top-1/2 h-5 w-5 -translate-y-1/2 text-primary" aria-hidden="true" /> : null}
              </div>
              <p id="email-hint" className={`mt-1.5 min-h-5 text-xs ${showInvalid ? "text-destructive" : "text-muted-foreground"}`} role={showInvalid ? "alert" : undefined}>
                {showInvalid ? c.emailInvalid : valid ? c.emailOk : ""}
              </p>
            </div>
            {error ? (
              <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive">
                {error}
              </p>
            ) : null}
            <button
              type="submit"
              disabled={status === "sending"}
              aria-busy={status === "sending"}
              className="flex min-h-12 w-full items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-base font-medium text-primary-foreground transition-opacity active:scale-[0.99] disabled:opacity-60"
            >
              {status === "sending" ? <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" aria-hidden="true" /> : null}
              {status === "sending" ? c.sending : c.sendLink}
            </button>
            <p className="text-sm">
              <Link href="/login" className="inline-flex min-h-11 items-center gap-1.5 font-medium text-primary underline-offset-2 hover:underline">
                <ArrowLeft className="h-4 w-4" aria-hidden="true" /> {c.backToSignIn}
              </Link>
            </p>
          </motion.form>
        ) : (
          <motion.div
            key="sent"
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
            className="space-y-5 text-center"
            role="status"
            aria-live="polite"
          >
            <motion.div
              initial={{ scale: 0.4, rotate: -12 }}
              animate={{ scale: 1, rotate: 0 }}
              transition={{ type: "spring", stiffness: 260, damping: 16 }}
              className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-primary/10 text-primary"
            >
              <CheckCircle2 className="h-9 w-9" aria-hidden="true" />
            </motion.div>
            <div>
              <h2 className="text-xl font-semibold">{c.sentTitle}</h2>
              <p className="mt-2 text-sm text-muted-foreground">{c.sentBody}</p>
              <p className="mt-1 break-all text-base font-semibold text-foreground">{trimmed}</p>
              <p className="mt-2 text-sm text-muted-foreground">{c.sentHint}</p>
            </div>
            <ol className="mx-auto max-w-xs space-y-2 text-left text-sm">
              {c.sentSteps.map((step, index) => (
                <li key={step} className="flex items-start gap-3">
                  <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary">{index + 1}</span>
                  <span>{step}</span>
                </li>
              ))}
            </ol>
            <p className="text-xs text-muted-foreground">{c.sentSameBrowser}</p>
            {resent ? <p className="text-sm font-medium text-primary">{c.resentOk}</p> : null}
            {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
            <div className="flex flex-col gap-2 sm:flex-row sm:justify-center">
              <button
                type="button"
                onClick={() => void send(true, trimmed)}
                disabled={cooldown > 0 || resending}
                className="flex min-h-12 items-center justify-center gap-2 rounded-lg border border-border px-5 text-sm font-medium transition-opacity disabled:opacity-60"
              >
                {resending ? <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" aria-hidden="true" /> : <RotateCw className="h-4 w-4" aria-hidden="true" />}
                {cooldown > 0 ? c.resendIn.replace("{n}", String(cooldown)) : c.resend}
              </button>
              <button
                type="button"
                onClick={() => { setStatus("idle"); setResent(false); setError(null); setCooldown(0); }}
                className="min-h-12 rounded-lg px-5 text-sm font-medium text-primary underline-offset-2 hover:underline"
              >
                {c.useAnother}
              </button>
            </div>
            <Link href="/login" className="inline-flex min-h-11 items-center gap-1.5 text-sm font-medium text-primary underline-offset-2 hover:underline">
              <ArrowLeft className="h-4 w-4" aria-hidden="true" /> {c.backToSignIn}
            </Link>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
