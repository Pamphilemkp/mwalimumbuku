import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/src/integrations/supabase/client';
import { useAuth } from '@/src/hooks/useAuth';
import type { Database } from '@/src/integrations/supabase/types';

export type LcModule = Database['public']['Tables']['lc_modules']['Row'];
export type LcLevel = Database['public']['Tables']['lc_levels']['Row'];
export type LcSubject = Database['public']['Tables']['lc_subjects']['Row'];
export type LcActivity = Database['public']['Tables']['lc_activities']['Row'];
export type LcStory = Database['public']['Tables']['lc_stories']['Row'];
export type LcPreferences = Database['public']['Tables']['lc_preferences']['Row'];
export type LcModuleCount = Database['public']['Views']['lc_module_counts']['Row'];
export type ModuleProgressRow = Database['public']['Functions']['lc_progress_for']['Returns'][number];

export const PREFERENCE_OPTIONS = {
  subjects: ['reading', 'math', 'french', 'english', 'science', 'general'],
  goals: ['read_better', 'understand_reading', 'spelling', 'writing', 'math', 'memory', 'focus', 'own_pace'],
  formats: ['exercises', 'games', 'stories', 'audio', 'video', 'mixed'],
} as const;

const LIST_STALE = 10 * 60 * 1000;
const ACTIVITY_COLUMNS = 'id, external_key, module_slug, kind, level_code, difficulty, topic, objective, instructions, prompt, media, payload, language, est_seconds, status, origin';

/** Subjects, levels, modules and how many published activities each module has per level. Cached for ten minutes. */
export function useLearningCatalog() {
  return useQuery({
    queryKey: ['lc-catalog'],
    staleTime: LIST_STALE,
    queryFn: async () => {
      const [subjects, levels, modules, counts] = await Promise.all([
        supabase.from('lc_subjects').select('*').order('sort_order'),
        supabase.from('lc_levels').select('*').order('sort_order'),
        supabase.from('lc_modules').select('*').order('sort_order'),
        supabase.from('lc_module_counts').select('*'),
      ]);
      for (const result of [subjects, levels, modules, counts]) if (result.error) throw result.error;
      return { subjects: subjects.data ?? [], levels: levels.data ?? [], modules: modules.data ?? [], counts: counts.data ?? [] };
    },
  });
}

export function useStudentLevel() {
  const { user } = useAuth();
  return useQuery({
    queryKey: ['lc-level', user?.id],
    enabled: !!user,
    staleTime: 60 * 1000,
    queryFn: async () => {
      const { data, error } = await supabase.rpc('lc_student_level');
      if (error) throw error;
      return (data as string) || 'N1';
    },
  });
}

export function usePreferences() {
  const { user } = useAuth();
  return useQuery({
    queryKey: ['lc-preferences', user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase.from('lc_preferences').select('*').eq('user_id', user!.id).maybeSingle();
      if (error) throw error;
      return data;
    },
  });
}

export function useSavePreferences() {
  const { user } = useAuth();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (values: Partial<Pick<LcPreferences, 'level_code' | 'subjects' | 'goals' | 'formats' | 'intro_dismissed'>>) => {
      const { error } = await supabase.from('lc_preferences').upsert({ user_id: user!.id, ...values, updated_at: new Date().toISOString() }, { onConflict: 'user_id' });
      if (error) throw error;
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['lc-preferences'] });
      void qc.invalidateQueries({ queryKey: ['lc-level'] });
    },
  });
}

/** The signed-in student's own progress per module (a server function: the student, parents and teachers use the same one). */
export function useModuleProgress(studentId?: string) {
  const { user } = useAuth();
  const id = studentId ?? user?.id;
  return useQuery({
    queryKey: ['lc-progress', id],
    enabled: !!id,
    queryFn: async () => {
      const { data, error } = await supabase.rpc('lc_progress_for', { _student: id! });
      if (error) throw error;
      return data ?? [];
    },
  });
}

/** Activities of one module without the answer (the key never leaves the database). */
export function useModuleActivities(module: string | null) {
  return useQuery({
    queryKey: ['lc-activities', module],
    enabled: !!module,
    staleTime: LIST_STALE,
    queryFn: async () => {
      // Columns are listed on purpose: `explanation` is not readable by students (it would give the answer away).
      const { data, error } = await supabase.from('lc_activities').select(ACTIVITY_COLUMNS).eq('module_slug', module!).eq('status', 'published').limit(400);
      if (error) throw error;
      return (data ?? []) as unknown as LcActivity[];
    },
  });
}

export function useMyActivityProgress() {
  const { user } = useAuth();
  return useQuery({
    queryKey: ['lc-activity-progress', user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase.from('lc_progress').select('activity_id, attempts, best_stars, last_attempt_at').eq('user_id', user!.id).limit(2000);
      if (error) throw error;
      return data ?? [];
    },
  });
}

export function useStories() {
  return useQuery({
    queryKey: ['lc-stories'],
    staleTime: LIST_STALE,
    queryFn: async () => {
      const { data, error } = await supabase.from('lc_stories').select('*').eq('status', 'published').order('reading_level').order('title_fr');
      if (error) throw error;
      return data ?? [];
    },
  });
}

export function useStory(slug: string | undefined) {
  return useQuery({
    queryKey: ['lc-story', slug],
    enabled: !!slug,
    staleTime: LIST_STALE,
    queryFn: async () => {
      const [story, pages] = await Promise.all([
        supabase.from('lc_stories').select('*').eq('slug', slug!).eq('status', 'published').maybeSingle(),
        supabase.from('lc_story_pages').select('*').eq('story_slug', slug!).order('page_no'),
      ]);
      if (story.error) throw story.error;
      if (pages.error) throw pages.error;
      return story.data ? { story: story.data, pages: pages.data ?? [] } : null;
    },
  });
}

export function useStoryProgress(studentId?: string) {
  const { user } = useAuth();
  const id = studentId ?? user?.id;
  return useQuery({
    queryKey: ['lc-story-progress', id],
    enabled: !!id,
    queryFn: async () => {
      const { data, error } = await supabase.rpc('lc_stories_progress_for', { _student: id! });
      if (error) throw error;
      return data ?? [];
    },
  });
}

export type AnswerResult = { correct: boolean; stars: number; attemptNo: number; explanation: string; answer: unknown };

export async function submitAnswer(activityId: string, answer: unknown): Promise<AnswerResult> {
  const { data, error } = await supabase.rpc('lc_submit_answer', { _activity_id: activityId, _answer: answer as never });
  if (error) throw error;
  return data as AnswerResult;
}

/** Module title in the visitor's language (the activities themselves are in French). */
export const moduleTitle = (m: Pick<LcModule, 'title_fr' | 'title_en'>, lang: string) => (lang === 'fr' ? m.title_fr : m.title_en);
export const moduleObjective = (m: Pick<LcModule, 'objective_fr' | 'objective_en'>, lang: string) => (lang === 'fr' ? m.objective_fr : m.objective_en);
