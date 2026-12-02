"use client";

import { FormEvent, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Check, Copy, Eye, EyeOff, KeyRound, UserPlus } from "lucide-react";
import { Button } from "@/src/components/ui/button";
import { Input } from "@/src/components/ui/input";
import { Label } from "@/src/components/ui/label";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/src/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/src/components/ui/select";
import { toast } from "@/src/components/ui/sonner";
import { useLanguage } from "@/src/i18n/LanguageContext";
import { supabase } from "@/src/integrations/supabase/client";

type Role = "student" | "parent" | "teacher";

function generatePassword(): string {
  const alphabet = "abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = crypto.getRandomValues(new Uint32Array(12));
  return Array.from(bytes, (n) => alphabet[n % alphabet.length]).join("") + "!7";
}

/** Admin-only: create a student, parent or teacher account with every value set here. */
export default function CreateUserDialog() {
  const { tr } = useLanguage();
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<Role>("teacher");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [created, setCreated] = useState<{ email: string; password: string; role: Role } | null>(null);
  const [copied, setCopied] = useState(false);

  const roleLabel: Record<Role, string> = {
    student: tr("Élève", "Student"),
    parent: "Parent",
    teacher: tr("Enseignant", "Teacher"),
  };

  function reset() {
    setFullName(""); setEmail(""); setPassword(""); setRole("teacher"); setShow(false); setError(null); setCreated(null); setCopied(false);
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const typed = { fullName: String(data.get("fullName") ?? ""), email: String(data.get("email") ?? ""), password: String(data.get("password") ?? "") };
    setBusy(true);
    setError(null);
    try {
      // The Edge Function checks that the caller is an administrator and holds the service key.
      const { data, error: invokeError } = await supabase.functions.invoke("admin-create-user", { body: { ...typed, role } });
      if (invokeError || !data) {
        // A function that is not deployed answers 404 without CORS headers, so the browser reports it
        // as a network failure (FunctionsFetchError) with no status. Both mean "deploy it".
        const name = (invokeError as { name?: string } | null)?.name;
        const status = (invokeError as { context?: { status?: number } } | null)?.context?.status;
        const notDeployed = name === "FunctionsFetchError" || status === 404;
        setError(
          notDeployed
            ? tr("La fonction « admin-create-user » est introuvable ou injoignable. Déployez-la : « supabase functions deploy admin-create-user » (voir docs/ADMIN_USERS.md).", "The “admin-create-user” function was not found or could not be reached. Deploy it: “supabase functions deploy admin-create-user” (see docs/ADMIN_USERS.md).")
            : status === 401
              ? tr("Session expirée : reconnectez-vous puis réessayez.", "Session expired: sign in again, then retry.")
              : tr("Impossible de créer le compte pour le moment. Réessayez.", "The account could not be created right now. Try again."),
        );
        return;
      }
      const result = data as { status: "created"; email: string; role: Role } | { status: "failed"; message: string };
      if (result.status === "failed") {
        setError(translateAdmin(result.message, tr));
        return;
      }
      setCreated({ email: result.email, password: typed.password, role: result.role });
      toast.success(tr("Compte créé.", "Account created."));
      void qc.invalidateQueries({ queryKey: ["admin-profiles"] });
      void qc.invalidateQueries({ queryKey: ["admin-roles"] });
    } catch {
      setError(tr("Impossible de créer le compte pour le moment. Réessayez.", "The account could not be created right now. Try again."));
    } finally {
      setBusy(false);
    }
  }

  async function copyCredentials() {
    if (!created) return;
    try {
      await navigator.clipboard.writeText(`${created.email}\n${created.password}`);
      setCopied(true);
    } catch {
      toast.error(tr("Copie impossible : sélectionnez le texte.", "Could not copy: select the text instead."));
    }
  }

  return (
    <>
      <Button className="gap-2" onClick={() => { reset(); setOpen(true); }}>
        <UserPlus className="h-4 w-4" /> {tr("Créer un utilisateur", "Create user")}
      </Button>
      <Dialog open={open} onOpenChange={(next) => { setOpen(next); if (!next) reset(); }}>
        <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{created ? tr("Compte créé", "Account created") : tr("Créer un utilisateur", "Create user")}</DialogTitle>
            <DialogDescription>
              {created
                ? tr("Communiquez ces identifiants à la personne par un canal sûr. Elle pourra changer son mot de passe dans son profil.", "Share these details with the person through a safe channel. They can change the password in their profile.")
                : tr("L'e-mail est confirmé d'office : la personne peut se connecter tout de suite.", "The email is confirmed automatically: the person can sign in right away.")}
            </DialogDescription>
          </DialogHeader>

          {created ? (
            <div className="space-y-4" role="status">
              <dl className="space-y-2 rounded-lg border border-border bg-muted/40 p-3 text-sm">
                <div><dt className="text-xs text-muted-foreground">{tr("Rôle", "Role")}</dt><dd className="font-medium">{roleLabel[created.role]}</dd></div>
                <div><dt className="text-xs text-muted-foreground">Email</dt><dd className="break-all font-medium">{created.email}</dd></div>
                <div><dt className="text-xs text-muted-foreground">{tr("Mot de passe", "Password")}</dt><dd className="break-all font-mono font-medium">{created.password}</dd></div>
              </dl>
              <div className="flex flex-col gap-2 sm:flex-row">
                <Button variant="outline" className="h-11 flex-1 gap-2" onClick={() => void copyCredentials()}>
                  {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />} {copied ? tr("Copié", "Copied") : tr("Copier", "Copy")}
                </Button>
                <Button className="h-11 flex-1" onClick={reset}>{tr("Créer un autre", "Create another")}</Button>
              </div>
            </div>
          ) : (
            <form method="post" onSubmit={(event) => void onSubmit(event)} className="space-y-4" noValidate>
              <div className="space-y-1.5">
                <Label htmlFor="cu-name">{tr("Nom complet", "Full name")}</Label>
                <Input id="cu-name" name="fullName" value={fullName} onChange={(e) => setFullName(e.target.value)} autoComplete="off" maxLength={80} required />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="cu-email">Email</Label>
                <Input id="cu-email" name="email" type="email" inputMode="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="off" maxLength={254} required />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="cu-role">{tr("Rôle", "Role")}</Label>
                <Select value={role} onValueChange={(value) => setRole(value as Role)}>
                  <SelectTrigger id="cu-role" className="h-11"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {(["teacher", "parent", "student"] as const).map((value) => <SelectItem key={value} value={value}>{roleLabel[value]}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="cu-password">{tr("Mot de passe (8 à 72 caractères)", "Password (8 to 72 characters)")}</Label>
                <div className="flex gap-2">
                  <div className="relative flex-1">
                    <Input id="cu-password" name="password" type={show ? "text" : "password"} value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" maxLength={72} className="pr-11" required />
                    <button type="button" onClick={() => setShow((v) => !v)} className="absolute right-0 top-0 flex h-full w-11 items-center justify-center text-muted-foreground" aria-label={show ? tr("Masquer", "Hide") : tr("Afficher", "Show")}>
                      {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                  <Button type="button" variant="outline" className="h-10 shrink-0 gap-1.5" onClick={() => { setPassword(generatePassword()); setShow(true); }}>
                    <KeyRound className="h-4 w-4" /> {tr("Générer", "Generate")}
                  </Button>
                </div>
              </div>
              {error ? <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive">{error}</p> : null}
              <Button type="submit" className="h-11 w-full" loading={busy} disabled={busy}>{tr("Créer le compte", "Create account")}</Button>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}

/** Messages of the create-user action (English from the server) in the admin's language. */
function translateAdmin(message: string, tr: (fr: string, en: string) => string): string {
  const table: Record<string, string> = {
    "Only an administrator can create accounts.": tr("Seul un administrateur peut créer des comptes.", "Only an administrator can create accounts."),
    "Check the name, email, role and password (8 to 72 characters) and try again.": tr("Vérifiez le nom, l'e-mail, le rôle et le mot de passe (8 à 72 caractères).", "Check the name, email, role and password (8 to 72 characters) and try again."),
    "An account with this email already exists.": tr("Un compte avec cet e-mail existe déjà.", "An account with this email already exists."),
    "Too many accounts created in a short time. Wait a few minutes and try again.": tr("Trop de comptes créés en peu de temps. Patientez quelques minutes.", "Too many accounts created in a short time. Wait a few minutes and try again."),
    "The account could not be created right now. Try again in a few minutes.": tr("Le compte n'a pas pu être créé pour le moment. Réessayez dans quelques minutes.", "The account could not be created right now. Try again in a few minutes."),
  };
  if (message.startsWith("Account creation is not set up")) {
    return tr("La création de comptes n'est pas configurée sur le serveur.", message);
  }
  return table[message] ?? message;
}
