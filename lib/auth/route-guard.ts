export type GuardInput = {
  loading: boolean;
  isReady: boolean;
  hasUser: boolean;
  role: string | null;
  roleLoading: boolean;
  allowedRoles?: readonly string[];
};

export type GuardDecision = "wait" | "login" | "deny" | "allow";

/**
 * Client-side route guard decision. It is a usability layer only: the server page and the
 * database policies are the security boundary. It waits while the session or the role is still
 * loading (so a valid user is never bounced), sends anonymous users to sign-in, and fails closed
 * when a role-limited page has no usable role.
 */
export function guardDecision(input: GuardInput): GuardDecision {
  if (input.loading || !input.isReady) return "wait";
  if (!input.hasUser) return "login";
  if (!input.role && input.roleLoading) return "wait";
  if (input.allowedRoles && (!input.role || !input.allowedRoles.includes(input.role))) return "deny";
  return "allow";
}
