-- Phase 19: points are awarded once per exercise.
--
-- public.check_answer: a retry earns only the improvement over the student's best earlier
-- attempt at that exercise. Before this, attempt_limit (default 3) let a student answer
-- correctly up to three times and add the full points each time, because every screen sums
-- results.points_earned. The per-user/per-exercise advisory lock already serialises attempts.
-- Existing rows are NOT rewritten. Run the read-only query in PHASE_19_REPORT.md to see
-- whether any student already has repeated points.
--
-- Rollback: re-apply the check_answer definition from 20261125160000_courses_and_assessment.sql.

CREATE OR REPLACE FUNCTION public.check_answer(_exercise_id uuid, _answer text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _user uuid := auth.uid();
  _correct text;
  _points int;
  _type text;
  _limit int;
  _partial boolean;
  _published boolean;
  _archived boolean;
  _school uuid;
  _teacher uuid;
  _used int;
  _given text;
  _expected text;
  _is_correct boolean := false;
  _earned int := 0;
  _part text;
  _left text;
  _right text;
  _expected_map jsonb := '{}'::jsonb;
  _given_map jsonb := '{}'::jsonb;
  _key text;
  _matched int := 0;
  _total int := 0;
  _best int := 0;
BEGIN
  IF _user IS NULL THEN
    RAISE EXCEPTION 'not authenticated';
  END IF;
  IF _answer IS NULL OR char_length(btrim(_answer)) = 0 OR char_length(_answer) > 2000 THEN
    RAISE EXCEPTION 'answer is not valid';
  END IF;

  PERFORM pg_advisory_xact_lock(hashtext(_user::text), hashtext(_exercise_id::text));

  SELECT exercise.correct_answer, exercise.points, exercise.exercise_type, exercise.attempt_limit,
         exercise.partial_credit, course.is_published, course.archived, course.school_id, course.teacher_id
    INTO _correct, _points, _type, _limit, _partial, _published, _archived, _school, _teacher
  FROM public.exercises AS exercise
  JOIN public.lessons AS lesson ON lesson.id = exercise.lesson_id
  JOIN public.courses AS course ON course.id = lesson.course_id
  WHERE exercise.id = _exercise_id;

  IF _correct IS NULL OR NOT _published OR _archived THEN
    RAISE EXCEPTION 'exercise is not available';
  END IF;
  IF _school IS NOT NULL AND _teacher IS DISTINCT FROM _user AND NOT public.active_member_of_school(_user, _school) THEN
    RAISE EXCEPTION 'exercise is not available';
  END IF;

  SELECT count(*) INTO _used
  FROM public.results
  WHERE user_id = _user AND exercise_id = _exercise_id;
  IF _used >= _limit THEN
    RAISE EXCEPTION 'attempt limit reached';
  END IF;

  _given := btrim(_answer);
  _expected := btrim(_correct);

  IF _type = 'true_false' THEN
    _is_correct := lower(_given) IN ('true', 'false')
      AND lower(_expected) IN ('true', 'false')
      AND lower(_given) = lower(_expected);
    _earned := CASE WHEN _is_correct THEN _points ELSE 0 END;
  ELSIF _type IN ('short_answer', 'fill_blank') THEN
    _is_correct := lower(_given) = lower(_expected);
    _earned := CASE WHEN _is_correct THEN _points ELSE 0 END;
  ELSIF _type = 'multiple_choice' THEN
    _is_correct := _given = _expected;
    _earned := CASE WHEN _is_correct THEN _points ELSE 0 END;
  ELSIF _type = 'matching' THEN
    BEGIN
      FOREACH _part IN ARRAY string_to_array(_expected, '|') LOOP
        _left := lower(btrim(split_part(_part, '=', 1)));
        _right := lower(btrim(substr(_part, length(split_part(_part, '=', 1)) + 2)));
        IF _left = '' OR _right = '' OR _expected_map ? _left THEN
          RAISE EXCEPTION 'invalid matching key';
        END IF;
        _expected_map := _expected_map || jsonb_build_object(_left, _right);
      END LOOP;
      FOREACH _part IN ARRAY string_to_array(_given, '|') LOOP
        _left := lower(btrim(split_part(_part, '=', 1)));
        _right := lower(btrim(substr(_part, length(split_part(_part, '=', 1)) + 2)));
        IF _left = '' OR _right = '' OR _given_map ? _left THEN
          RAISE EXCEPTION 'invalid matching key';
        END IF;
        _given_map := _given_map || jsonb_build_object(_left, _right);
      END LOOP;
      FOR _key IN SELECT jsonb_object_keys(_expected_map) LOOP
        _total := _total + 1;
        IF _given_map ->> _key = _expected_map ->> _key THEN
          _matched := _matched + 1;
        END IF;
      END LOOP;
      _is_correct := _total > 0 AND _matched = _total AND (SELECT count(*) FROM jsonb_object_keys(_given_map)) = _total;
      IF _partial THEN
        _earned := round((_points::numeric * _matched) / GREATEST(_total, 1))::int;
      ELSE
        _earned := CASE WHEN _is_correct THEN _points ELSE 0 END;
      END IF;
    EXCEPTION WHEN OTHERS THEN
      _is_correct := false;
      _earned := 0;
    END;
  ELSE
    RAISE EXCEPTION 'exercise is not available';
  END IF;

  -- Points are earned once per exercise. A retry only adds what it improves on the best earlier
  -- attempt (earlier rows hold only increments, so their sum is the best score so far), so repeating a correct answer (or a retry after a network error) cannot count twice.
  SELECT COALESCE(sum(points_earned), 0) INTO _best
  FROM public.results
  WHERE user_id = _user AND exercise_id = _exercise_id;
  _earned := GREATEST(_earned - _best, 0);

  INSERT INTO public.results (user_id, exercise_id, answer, is_correct, points_earned)
  VALUES (_user, _exercise_id, _given, _is_correct, _earned);

  RETURN jsonb_build_object(
    'is_correct', _is_correct,
    'points_earned', _earned,
    'attempts_used', _used + 1,
    'feedback', CASE WHEN _is_correct THEN 'Correct.' ELSE 'Not quite. Review the lesson and try again.' END
  );
END;
$$;

REVOKE ALL ON FUNCTION public.check_answer(uuid, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.check_answer(uuid, text) TO authenticated;
