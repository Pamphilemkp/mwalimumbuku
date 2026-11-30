-- OPT-IN CORRECTION. Not part of supabase/migrations and never run automatically.
-- Run supabase/maintenance/audit_exercise_points.sql first and review the rows.
--
-- What it does: for every (student, exercise) whose recorded points exceed what the exercise is
-- worth, it keeps the earliest points and sets points_earned to 0 on the later rows once the cap
-- is reached (and trims the row that crosses the cap). Attempts, answers and correctness are
-- NOT deleted, so history stays complete. The original values are copied first into
-- public.results_points_backup so the change can be undone:
--     UPDATE public.results r SET points_earned = b.points_earned
--     FROM public.results_points_backup b WHERE b.id = r.id;
-- It is idempotent: a second run finds nothing over the cap.

BEGIN;

CREATE TABLE IF NOT EXISTS public.results_points_backup (
  id uuid PRIMARY KEY,
  points_earned integer NOT NULL,
  backed_up_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.results_points_backup ENABLE ROW LEVEL SECURITY; -- no policy: only the service role reads it

WITH running AS (
  SELECT r.id,
         r.points_earned,
         e.points AS cap,
         COALESCE(SUM(r.points_earned) OVER (
           PARTITION BY r.user_id, r.exercise_id
           ORDER BY r.created_at, r.id
           ROWS BETWEEN UNBOUNDED PRECEDING AND 1 PRECEDING), 0) AS before_row
  FROM public.results AS r
  JOIN public.exercises AS e ON e.id = r.exercise_id
),
fixed AS (
  SELECT id, points_earned AS old_points,
         GREATEST(0, LEAST(points_earned, cap - before_row)) AS new_points
  FROM running
),
changed AS (
  SELECT * FROM fixed WHERE new_points <> old_points
),
saved AS (
  INSERT INTO public.results_points_backup (id, points_earned)
  SELECT id, old_points FROM changed
  ON CONFLICT (id) DO NOTHING
  RETURNING id
)
UPDATE public.results AS r
SET points_earned = c.new_points
FROM changed AS c
WHERE c.id = r.id;

COMMIT;
