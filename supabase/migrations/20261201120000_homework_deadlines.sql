-- Phase 20: homework deadlines are enforced by the database.
--
-- assignments.allow_late_submission  (default true: every existing assignment keeps accepting late work)
-- homework_submissions.is_late       (set by the server; the submission time is the server clock)
--
-- 1. When an assignment does not allow late work and its deadline has passed, inserting a
--    submission is refused ("submissions are closed"), and so is uploading a file for it to the
--    homework-files bucket. Hiding the button in the page is only a convenience.
-- 2. When late work is allowed it is accepted, flagged is_late = true and stamped with the server
--    time. A browser cannot send its own created_at or is_late.
-- 3. Nobody can edit created_at, is_late or assignment_id of a stored submission afterwards.
--
-- Existing rows are not changed except the new derived column is_late, filled once from
-- created_at > due_date. Rollback: DROP the two triggers and the helper function, restore
-- enforce_homework_resubmit from 20261125160000_courses_and_assessment.sql, drop the two columns.

ALTER TABLE public.assignments
  ADD COLUMN IF NOT EXISTS allow_late_submission boolean NOT NULL DEFAULT true;

ALTER TABLE public.homework_submissions
  ADD COLUMN IF NOT EXISTS is_late boolean NOT NULL DEFAULT false;

UPDATE public.homework_submissions AS submission
SET is_late = true
FROM public.assignments AS assignment
WHERE assignment.id = submission.assignment_id
  AND submission.created_at > assignment.due_date
  AND submission.is_late = false;

CREATE OR REPLACE FUNCTION public.homework_window_open(_assignment_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(
    (SELECT now() <= assignment.due_date OR assignment.allow_late_submission
     FROM public.assignments AS assignment
     WHERE assignment.id = _assignment_id),
    false
  );
$$;
REVOKE ALL ON FUNCTION public.homework_window_open(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.homework_window_open(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.enforce_homework_resubmit()
RETURNS trigger
LANGUAGE plpgsql
-- SECURITY DEFINER so the deadline is read whatever the caller can see: a student who cannot
-- read the assignment row must not be able to skip its deadline.
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _allowed boolean;
  _latest text;
  _due timestamptz;
  _late_ok boolean;
BEGIN
  IF TG_OP <> 'INSERT' THEN
    RETURN NEW;
  END IF;
  IF NEW.grade IS NOT NULL OR NEW.teacher_comment IS NOT NULL OR NEW.status IS DISTINCT FROM 'pending' THEN
    RAISE EXCEPTION 'students cannot set a grade';
  END IF;
  IF NEW.file_name !~* '\.(pdf|jpe?g|png|webp)$'
     OR NEW.file_url !~* '\.(pdf|jpe?g|png|webp)$' THEN
    RAISE EXCEPTION 'file type is not allowed';
  END IF;
  IF position('..' in NEW.file_url) > 0
     OR NEW.file_url !~ ('^' || NEW.user_id::text || '/[^/]+(/[^/]+)?$') THEN
    RAISE EXCEPTION 'file path is not allowed';
  END IF;
  IF to_regclass('storage.objects') IS NOT NULL
     AND NOT EXISTS (
       SELECT 1
       FROM storage.objects AS object
       WHERE object.bucket_id = 'homework-files'
         AND object.name = NEW.file_url
     ) THEN
    RAISE EXCEPTION 'file is missing';
  END IF;
  PERFORM pg_advisory_xact_lock(hashtext(NEW.user_id::text), hashtext(NEW.assignment_id::text));
  SELECT assignment.allow_resubmit, assignment.due_date, assignment.allow_late_submission
    INTO _allowed, _due, _late_ok
  FROM public.assignments AS assignment
  WHERE assignment.id = NEW.assignment_id;
  SELECT submission.status INTO _latest
  FROM public.homework_submissions AS submission
  WHERE submission.assignment_id = NEW.assignment_id
    AND submission.user_id = NEW.user_id
  ORDER BY submission.created_at DESC
  LIMIT 1;
  IF _latest IS NOT NULL AND (NOT COALESCE(_allowed, false) OR _latest IS DISTINCT FROM 'returned') THEN
    RAISE EXCEPTION 'resubmission is closed';
  END IF;
  -- The server decides the submission time and whether it is late. Values sent by the browser
  -- for created_at and is_late are ignored.
  NEW.created_at := now();
  IF _due IS NOT NULL AND now() > _due THEN
    IF NOT COALESCE(_late_ok, true) THEN
      RAISE EXCEPTION 'submissions are closed';
    END IF;
    NEW.is_late := true;
  ELSE
    NEW.is_late := false;
  END IF;
  RETURN NEW;
END;
$$;


CREATE OR REPLACE FUNCTION public.protect_homework_submission_columns()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NEW.created_at IS DISTINCT FROM OLD.created_at
     OR NEW.is_late IS DISTINCT FROM OLD.is_late
     OR NEW.assignment_id IS DISTINCT FROM OLD.assignment_id
     OR NEW.user_id IS DISTINCT FROM OLD.user_id THEN
    RAISE EXCEPTION 'the submission time and owner cannot be changed';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS homework_submissions_protect ON public.homework_submissions;
CREATE TRIGGER homework_submissions_protect
  BEFORE UPDATE ON public.homework_submissions
  FOR EACH ROW EXECUTE FUNCTION public.protect_homework_submission_columns();

-- The upload itself: the file path is <student id>/<assignment id>/<file>. After a closed deadline
-- no file can be added for that assignment.
DO $$
BEGIN
  IF to_regclass('storage.objects') IS NULL OR to_regprocedure('storage.foldername(text)') IS NULL THEN
    RETURN;
  END IF;
  DROP POLICY IF EXISTS "Students upload homework files" ON storage.objects;
  DROP POLICY IF EXISTS "Students upload homework files before the deadline" ON storage.objects;
  CREATE POLICY "Students upload homework files before the deadline"
    ON storage.objects
    FOR INSERT TO authenticated
    WITH CHECK (
      bucket_id = 'homework-files'
      AND auth.uid()::text = (storage.foldername(name))[1]
      AND (storage.foldername(name))[2] ~ '^[0-9a-f-]{36}$'
      AND public.homework_window_open(((storage.foldername(name))[2])::uuid)
    );
END $$;
