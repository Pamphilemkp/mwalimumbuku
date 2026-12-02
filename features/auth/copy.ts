import type { Language } from "@/features/landing/copy";

/**
 * Text of the auth pages in both languages. Server actions answer in English (their messages are
 * part of the tested contract), so `translateAuthMessage` maps each known answer to French.
 */
export const authCopy = {
  en: {
    email: "Email",
    emailPlaceholder: "you@example.com",
    emailInvalid: "Enter a valid email address.",
    emailOk: "Looks good",
    sentTitle: "Email sent",
    sentBody: "We sent a password reset link to",
    sentHint: "It can take a minute to arrive. Check your spam folder too.",
    sentSteps: ["Open the email from Mwalimu Mbuku", "Tap “Reset password” (the link works once)", "Choose your new password"],
    sentSameBrowser: "Open the link in this same browser.",
    resend: "Send again",
    resendIn: "Send again in {n}s",
    resentOk: "A new email is on its way.",
    useAnother: "Use another email",
    cards: {
      forgot: { title: "Reset your password", lede: "Enter your email. If an account exists, we will send a link to choose a new password." },
      invalidLink: { title: "Link not valid", lede: "This page needs a valid reset link. The link may have expired, or the session could not be verified." },
      reset: { title: "Set a new password", lede: "Choose a password between 8 and 72 characters." },
    },
    requestNewLink: "Request a new link",
    sendLink: "Send reset link",
    sending: "Sending…",
    backToSignIn: "Back to sign in",
    newPassword: "New password",
    confirmPassword: "Confirm password",
    savePassword: "Save password",
    saving: "Saving…",
    signOut: "Sign out",
    signingOut: "Signing out…",
    holding: {
      missing: { title: "Account not ready", body: "You are signed in, but this account does not have a role yet. Ask a school administrator to assign one before continuing." },
      duplicate: { title: "More than one role", body: "You are signed in, but this account has more than one role. A dashboard cannot open until a school administrator leaves only one role on the account." },
      invalid: { title: "Unrecognized role", body: "You are signed in, but the role on this account is not one this app can use. Ask a school administrator to correct it." },
      error: { title: "Role check unavailable", body: "You are signed in, but we could not confirm your role just now. Please try again in a few minutes." },
    },
  },
  fr: {
    email: "E-mail",
    emailPlaceholder: "vous@exemple.com",
    emailInvalid: "Saisissez une adresse e-mail valide.",
    emailOk: "C’est bon",
    sentTitle: "E-mail envoyé",
    sentBody: "Nous avons envoyé un lien de réinitialisation à",
    sentHint: "Il peut mettre une minute à arriver. Vérifiez aussi vos courriers indésirables.",
    sentSteps: ["Ouvrez l’e-mail de Mwalimu Mbuku", "Touchez « Réinitialiser le mot de passe » (le lien ne marche qu’une fois)", "Choisissez votre nouveau mot de passe"],
    sentSameBrowser: "Ouvrez le lien dans ce même navigateur.",
    resend: "Renvoyer",
    resendIn: "Renvoyer dans {n} s",
    resentOk: "Un nouvel e-mail est en route.",
    useAnother: "Utiliser une autre adresse",
    cards: {
      forgot: { title: "Réinitialiser votre mot de passe", lede: "Saisissez votre e-mail. Si un compte existe, nous vous enverrons un lien pour choisir un nouveau mot de passe." },
      invalidLink: { title: "Lien non valide", lede: "Cette page nécessite un lien de réinitialisation valide. Le lien a peut-être expiré, ou la session n’a pas pu être vérifiée." },
      reset: { title: "Définir un nouveau mot de passe", lede: "Choisissez un mot de passe de 8 à 72 caractères." },
    },
    requestNewLink: "Demander un nouveau lien",
    sendLink: "Envoyer le lien",
    sending: "Envoi…",
    backToSignIn: "Retour à la connexion",
    newPassword: "Nouveau mot de passe",
    confirmPassword: "Confirmer le mot de passe",
    savePassword: "Enregistrer le mot de passe",
    saving: "Enregistrement…",
    signOut: "Se déconnecter",
    signingOut: "Déconnexion…",
    holding: {
      missing: { title: "Compte pas encore prêt", body: "Vous êtes connecté, mais ce compte n’a pas encore de rôle. Demandez à un administrateur de l’école d’en attribuer un avant de continuer." },
      duplicate: { title: "Plusieurs rôles", body: "Vous êtes connecté, mais ce compte a plusieurs rôles. Le tableau de bord ne peut pas s’ouvrir tant qu’un administrateur de l’école n’a pas laissé un seul rôle sur le compte." },
      invalid: { title: "Rôle non reconnu", body: "Vous êtes connecté, mais le rôle de ce compte n’est pas utilisable par cette application. Demandez à un administrateur de l’école de le corriger." },
      error: { title: "Vérification du rôle indisponible", body: "Vous êtes connecté, mais nous n’avons pas pu confirmer votre rôle pour le moment. Réessayez dans quelques minutes." },
    },
  },
} as const;

