import { PageLoader } from "@/src/components/ui/loading";

/** Shown while the server checks the session and role. The same loader continues on the client, so it does not jump. */
export default function DashboardLoading() {
  return <PageLoader />;
}
