"use client";

import { useState, useEffect, useRef, createContext, useContext, useCallback, ReactNode } from 'react';
import { Session, User } from '@supabase/supabase-js';
import { supabase } from '@/src/integrations/supabase/client';
import { AppRole, getUserRole } from '@/src/lib/auth';


interface AuthContextType {
  session: Session | null;
  user: User | null;
  role: AppRole | null;
  loading: boolean;
  isReady: boolean;
  /** True while the role of a signed-in user is still being fetched. */
  roleLoading: boolean;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType>({
  session: null,
  user: null,
  role: null,
  loading: true,
  isReady: false,
  roleLoading: false,
  signOut: async () => {},
});

/** Token refreshes give a new session object for the same sign-in; keeping the old one avoids re-rendering and re-running every effect that depends on the user. */
function sameSession(a: Session | null, b: Session | null): boolean {
  if (a === b) return true;
  if (!a || !b) return false;
  return a.access_token === b.access_token && a.user.id === b.user.id && a.user.updated_at === b.user.updated_at;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [role, setRole] = useState<AppRole | null>(null);
  const [loading, setLoading] = useState(true);
  const [isReady, setIsReady] = useState(false);
  const [roleLoading, setRoleLoading] = useState(false);
  // The user whose role is loaded (or being loaded). Token refreshes and tab-focus events deliver
  // the same user again; those must not reset the role or swap the page for a loader.
  const roleUser = useRef<string | null>(null);
  const roleOk = useRef(false);

  const handleSignOut = useCallback(async () => {
    try {
      await supabase.auth.signOut();
    } catch (e) {
      console.error('signOut error', e);
    }
    // Force full reset regardless of signOut result
    setSession(null);
    setRole(null);
    // Clear all cached data
    try {
      const qc = (window as Window & { __queryClient?: { clear(): void } }).__queryClient;
      if (qc) qc.clear();
    } catch {}
    // Hard redirect to clear all state
    window.location.replace(new URL('/login', window.location.origin).href);
  }, []);

  useEffect(() => {
    let mounted = true;
    let ready = false;
    const markReady = () => {
      ready = true;
      setLoading(false);
      setIsReady(true);
    };

    // 1. Restore session first
    supabase.auth.getSession().then(async ({ data: { session: sess } }) => {
      if (!mounted) return;
      setSession((prev) => sameSession(prev, sess) ? prev : sess);
      if (sess?.user) {
        roleUser.current = sess.user.id;
        try {
          const userRole = await getUserRole(sess.user.id);
          roleOk.current = userRole !== null;
          if (mounted) setRole(userRole);
        } catch (err) {
          console.error('getUserRole error:', err);
          if (mounted) setRole(null);
        }
      }
      if (mounted) markReady();
    });

    // 2. Listen for subsequent changes (non-blocking)
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (event, sess) => {
        if (!mounted) return;
        setSession((prev) => sameSession(prev, sess) ? prev : sess);
        if (event === 'SIGNED_OUT') {
          roleUser.current = null;
          roleOk.current = false;
          setRole(null);
          markReady();
          return;
        }
        if (sess?.user && roleUser.current === sess.user.id && roleOk.current) {
          // Same user as before (token refresh, tab focus): keep the role, show nothing new.
        } else if (sess?.user) {
          roleUser.current = sess.user.id;
          setRoleLoading(true);
          getUserRole(sess.user.id).then(r => {
            roleOk.current = r !== null;
            if (mounted) setRole(r);
          }).catch(() => {
            if (mounted) setRole(null);
          }).finally(() => {
            if (mounted) setRoleLoading(false);
          });
        } else {
          roleUser.current = null;
          setRole(null);
        }
        if (mounted) markReady();
      }
    );

    // Safety timeout — 4 seconds max
    const timeout = setTimeout(() => {
      if (mounted && !ready) {
        console.warn('Auth loading timeout — forcing ready');
        markReady();
      }
    }, 4000);

    return () => {
      mounted = false;
      clearTimeout(timeout);
      subscription.unsubscribe();
    };
  }, []);

  return (
    <AuthContext.Provider value={{
      session,
      user: session?.user ?? null,
      role,
      loading,
      isReady,
      roleLoading,
      signOut: handleSignOut,
    }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
