"use client";

import { useEffect, useRef, useState, useMemo } from 'react';
import { useParams, Link } from '@/src/lib/next-router';
import { useCourseLessons, useLessonExercises, useUserResults } from '@/src/hooks/useCourses';
import { supabase } from '@/src/integrations/supabase/client';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/src/hooks/useAuth';
import { useSubscription, isPremium as checkPremium } from '@/src/hooks/useSubscription';
import { Button } from '@/src/components/ui/button';
import { Badge } from '@/src/components/ui/badge';
import { cn } from '@/src/lib/utils';
import { BookOpen, CheckCircle2, XCircle, ChevronRight, RotateCcw, Trophy, Lock, Crown } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import TextToSpeech from '@/src/components/TextToSpeech';
import { toast } from '@/src/components/ui/sonner';
import { Skeleton } from '@/src/components/ui/skeleton';
import { Progress } from '@/src/components/ui/progress';
import { useLanguage } from '@/src/i18n/LanguageContext';
import LessonVideo from '@/src/components/LessonVideo';
import ExercisePanel, { type AnswerOutcome } from '@/src/components/ExercisePanel';
import type { AttemptRow } from '@/lib/assessment/progress';

export default function CourseView() {
  const { courseId } = useParams();
  const { role, user } = useAuth();
  const { t } = useLanguage();
  const { data: subscription } = useSubscription();
  const userIsPremium = checkPremium(subscription) || role === 'admin' || role === 'teacher';
  const [selectedLessonId, setSelectedLessonId] = useState<string | null>(null);

  const { data: course } = useQuery({
    queryKey: ['course', courseId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('courses')
        .select('*')
        .eq('id', courseId!)
        .single();
      if (error) throw error;
      return data;
    },
    enabled: !!courseId,
  });

  const { data: lessons, isLoading } = useCourseLessons(courseId);
  const { data: exercises } = useLessonExercises(selectedLessonId ?? undefined);
  const { data: allResults } = useUserResults();

  // Every stored attempt of the learner, grouped by exercise. The exercise panel works out
  // attempts used, points and history from these rows.
  const history = useMemo(() => {
    const map = new Map<string, AttemptRow[]>();
    for (const row of allResults ?? []) {
      const list = map.get(row.exercise_id) ?? [];
      list.push({ is_correct: row.is_correct, points_earned: row.points_earned, answer: row.answer, created_at: row.created_at });
      map.set(row.exercise_id, list);
    }
    return map;
  }, [allResults]);

  const qc = useQueryClient();
  const submitAnswer = async (exerciseId: string, answer: string): Promise<AnswerOutcome> => {
    // Grading, attempt limits and points are all decided by the database function.
    const { data, error } = await supabase.rpc('check_answer', { _exercise_id: exerciseId, _answer: answer });
    if (error) throw error;
    const result = data as { is_correct: boolean; points_earned: number };
    await qc.invalidateQueries({ queryKey: ['results'] });
    await qc.invalidateQueries({ queryKey: ['progress'] });
    // Tell a linked parent (best effort; a failure here never affects the result).
    supabase.functions.invoke('notify-enrollment', { body: { type: 'exercise_complete', exercise_id: exerciseId } }).catch(() => {});
    return { is_correct: result.is_correct, points_earned: result.points_earned };
  };

  const selectedLesson = lessons?.find((l) => l.id === selectedLessonId);

  useEffect(() => {
    if (!user || !selectedLessonId) return;
    let cancelled = false;
    void supabase
      .from('lesson_progress')
      .insert({ user_id: user.id, lesson_id: selectedLessonId })
      .then(({ error }) => {
        if (cancelled || !error || error.code === '23505') return;
      });
    return () => {
      cancelled = true;
    };
  }, [user, selectedLessonId]);

  if (isLoading) {
    return <div className="space-y-4"><Skeleton className="h-8 w-64" /><Skeleton className="h-40" /></div>;
  }

  // Premium course gate
  if (course?.is_premium && !userIsPremium) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-center space-y-4">
        <div className="flex h-16 w-16 items-center justify-center rounded-full bg-amber-500/10">
          <Lock className="h-8 w-8 text-amber-600" />
        </div>
        <h2 className="font-display text-2xl font-bold text-foreground">{t.courseView.premiumCourse}</h2>
        <p className="max-w-md text-muted-foreground">{t.courseView.premiumRequired}</p>
        <Link to="/dashboard/subscription">
          <Button className="gap-2"><Crown className="h-4 w-4" /> {t.courseView.upgradePremium}</Button>
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl font-bold text-foreground">{course?.title}</h1>
        <p className="mt-1 text-muted-foreground">{course?.description}</p>
        <div className="mt-2 flex gap-2">
          <Badge variant="secondary">{course?.subject}</Badge>
          <Badge variant="outline">{course?.level}</Badge>
          {course?.is_premium && (
            <Badge className="bg-amber-500/10 text-amber-600 border-amber-500/20">
              <Crown className="mr-1 h-3 w-3" /> Premium
            </Badge>
          )}
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[280px_1fr]">
        {/* Lesson list */}
        <div className="space-y-2 rounded-xl border border-border bg-card p-4">
          <h3 className="mb-3 font-display text-sm font-semibold text-muted-foreground uppercase tracking-wider">{t.courseView.lessons}</h3>
          {lessons?.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t.courseView.noLessons}</p>
          ) : (
            lessons?.map((lesson) => (
              <button
                key={lesson.id}
                onClick={() => setSelectedLessonId(lesson.id)}
                className={cn(
                  'flex w-full items-center gap-2 rounded-lg px-3 py-2.5 text-left text-sm transition-colors',
                  selectedLessonId === lesson.id
                    ? 'bg-primary/10 text-primary font-medium'
                    : 'text-muted-foreground hover:bg-muted'
                )}
              >
                <ChevronRight className="h-4 w-4 shrink-0" />
                {lesson.title}
              </button>
            ))
          )}
        </div>

        {/* Lesson content + exercises */}
        <div className="space-y-6">
          <AnimatePresence mode="wait">
            {selectedLesson ? (
              <motion.div key={selectedLesson.id} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                <div className="rounded-xl border border-border bg-card p-6">
                  <div className="flex items-center justify-between mb-3">
                    <h2 className="font-display text-2xl font-bold text-foreground">{selectedLesson.title}</h2>
                    {selectedLesson.content && <TextToSpeech text={selectedLesson.content} compact />}
                  </div>

                  {selectedLesson.video_url ? <LessonVideo url={selectedLesson.video_url} title={selectedLesson.title} /> : null}

                  {selectedLesson.objectives && (
                    <p className="mt-3 text-sm text-foreground/90 whitespace-pre-wrap"><span className="font-semibold">Objectives. </span>{selectedLesson.objectives}</p>
                  )}
                  <div className="mt-4 prose prose-sm max-w-none text-foreground/90 whitespace-pre-wrap">
                    {selectedLesson.content || t.courseView.noContent}
                  </div>
                  {selectedLesson.examples && (
                    <p className="mt-4 text-sm text-foreground/90 whitespace-pre-wrap"><span className="font-semibold">Examples. </span>{selectedLesson.examples}</p>
                  )}
                  {selectedLesson.summary && (
                    <p className="mt-4 text-sm text-foreground/90 whitespace-pre-wrap"><span className="font-semibold">Summary. </span>{selectedLesson.summary}</p>
                  )}
                  {selectedLesson.resource_url?.startsWith('https://') && (
                    <a href={selectedLesson.resource_url} className="mt-4 inline-block text-sm text-primary underline" target="_blank" rel="noreferrer">
                      Learning resource
                    </a>
                  )}
                </div>

                {exercises && exercises.length > 0 ? <ExercisePanel exercises={exercises} history={history} onSubmit={submitAnswer} /> : null}
              </motion.div>
            ) : (
              <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border py-20">
                <BookOpen className="mb-3 h-10 w-10 text-muted-foreground/40" />
                <p className="text-muted-foreground">{t.courseView.selectLesson}</p>
              </div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}
