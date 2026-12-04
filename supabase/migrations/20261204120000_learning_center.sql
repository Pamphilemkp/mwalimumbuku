-- Learning center: a level-based library of reading and mathematics activities, illustrated stories,
-- optional learning preferences, server-graded attempts, progress and a content review workflow.
--
-- Design notes
--  * Answer keys live in lc_activity_keys, which no API role can read. Students call lc_submit_answer(),
--    which grades on the server, records the attempt and awards stars at most once per activity.
--  * Students only ever see published content. Content moves draft -> in_review -> approved -> published
--    (-> archived) through lc_set_status(); teachers may review, only administrators publish.
--  * Class levels are NOT an official curriculum. lc_levels is a configurable ladder (Niveau 1..6) that can be
--    matched to a school's grade levels by sort order (grade_sort_min / grade_sort_max), editable by admins.
--  * Existing exercises, courses, games and rewards are untouched; this adds a separate shared library.
-- Rollback: DROP the lc_* tables and functions created here (nothing else depends on them).

CREATE TABLE public.lc_subjects (
  code text PRIMARY KEY CHECK (code ~ '^[a-z_]{2,30}$'),
  name_fr text NOT NULL,
  name_en text NOT NULL,
  icon text NOT NULL DEFAULT '📘',
  sort_order integer NOT NULL DEFAULT 0,
  has_content boolean NOT NULL DEFAULT false
);

CREATE TABLE public.lc_levels (
  code text PRIMARY KEY CHECK (code ~ '^N[0-9]{1,2}$'),
  name_fr text NOT NULL,
  name_en text NOT NULL,
  description_fr text NOT NULL DEFAULT '',
  description_en text NOT NULL DEFAULT '',
  sort_order integer NOT NULL UNIQUE,
  grade_sort_min integer,
  grade_sort_max integer,
  CHECK (grade_sort_min IS NULL OR grade_sort_max IS NULL OR grade_sort_min <= grade_sort_max)
);

CREATE TABLE public.lc_modules (
  slug text PRIMARY KEY CHECK (slug ~ '^[a-z0-9-]{3,60}$'),
  subject_code text NOT NULL REFERENCES public.lc_subjects (code),
  title_fr text NOT NULL,
  title_en text NOT NULL,
  objective_fr text NOT NULL,
  objective_en text NOT NULL,
  skill text NOT NULL CHECK (char_length(skill) BETWEEN 2 AND 60),
  icon text NOT NULL DEFAULT '✏️',
  level_min text NOT NULL REFERENCES public.lc_levels (code),
  level_max text NOT NULL REFERENCES public.lc_levels (code),
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.lc_activities (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  external_key text UNIQUE,
  module_slug text NOT NULL REFERENCES public.lc_modules (slug) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('choice', 'order', 'number')),
  level_code text NOT NULL REFERENCES public.lc_levels (code),
  difficulty smallint NOT NULL DEFAULT 1 CHECK (difficulty BETWEEN 1 AND 3),
  topic text NOT NULL DEFAULT '' CHECK (char_length(topic) <= 80),
  objective text NOT NULL DEFAULT '' CHECK (char_length(objective) <= 200),
  instructions text NOT NULL CHECK (char_length(instructions) BETWEEN 3 AND 300),
  prompt text NOT NULL CHECK (char_length(prompt) BETWEEN 1 AND 600),
  media text CHECK (media IS NULL OR char_length(media) <= 40),
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  explanation text NOT NULL DEFAULT '' CHECK (char_length(explanation) <= 400),
  language text NOT NULL DEFAULT 'fr' CHECK (language IN ('fr', 'en')),
  est_seconds integer NOT NULL DEFAULT 30 CHECK (est_seconds BETWEEN 5 AND 900),
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'in_review', 'approved', 'published', 'archived')),
  origin text NOT NULL DEFAULT 'authored' CHECK (origin IN ('reference', 'computed', 'authored', 'imported')),
  author_id uuid REFERENCES auth.users (id) ON DELETE SET NULL,
  reviewed_by uuid REFERENCES auth.users (id) ON DELETE SET NULL,
  reviewed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX lc_activities_module_idx ON public.lc_activities (module_slug, status, level_code, difficulty);

-- Never readable through the API: only the SECURITY DEFINER functions below read it.
CREATE TABLE public.lc_activity_keys (
  activity_id uuid PRIMARY KEY REFERENCES public.lc_activities (id) ON DELETE CASCADE,
  answer jsonb NOT NULL
);

