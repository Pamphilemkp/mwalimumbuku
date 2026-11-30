"use client";

import { Navigate } from '@/src/lib/next-router';
import { useAuth } from '@/src/hooks/useAuth';
import { AppRole } from '@/src/lib/auth';
import { guardDecision } from '@/lib/auth/route-guard';
import { PageLoader } from '@/src/components/ui/loading';

interface ProtectedRouteProps {
  children: React.ReactNode;
  allowedRoles?: AppRole[];
}

export default function ProtectedRoute({ children, allowedRoles }: ProtectedRouteProps) {
  const { user, role, loading, isReady, roleLoading } = useAuth();
  const decision = guardDecision({ loading, isReady, hasUser: Boolean(user), role, roleLoading, allowedRoles });

  if (decision === 'wait') {
    return <PageLoader />;
  }
  if (decision === 'login') return <Navigate to="/login?stale=1" replace />;
  // Fail closed: a role that could not be loaded is not an allowed role. The server page and the
  // database policies are the real boundary; this keeps the UI honest.
  if (decision === 'deny') return <Navigate to="/dashboard" replace />;
  return <>{children}</>;
}
