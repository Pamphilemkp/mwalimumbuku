-- Phase 20: let a changed profile (for example a new name) reach the user's other open tabs and
-- devices at once. messages, notifications and the support tables were already in the realtime
-- publication. Row level security still decides which rows a user receives, and the app filters
-- to the user's own row. Adds nothing if the publication does not exist (local databases).
-- Rollback: ALTER PUBLICATION supabase_realtime DROP TABLE public.profiles;
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime')
     AND NOT EXISTS (
       SELECT 1 FROM pg_publication_tables
       WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'profiles'
     ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.profiles;
  END IF;
END $$;
