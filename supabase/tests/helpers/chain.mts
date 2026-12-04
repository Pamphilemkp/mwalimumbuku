import { readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { PGlite } from "@electric-sql/pglite";
import { pgcrypto } from "@electric-sql/pglite/contrib/pgcrypto";

// Shared by the database tests that need the WHOLE migration history on an empty Postgres with the few
// Supabase pieces the migrations lean on (auth.users, auth.uid(), storage, roles, realtime publication).
const here = dirname(fileURLToPath(import.meta.url));
export const migrationsDir = join(here, "../../migrations");

export const stubs = `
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
export const cronStub = `
create schema if not exists cron;
create or replace function cron.schedule(job text, schedule text, command text) returns bigint language sql as $$ select 1::bigint $$;
create or replace function cron.schedule(schedule text, command text) returns bigint language sql as $$ select 1::bigint $$;
create table if not exists cron.job (jobid bigserial primary key, jobname text);
create schema if not exists net;
create or replace function net.http_post(url text, body jsonb default '{}'::jsonb, headers jsonb default '{}'::jsonb) returns bigint language sql as $$ select 1::bigint $$;
create or replace function cron.unschedule(job text) returns boolean language sql as $$ select true $$;
`;
export const withoutCronExtension = (sql: string) => sql.replace(/create extension[^;]*pg_(?:cron|net)[^;]*;/gi, "");


/** An empty database with every migration applied. Returns the failures instead of throwing, so tests can assert on them. */
export async function buildChain(): Promise<{ db: PGlite; failures: string[]; files: string[] }> {
  const files = readdirSync(migrationsDir).filter((name) => name.endsWith(".sql")).sort();
  const db = new PGlite({ extensions: { pgcrypto } });
  await db.exec("create schema if not exists extensions; create extension if not exists pgcrypto with schema extensions;");
  await db.exec(stubs + cronStub);
  const failures: string[] = [];
  for (const file of files) {
    try {
      await db.exec(withoutCronExtension(readFileSync(join(migrationsDir, file), "utf8")));
    } catch (error) {
      failures.push(`${file}: ${String(error).slice(0, 220)}`);
    }
  }
  return { db, failures, files };
}

/** Run `run` as a signed-in user (RLS applies), then go back to the database owner. */
export async function asUser<T>(db: PGlite, userId: string, run: () => Promise<T>): Promise<T> {
  await db.exec(`select set_config('request.jwt.claim.sub', '${userId}', false)`);
  await db.exec("set role authenticated");
  try {
    return await run();
  } finally {
    await db.exec("reset role");
  }
}
