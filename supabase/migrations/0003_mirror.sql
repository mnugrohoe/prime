-- 0003 Nightly mirror of the Sheets tabs (docs/03-ARCHITECTURE.md section 5, Q80, step R1.2).
-- One table per tab with the same columns, formula columns included, plus synced_at.
-- The midnight job replaces each table in one transaction, so rows deleted in Sheets
-- disappear here too. The mirror is a copy: only app_id is required, values are not
-- checked, so a bad cell in the sheet never stops the backup.
-- Generated from docs/04-DATABASE.md section 3. A changed tab gets a new migration.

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