CREATE TABLE public.lc_stories (
  slug text PRIMARY KEY CHECK (slug ~ '^[a-z0-9-]{3,80}$'),
  title_fr text NOT NULL CHECK (char_length(title_fr) BETWEEN 2 AND 120),
  summary_fr text NOT NULL DEFAULT '' CHECK (char_length(summary_fr) <= 300),
  cover text NOT NULL DEFAULT '📖' CHECK (char_length(cover) <= 40),
  reading_level smallint NOT NULL CHECK (reading_level BETWEEN 1 AND 6),
  level_code text NOT NULL REFERENCES public.lc_levels (code),
  language text NOT NULL DEFAULT 'fr' CHECK (language IN ('fr', 'en')),
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'in_review', 'approved', 'published', 'archived')),
  origin text NOT NULL DEFAULT 'authored' CHECK (origin IN ('reference', 'computed', 'authored', 'imported')),
  author_id uuid REFERENCES auth.users (id) ON DELETE SET NULL,
  reviewed_by uuid REFERENCES auth.users (id) ON DELETE SET NULL,
  reviewed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.lc_story_pages (
  story_slug text NOT NULL REFERENCES public.lc_stories (slug) ON DELETE CASCADE,
  page_no integer NOT NULL CHECK (page_no >= 1),
  body text NOT NULL CHECK (char_length(body) BETWEEN 1 AND 1200),
  illustration text NOT NULL DEFAULT '' CHECK (char_length(illustration) <= 40),
  PRIMARY KEY (story_slug, page_no)
);

CREATE TABLE public.lc_attempts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
  activity_id uuid NOT NULL REFERENCES public.lc_activities (id) ON DELETE CASCADE,
  attempt_no integer NOT NULL CHECK (attempt_no >= 1),
  answer jsonb NOT NULL,
  is_correct boolean NOT NULL,
  stars smallint NOT NULL DEFAULT 0 CHECK (stars BETWEEN 0 AND 3),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX lc_attempts_user_idx ON public.lc_attempts (user_id, created_at DESC);

CREATE TABLE public.lc_progress (
  user_id uuid NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
  activity_id uuid NOT NULL REFERENCES public.lc_activities (id) ON DELETE CASCADE,
  attempts integer NOT NULL DEFAULT 0,
  correct_attempts integer NOT NULL DEFAULT 0,
  best_stars smallint NOT NULL DEFAULT 0 CHECK (best_stars BETWEEN 0 AND 3),
  first_correct_at timestamptz,
  last_attempt_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, activity_id)
);

CREATE TABLE public.lc_story_progress (
  user_id uuid NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
  story_slug text NOT NULL REFERENCES public.lc_stories (slug) ON DELETE CASCADE,
  last_page integer NOT NULL DEFAULT 1 CHECK (last_page >= 1),
  completed_at timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, story_slug)
);

