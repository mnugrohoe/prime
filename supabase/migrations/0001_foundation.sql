-- 0001 Foundation tables (docs/04-DATABASE.md section 4, step F4).
-- Credentials and app state live here, never in the spreadsheet (Q5, Q33).
-- Row security is on with no policies: only the server, with the service role
-- key, can read or write these tables. The anon and authenticated roles see nothing.
-- Reminder tables come with R2.4 and the mirror_* tables with R1.2.

-- ---------------------------------------------------------------- users
create table public.users (
  id               uuid primary key default gen_random_uuid(),
  username         text not null,
  display_name     text not null,
  password_hash    text not null,                       -- bcrypt, never logged
  role             text not null default 'MEMBER' check (role in ('ADMIN', 'MEMBER')),
  -- The family member this login logs entries as (Q41, Q42, Q76). Bersama is
  -- picked by hand on a form, so it is never a login's person. Admin may have none.
  person           text check (person in ('Suami', 'Istri', 'Kids')),
  email            text,
  receive_email    boolean not null default false,      -- opt-in (Q36)
  receive_push     boolean not null default true,       -- daily digest
  instant_push     boolean not null default true,       -- notice when another member saves (Q71)
  todo_push        boolean not null default true,       -- to-do assigned or completed (Q82)
  timezone         text not null default 'Asia/Jakarta',
  locale           text not null default 'en' check (locale in ('en', 'id')),
  failed_attempts  integer not null default 0 check (failed_attempts >= 0),
  locked_at        timestamptz,                         -- set after 5 failures in a row
  session_version  integer not null default 1 check (session_version >= 1), -- raise to end sessions (Q78)
  created_at       timestamptz not null default now(),
  last_login_at    timestamptz,
  constraint users_member_has_person check (role = 'ADMIN' or person is not null),
  constraint users_username_format check (username = lower(username) and username ~ '^[a-z0-9._-]{3,32}$')
);
create unique index users_username_key on public.users (username);
create unique index users_email_key on public.users (lower(email)) where email is not null;

-- ---------------------------------------------------------------- password reset
create table public.password_reset_tokens (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references public.users (id) on delete cascade,
  token_hash  text not null unique,                     -- SHA-256 of the emailed token, never the token
  expires_at  timestamptz not null,                     -- 60 minutes after creation
  used_at     timestamptz,
  created_at  timestamptz not null default now()
);
create index password_reset_tokens_user_idx on public.password_reset_tokens (user_id);

-- ---------------------------------------------------------------- unlock requests
create table public.unlock_requests (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references public.users (id) on delete cascade,
  created_at  timestamptz not null default now(),
  handled_by  uuid references public.users (id) on delete set null,
  handled_at  timestamptz
);
create index unlock_requests_open_idx on public.unlock_requests (created_at) where handled_at is null;

-- ---------------------------------------------------------------- push subscriptions (used from R2)
create table public.push_subscriptions (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references public.users (id) on delete cascade,
  endpoint    text not null unique,
  p256dh      text not null,
  auth        text not null,
  user_agent  text,
  created_at  timestamptz not null default now()
);
create index push_subscriptions_user_idx on public.push_subscriptions (user_id);

-- ---------------------------------------------------------------- notification log
create table public.notification_log (
  id       uuid primary key default gen_random_uuid(),
  user_id  uuid references public.users (id) on delete set null,
  channel  text not null check (channel in ('PUSH', 'EMAIL')),
  kind     text not null check (kind in ('DIGEST', 'INSTANT', 'TODO', 'RESET', 'UNLOCK', 'OVERDUE', 'DATE')),
  sent_at  timestamptz not null default now(),
  status   text not null check (status in ('SENT', 'FAILED')),
  error    text                                         -- short reason, never a token or key
);
create index notification_log_sent_idx on public.notification_log (sent_at desc);

-- ---------------------------------------------------------------- job runs
create table public.job_runs (
  id           uuid primary key default gen_random_uuid(),
  job          text not null check (job in ('MIDNIGHT', 'LUNCH')),
  started_at   timestamptz not null default now(),
  finished_at  timestamptz,
  status       text not null default 'RUNNING' check (status in ('RUNNING', 'SUCCESS', 'FAILED')),
  details      jsonb                                    -- per-step results for Settings
);
create index job_runs_job_idx on public.job_runs (job, started_at desc);

-- ---------------------------------------------------------------- app settings
-- Admin settings that are not secret (Q52). Secrets stay in environment variables.
create table public.app_settings (
  key         text primary key,
  value       jsonb not null,
  updated_at  timestamptz not null default now()
);
insert into public.app_settings (key, value) values
  ('email_enabled', 'false'),
  ('email_sender_address', 'null'),
  ('email_sender_name', '"Prime"');

-- ---------------------------------------------------------------- row security
alter table public.users                 enable row level security;
alter table public.password_reset_tokens enable row level security;
alter table public.unlock_requests       enable row level security;
alter table public.push_subscriptions    enable row level security;
alter table public.notification_log      enable row level security;
alter table public.job_runs              enable row level security;
alter table public.app_settings          enable row level security;
