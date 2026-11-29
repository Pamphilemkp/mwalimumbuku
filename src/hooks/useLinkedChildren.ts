import { supabase } from '@/src/integrations/supabase/client';
import { isActiveLink } from '@/lib/portals/access';
import { missingSchema } from '@/lib/portals/schema';

export type LinkedChild = {
  student_id: string;
  status?: string;
  profiles: { full_name: string; avatar_url: string | null } | null;
};

/**
 * The parent's linked children with their names. `parent_student.student_id` points at
 * auth.users, not at `profiles`, so the name is read with a second query instead of a
 * PostgREST embed (an embed needs a foreign key to `profiles` that the migrations do not create).
 */
export async function fetchLinkedChildren(parentId: string): Promise<LinkedChild[]> {
  let rows: { student_id: string; status?: string }[] = [];
  const { data, error } = await supabase.from('parent_student').select('student_id, status').eq('parent_id', parentId);
  if (error && missingSchema(error)) {
    const fallback = await supabase.from('parent_student').select('student_id').eq('parent_id', parentId);
    if (fallback.error) throw fallback.error;
    rows = fallback.data ?? [];
  } else {
    if (error) throw error;
    rows = (data ?? []).filter((row) => isActiveLink(row.status));
  }
  if (rows.length === 0) return [];
  const { data: profiles, error: profilesError } = await supabase
    .from('profiles')
    .select('user_id, full_name, avatar_url')
    .in('user_id', rows.map((row) => row.student_id));
  if (profilesError) throw profilesError;
  const byId = new Map((profiles ?? []).map((p) => [p.user_id, p]));
  return rows.map((row) => {
    const profile = byId.get(row.student_id);
    return { ...row, profiles: profile ? { full_name: profile.full_name, avatar_url: profile.avatar_url ?? null } : null };
  });
}
