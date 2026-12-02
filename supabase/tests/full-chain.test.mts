import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { PGlite } from "@electric-sql/pglite";
import { pgcrypto } from "@electric-sql/pglite/contrib/pgcrypto";

// Applies EVERY migration, in file order, to an empty Postgres that has the few Supabase pieces the
// migrations lean on (auth.users, auth.uid(), storage, roles, the realtime publication). It proves the
// whole history, including the Phase 20 migrations, applies cleanly from scratch and leaves the
// objects the app needs. It does not replace testing against the hosted project.
const here = dirname(fileURLToPath(import.meta.url));
const dir = join(here, "../migrations");

const stubs = `
create schema if not exists auth;
create table if not exists auth.users (id uuid primary key default gen_random_uuid(), email text, raw_user_meta_data jsonb default '{}'::jsonb, created_at timestamptz default now());
create or replace function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
create or replace function auth.role() returns text language sql stable as $$ select coalesce(nullif(current_setting('request.jwt.claim.role', true), ''), 'anon') $$;
create or replace function auth.jwt() returns jsonb language sql stable as $$ select '{}'::jsonb $$;
do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon nologin; end if;
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated nologin; end if;
  if not exists (select 1 from pg_roles where rolname = 'service_role') then create role service_role nologin bypassrls; end if;
end $$;
grant usage on schema public, auth to anon, authenticated, service_role;
create schema if not exists storage;
create table if not exists storage.buckets (id text primary key, name text, public boolean default false, file_size_limit bigint, allowed_mime_types text[]);
create table if not exists storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text, name text, owner uuid, metadata jsonb, created_at timestamptz default now());
alter table storage.objects enable row level security;
create or replace function storage.foldername(name text) returns text[] language sql immutable as $$ select string_to_array(name, '/') $$;
create or replace function storage.filename(name text) returns text language sql immutable as $$ select (string_to_array(name, '/'))[array_length(string_to_array(name, '/'), 1)] $$;
grant usage on schema storage to anon, authenticated, service_role;
grant select, insert, update, delete on storage.objects, storage.buckets to authenticated, service_role;
do $$ begin
  if not exists (select 1 from pg_publication where pubname = 'supabase_realtime') then create publication supabase_realtime; end if;
end $$;
`;

// pg_cron and pg_net exist on Supabase but not in this in-process Postgres: the extension line is dropped and
// cron.schedule is a stand-in that accepts the call.
const cronStub = `
create schema if not exists cron;
create or replace function cron.schedule(job text, schedule text, command text) returns bigint language sql as $$ select 1::bigint $$;
create or replace function cron.schedule(schedule text, command text) returns bigint language sql as $$ select 1::bigint $$;
create table if not exists cron.job (jobid bigserial primary key, jobname text);
create schema if not exists net;
create or replace function net.http_post(url text, body jsonb default '{}'::jsonb, headers jsonb default '{}'::jsonb) returns bigint language sql as $$ select 1::bigint $$;
create or replace function cron.unschedule(job text) returns boolean language sql as $$ select true $$;
`;
const withoutCronExtension = (sql: string) => sql.replace(/create extension[^;]*pg_(?:cron|net)[^;]*;/gi, "");

