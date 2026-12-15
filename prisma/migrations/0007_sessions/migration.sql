-- 0007 One row per signed-in device (session manager). A token names its row; a revoked or missing row
-- ends it. A push subscription belongs to the session that made it and stops with it.

create table public.sessions (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references public.users (id) on delete cascade,
  created_at   timestamptz not null default now(),
  expires_at   timestamptz not null,
  last_seen_at timestamptz not null default now(),
  user_agent   text,
  ip           text,
  city         text,
  region       text,
  country      text,
  revoked_at   timestamptz
);
create index sessions_user_idx on public.sessions (user_id);
alter table public.sessions enable row level security;

alter table public.push_subscriptions add column session_id uuid references public.sessions (id) on delete cascade;
