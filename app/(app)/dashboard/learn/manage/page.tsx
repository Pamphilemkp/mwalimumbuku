import { requireAccess } from "@/features/auth/require-access";
import { DashboardShell } from "@/src/dashboard-shell";
import Screen from "@/src/screens/learn/LearnManage";

export default async function Page() {
  // Server-side check: the database functions refuse everyone else as well.
  await requireAccess(["teacher", "admin"]);
  return (
    <DashboardShell allowedRoles={["teacher", "admin"]}>
      <Screen />
    </DashboardShell>
  );
}