CREATE TABLE public.lc_preferences (
  user_id uuid PRIMARY KEY REFERENCES auth.users (id) ON DELETE CASCADE,
  level_code text REFERENCES public.lc_levels (code),
  subjects text[] NOT NULL DEFAULT '{}' CHECK (subjects <@ ARRAY['reading','math','french','english','science','general'] AND cardinality(subjects) <= 8),
  goals text[] NOT NULL DEFAULT '{}' CHECK (goals <@ ARRAY['read_better','understand_reading','spelling','writing','math','memory','focus','own_pace'] AND cardinality(goals) <= 8),
  formats text[] NOT NULL DEFAULT '{}' CHECK (formats <@ ARRAY['exercises','games','stories','audio','video','mixed'] AND cardinality(formats) <= 6),
  intro_dismissed boolean NOT NULL DEFAULT false,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.lc_review_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  item_kind text NOT NULL CHECK (item_kind IN ('activity', 'story')),
  item_ref text NOT NULL,
  from_status text NOT NULL,
  to_status text NOT NULL,
  actor_id uuid REFERENCES auth.users (id) ON DELETE SET NULL,
  note text NOT NULL DEFAULT '' CHECK (char_length(note) <= 300),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX lc_review_events_item_idx ON public.lc_review_events (item_kind, item_ref, created_at DESC);

-- ---------------------------------------------------------------- helpers
CREATE OR REPLACE FUNCTION public.lc_is_admin()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$ SELECT auth.uid() IS NOT NULL AND public.has_role(auth.uid(), 'admin'::public.app_role) $$;

CREATE OR REPLACE FUNCTION public.lc_is_educator()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$ SELECT auth.uid() IS NOT NULL AND (public.has_role(auth.uid(), 'admin'::public.app_role) OR public.has_role(auth.uid(), 'teacher'::public.app_role)) $$;

-- May the signed-in user see this student's learning progress? The student, an administrator, a linked
-- parent, or a teacher of the student's class or course. Anyone else: no.
CREATE OR REPLACE FUNCTION public.lc_can_view_student(_student uuid)
RETURNS boolean LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public
AS $$
DECLARE _viewer uuid := auth.uid();
BEGIN
  IF _viewer IS NULL OR _student IS NULL THEN RETURN false; END IF;
  IF _viewer = _student OR public.has_role(_viewer, 'admin'::public.app_role) THEN RETURN true; END IF;
  IF public.parent_of(_viewer, _student) THEN RETURN true; END IF;
  IF public.has_role(_viewer, 'teacher'::public.app_role) THEN
    IF EXISTS (
      SELECT 1 FROM public.course_enrollments e JOIN public.courses c ON c.id = e.course_id
      WHERE e.user_id = _student AND c.teacher_id = _viewer
    ) THEN RETURN true; END IF;
    IF EXISTS (
      SELECT 1 FROM public.student_enrollments se JOIN public.school_memberships sm ON sm.id = se.membership_id
      WHERE sm.user_id = _student AND se.status = 'active' AND public.teaches_class(_viewer, se.class_id)
    ) THEN RETURN true; END IF;
  END IF;
  RETURN false;
END $$;

-- The learning level of the signed-in student: their own choice, else the level matching the grade of
-- their active class (when the admin mapped grades to levels), else Niveau 1.
CREATE OR REPLACE FUNCTION public.lc_student_level()
RETURNS text LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public
AS $$
DECLARE _chosen text; _sort integer; _code text;
BEGIN
  IF auth.uid() IS NULL THEN RETURN 'N1'; END IF;
  SELECT level_code INTO _chosen FROM public.lc_preferences WHERE user_id = auth.uid();
  IF _chosen IS NOT NULL THEN RETURN _chosen; END IF;
  SELECT gl.sort_order INTO _sort
  FROM public.school_memberships sm
  JOIN public.student_enrollments se ON se.membership_id = sm.id AND se.status = 'active'
  JOIN public.classes c ON c.id = se.class_id
  JOIN public.grade_levels gl ON gl.id = c.grade_level_id
  WHERE sm.user_id = auth.uid() AND sm.membership_role = 'student' AND sm.status = 'active'
  ORDER BY se.enrolled_on DESC LIMIT 1;
  IF _sort IS NOT NULL THEN
    SELECT code INTO _code FROM public.lc_levels
    WHERE grade_sort_min IS NOT NULL AND _sort BETWEEN grade_sort_min AND COALESCE(grade_sort_max, grade_sort_min)
    ORDER BY sort_order LIMIT 1;
  END IF;
  RETURN COALESCE(_code, 'N1');
END $$;

-- ---------------------------------------------------------------- grading
-- The student's answer is graded here. The answer key never leaves the database, the client cannot send
-- a score, stars are awarded once per activity, and the correct answer is shown only after a correct
-- answer or after the second wrong one (to teach, not to punish).
CREATE OR REPLACE FUNCTION public.lc_submit_answer(_activity_id uuid, _answer jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  _user uuid := auth.uid();
  _a public.lc_activities%ROWTYPE;
  _key jsonb;
  _prior integer;
  _wrong integer;
  _already smallint;
  _correct boolean := false;
  _stars smallint := 0;
  _reveal boolean;
BEGIN
  IF _user IS NULL THEN RAISE EXCEPTION 'not authenticated'; END IF;
  PERFORM pg_advisory_xact_lock(hashtext(_user::text), hashtext(_activity_id::text));

  SELECT * INTO _a FROM public.lc_activities WHERE id = _activity_id AND status = 'published';
  IF NOT FOUND THEN RAISE EXCEPTION 'activity not available'; END IF;
  SELECT answer INTO _key FROM public.lc_activity_keys WHERE activity_id = _activity_id;
  IF _key IS NULL THEN RAISE EXCEPTION 'activity has no answer key'; END IF;

  IF _a.kind = 'choice' THEN
    IF jsonb_typeof(_answer) <> 'string' OR char_length(_answer #>> '{}') > 200 THEN RAISE EXCEPTION 'answer is not valid'; END IF;
    _correct := (_answer #>> '{}') = (_key #>> '{}');
  ELSIF _a.kind = 'order' THEN
    IF jsonb_typeof(_answer) <> 'array' OR jsonb_array_length(_answer) > 40 THEN RAISE EXCEPTION 'answer is not valid'; END IF;
    _correct := _answer = _key;
  ELSE
    IF jsonb_typeof(_answer) NOT IN ('number', 'string') OR char_length(_answer #>> '{}') > 20 THEN RAISE EXCEPTION 'answer is not valid'; END IF;
    BEGIN
      _correct := (trim(_answer #>> '{}'))::numeric = (_key #>> '{}')::numeric;
    EXCEPTION WHEN others THEN
      _correct := false;
    END;
  END IF;

  SELECT COALESCE(attempts, 0), COALESCE(best_stars, 0) INTO _prior, _already
  FROM public.lc_progress WHERE user_id = _user AND activity_id = _activity_id;
  _prior := COALESCE(_prior, 0);
  _already := COALESCE(_already, 0);
  SELECT count(*) INTO _wrong FROM public.lc_attempts WHERE user_id = _user AND activity_id = _activity_id AND NOT is_correct;

  IF _correct AND _already = 0 THEN
    _stars := CASE WHEN _prior = 0 THEN 3 WHEN _prior = 1 THEN 2 ELSE 1 END;
  END IF;

  INSERT INTO public.lc_attempts (user_id, activity_id, attempt_no, answer, is_correct, stars)
  VALUES (_user, _activity_id, _prior + 1, _answer, _correct, _stars);

  INSERT INTO public.lc_progress (user_id, activity_id, attempts, correct_attempts, best_stars, first_correct_at, last_attempt_at)
  VALUES (_user, _activity_id, 1, CASE WHEN _correct THEN 1 ELSE 0 END, _stars, CASE WHEN _correct THEN now() END, now())
  ON CONFLICT (user_id, activity_id) DO UPDATE SET
    attempts = public.lc_progress.attempts + 1,
    correct_attempts = public.lc_progress.correct_attempts + CASE WHEN _correct THEN 1 ELSE 0 END,
    best_stars = GREATEST(public.lc_progress.best_stars, _stars),
    first_correct_at = COALESCE(public.lc_progress.first_correct_at, CASE WHEN _correct THEN now() END),
    last_attempt_at = now();

  _reveal := _correct OR (_wrong + 1) >= 2;
  RETURN jsonb_build_object(
    'correct', _correct,
    'stars', _stars,
    'attemptNo', _prior + 1,
    'explanation', _a.explanation,
    'answer', CASE WHEN _reveal THEN _key ELSE NULL END
  );
END $$;

-- ---------------------------------------------------------------- stories
CREATE OR REPLACE FUNCTION public.lc_save_story_progress(_story text, _page integer)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE _user uuid := auth.uid(); _last integer; _done boolean;
BEGIN
  IF _user IS NULL THEN RAISE EXCEPTION 'not authenticated'; END IF;
  SELECT max(page_no) INTO _last FROM public.lc_story_pages p JOIN public.lc_stories s ON s.slug = p.story_slug
  WHERE p.story_slug = _story AND s.status = 'published';
  IF _last IS NULL THEN RAISE EXCEPTION 'story not available'; END IF;
  IF _page < 1 OR _page > _last THEN RAISE EXCEPTION 'page out of range'; END IF;
  _done := _page = _last;
  INSERT INTO public.lc_story_progress (user_id, story_slug, last_page, completed_at, updated_at)
  VALUES (_user, _story, _page, CASE WHEN _done THEN now() END, now())
  ON CONFLICT (user_id, story_slug) DO UPDATE SET
    last_page = GREATEST(public.lc_story_progress.last_page, _page),
    completed_at = COALESCE(public.lc_story_progress.completed_at, CASE WHEN _done THEN now() END),
    updated_at = now();
  RETURN jsonb_build_object('lastPage', _page, 'completed', _done);
END $$;

-- ---------------------------------------------------------------- review workflow
-- draft -> in_review (any educator) ; in_review -> approved | draft (educator) ; approved -> published |
-- in_review (administrator) ; any -> archived and archived -> draft (administrator).
CREATE OR REPLACE FUNCTION public.lc_transition_allowed(_from text, _to text, _admin boolean, _educator boolean)
RETURNS boolean LANGUAGE sql IMMUTABLE
AS $$
  SELECT CASE
    WHEN NOT _educator THEN false
    WHEN _from = _to THEN false
    WHEN _admin AND _to = 'archived' THEN true
    WHEN _admin AND _from = 'archived' AND _to = 'draft' THEN true
    WHEN _from = 'draft' AND _to = 'in_review' THEN true
    WHEN _from = 'in_review' AND _to IN ('approved', 'draft') THEN true
    WHEN _admin AND _from = 'approved' AND _to IN ('published', 'in_review') THEN true
    WHEN _admin AND _from = 'published' AND _to = 'in_review' THEN true
    ELSE false
  END
$$;

CREATE OR REPLACE FUNCTION public.lc_set_status(_kind text, _ref text, _to text, _note text DEFAULT '')
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE _from text; _admin boolean := public.lc_is_admin(); _edu boolean := public.lc_is_educator();
BEGIN
  IF _kind = 'activity' THEN
    SELECT status INTO _from FROM public.lc_activities WHERE id = _ref::uuid FOR UPDATE;
  ELSIF _kind = 'story' THEN
    SELECT status INTO _from FROM public.lc_stories WHERE slug = _ref FOR UPDATE;
  ELSE RAISE EXCEPTION 'unknown item kind'; END IF;
  IF _from IS NULL THEN RAISE EXCEPTION 'item not found'; END IF;
  IF NOT public.lc_transition_allowed(_from, _to, _admin, _edu) THEN
    RAISE EXCEPTION 'this change of status is not allowed for your role';
  END IF;
  IF _kind = 'activity' THEN
    UPDATE public.lc_activities SET status = _to, updated_at = now(),
      reviewed_by = CASE WHEN _to IN ('approved', 'published') THEN auth.uid() ELSE reviewed_by END,
      reviewed_at = CASE WHEN _to IN ('approved', 'published') THEN now() ELSE reviewed_at END
    WHERE id = _ref::uuid;
  ELSE
    UPDATE public.lc_stories SET status = _to, updated_at = now(),
      reviewed_by = CASE WHEN _to IN ('approved', 'published') THEN auth.uid() ELSE reviewed_by END,
      reviewed_at = CASE WHEN _to IN ('approved', 'published') THEN now() ELSE reviewed_at END
    WHERE slug = _ref;
  END IF;
  INSERT INTO public.lc_review_events (item_kind, item_ref, from_status, to_status, actor_id, note)
  VALUES (_kind, _ref, _from, _to, auth.uid(), left(COALESCE(_note, ''), 300));
  RETURN _to;
END $$;

-- Administrator shortcut: move every item of a module (or all stories) that is in `_from` to `_to`
-- along the permitted path (in_review -> approved -> published). Returns how many items changed.
CREATE OR REPLACE FUNCTION public.lc_publish_reviewed(_module text, _note text DEFAULT '')
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE _n integer := 0; _r record;
BEGIN
  IF NOT public.lc_is_admin() THEN RAISE EXCEPTION 'only an administrator can publish'; END IF;
  FOR _r IN SELECT id, status FROM public.lc_activities WHERE module_slug = _module AND status IN ('in_review', 'approved') LOOP
    IF _r.status = 'in_review' THEN PERFORM public.lc_set_status('activity', _r.id::text, 'approved', _note); END IF;
    PERFORM public.lc_set_status('activity', _r.id::text, 'published', _note);
    _n := _n + 1;
  END LOOP;
  RETURN _n;
END $$;

CREATE OR REPLACE FUNCTION public.lc_publish_stories(_note text DEFAULT '')
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE _n integer := 0; _r record;
BEGIN
  IF NOT public.lc_is_admin() THEN RAISE EXCEPTION 'only an administrator can publish'; END IF;
  FOR _r IN SELECT slug, status FROM public.lc_stories WHERE status IN ('in_review', 'approved') LOOP
    IF _r.status = 'in_review' THEN PERFORM public.lc_set_status('story', _r.slug, 'approved', _note); END IF;
    PERFORM public.lc_set_status('story', _r.slug, 'published', _note);
    _n := _n + 1;
  END LOOP;
  RETURN _n;
END $$;

-- Authoring (educators). New content is always a draft owned by its author.
CREATE OR REPLACE FUNCTION public.lc_create_activity(
  _module text, _kind text, _level text, _difficulty integer, _topic text, _objective text,
  _instructions text, _prompt text, _media text, _payload jsonb, _answer jsonb, _explanation text
) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE _id uuid;
BEGIN
  IF NOT public.lc_is_educator() THEN RAISE EXCEPTION 'only a teacher or an administrator can create exercises'; END IF;
  IF _kind = 'choice' THEN
    IF jsonb_typeof(_payload -> 'options') <> 'array' OR jsonb_array_length(_payload -> 'options') NOT BETWEEN 2 AND 6
       OR NOT (_payload -> 'options') @> jsonb_build_array(_answer) THEN
      RAISE EXCEPTION 'a choice needs 2 to 6 options that include the correct answer';
    END IF;
  ELSIF _kind = 'order' THEN
    IF jsonb_typeof(_payload -> 'tokens') <> 'array' OR jsonb_typeof(_answer) <> 'array'
       OR jsonb_array_length(_payload -> 'tokens') <> jsonb_array_length(_answer) OR jsonb_array_length(_answer) NOT BETWEEN 2 AND 12 THEN
      RAISE EXCEPTION 'an ordering needs 2 to 12 pieces and one correct sequence';
    END IF;
  ELSIF _kind = 'number' THEN
    IF jsonb_typeof(_answer) <> 'number' THEN RAISE EXCEPTION 'a number exercise needs a numeric answer'; END IF;
  ELSE RAISE EXCEPTION 'unknown kind'; END IF;
  INSERT INTO public.lc_activities (module_slug, kind, level_code, difficulty, topic, objective, instructions, prompt, media, payload, explanation, status, origin, author_id)
  VALUES (_module, _kind, _level, _difficulty, left(COALESCE(_topic, ''), 80), left(COALESCE(_objective, ''), 200), _instructions, _prompt, NULLIF(_media, ''), COALESCE(_payload, '{}'::jsonb), left(COALESCE(_explanation, ''), 400), 'draft', 'authored', auth.uid())
  RETURNING id INTO _id;
  INSERT INTO public.lc_activity_keys (activity_id, answer) VALUES (_id, _answer);
  RETURN _id;
END $$;

CREATE OR REPLACE FUNCTION public.lc_create_story(_slug text, _title text, _summary text, _cover text, _reading_level integer, _level text, _pages jsonb)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE _i integer; _count integer;
BEGIN
  IF NOT public.lc_is_educator() THEN RAISE EXCEPTION 'only a teacher or an administrator can create stories'; END IF;
  IF jsonb_typeof(_pages) <> 'array' THEN RAISE EXCEPTION 'pages must be a list'; END IF;
  _count := jsonb_array_length(_pages);
  IF _count NOT BETWEEN 1 AND 40 THEN RAISE EXCEPTION 'a story has 1 to 40 pages'; END IF;
  INSERT INTO public.lc_stories (slug, title_fr, summary_fr, cover, reading_level, level_code, status, origin, author_id)
  VALUES (_slug, _title, COALESCE(_summary, ''), COALESCE(NULLIF(_cover, ''), '📖'), _reading_level, _level, 'draft', 'authored', auth.uid());
  FOR _i IN 0 .. _count - 1 LOOP
    INSERT INTO public.lc_story_pages (story_slug, page_no, body, illustration)
    VALUES (_slug, _i + 1, _pages -> _i ->> 'body', COALESCE(_pages -> _i ->> 'illustration', ''));
  END LOOP;
  RETURN _slug;
END $$;

-- Educators may see an item's answer key and explanation (to review it); students never can.
CREATE OR REPLACE FUNCTION public.lc_get_key(_activity_id uuid)
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$ SELECT CASE WHEN public.lc_is_educator() THEN (SELECT jsonb_build_object('answer', k.answer, 'explanation', a.explanation) FROM public.lc_activity_keys k JOIN public.lc_activities a ON a.id = k.activity_id WHERE k.activity_id = _activity_id) END $$;

-- ---------------------------------------------------------------- progress reports
CREATE OR REPLACE FUNCTION public.lc_progress_for(_student uuid)
RETURNS TABLE (module_slug text, attempted integer, correct integer, stars integer, mastered integer, last_at timestamptz)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  IF NOT public.lc_can_view_student(_student) THEN RAISE EXCEPTION 'not allowed'; END IF;
  RETURN QUERY
    SELECT a.module_slug,
           count(*)::integer,
           COALESCE(sum(p.correct_attempts), 0)::integer,
           COALESCE(sum(p.best_stars), 0)::integer,
           count(*) FILTER (WHERE p.best_stars > 0)::integer,
           max(p.last_attempt_at)
    FROM public.lc_progress p JOIN public.lc_activities a ON a.id = p.activity_id
    WHERE p.user_id = _student
    GROUP BY a.module_slug;
END $$;

CREATE OR REPLACE FUNCTION public.lc_stories_progress_for(_student uuid)
RETURNS TABLE (story_slug text, last_page integer, completed_at timestamptz)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  IF NOT public.lc_can_view_student(_student) THEN RAISE EXCEPTION 'not allowed'; END IF;
  RETURN QUERY SELECT sp.story_slug, sp.last_page, sp.completed_at FROM public.lc_story_progress sp WHERE sp.user_id = _student;
END $$;

-- Counts of published content per module and level, for the library screens and the catalogue.
CREATE OR REPLACE VIEW public.lc_module_counts WITH (security_invoker = true) AS
SELECT module_slug, level_code, kind, count(*)::integer AS activities
FROM public.lc_activities WHERE status = 'published'
GROUP BY module_slug, level_code, kind;

-- ---------------------------------------------------------------- row level security
ALTER TABLE public.lc_subjects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lc_levels ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lc_modules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lc_activities ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lc_activity_keys ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lc_stories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lc_story_pages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lc_attempts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lc_progress ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lc_story_progress ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lc_preferences ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lc_review_events ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone signed in reads subjects" ON public.lc_subjects FOR SELECT TO authenticated USING (true);
CREATE POLICY "Anyone signed in reads levels" ON public.lc_levels FOR SELECT TO authenticated USING (true);
CREATE POLICY "Administrators edit levels" ON public.lc_levels FOR UPDATE TO authenticated USING (public.lc_is_admin()) WITH CHECK (public.lc_is_admin());
CREATE POLICY "Anyone signed in reads modules" ON public.lc_modules FOR SELECT TO authenticated USING (true);

-- Students see published content only. Educators also see the work in progress (not archived for teachers).
CREATE POLICY "Read published or review content" ON public.lc_activities FOR SELECT TO authenticated
  USING (status = 'published' OR public.lc_is_admin() OR (public.lc_is_educator() AND status <> 'archived') OR author_id = auth.uid());
CREATE POLICY "Read published or review stories" ON public.lc_stories FOR SELECT TO authenticated
  USING (status = 'published' OR public.lc_is_admin() OR (public.lc_is_educator() AND status <> 'archived') OR author_id = auth.uid());
CREATE POLICY "Read pages of readable stories" ON public.lc_story_pages FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.lc_stories s WHERE s.slug = story_slug));
-- lc_activity_keys: RLS on, no policy, no grant: unreachable except through the functions above.

CREATE POLICY "Own attempts" ON public.lc_attempts FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY "Own progress" ON public.lc_progress FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY "Own story progress" ON public.lc_story_progress FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY "Read own preferences" ON public.lc_preferences FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY "Write own preferences" ON public.lc_preferences FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());
CREATE POLICY "Update own preferences" ON public.lc_preferences FOR UPDATE TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
CREATE POLICY "Educators read review history" ON public.lc_review_events FOR SELECT TO authenticated USING (public.lc_is_educator());

REVOKE ALL ON public.lc_subjects, public.lc_levels, public.lc_modules, public.lc_activities, public.lc_activity_keys,
  public.lc_stories, public.lc_story_pages, public.lc_attempts, public.lc_progress, public.lc_story_progress,
  public.lc_preferences, public.lc_review_events FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.lc_subjects, public.lc_levels, public.lc_modules, public.lc_stories,
  public.lc_story_pages, public.lc_attempts, public.lc_progress, public.lc_story_progress, public.lc_review_events TO authenticated;
-- `explanation` is deliberately NOT readable: explanations usually spell out the answer, so showing them before the
-- student answers would give the answer away. lc_submit_answer returns it after a correct answer or the second
-- mistake, and educators read it through lc_get_key. (Because of this, clients must list columns instead of `select *`.)
GRANT SELECT (id, external_key, module_slug, kind, level_code, difficulty, topic, objective, instructions, prompt, media,
  payload, language, est_seconds, status, origin, author_id, reviewed_by, reviewed_at, created_at, updated_at)
  ON public.lc_activities TO authenticated;
GRANT UPDATE (name_fr, name_en, description_fr, description_en, grade_sort_min, grade_sort_max) ON public.lc_levels TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.lc_preferences TO authenticated;
GRANT SELECT ON public.lc_module_counts TO authenticated;

REVOKE ALL ON FUNCTION public.lc_is_admin(), public.lc_is_educator(), public.lc_can_view_student(uuid), public.lc_student_level(),
  public.lc_submit_answer(uuid, jsonb), public.lc_save_story_progress(text, integer), public.lc_transition_allowed(text, text, boolean, boolean),
  public.lc_set_status(text, text, text, text), public.lc_publish_reviewed(text, text), public.lc_publish_stories(text),
  public.lc_create_activity(text, text, text, integer, text, text, text, text, text, jsonb, jsonb, text),
  public.lc_create_story(text, text, text, text, integer, text, jsonb), public.lc_get_key(uuid),
  public.lc_progress_for(uuid), public.lc_stories_progress_for(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.lc_is_admin(), public.lc_is_educator(), public.lc_can_view_student(uuid), public.lc_student_level(),
  public.lc_submit_answer(uuid, jsonb), public.lc_save_story_progress(text, integer), public.lc_transition_allowed(text, text, boolean, boolean),
  public.lc_set_status(text, text, text, text), public.lc_publish_reviewed(text, text), public.lc_publish_stories(text),
  public.lc_create_activity(text, text, text, integer, text, text, text, text, text, jsonb, jsonb, text),
  public.lc_create_story(text, text, text, text, integer, text, jsonb), public.lc_get_key(uuid),
  public.lc_progress_for(uuid), public.lc_stories_progress_for(uuid) TO authenticated;


-- A teacher or administrator recommends a module to a student they may see. The student gets an in-app
-- notification; nothing is assigned or graded. (Parents can view progress but do not recommend.)
CREATE OR REPLACE FUNCTION public.lc_recommend_module(_student uuid, _module text, _message text DEFAULT '')
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE _title text; _id uuid;
BEGIN
  IF NOT public.lc_is_educator() THEN RAISE EXCEPTION 'only a teacher or an administrator can recommend activities'; END IF;
  IF NOT public.lc_can_view_student(_student) THEN RAISE EXCEPTION 'not allowed'; END IF;
  SELECT title_fr INTO _title FROM public.lc_modules WHERE slug = _module;
  IF _title IS NULL THEN RAISE EXCEPTION 'unknown module'; END IF;
  INSERT INTO public.notifications (user_id, title, message, type)
  VALUES (_student, 'Activité recommandée', left('Ton enseignant te recommande : « ' || _title || ' ». ' || COALESCE(_message, ''), 400), 'recommendation')
  RETURNING id INTO _id;
  RETURN _id;
END $$;
REVOKE ALL ON FUNCTION public.lc_recommend_module(uuid, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.lc_recommend_module(uuid, text, text) TO authenticated;

-- Reference data: subjects and the configurable level ladder. Levels are a neutral ladder, not an official curriculum.
INSERT INTO public.lc_subjects (code, name_fr, name_en, icon, sort_order, has_content) VALUES
  ('reading', 'Lecture', 'Reading', '📖', 1, true),
  ('math', 'Mathématiques', 'Mathematics', '🔢', 2, true),
  ('french', 'Français', 'French', '✍️', 3, false),
  ('english', 'Anglais', 'English', '🔤', 4, false),
  ('science', 'Sciences', 'Science', '🔬', 5, false),
  ('general', 'Culture générale', 'General knowledge', '🌍', 6, false)
ON CONFLICT (code) DO NOTHING;

INSERT INTO public.lc_levels (code, name_fr, name_en, description_fr, description_en, sort_order, grade_sort_min, grade_sort_max) VALUES
  ('N1', 'Niveau 1', 'Level 1', 'Je découvre : lettres, syllabes, petits nombres.', 'I discover: letters, syllables, small numbers.', 1, 1, 1),
  ('N2', 'Niveau 2', 'Level 2', 'Je lis des mots et de courtes phrases ; je calcule jusqu''à 20.', 'I read words and short sentences; I calculate up to 20.', 2, 2, 2),
  ('N3', 'Niveau 3', 'Level 3', 'Je lis des textes courts ; je calcule jusqu''à 100.', 'I read short texts; I calculate up to 100.', 3, 3, 3),
  ('N4', 'Niveau 4', 'Level 4', 'Je comprends ce que je lis ; je maîtrise les tables.', 'I understand what I read; I know my tables.', 4, 4, 4),
  ('N5', 'Niveau 5', 'Level 5', 'Je résous des problèmes et je lis des textes plus longs.', 'I solve problems and read longer texts.', 5, 5, 5),
  ('N6', 'Niveau 6', 'Level 6', 'Je consolide : problèmes à plusieurs étapes, lecture fluide.', 'I consolidate: multi-step problems, fluent reading.', 6, 6, 6)
ON CONFLICT (code) DO NOTHING;
