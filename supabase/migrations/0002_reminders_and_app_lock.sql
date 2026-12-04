-- 0002 Reminders (docs/04-DATABASE.md section 4, step R2.4) and app lock credentials (step L1).
-- Row security on without policies, like 0001.

-- ---------------------------------------------------------------- reminders
-- One row per due item. The midnight job inserts with "on conflict do nothing",
-- so running it twice never makes duplicates. The done status is shared by the household.
create table public.reminders (
  id           uuid primary key default gen_random_uuid(),
  source_type  text not null check (source_type in ('RECURRING', 'MAINTENANCE', 'IMPORTANT_DATE')),
  source_id    text not null,                           -- app_id of the Sheets row
  due_date     date not null,
  title        text not null,
  status       text not null default 'PENDING' check (status in ('PENDING', 'DONE', 'SKIPPED')),
  done_by      uuid references public.users (id) on delete set null,
  done_at      timestamptz,
  created_at   timestamptz not null default now(),
  constraint reminders_once_per_due_date unique (source_type, source_id, due_date)
);
create index reminders_open_idx on public.reminders (due_date) where status = 'PENDING';

-- Per-user "read" state for the inbox.
create table public.reminder_reads (
  reminder_id  uuid not null references public.reminders (id) on delete cascade,
  user_id      uuid not null references public.users (id) on delete cascade,
  read_at      timestamptz not null default now(),
  primary key (reminder_id, user_id)
);

-- ---------------------------------------------------------------- app lock (WebAuthn, after R2)
-- Passkey or fingerprint credentials for the app lock screen (Q8 b). Public data only:
-- the private key never leaves the device.
create table public.webauthn_credentials (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null references public.users (id) on delete cascade,
  credential_id  text not null unique,                  -- base64url
  public_key     text not null,                         -- base64url COSE key
  counter        bigint not null default 0,
  transports     text[],
  device_name    text,
  created_at     timestamptz not null default now(),
  last_used_at   timestamptz
);
create index webauthn_credentials_user_idx on public.webauthn_credentials (user_id);

alter table public.reminders            enable row level security;
alter table public.reminder_reads       enable row level security;
alter table public.webauthn_credentials enable row level security;
