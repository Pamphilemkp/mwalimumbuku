import type { Metadata } from "next";
import { loginPageRedirect } from "@/lib/auth/access";
import { singleQueryValue } from "@/lib/auth/redirect";
import { loadAppSession } from "@/services/auth/session";
import Login from "@/src/screens/Login";
import { ConfigNotice } from "@/src/components/ConfigNotice";
import { redirect } from "next/navigation";

export const metadata: Metadata = {
  title: "Connexion — Mwalimu Mbuku",
};

function noticeCopy(value: unknown): string | null {
  if (value === "password-updated") {
    return "Votre mot de passe a été mis à jour. Connectez-vous avec le nouveau mot de passe.";
  }
  if (value === "email-confirmed") {
    return "Votre adresse e-mail est confirmée. Connectez-vous pour continuer.";
  }
  return null;
}

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string | string[]; notice?: string | string[]; stale?: string | string[] }>;
}) {
  const params = await searchParams;
  // `stale` means the browser could not use the session the server accepted. Showing the form
  // (instead of bouncing back to the dashboard) is what stops a redirect loop between the two.
  const stale = singleQueryValue(params.stale) !== null;
  const session = stale ? { hasSession: false, resolution: null } : await loadAppSession();
  const target = loginPageRedirect({
    hasSession: session.hasSession,
    resolution: session.resolution,
    requested: singleQueryValue(params.next),
  });
  if (target) redirect(target);

  const notice = noticeCopy(singleQueryValue(params.notice));

  return (
    <>
      <ConfigNotice />
      {notice ? (
        <p role="status" className="bg-primary/10 px-4 py-3 text-center text-sm text-foreground">
          {notice}
        </p>
      ) : null}
      <Login />
    </>
  );
}
