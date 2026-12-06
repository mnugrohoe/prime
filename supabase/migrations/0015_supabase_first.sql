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
