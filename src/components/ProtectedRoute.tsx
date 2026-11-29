"use client";

import { Navigate } from '@/src/lib/next-router';
import { useAuth } from '@/src/hooks/useAuth';
import { AppRole } from '@/src/lib/auth';

interface ProtectedRouteProps {
  children: React.ReactNode;
  allowedRoles?: AppRole[];
}

export default function ProtectedRoute({ children, allowedRoles }: ProtectedRouteProps) {
  const { user, role, loading, isReady } = useAuth();

  // Wait until auth is fully restored
  if (loading || !isReady) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
      </div>
    );
  }

  if (!user) return <Navigate to="/login" replace />;
  // Fail closed: a role that could not be loaded is not an allowed role. The server
  // page and the database policies are the real boundary; this keeps the UI honest.
  if (allowedRoles && (!role || !allowedRoles.includes(role))) {
    return <Navigate to="/dashboard" replace />;
  }

  return <>{children}</>;
}