describe("full migration chain", { timeout: 300000 }, () => {
  it("applies every migration to an empty database and leaves the Phase 20 objects", async () => {
    const files = readdirSync(dir).filter((name) => name.endsWith(".sql")).sort();
    assert.ok(files.length >= 40, `expected the whole history, found ${files.length} files`);
    const db = new PGlite({ extensions: { pgcrypto } });
    await db.exec("create schema if not exists extensions; create extension if not exists pgcrypto with schema extensions;");
    await db.exec(stubs + cronStub);
    const failures: string[] = [];
    for (const file of files) {
      try {
        await db.exec(withoutCronExtension(readFileSync(join(dir, file), "utf8")));
      } catch (error) {
        failures.push(`${file}: ${String(error).slice(0, 220)}`);
      }
    }
    assert.deepEqual(failures, [], "migrations that did not apply");

    const one = async (sql: string) => (await db.query(sql)).rows;
    assert.equal((await one(`select 1 from information_schema.columns where table_name='assignments' and column_name='allow_late_submission'`)).length, 1);
    assert.equal((await one(`select 1 from information_schema.columns where table_name='homework_submissions' and column_name='is_late'`)).length, 1);
    assert.equal((await one(`select 1 from pg_proc where proname in ('homework_window_open','check_answer','enforce_homework_resubmit','protect_homework_submission_columns')`)).length, 4);
    assert.equal((await one(`select 1 from pg_publication_tables where pubname='supabase_realtime' and tablename='profiles'`)).length, 1, "profiles is published for realtime");
    // Every public table must have row level security on (the app relies on it).
    const open = await one(`select c.relname from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relkind='r' and not c.relrowsecurity order by 1`);
    assert.deepEqual(open.map((row) => row.relname), [], "public tables without row level security");
    // Registration: the sign-up metadata the app sends must create the profile and the role. If this
    // trigger failed, Supabase would answer 500 "Database error saving new user" and nobody could register.
    for (const [role, extra] of [["student", { school_name: "Ecole X", city: "Kinshasa" }], ["parent", { phone: "+243810000000" }]] as const) {
      const meta = JSON.stringify({ full_name: "Test " + role, role, signup_profile: extra });
      const inserted = await db.query(`insert into auth.users (email, raw_user_meta_data) values ('${role}@example.test', '${meta}'::jsonb) returning id`);
      const id = (inserted.rows[0] as { id: string }).id;
      const roles = await one(`select role from public.user_roles where user_id = '${id}'`);
      assert.deepEqual(roles.map((row) => row.role), [role], `${role} sign-up creates exactly one role row`);
      assert.equal((await one(`select 1 from public.profiles where user_id = '${id}'`)).length, 1, `${role} sign-up creates a profile`);
    }
    // The maintenance scripts the owner runs by hand: create an admin user, and list all users.
    await db.exec(`
      alter table auth.users add column if not exists instance_id uuid, add column if not exists aud text, add column if not exists role text,
        add column if not exists encrypted_password text, add column if not exists email_confirmed_at timestamptz,
        add column if not exists raw_app_meta_data jsonb, add column if not exists updated_at timestamptz, add column if not exists last_sign_in_at timestamptz,
        add column if not exists confirmation_token text, add column if not exists recovery_token text,
        add column if not exists email_change_token_new text, add column if not exists email_change text;
      create table if not exists auth.identities (id uuid primary key, user_id uuid, provider_id text, identity_data jsonb, provider text, last_sign_in_at timestamptz, created_at timestamptz, updated_at timestamptz);
    `);
    const createAdmin = readFileSync(join(here, "../maintenance/create_admin_user.sql"), "utf8")
      .replace("CHANGE_ME_EMAIL", "Owner@Example.com")
      .replace("CHANGE_ME_PASSWORD", "Correct-Horse-9!");
    await db.exec(createAdmin);
    await db.exec(createAdmin); // running it twice must not duplicate anything
    const adminRows = await one(`select u.id, u.email, u.email_confirmed_at is not null as confirmed, extensions.crypt('Correct-Horse-9!', u.encrypted_password) = u.encrypted_password as password_ok from auth.users u where u.email = 'owner@example.com'`);
    assert.equal(adminRows.length, 1, "exactly one admin user");
    assert.equal(adminRows[0].confirmed, true);
    assert.equal(adminRows[0].password_ok, true, "the stored hash accepts the password");
    const adminId = adminRows[0].id;
    assert.deepEqual((await one(`select role from public.user_roles where user_id = '${adminId}'`)).map((r) => r.role), ["admin"], "one role, admin");
    assert.equal((await one(`select 1 from auth.identities where user_id = '${adminId}' and provider = 'email'`)).length, 1, "one e-mail identity");
    assert.equal((await one(`select 1 from public.student_profiles where user_id = '${adminId}'`)).length, 0, "no leftover student profile");
    assert.equal((await one(`select full_name from public.profiles where user_id = '${adminId}'`))[0].full_name, "Administrator");
    await db.exec(readFileSync(join(here, "../maintenance/users_overview.sql"), "utf8"));
    const overview = await one(`select email, confirmed, roles from public.admin_users_overview where email = 'owner@example.com'`);
    assert.deepEqual(overview, [{ email: "owner@example.com", confirmed: true, roles: "admin" }]);
    const readable = await one(`select has_table_privilege('authenticated', 'public.admin_users_overview', 'select') as a, has_table_privilege('anon', 'public.admin_users_overview', 'select') as b`);
    assert.deepEqual(readable, [{ a: false, b: false }], "the overview is not readable through the API roles");
    // The admin-create-user Edge Function: a teacher is created as a student by the signup trigger, then
    // its role is replaced. These are the same statements the function sends (service role, no auth.uid()).
    const teacherMeta = JSON.stringify({ full_name: "Created Teacher", role: "student" });
    const teacher = (await db.query(`insert into auth.users (email, raw_user_meta_data) values ('teacher@example.test', '${teacherMeta}'::jsonb) returning id`)).rows[0] as { id: string };
    await db.exec(`
      delete from public.user_roles where user_id = '${teacher.id}';
      insert into public.user_roles (user_id, role) values ('${teacher.id}', 'teacher');
      delete from public.student_profiles where user_id = '${teacher.id}';
      delete from public.parent_profiles where user_id = '${teacher.id}';
      insert into public.teacher_profiles (user_id) values ('${teacher.id}') on conflict (user_id) do nothing;
      insert into public.admin_audit_log (actor_id, action, entity, entity_id, summary) values ('${adminId}', 'create_user', 'user', '${teacher.id}', 'Created a teacher account');
    `);
    assert.deepEqual((await one(`select role from public.user_roles where user_id = '${teacher.id}'`)).map((r) => r.role), ["teacher"]);
    assert.equal((await one(`select 1 from public.teacher_profiles where user_id = '${teacher.id}'`)).length, 1);
    assert.equal((await one(`select 1 from public.student_profiles where user_id = '${teacher.id}'`)).length, 0);
    // Running the two Phase 20 migrations again must be harmless (idempotent).
    for (const file of files.filter((name) => name.startsWith("202612011201") || name.startsWith("20261201120000"))) {
      await db.exec(readFileSync(join(dir, file), "utf8"));
    }
  });
});
