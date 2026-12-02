import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { PGlite } from "@electric-sql/pglite";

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
    const db = new PGlite();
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
    // Running the two Phase 20 migrations again must be harmless (idempotent).
    for (const file of files.filter((name) => name.startsWith("202612011201") || name.startsWith("20261201120000"))) {
      await db.exec(readFileSync(join(dir, file), "utf8"));
    }
  });
});
