-- Baseline (owner, 2026-12-08: Prisma owns the migrations). The 17 SQL migrations that ran with
-- pnpm db:migrate, in order, unchanged. A database that ran them marks this one applied once:
-- pnpm exec prisma migrate resolve --applied 0000_baseline (docs/04-DATABASE.md §8).

-- ==== 0001_foundation.sql ====
-- 0001 Foundation tables (docs/04-DATABASE.md section 4). Credentials never go to the spreadsheet (Q5).
-- Row security on with no policies: only the service role reaches these tables.

-- ---------------------------------------------------------------- users
create table public.users (
  id               uuid primary key default gen_random_uuid(),
  username         text not null,
  display_name     text not null,
  password_hash    text not null,                       -- bcrypt, never logged
  role             text not null default 'MEMBER' check (role in ('ADMIN', 'MEMBER')),
  -- Default Person for entries (Q76); never Bersama, which is picked by hand. Admin may have none.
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

-- ==== 0002_reminders_and_app_lock.sql ====
-- 0002 Reminders (docs/04-DATABASE.md section 4, step R2.4) and app lock credentials (step L1).
-- Row security on without policies, like 0001.

-- ---------------------------------------------------------------- reminders
-- The unique key lets the midnight job insert with "on conflict do nothing" safely.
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
-- Public keys only (Q8 b); the private key never leaves the device.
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

-- ==== 0003_mirror.sql ====
-- 0003 Nightly mirror of the Sheets tabs (Q80), generated from docs/04-DATABASE.md section 3.
-- No value checks beyond app_id, so one bad cell never stops the backup.

create table public.mirror_transaction (
  app_id      text primary key,
  readable_id text,
  date date,
  person text,
  category_app_id text,
  category_name text,
  type text,
  description text,
  curr text,
  amount numeric,
  amount_idr numeric,
  account_app_id text,
  account_name text,
  recurring_app_id text,
  debt_app_id text,
  analytics_account_app_id text,
  group_id text,
  source_type text,
  source_app_id text,
  updated_at  timestamptz,
  synced_at   timestamptz not null default now()
);

alter table public.mirror_transaction enable row level security;

create table public.mirror_account (
  app_id      text primary key,
  name text,
  curr text,
  type text,
  person text,
  balance numeric,
  balance_idr numeric,
  credit_limit numeric,
  statement_day integer,
  due_day integer,
  target numeric,
  remaining numeric,
  logo text,
  remarks text,
  active boolean,
  updated_at  timestamptz,
  synced_at   timestamptz not null default now()
);

alter table public.mirror_account enable row level security;

create table public.mirror_category (
  app_id      text primary key,
  name text,
  type text,
  in_reports boolean,
  in_wealth boolean,
  active boolean,
  updated_at  timestamptz,
  synced_at   timestamptz not null default now()
);

alter table public.mirror_category enable row level security;

create table public.mirror_category_keyword (
  app_id      text primary key,
  keyword text,
  category_app_id text,
  updated_at  timestamptz,
  synced_at   timestamptz not null default now()
);

alter table public.mirror_category_keyword enable row level security;

create table public.mirror_exchange_rate (
  app_id      text primary key,
  code text,
  name text,
  symbol text,
  rate numeric,
  updated_at  timestamptz,
  synced_at   timestamptz not null default now()
);

alter table public.mirror_exchange_rate enable row level security;

create table public.mirror_budget (
  app_id      text primary key,
  category_app_id text,
  amount_idr numeric,
  start_date date,
  end_date date,
  updated_at  timestamptz,
  synced_at   timestamptz not null default now()
);

alter table public.mirror_budget enable row level security;

create table public.mirror_recurring (
  app_id      text primary key,
  name text,
  amount numeric,
  is_variable boolean,
  category_app_id text,
  account_app_id text,
  recurring_type text,
  recurring_interval integer,
  recurring_schedule text,
  start_date date,
  end_date date,
  remind_schedule text,
  debt_app_id text,
  remarks text,
  active boolean,
  updated_at  timestamptz,
  synced_at   timestamptz not null default now()
);

alter table public.mirror_recurring enable row level security;

create table public.mirror_debt (
  app_id      text primary key,
  date date,
  type text,
  name text,
  description text,
  amount numeric,
  account_app_id text,
  account_name text,
  initial_transaction_app_id text,
  initial_transaction_readable_id text,
  payment numeric,
  remaining numeric,
  active boolean,
  remarks text,
  updated_at  timestamptz,
  synced_at   timestamptz not null default now()
);

alter table public.mirror_debt enable row level security;

create table public.mirror_analytics_account (
  app_id      text primary key,
  name text,
  budget_idr numeric,
  total numeric,
  start_date date,
  end_date date,
  active boolean,
  remarks text,
  updated_at  timestamptz,
  synced_at   timestamptz not null default now()
);

alter table public.mirror_analytics_account enable row level security;

create table public.mirror_asset (
  app_id      text primary key,
  name text,
  type text,
  purchase_date date,
  purchase_price_idr numeric,
  transaction_app_id text,
  transaction_readable_id text,
  current_value_idr numeric,
  location text,
  serial_number text,
  warranty_end date,
  owner text,
  plate_number text,
  status text,
  sold_date date,
  sold_price_idr numeric,
  remarks text,
  updated_at  timestamptz,
  synced_at   timestamptz not null default now()
);

alter table public.mirror_asset enable row level security;

create table public.mirror_maintenance_rule (
  app_id      text primary key,
  asset_app_id text,
  name text,
  interval_months integer,
  interval_km integer,
  estimated_cost_idr numeric,
  vendor_app_id text,
  remind_schedule text,
  notes text,
  active boolean,
  updated_at  timestamptz,
  synced_at   timestamptz not null default now()
);

alter table public.mirror_maintenance_rule enable row level security;

create table public.mirror_maintenance_log (
  app_id      text primary key,
  asset_app_id text,
  rule_app_id text,
  date date,
  odometer_km integer,
  cost_idr numeric,
  vendor_app_id text,
  account_app_id text,
  transaction_app_id text,
  transaction_readable_id text,
  notes text,
  updated_at  timestamptz,
  synced_at   timestamptz not null default now()
);

alter table public.mirror_maintenance_log enable row level security;

create table public.mirror_fuel_type (
  app_id      text primary key,
  name text,
  price_per_liter numeric,
  updated_at  timestamptz,
  synced_at   timestamptz not null default now()
);

alter table public.mirror_fuel_type enable row level security;

create table public.mirror_fuel_log (
  app_id      text primary key,
  asset_app_id text,
  date date,
  time text,
  odometer_km integer,
  fuel_type_app_id text,
  price_per_liter numeric,
  total_cost numeric,
  liters numeric,
  is_full_tank boolean,
  gas_station text,
  account_app_id text,
  transaction_app_id text,
  transaction_readable_id text,
  updated_at  timestamptz,
  synced_at   timestamptz not null default now()
);

alter table public.mirror_fuel_log enable row level security;

create table public.mirror_vendor (
  app_id      text primary key,
  name text,
  type text,
  phone text,
  address text,
  notes text,
  active boolean,
  updated_at  timestamptz,
  synced_at   timestamptz not null default now()
);

alter table public.mirror_vendor enable row level security;

create table public.mirror_important_date (
  app_id      text primary key,
  title text,
  kind text,
  date date,
  repeat text,
  repeat_every_years integer,
  asset_app_id text,
  remind_schedule text,
  user_ids text,
  analytics_account_app_id text,
  notes text,
  active boolean,
  updated_at  timestamptz,
  synced_at   timestamptz not null default now()
);

alter table public.mirror_important_date enable row level security;

create table public.mirror_todo (
  app_id      text primary key,
  title text,
  notes text,
  assignee text,
  due_date date,
  status text,
  completed_at timestamptz,
  updated_at  timestamptz,
  synced_at   timestamptz not null default now()
);

alter table public.mirror_todo enable row level security;

-- ==== 0004_server_role_grants.sql ====
-- 0004 Newer Supabase projects give service_role no rights on SQL-created tables ("permission denied").
-- anon and authenticated get nothing: the browser never talks to these tables.

grant select, insert, update, delete on all tables in schema public to service_role;
revoke all on all tables in schema public from anon, authenticated;

-- The same for tables that later migrations create.
alter default privileges for role postgres in schema public
  grant select, insert, update, delete on tables to service_role;
alter default privileges for role postgres in schema public
  revoke all on tables from anon, authenticated;

-- ==== 0005_login_lockout.sql ====
-- 0005 Lockout after failed logins and unlock requests (F6, docs/11-AUTH-SECURITY.md §4).

-- One failed login, counted in the database so two quick attempts cannot both read the old count.
-- Locks the account when the count reaches p_max. Returns true when the account is locked afterwards.
create or replace function public.record_login_failure(p_user_id uuid, p_max integer)
returns boolean
language sql
security invoker
set search_path = ''
as $$
  update public.users
     set failed_attempts = failed_attempts + 1,
         locked_at = case
           when locked_at is null and failed_attempts + 1 >= p_max then now()
           else locked_at
         end
   where id = p_user_id
  returning locked_at is not null;
$$;

revoke all on function public.record_login_failure(uuid, integer) from public, anon, authenticated;
grant execute on function public.record_login_failure(uuid, integer) to service_role;

-- At most one open request per user: asking again while the Admin has not acted adds nothing.
create unique index unlock_requests_one_open_idx on public.unlock_requests (user_id) where handled_at is null;

-- ==== 0006_settings.sql ====
-- 0006 Settings screen (F9): spreadsheets move from environment variables to app settings,
-- a number format per user, and who changed an app setting last.

-- How amounts are grouped on screen: 'id' = 1.250.000,50 and 'en' = 1,250,000.50. Dates stay dd/MM/yyyy (Q47).
alter table public.users
  add column number_format text not null default 'id' check (number_format in ('id', 'en'));

alter table public.app_settings
  add column updated_by uuid references public.users (id) on delete set null;

-- The spreadsheets the app reads and writes (was SHEET_ID and GSHEET_SPREADSHEET_SHARDS).
-- spreadsheetId holds the tabs that are not split by year; shards are the year spreadsheets (Q89).
-- Not secret: the service account key stays in the environment. Set by the Admin in Settings.
insert into public.app_settings (key, value) values
  ('sheets', '{"spreadsheetId": null, "shards": []}')
on conflict (key) do nothing;

-- ==== 0007_developer_role.sql ====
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

-- ==== 0008_more_locales.sql ====
-- 0008 More languages (owner request 2026-12-05): Korean, Japanese, Simplified and Traditional
-- Chinese join English and Indonesian. Keep in step with `locales` in lib/i18n/config.ts.

alter table public.users drop constraint if exists users_locale_check;
alter table public.users
  add constraint users_locale_check check (locale in ('en', 'id', 'ko', 'ja', 'zh-Hans', 'zh-Hant'));

-- ==== 0009_test_email.sql ====
-- 0009 Test email (F7, owner request 2026-12-05): Settings → Developer sends a test email to any
-- address, logged in notification_log as kind TEST. Keep in step with `EmailKind` in lib/email.ts.

alter table public.notification_log drop constraint if exists notification_log_kind_check;
alter table public.notification_log
  add constraint notification_log_kind_check
  check (kind in ('DIGEST', 'INSTANT', 'TODO', 'RESET', 'UNLOCK', 'OVERDUE', 'DATE', 'TEST'));

-- ==== 0010_login_details_email.sql ====
-- 0010 Login details email (owner request 2026-12-06): a new member, and the Admin's "Send login details",
-- email the username and a password to change after signing in, logged in notification_log as kind
-- WELCOME. Keep in step with `EmailKind` in lib/email.ts.

alter table public.notification_log drop constraint if exists notification_log_kind_check;
alter table public.notification_log
  add constraint notification_log_kind_check
  check (kind in ('DIGEST', 'INSTANT', 'TODO', 'RESET', 'UNLOCK', 'OVERDUE', 'DATE', 'TEST', 'WELCOME'));

-- ==== 0011_mirror_replace.sql ====
-- 0011 The nightly mirror's write (R1.2, Q23, Q80): replaces one mirror_* table with the rows read from
-- its Sheets tab, inside this function's single transaction, so a failure leaves the old copy whole and
-- rows deleted in the sheet disappear from the copy. Keys of a row that the table lacks are ignored;
-- columns the row lacks are null (synced_at is sent by the job). Server role only.

create or replace function public.mirror_replace(p_table text, p_rows jsonb)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  written integer;
begin
  if p_table !~ '^mirror_[a-z_]+$' or to_regclass('public.' || p_table) is null then
    raise exception 'unknown mirror table %', p_table;
  end if;
  if jsonb_typeof(p_rows) <> 'array' then
    raise exception 'rows must be a JSON array';
  end if;
  execute format('delete from public.%I where true', p_table);
  execute format('insert into public.%I select * from jsonb_populate_recordset(null::public.%I, $1)', p_table, p_table)
    using p_rows;
  get diagnostics written = row_count;
  return written;
end;
$$;

revoke all on function public.mirror_replace(text, jsonb) from public, anon, authenticated;
grant execute on function public.mirror_replace(text, jsonb) to service_role;

-- ==== 0012_mirror_names.sql ====
-- Q101 (owner, 2026-12-06): links in the sheet are names people pick, and the `*_app_id` columns are
-- formulas that look the ids up. The mirror keeps both: the name columns take the place of the
-- `*_name` helpers. The mirror is replaced every night (0011), so renaming loses nothing.

alter table public.mirror_transaction rename column category_name to category;
alter table public.mirror_transaction rename column account_name to account;
alter table public.mirror_transaction
  add column if not exists recurring text,
  add column if not exists debt text,
  add column if not exists analytics_account text;

alter table public.mirror_category_keyword add column if not exists category text;

alter table public.mirror_budget add column if not exists category text;

alter table public.mirror_recurring
  add column if not exists category text,
  add column if not exists account text,
  add column if not exists debt text;

alter table public.mirror_debt rename column account_name to account;

-- ==== 0013_balance_history.sql ====
-- 0013 Balance and wealth by day for the accounts charts (owner request 2026-12-06). The midnight job
-- works them out from every transaction row and replaces both tables in one transaction
-- (history_replace); pages read them and add today from the live ledger. Derived data: safe to drop and
-- rebuild by running the job again. Server role only.

-- One account at the end of a day that had rows on it, in the account currency.
create table public.account_day (
  account_app_id text not null,
  day            date not null,
  balance        numeric not null,
  wealth         numeric not null,
  primary key (account_app_id, day)
);

alter table public.account_day enable row level security;

-- Wealth at the end of every day, in IDR at the rates of that night's run.
create table public.wealth_day (
  day       date primary key,
  value_idr numeric not null
);

alter table public.wealth_day enable row level security;

create or replace function public.history_replace(p_account_days jsonb, p_wealth_days jsonb)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  written integer;
begin
  if jsonb_typeof(p_account_days) <> 'array' or jsonb_typeof(p_wealth_days) <> 'array' then
    raise exception 'days must be JSON arrays';
  end if;
  delete from public.account_day where true;
  delete from public.wealth_day where true;
  insert into public.account_day select * from jsonb_populate_recordset(null::public.account_day, p_account_days);
  get diagnostics written = row_count;
  insert into public.wealth_day select * from jsonb_populate_recordset(null::public.wealth_day, p_wealth_days);
  return written;
end;
$$;

revoke all on function public.history_replace(jsonb, jsonb) from public, anon, authenticated;
grant execute on function public.history_replace(jsonb, jsonb) to service_role;

-- ==== 0014_history_after_saves.sql ====
-- 0014 The history (0013) is also rebuilt after each save, in the background, so two rebuilds can
-- overlap. Each run passes the moment it started reading; a run that started before the one already
-- written is dropped, so an older read never replaces a newer one. Server role only.

create table public.history_run (
  id         integer primary key default 1 check (id = 1),
  started_at timestamptz not null
);

alter table public.history_run enable row level security;

drop function if exists public.history_replace(jsonb, jsonb);

-- Returns the account days written, or -1 when a newer run already wrote.
create or replace function public.history_replace(p_account_days jsonb, p_wealth_days jsonb, p_started_at timestamptz)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  written integer;
  last_start timestamptz;
begin
  if jsonb_typeof(p_account_days) <> 'array' or jsonb_typeof(p_wealth_days) <> 'array' then
    raise exception 'days must be JSON arrays';
  end if;
  insert into public.history_run (id, started_at) values (1, '-infinity') on conflict (id) do nothing;
  -- the row lock makes overlapping runs take turns
  select started_at into last_start from public.history_run where id = 1 for update;
  if p_started_at < last_start then
    return -1;
  end if;
  delete from public.account_day where true;
  delete from public.wealth_day where true;
  insert into public.account_day select * from jsonb_populate_recordset(null::public.account_day, p_account_days);
  get diagnostics written = row_count;
  insert into public.wealth_day select * from jsonb_populate_recordset(null::public.wealth_day, p_wealth_days);
  update public.history_run set started_at = p_started_at where id = 1;
  return written;
end;
$$;

revoke all on function public.history_replace(jsonb, jsonb, timestamptz) from public, anon, authenticated;
grant execute on function public.history_replace(jsonb, jsonb, timestamptz) to service_role;

-- ==== 0015_supabase_first.sql ====
-- 0015 Supabase first (owner, 2026-12-06: "run supabase-first as master, gsheet keep sync in bg").
-- The nightly mirror tables become the app's data: pages read and write `data_<tab>`, and every change
-- is queued in `sync_outbox` and copied to the spreadsheets seconds later. Hand edits in a spreadsheet
-- come back with the nightly sync, the newer side winning (docs/03-ARCHITECTURE.md §5).
-- Nothing switches here: `data_master` stays 'sheets' until the first full import from the spreadsheets
-- succeeds (the midnight job, or Settings → Spreadsheets → Sync now). Server role only.

alter table public.mirror_transaction rename to data_transaction;
alter table public.mirror_account rename to data_account;
alter table public.mirror_category rename to data_category;
alter table public.mirror_category_keyword rename to data_category_keyword;
alter table public.mirror_exchange_rate rename to data_exchange_rate;
alter table public.mirror_budget rename to data_budget;
alter table public.mirror_recurring rename to data_recurring;
alter table public.mirror_debt rename to data_debt;
alter table public.mirror_analytics_account rename to data_analytics_account;
alter table public.mirror_asset rename to data_asset;
alter table public.mirror_maintenance_rule rename to data_maintenance_rule;
alter table public.mirror_maintenance_log rename to data_maintenance_log;
alter table public.mirror_fuel_type rename to data_fuel_type;
alter table public.mirror_fuel_log rename to data_fuel_log;
alter table public.mirror_vendor rename to data_vendor;
alter table public.mirror_important_date rename to data_important_date;
alter table public.mirror_todo rename to data_todo;

-- synced_at: when the row last matched its spreadsheet row (null: never). sheet_hash: the spreadsheet's
-- values at that moment, so the sync can tell a hand edit from an app edit (features/sync/sync.rules.ts).
do $$
declare
  t text;
begin
  for t in select table_name from information_schema.tables where table_schema = 'public' and table_name like 'data\_%' loop
    execute format('alter table public.%I alter column synced_at drop not null, alter column synced_at drop default', t);
    execute format('alter table public.%I add column if not exists sheet_hash text', t);
  end loop;
end;
$$;

-- a column the models gained after 0003
alter table public.data_account add column if not exists color text;

create index if not exists data_transaction_date on public.data_transaction (date desc, app_id desc);
create index if not exists data_transaction_group on public.data_transaction (group_id) where group_id is not null;

-- Changes waiting to be copied to the spreadsheets. op: save (write the row as it is in data_<tab>),
-- delete, rename (a name rewritten in every column that holds it, payload {from, to}). hint: the
-- partition date the row had before, so the year spreadsheet that holds it is found without reading all.
create table public.sync_outbox (
  id          bigint generated always as identity primary key,
  tab         text not null,
  app_id      text,
  op          text not null check (op in ('save', 'delete', 'rename')),
  hint        date,
  payload     jsonb,
  queued_at   timestamptz not null default now(),
  claimed_at  timestamptz,
  tries       integer not null default 0,
  last_error  text
);

alter table public.sync_outbox enable row level security;
grant usage, select on all sequences in schema public to service_role;

-- Takes up to p_limit waiting changes for one run; a claim older than five minutes (a run that died) is free again.
create or replace function public.sync_claim(p_limit integer)
returns setof public.sync_outbox
language sql
security definer
set search_path = public
as $$
  update public.sync_outbox set claimed_at = now()
  where id in (
    select id from public.sync_outbox
    where claimed_at is null or claimed_at < now() - interval '5 minutes'
    order by id
    limit p_limit
    for update skip locked
  )
  returning *;
$$;

-- Records that rows match their spreadsheet rows: [{app_id, synced_at, sheet_hash}].
create or replace function public.sync_mark(p_table text, p_rows jsonb)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  written integer;
begin
  if p_table !~ '^data_[a-z_]+$' or to_regclass('public.' || p_table) is null then
    raise exception 'unknown data table %', p_table;
  end if;
  execute format(
    'update public.%I t set synced_at = (r->>''synced_at'')::timestamptz, sheet_hash = r->>''sheet_hash''
     from jsonb_array_elements($1) r where t.app_id = r->>''app_id''', p_table)
    using p_rows;
  get diagnostics written = row_count;
  return written;
end;
$$;

-- The first import: replaces a data table with the rows read from its spreadsheet, in one transaction.
drop function if exists public.mirror_replace(text, jsonb);

create or replace function public.data_replace(p_table text, p_rows jsonb)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  written integer;
begin
  if p_table !~ '^data_[a-z_]+$' or to_regclass('public.' || p_table) is null then
    raise exception 'unknown data table %', p_table;
  end if;
  if jsonb_typeof(p_rows) <> 'array' then
    raise exception 'rows must be a JSON array';
  end if;
  execute format('delete from public.%I where true', p_table);
  execute format('insert into public.%I select * from jsonb_populate_recordset(null::public.%I, $1)', p_table, p_table)
    using p_rows;
  get diagnostics written = row_count;
  return written;
end;
$$;

revoke all on function public.sync_claim(integer) from public, anon, authenticated;
revoke all on function public.sync_mark(text, jsonb) from public, anon, authenticated;
revoke all on function public.data_replace(text, jsonb) from public, anon, authenticated;
grant execute on function public.sync_claim(integer) to service_role;
grant execute on function public.sync_mark(text, jsonb) to service_role;
grant execute on function public.data_replace(text, jsonb) to service_role;

-- 'sheets' until the first import succeeds, then 'supabase' for good. data_sync: the last runs, for Settings.
insert into public.app_settings (key, value) values
  ('data_master', '"sheets"'),
  ('data_sync', '{}')
on conflict (key) do nothing;

-- ==== 0016_api_keys.sql ====
-- 0016 API keys for the REST API (owner request 2026-12-07, docs/18-REST-API.md). An Admin or Developer
-- makes a key for a role at or below their own, read-only or read and write. The key is shown once; only
-- its SHA-256 and its first characters are kept. Requests are counted per key and per minute (api_hit),
-- and every write is kept in api_requests for 90 days. Server role only.

create table public.api_keys (
  id           uuid primary key default gen_random_uuid(),
  name         text not null check (length(name) between 1 and 60),
  -- the first characters of the key, to tell keys apart in the list; never enough to use it
  prefix       text not null,
  key_hash     text not null unique,                    -- SHA-256 hex of the whole key, never the key
  role         text not null check (role in ('DEVELOPER', 'ADMIN', 'MEMBER')),
  access       text not null check (access in ('read', 'write')),
  created_by   uuid not null references public.users (id) on delete cascade,
  created_at   timestamptz not null default now(),
  expires_at   timestamptz,                             -- null: never
  last_used_at timestamptz,
  revoked_at   timestamptz,
  revoked_by   uuid references public.users (id) on delete set null
);
create index api_keys_created_by_idx on public.api_keys (created_by);
create index api_keys_revoked_by_idx on public.api_keys (revoked_by);

alter table public.api_keys enable row level security;

-- Requests per key per minute, for the rate limit.
create table public.api_rate (
  key_id       uuid not null references public.api_keys (id) on delete cascade,
  window_start timestamptz not null,
  hits         integer not null default 0,
  primary key (key_id, window_start)
);

alter table public.api_rate enable row level security;

-- The writes made with a key: who, what, and how it ended.
create table public.api_requests (
  id         bigint generated always as identity primary key,
  key_id     uuid not null references public.api_keys (id) on delete cascade,
  method     text not null,
  path       text not null,
  status     integer not null,
  items      integer not null default 1,
  ms         integer not null,
  created_at timestamptz not null default now()
);
create index api_requests_key_idx on public.api_requests (key_id, created_at desc);
create index api_requests_created_idx on public.api_requests (created_at);

alter table public.api_requests enable row level security;

-- One request: counts it in the key's current window, in one statement so two requests at once cannot
-- both read the old count, and notes the key as used. Returns the hits of this window, this one included.
-- Windows older than a day go once the minute turns.
create or replace function public.api_hit(p_key uuid, p_window_seconds integer)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  w timestamptz := to_timestamp(floor(extract(epoch from now()) / p_window_seconds) * p_window_seconds);
  n integer;
begin
  insert into public.api_rate as r (key_id, window_start, hits)
  values (p_key, w, 1)
  on conflict (key_id, window_start) do update set hits = r.hits + 1
  returning hits into n;
  if n = 1 then
    update public.api_keys set last_used_at = now() where id = p_key;
    delete from public.api_rate where window_start < now() - interval '1 day';
  end if;
  return n;
end;
$$;

revoke all on function public.api_hit(uuid, integer) from public, anon, authenticated;
grant execute on function public.api_hit(uuid, integer) to service_role;

-- ==== 0017_category_parent.sql ====
-- Categories get a parent (one level of groups) and a note (owner, 2026-12-07; docs/19-CATEGORIES.md).
-- `parent` holds the parent's name like every link (Q101); `parent_app_id` is the id the app looks up
-- from it, as the spreadsheet's formula does.
alter table public.data_category add column if not exists parent text;
alter table public.data_category add column if not exists parent_app_id text;
alter table public.data_category add column if not exists remarks text;
