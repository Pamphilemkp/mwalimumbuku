-- Creates (or repairs) one confirmed e-mail/password user with the admin role, so you can sign in
-- without any e-mail being sent. Run it in the Supabase SQL Editor (it runs as the database owner).
-- Edit the three values below first. It is safe to run again: it updates the same user.
--
-- What it does:
--   1. auth.users + auth.identities row, e-mail confirmed, password stored hashed (bcrypt).
--   2. The signup trigger creates the profile, subscription and a student role; this script then
--      replaces that role with admin and removes the student profile row, so the account has
--      exactly ONE role (two roles make the app show "More than one role").
-- It does not send e-mail and does not touch any other user.
do $$
declare
  _email    text := 'CHANGE_ME_EMAIL';
  _password text := 'CHANGE_ME_PASSWORD';
  _name     text := 'Administrator';
  _id       uuid;
begin
  select id into _id from auth.users where lower(email) = lower(_email);

  if _id is null then
    _id := gen_random_uuid();
    insert into auth.users (
      instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
      raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
      confirmation_token, recovery_token, email_change_token_new, email_change
    ) values (
      '00000000-0000-0000-0000-000000000000', _id, 'authenticated', 'authenticated', lower(_email),
      extensions.crypt(_password, extensions.gen_salt('bf')), now(),
      '{"provider":"email","providers":["email"]}'::jsonb,
      jsonb_build_object('full_name', _name, 'role', 'student', 'email_verified', true),
      now(), now(), '', '', '', ''
    );
    insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
    values (gen_random_uuid(), _id, _id::text,
            jsonb_build_object('sub', _id::text, 'email', lower(_email), 'email_verified', true, 'phone_verified', false),
            'email', now(), now(), now());
  else
    update auth.users
       set encrypted_password = extensions.crypt(_password, extensions.gen_salt('bf')),
           email_confirmed_at = coalesce(email_confirmed_at, now()),
           updated_at = now()
     where id = _id;
  end if;

  -- The signup trigger normally created these; make sure they exist either way.
  insert into public.profiles (user_id, full_name) values (_id, _name) on conflict (user_id) do update set full_name = excluded.full_name;
  delete from public.student_profiles where user_id = _id;
  delete from public.user_roles where user_id = _id;
  insert into public.user_roles (user_id, role) values (_id, 'admin');

  raise notice 'Admin user ready: % (id %)', lower(_email), _id;
end $$;
