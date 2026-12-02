import "server-only";
import { redirect } from "next/navigation";
import { loginPageRedirect } from "@/lib/auth/access";
import { loadAppSession } from "@/services/auth/session";

/**
 * Sign-in, registration and password-request pages are for visitors without a session. A person
 * who already has one is sent to the dashboard (which shows the home screen of their role) before
 * any form is rendered, so there is no login screen, spinner flash or redirect loop. A session
 * whose role cannot be resolved goes to the holding page, as everywhere else.
 */
export async function redirectSignedInVisitor(requested?: unknown): Promise<void> {
  const session = await loadAppSession();
  const target = loginPageRedirect({ hasSession: session.hasSession, resolution: session.resolution, requested });
  if (target) redirect(target);
}
