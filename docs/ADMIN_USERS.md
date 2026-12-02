# Creating users as an administrator

An administrator (role `admin`) can create student, parent and teacher accounts from
**Dashboard → Users → Create user**, with name, email, role and password set by hand. The email is
confirmed automatically, so the person can sign in at once. This is separate from public sign-up, which
only offers student and parent and needs the confirmation email.

## One-time setup: deploy the Edge Function

```bash
supabase link --project-ref wuiafqhxgchvhsglzlwd   # once
supabase functions deploy admin-create-user
```

The function (`supabase/functions/admin-create-user`) is the only place that uses Supabase's service
role key, which Supabase gives to Edge Functions automatically. The web app never holds that key
(`services/auth/no-service-role.test.mts` enforces this). No Vercel variable is needed.

## What it enforces

- The caller is identified from their session; the function reads `public.user_roles` itself and refuses
  unless the caller has exactly the `admin` role. Nothing from the request decides this.
- Roles are limited to `student`, `parent`, `teacher`. An `admin` cannot be created from the screen; use
  `supabase/maintenance/create_admin_user.sql` for that.
- 20 accounts per administrator per hour (counted from `admin_audit_log`), password 8–72 characters,
  email must not exist yet.
- Every creation is written to `admin_audit_log` (role and actor, never the email or password).
- If the teacher role cannot be set, the new Auth user is deleted again, so no half-made account stays.
- The password is shown once in the dialog (so it can be handed over) and is never stored or logged.

## If "Create user" says the function is not deployed

Run the deploy command above, then try again. In the Supabase dashboard it appears under Edge
Functions → `admin-create-user`; its logs show any error.

## Where to run the commands

In a terminal on **your own computer**, inside the project folder (the one that contains the
`supabase/` directory and `package.json`), after pulling this branch:

```bash
git pull
supabase login                                   # once, opens the browser
supabase link --project-ref wuiafqhxgchvhsglzlwd # once per computer
supabase functions deploy admin-create-user
```

The Supabase CLI must be installed (`supabase --version`). The deploy reads `supabase/config.toml`
(which sets `verify_jwt = false` for this function; the function checks the session itself). If you
deploy from the dashboard instead (Edge Functions → Deploy a new function), paste `index.ts` and
`logic.ts` and switch **Verify JWT** off.

Check it worked: Dashboard → Edge Functions should list `admin-create-user`; open **Logs** there while you
click "Create account" to see any error.
