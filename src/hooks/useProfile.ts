import { useCallback } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/src/integrations/supabase/client';
import { useAuth } from '@/src/hooks/useAuth';
import { useRealtime } from '@/src/hooks/useRealtime';

/**
 * The signed-in user's profile row. One query key for the whole app, so a change made in Profile
 * (or on another device, through realtime) shows everywhere at once without a reload.
 */
export function useProfile() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const query = useQuery({
    queryKey: ['profile', user?.id],
    queryFn: async () => {
      const { data, error } = await supabase.from('profiles').select('*').eq('user_id', user!.id).maybeSingle();
      if (error) throw error;
      return data;
    },
    enabled: !!user,
    retry: 1,
    staleTime: 30_000,
    refetchOnWindowFocus: true,
  });
  const refresh = useCallback(() => void qc.invalidateQueries({ queryKey: ['profile'] }), [qc]);
  useRealtime('profile', user ? [{ table: 'profiles', filter: `user_id=eq.${user.id}` }] : [], refresh, !!user);
  return query;
}

/** The name to show for the signed-in user: the profile first, then sign-up data, then a fallback. */
export function useDisplayName(fallback: string): string {
  const { user } = useAuth();
  const { data } = useProfile();
  const meta = (user?.user_metadata as { full_name?: unknown } | undefined)?.full_name;
  return (data?.full_name?.trim() || (typeof meta === 'string' ? meta.trim() : '') || fallback);
}
