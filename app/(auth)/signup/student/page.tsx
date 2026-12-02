import { ConfigNotice } from "@/src/components/ConfigNotice";
import type { Metadata } from "next";
import { redirectSignedInVisitor } from "@/features/auth/redirect-signed-in";
import Signup from "@/src/screens/Signup";

export const metadata: Metadata = {
  title: "Inscription élève — Mwalimu Mbuku",
  description: "Créer un compte student. Le rôle est fixé par cette page et vérifié sur le serveur.",
};

export default async function Page() {
  await redirectSignedInVisitor();
  return (
    <>
      <ConfigNotice />
      <Signup initialRole="student" />
    </>
  );
}
