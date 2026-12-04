-- 0007 Developer role (owner request 2026-12-05): above Admin, for whoever builds and runs Prime.
-- A Developer can do everything an Admin can, and also sees the design draft and Settings → Developer
-- (debug mode, the error log, job runs). Admins keep a clean management view.

alter table public.users drop constraint if exists users_role_check;
alter table public.users
  add constraint users_role_check check (role in ('DEVELOPER', 'ADMIN', 'MEMBER'));

-- like an Admin, a Developer may have no default person
alter table public.users drop constraint if exists users_member_has_person;
alter table public.users
  add constraint users_member_has_person check (role in ('ADMIN', 'DEVELOPER') or person is not null);

-- Debug mode, per Developer: shows ids and the debug bar. Ignored for other roles.
alter table public.users
  add column debug_mode boolean not null default false;

-- Server errors the user only sees as "Something went wrong" (STORAGE), for the Developer page.
-- Context and the error name and message only: never input values, tokens or personal data.
create table public.app_logs (
  id          bigint generated always as identity primary key,
  created_at  timestamptz not null default now(),
  level       text not null default 'error' check (level in ('error', 'warn', 'info')),
  context     text not null,
  message     text not null
);
create index app_logs_created_at_idx on public.app_logs (created_at desc);
alter table public.app_logs enable row level security;
grant select, insert, delete on public.app_logs to service_role;
grant usage on sequence public.app_logs_id_seq to service_role;
