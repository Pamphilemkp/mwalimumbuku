import type { Metadata } from "next";
import Signup from "@/src/screens/Signup";

export const metadata: Metadata = {
  title: "Inscription parent — Mwalimu Mbuku",
  description: "Créer un compte parent. Le rôle est fixé par cette page et vérifié sur le serveur.",
};

export default function Page() {
  return <Signup initialRole="parent" />;
}
