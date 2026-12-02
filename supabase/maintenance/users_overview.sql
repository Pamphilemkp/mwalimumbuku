-- A read-only list of everyone, so you can see all users in the Table Editor (schema: public,
-- table: admin_users_overview). It joins the Auth users with the app's role and profile rows.
-- Nobody can read it through the API (no grants for anon/authenticated); the dashboard can,
-- because the Table Editor and SQL Editor connect as the database owner.
create or replace view public.admin_users_overview as
select u.id,
       u.email,
       u.email_confirmed_at is not null as confirmed,
       u.created_at,
       u.last_sign_in_at,
       (select string_agg(r.role::text, ', ') from public.user_roles r where r.user_id = u.id) as roles,
       p.full_name,
       p.student_code
from auth.users u
left join public.profiles p on p.user_id = u.id
order by u.created_at desc;

revoke all on public.admin_users_overview from public, anon, authenticated;
