import type { Metadata } from "next";
import { loginPageRedirect } from "@/lib/auth/access";
import { singleQueryValue } from "@/lib/auth/redirect";
import { loadAppSession } from "@/services/auth/session";
import Login from "@/src/screens/Login";
import { T } from "@/src/components/T";
import { ConfigNotice } from "@/src/components/ConfigNotice";
import { redirect } from "next/navigation";

export const metadata: Metadata = {
  title: "Connexion — Mwalimu Mbuku",
};

const NOTICES: Record<string, { fr: string; en: string }> = {
  "password-updated": {
    fr: "Votre mot de passe a été mis à jour. Connectez-vous avec le nouveau mot de passe.",
    en: "Your password was updated. Sign in with the new password.",
  },
  "email-confirmed": {
    fr: "Votre adresse e-mail est confirmée. Connectez-vous pour continuer.",
    en: "Your email address is confirmed. Sign in to continue.",
  },
  "link-expired": {
    fr: "Ce lien est invalide ou a expiré (un lien ne fonctionne qu'une seule fois, souvent pendant une heure). Si votre e-mail est déjà confirmé, connectez-vous. Sinon, demandez un nouveau lien avec « Mot de passe oublié ».",
    en: "This link is invalid or has expired (a link works once, usually for one hour). If your email is already confirmed, sign in. Otherwise request a new link with “Forgot password”.",
  },
  "link-invalid": {
    fr: "Ce lien n'a pas pu être utilisé. Demandez-en un nouveau avec « Mot de passe oublié ».",
    en: "This link could not be used. Request a new one with “Forgot password”.",
  },
};

function noticeCopy(value: unknown): { fr: string; en: string } | null {
  return typeof value === "string" ? (NOTICES[value] ?? null) : null;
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
          <T fr={notice.fr} en={notice.en} />
        </p>
      ) : null}
      <Login />
    </>
  );
}
