import { useEffect, useRef } from 'react';
import type { User } from '@supabase/supabase-js';
import { supabase } from '@/src/integrations/supabase/client';
import { parseSignupProfile, signupProfileRows } from '@/lib/auth/signup-profile';

/**
 * Registration sends the details (phone, school, family, ...) with the sign-up as account
 * metadata, because no session exists yet when e-mail confirmation is required. On the first
 * signed-in screen they are written to the profile tables and then removed from the account.
 * If a write fails the metadata is kept and the next visit tries again.
 */
export function useApplySignupProfile(user: User | null, role: string | null) {
  const attempted = useRef<string | null>(null);

  useEffect(() => {
    if (!user || (role !== 'student' && role !== 'parent')) return;
    const raw = (user.user_metadata as { signup_profile?: unknown } | undefined)?.signup_profile;
    if (!raw || attempted.current === user.id) return;
    attempted.current = user.id;

    const profile = parseSignupProfile(role, raw);
    if (!profile) return;
    const fullName = String((user.user_metadata as { full_name?: unknown }).full_name ?? '').trim() || (user.email ?? '');
    const rows = signupProfileRows(role, profile, fullName, user.id);

    void (async () => {
      try {
        const { error: profileError } = await supabase.from('profiles').update(rows.profile).eq('user_id', user.id);
        if (profileError) throw profileError;
        if (rows.student) {
          const { error } = await supabase.from('student_profiles').upsert(rows.student);
          if (error) throw error;
        }
        if (rows.parent) {
          const { error } = await supabase.from('parent_profiles').upsert(rows.parent);
          if (error) throw error;
        }
        await supabase.auth.updateUser({ data: { signup_profile: null } });
      } catch (error) {
        attempted.current = null;
        console.error('Saving the registration details failed; it will be retried', (error as { message?: string })?.message ?? 'unknown');
      }
    })();
  }, [user, role]);
}
