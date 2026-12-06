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