const FR_MESSAGES: Record<string, string> = {
  "If this address can be registered, a confirmation message is on its way. You can use the same form again if it does not arrive.":
    "Si cette adresse peut être enregistrée, un message de confirmation est en route. Vous pouvez réutiliser le même formulaire s’il n’arrive pas.",
  "Check the name, email, and password and try again.": "Vérifiez le nom, l’e-mail et le mot de passe, puis réessayez.",
  "Too many attempts. Wait a few minutes and try again.": "Trop de tentatives. Patientez quelques minutes puis réessayez.",
  "The account could not be created because the confirmation e-mail could not be sent. Try again later or contact your school.":
    "Le compte n’a pas pu être créé car l’e-mail de confirmation n’a pas pu être envoyé. Réessayez plus tard ou contactez votre école.",
  "The account could not be created because of a server setup problem. Contact your school.":
    "Le compte n’a pas pu être créé à cause d’un problème de configuration du serveur. Contactez l’administrateur de l’école.",
  "Registration is unavailable right now. Try again in a few minutes.": "L’inscription est indisponible pour le moment. Réessayez dans quelques minutes.",
  "If an account exists for that email, a reset link is on its way. It expires soon and can only be used on this site.":
    "Si un compte existe pour cet e-mail, un lien de réinitialisation est en route. Il expire bientôt et ne fonctionne que sur ce site.",
  "Enter the email address for your account.": "Saisissez l’adresse e-mail de votre compte.",
  "Password recovery is unavailable right now. Try again in a few minutes.": "La récupération du mot de passe est indisponible pour le moment. Réessayez dans quelques minutes.",
  "Enter both an email and a password.": "Saisissez un e-mail et un mot de passe.",
  "Those details were not accepted. Check the email and password and try again.": "Ces informations n’ont pas été acceptées. Vérifiez l’e-mail et le mot de passe, puis réessayez.",
  "We could not reach the sign-in service. Try again in a few minutes.": "Impossible de joindre le service de connexion. Réessayez dans quelques minutes.",
  "Sign-in is unavailable right now. Try again in a few minutes.": "La connexion est indisponible pour le moment. Réessayez dans quelques minutes.",
  "We could not reach the sign-out service. Try again in a few minutes.": "Impossible de joindre le service de déconnexion. Réessayez dans quelques minutes.",
  "Sign-out did not complete. Try again.": "La déconnexion n’a pas abouti. Réessayez.",
  "Sign-out is unavailable right now. Try again in a few minutes.": "La déconnexion est indisponible pour le moment. Réessayez dans quelques minutes.",
  "Those passwords do not match.": "Les mots de passe ne correspondent pas.",
  "This reset link is invalid or has expired. Request a new one.": "Ce lien de réinitialisation est invalide ou a expiré. Demandez-en un nouveau.",
  "The password could not be changed right now. Try again in a few minutes.": "Le mot de passe n’a pas pu être modifié pour le moment. Réessayez dans quelques minutes.",
};

/** Messages with a dynamic part or unknown text stay as sent; known ones are translated. */
export function translateAuthMessage(message: string, lang: Language): string {
  return lang === "fr" ? (FR_MESSAGES[message] ?? message) : message;
}

export function frenchAuthMessages(): string[] {
  return Object.keys(FR_MESSAGES);
}
