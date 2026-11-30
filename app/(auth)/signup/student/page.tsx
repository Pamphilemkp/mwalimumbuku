import type { Metadata } from "next";
import Signup from "@/src/screens/Signup";

export const metadata: Metadata = {
  title: "Inscription élève — Mwalimu Mbuku",
  description: "Créer un compte student. Le rôle est fixé par cette page et vérifié sur le serveur.",
};

export default function Page() {
  return <Signup initialRole="student" />;
}
