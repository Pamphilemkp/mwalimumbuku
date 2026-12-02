import { ConfigNotice } from "@/src/components/ConfigNotice";
import type { Metadata } from "next";
import { redirectSignedInVisitor } from "@/features/auth/redirect-signed-in";
import { AuthCard } from "@/features/auth/auth-card";
import { ForgotPasswordForm } from "@/features/auth/forgot-password-form";

export const metadata: Metadata = {
  title: "Mot de passe oublié — Mwalimu Mbuku",
};

export default async function ForgotPasswordPage() {
  await redirectSignedInVisitor();
  return (
    <>
      <ConfigNotice />
      <AuthCard view="forgot">
        <ForgotPasswordForm />
      </AuthCard>
    </>
  );
}
