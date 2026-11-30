> **Update 2026-11-30:** the owner applied the migrations to a new project (`wuiafqhxgchvhsglzlwd`). A read-only probe with its publishable key confirmed `open_game_attempt`, `submit_game_attempt` and `check_answer` exist and answer "Not authenticated", and `schools`, `reward_ledger`, `game_attempts`, `contact_messages` and `class_attendance` exist. Whether `20261129120000_points_once.sql` and the index migration were applied was not checked. The text below describes the old project (`juoyxunkhokvgazqcqah`).

# Hosted database is behind the code (found in Phase 19, probed on 2026-11-29)

A read-only probe of the project's public REST API (anon key only, no writes) showed:

| Present | Missing |
| --- | --- |
| the tables and functions from the May 2026 migrations (`profiles`, `user_roles`, `courses`, `exercises`, `results`, `badges`, `parent_student`, `children_info`, `teacher_profiles`, `student_profiles`, `homework_submissions`, `live_sessions`, `attendance`, `support_tickets`, `course_materials`, `teacher_recommendations`, `platform_settings`, an older `check_answer`) | `schools`, `school_memberships`, `classes`, `class_attendance`, `contact_messages`, `admin_audit_log`, `payment_events`, `stripe_customer_links`, `reward_ledger`, `game_attempts`, and the functions `open_game_attempt`, `submit_game_attempt`, `reward_summaries` |

So none of the migrations dated 2026-11-25 or later are applied. The Next.js code on Vercel already expects them. Effects seen or expected:

- **Games** could not start (`open_game_attempt` does not exist). Practice mode (this change) lets them be played meanwhile, without saving anything.
- Parts that depend on schools, the new grading rules, parent and teacher portals, attendance, admin audit, contact form storage and payments will be missing or degraded until the migrations are applied.

## Apply in this order (each file is in `supabase/migrations/`)

1. `20261125143000_multi_school_schema.sql`
2. `20261125143100_multi_school_record_scope.sql`
3. `20261125150000_contact_messages.sql`
4. `20261125160000_courses_and_assessment.sql`
5. `20261125170000_portals_comms_attendance.sql`
6. `20261125180000_games_and_rewards.sql`
7. `20261126120000_admin_audit_storage_payments.sql`
8. `20261129120000_points_once.sql`
9. `20261129120100_hot_path_indexes.sql` (use `CREATE INDEX CONCURRENTLY` instead if `results` is large)

## Safe procedure (needs you, not automated)

1. Make a backup / note a point-in-time-restore marker in Supabase.
2. Better: create a second Supabase project, apply the whole `supabase/migrations/` folder there, point a Vercel Preview at it and test sign-up, a course, an exercise, a game and the parent view. Only then repeat on production.
3. Apply with `supabase db push` (linked project) or paste each file into the SQL editor in the order above; stop at the first error and read it. Do not edit applied files.
4. After applying, reload the API schema cache (Dashboard → API → Reload schema) so the new functions are visible.
5. Re-run the probe: `open_game_attempt` should answer "Not authenticated" instead of "Could not find the function".

Several migrations reshape existing tables (multi-school scope, grading rules). Review `MULTI_SCHOOL_MIGRATION.md` before step 1 of the list above, because existing rows may need a school assigned.
