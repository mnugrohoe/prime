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
