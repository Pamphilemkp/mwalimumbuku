import type { Metadata } from "next";
import { AuthCard } from "@/features/auth/auth-card";
import { RequestNewLink } from "@/features/auth/request-new-link";
import { ResetPasswordForm } from "@/features/auth/reset-password-form";
import { loadAppSession } from "@/services/auth/session";

export const metadata: Metadata = {
  title: "Nouveau mot de passe — Mwalimu Mbuku",
};

export default async function ResetPasswordPage() {
  const session = await loadAppSession();

  if (!session.hasSession) {
    return (
      <AuthCard view="invalidLink">
        <RequestNewLink />
      </AuthCard>
    );
  }

  return (
    <AuthCard view="reset">
      <ResetPasswordForm />
    </AuthCard>
  );
}
