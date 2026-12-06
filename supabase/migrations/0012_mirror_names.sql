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
