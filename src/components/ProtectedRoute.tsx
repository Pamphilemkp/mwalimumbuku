"use client";

import { Navigate } from '@/src/lib/next-router';
import { useAuth } from '@/src/hooks/useAuth';
import { AppRole } from '@/src/lib/auth';
import { guardDecision } from '@/lib/auth/route-guard';

interface ProtectedRouteProps {
  children: React.ReactNode;
  allowedRoles?: AppRole[];
}

export default function ProtectedRoute({ children, allowedRoles }: ProtectedRouteProps) {
  const { user, role, loading, isReady, roleLoading } = useAuth();
  const decision = guardDecision({ loading, isReady, hasUser: Boolean(user), role, roleLoading, allowedRoles });

  if (decision === 'wait') {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-background" role="status" aria-live="polite">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent motion-reduce:animate-none" />
        <span className="sr-only">Chargement…</span>
      </div>
    );
  }
  if (decision === 'login') return <Navigate to="/login" replace />;
  // Fail closed: a role that could not be loaded is not an allowed role. The server page and the
  // database policies are the real boundary; this keeps the UI honest.
  if (decision === 'deny') return <Navigate to="/dashboard" replace />;
  return <>{children}</>;
}
