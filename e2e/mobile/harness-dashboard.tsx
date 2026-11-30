"use client";

/**
 * Test-only page (copied to app/e2e-harness/dashboard/page.tsx by e2e/games/run.mjs).
 * Renders a real dashboard screen inside the real DashboardShell. The session is a fake
 * cookie and every Supabase request is answered by Playwright, so nothing leaves the machine.
 */
import dynamic from "next/dynamic";
import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { DashboardShell } from "@/src/dashboard-shell";

const s = (loader: () => Promise<{ default: React.ComponentType }>) => dynamic(loader, { ssr: false });

const SCREENS: Record<string, React.ComponentType> = {
  StudentHome: s(() => import("@/src/screens/dashboard/StudentHome")),
  CourseBrowser: s(() => import("@/src/screens/dashboard/CourseBrowser")),
  StudentAssignmentsPage: s(() => import("@/src/screens/dashboard/StudentAssignmentsPage")),
  StudentGradesPage: s(() => import("@/src/screens/dashboard/StudentGradesPage")),
  ProgressPage: s(() => import("@/src/screens/dashboard/ProgressPage")),
  BadgesPage: s(() => import("@/src/screens/dashboard/BadgesPage")),
  GamesPage: s(() => import("@/src/screens/dashboard/GamesPage")),
  ToolboxPage: s(() => import("@/src/screens/dashboard/ToolboxPage")),
  ForumPage: s(() => import("@/src/screens/dashboard/ForumPage")),
  MessagesPage: s(() => import("@/src/screens/dashboard/MessagesPage")),
  SupportPage: s(() => import("@/src/screens/dashboard/SupportPage")),
  ProfilePage: s(() => import("@/src/screens/dashboard/ProfilePage")),
  SubscriptionPage: s(() => import("@/src/screens/dashboard/SubscriptionPage")),
  DocsPage: s(() => import("@/src/screens/dashboard/DocsPage")),
  MoodPage: s(() => import("@/src/screens/dashboard/MoodPage")),
  ParentHome: s(() => import("@/src/screens/dashboard/ParentHome")),
  ChildrenPage: s(() => import("@/src/screens/dashboard/ChildrenPage")),
  ChildProgress: s(() => import("@/src/screens/dashboard/ChildProgress")),
  ParentRolePage: s(() => import("@/src/screens/dashboard/ParentRolePage")),
  TeacherHome: s(() => import("@/src/screens/dashboard/TeacherHome")),
  TeacherCourses: s(() => import("@/src/screens/dashboard/TeacherCourses")),
  TeacherResults: s(() => import("@/src/screens/dashboard/TeacherResults")),
  TeacherStudentsPage: s(() => import("@/src/screens/dashboard/TeacherStudentsPage")),
  TeacherSubmissionsPage: s(() => import("@/src/screens/dashboard/TeacherSubmissionsPage")),
  TeacherLiveSessionsPage: s(() => import("@/src/screens/dashboard/TeacherLiveSessionsPage")),
  CreateCourse: s(() => import("@/src/screens/dashboard/CreateCourse")),
  AdminHome: s(() => import("@/src/screens/dashboard/AdminHome")),
  AdminUsers: s(() => import("@/src/screens/dashboard/AdminUsers")),
  AdminCourses: s(() => import("@/src/screens/dashboard/AdminCourses")),
  AdminAnalytics: s(() => import("@/src/screens/dashboard/AdminAnalytics")),
  AdminSettingsPage: s(() => import("@/src/screens/dashboard/AdminSettingsPage")),
  AdminAssignTeacherPage: s(() => import("@/src/screens/dashboard/AdminAssignTeacherPage")),
  AdminAnnouncementsPage: s(() => import("@/src/screens/dashboard/AdminAnnouncementsPage")),
};

function Harness() {
  const name = useSearchParams().get("screen") ?? "StudentHome";
  const Screen = SCREENS[name];
  return (
    <DashboardShell>
      {Screen ? <Screen /> : <p>Unknown screen {name}</p>}
    </DashboardShell>
  );
}

export default function Page() {
  return (
    <Suspense fallback={null}>
      <Harness />
    </Suspense>
  );
}

