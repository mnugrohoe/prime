-- 0011 Telegram (C6, Q126): which Telegram chat belongs to which member, the one-time codes that link them, and the
-- update ids already handled (Telegram retries a webhook it thinks failed, so a repeated id must do nothing).
-- Codes are kept as a hash and live ten minutes. No message text is stored here: the chat's own sealed history is used.

create table public.telegram_links (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null unique references public.users (id) on delete cascade,
  chat_id    bigint not null unique,
  created_at timestamptz not null default now()
);

create table public.telegram_link_codes (
  code_hash  text primary key,
  user_id    uuid not null references public.users (id) on delete cascade,
  expires_at timestamptz not null
);
create index telegram_link_codes_user_idx on public.telegram_link_codes (user_id);

create table public.telegram_updates (
  update_id  bigint primary key,
  created_at timestamptz not null default now()
);

alter table public.telegram_links enable row level security;
alter table public.telegram_link_codes enable row level security;
alter table public.telegram_updates enable row level security;
