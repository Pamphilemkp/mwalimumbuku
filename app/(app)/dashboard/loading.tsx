import { SplashView } from "@/src/components/ui/loading";

/** Shown while the server checks the session and role. The app splash looks identical and takes over without a visible change. */
export default function DashboardLoading() {
  return <SplashView />;
}
