-- Phase 19: indexes on columns that RLS policies and dashboards filter by on every request.
-- All use IF NOT EXISTS and add no constraints, so they cannot reject existing data. They take a
-- short lock while building; on a large live table run them with CREATE INDEX CONCURRENTLY instead.
-- Rollback: DROP INDEX IF EXISTS <name> for each index below.

CREATE INDEX IF NOT EXISTS results_user_exercise_idx ON public.results (user_id, exercise_id);
CREATE INDEX IF NOT EXISTS results_exercise_idx ON public.results (exercise_id);
CREATE INDEX IF NOT EXISTS course_enrollments_course_idx ON public.course_enrollments (course_id);
CREATE INDEX IF NOT EXISTS notifications_user_created_idx ON public.notifications (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS messages_sender_idx ON public.messages (sender_id, created_at DESC);
CREATE INDEX IF NOT EXISTS messages_receiver_idx ON public.messages (receiver_id, created_at DESC);
CREATE INDEX IF NOT EXISTS lessons_course_idx ON public.lessons (course_id);
CREATE INDEX IF NOT EXISTS exercises_lesson_idx ON public.exercises (lesson_id);
CREATE INDEX IF NOT EXISTS user_badges_user_idx ON public.user_badges (user_id);
CREATE INDEX IF NOT EXISTS live_sessions_course_idx ON public.live_sessions (course_id, scheduled_at);
CREATE INDEX IF NOT EXISTS live_sessions_teacher_idx ON public.live_sessions (teacher_id, scheduled_at);
CREATE INDEX IF NOT EXISTS forum_replies_post_idx ON public.forum_replies (post_id);
CREATE INDEX IF NOT EXISTS homework_submissions_user_idx ON public.homework_submissions (user_id);
CREATE INDEX IF NOT EXISTS assignments_course_idx ON public.assignments (course_id);
CREATE INDEX IF NOT EXISTS courses_teacher_idx ON public.courses (teacher_id);
CREATE INDEX IF NOT EXISTS payment_history_user_idx ON public.payment_history (user_id, created_at DESC);
