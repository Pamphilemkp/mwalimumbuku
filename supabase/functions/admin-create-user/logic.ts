// Pure logic of the admin-create-user Edge Function (no Deno or network calls, so it is unit-tested
// with node). The function in index.ts supplies the real database and Auth calls.

type Decision = { allowed: boolean };
type RateLimiter = (key: string, limit: number, windowMs: number) => Decision | Promise<Decision>;

function parseEmail(value: unknown): string | null {
  if (typeof value !== "string" || /[\u0000-\u001f\u007f]/.test(value)) return null;
  const email = value.trim().toLowerCase();
  if (email.length === 0 || email.length > 254 || /\s/.test(email)) return null;
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : null;
}

function parseNewPassword(value: unknown): string | null {
  if (typeof value !== "string" || value.length < 8 || value.length > 72 || /[\u0000-\u001f\u007f]/.test(value)) return null;
  return value;
}

export type CreatableRole = "student" | "parent" | "teacher";

export type CreateUserResult =
  | { status: "created"; userId: string; email: string; role: CreatableRole }
  | { status: "failed"; code: "forbidden" | "invalid" | "exists" | "limited" | "unavailable" | "not_configured"; message: string };

type AuthError = { status?: number; code?: string; message?: string } | null;

export type CreateUserDeps = {
  /** Counts recent creations by this administrator (the function keeps the count in the audit table). */
  consume: RateLimiter;
  configured: boolean;
  /** Creates the Auth user with the e-mail already confirmed. */
  createAuthUser: (input: { email: string; password: string; fullName: string; signupRole: "student" | "parent" }) => Promise<{ id: string | null; error: AuthError }>;
  /** Replaces the role the signup trigger gave (teacher only) and fixes the role-specific profile tables. */
  assignRole: (userId: string, role: CreatableRole) => Promise<{ error: { message?: string } | null }>;
  deleteAuthUser: (userId: string) => Promise<void>;
  audit: (entry: { actorId: string; entityId: string; summary: string }) => Promise<void>;
};

const FORBIDDEN = "Only an administrator can create accounts.";
const INVALID = "Check the name, email, role and password (8 to 72 characters) and try again.";
const EXISTS = "An account with this email already exists.";
const LIMITED = "Too many accounts created in a short time. Wait a few minutes and try again.";
const UNAVAILABLE = "The account could not be created right now. Try again in a few minutes.";
const NOT_CONFIGURED = "Account creation is not set up on this server.";

const ROLES: readonly CreatableRole[] = ["student", "parent", "teacher"];

function parseName(value: unknown): string | null {
  if (typeof value !== "string" || /[\u0000-\u001f\u007f]/.test(value)) return null;
  const name = value.trim().replace(/\s+/g, " ");
  return name.length >= 2 && name.length <= 80 ? name : null;
}

/**
 * An administrator creates an account of any public role (student, parent) or a teacher. The caller
 * must already be verified as an administrator by the server (never from anything the browser sent).
 * If the role step fails after the Auth user exists, the user is removed again so nothing half-made stays.
 * Nothing here returns or logs the password.
 */
export async function runAdminCreateUser(
  deps: CreateUserDeps,
  input: { actorId: string | null; actorIsAdmin: boolean; email: unknown; password: unknown; fullName: unknown; role: unknown },
): Promise<CreateUserResult> {
  if (!input.actorId || !input.actorIsAdmin) return { status: "failed", code: "forbidden", message: FORBIDDEN };
  if (!deps.configured) return { status: "failed", code: "not_configured", message: NOT_CONFIGURED };

  const email = parseEmail(input.email);
  const password = parseNewPassword(input.password);
  const fullName = parseName(input.fullName);
  const role = typeof input.role === "string" && (ROLES as readonly string[]).includes(input.role) ? (input.role as CreatableRole) : null;
  if (!email || !password || !fullName || !role) return { status: "failed", code: "invalid", message: INVALID };

  const decision = await deps.consume(`create-user:${input.actorId}`, 20, 60 * 60 * 1000);
  if (!decision.allowed) return { status: "failed", code: "limited", message: LIMITED };

  const created = await deps.createAuthUser({ email, password, fullName, signupRole: role === "parent" ? "parent" : "student" }).catch(() => ({
    id: null,
    error: { status: 0 } as AuthError,
  }));
  if (created.error || !created.id) {
    const error = created.error;
    if (error && (error.status === 422 || error.code === "email_exists" || error.code === "user_already_exists")) {
      return { status: "failed", code: "exists", message: EXISTS };
    }
    if (error && (error.code === "weak_password" || error.status === 400)) return { status: "failed", code: "invalid", message: INVALID };
    return { status: "failed", code: "unavailable", message: UNAVAILABLE };
  }

  if (role === "teacher") {
    const assigned = await deps.assignRole(created.id, role).catch(() => ({ error: { message: "failed" } }));
    if (assigned.error) {
      await deps.deleteAuthUser(created.id).catch(() => undefined);
      return { status: "failed", code: "unavailable", message: UNAVAILABLE };
    }
  }

  await deps.audit({ actorId: input.actorId, entityId: created.id, summary: `Created a ${role} account` }).catch(() => undefined);
  return { status: "created", userId: created.id, email, role };
}
