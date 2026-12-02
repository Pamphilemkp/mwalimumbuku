-- READ-ONLY. Lists every (student, exercise) whose stored points add up to more than the
-- exercise is worth. Before check_answer capped retries (migration 20261129120000_points_once),
-- repeated correct answers could each add the full points.
-- A retry that earns only the improvement over the best earlier attempt is legitimate and is
-- not reported: the test is "sum of points_earned > exercise.points".
SELECT r.user_id,
       r.exercise_id,
       e.points                       AS exercise_points,
       SUM(r.points_earned)           AS points_recorded,
       SUM(r.points_earned) - e.points AS points_over_cap,
       COUNT(*) FILTER (WHERE r.points_earned > 0) AS rows_with_points
FROM public.results AS r
JOIN public.exercises AS e ON e.id = r.exercise_id
GROUP BY r.user_id, r.exercise_id, e.points
HAVING SUM(r.points_earned) > e.points
ORDER BY points_over_cap DESC;
