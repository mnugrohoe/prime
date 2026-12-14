-- Change history (owner, 2026-12-14): every create, update and delete of a `data_<tab>` row, with who did
-- it, for Settings → Developer. A trigger writes it, so no write path can forget: app saves, the sheet
-- pull, jobs and hand-run SQL. The app names the author with `set_config` in the write's transaction
-- (lib/change-author.ts). Kept 365 days (the midnight job). Server role only, like every table.

create table public.change_log (
  id          bigint generated always as identity primary key,
  at          timestamptz not null default now(),
  table_name  text not null,
  row_app_id  text,
  op          text not null check (op in ('create', 'update', 'delete', 'replace')),
  -- an update keeps only the columns that changed; a create or delete the whole row
  before      jsonb,
  after       jsonb,
  -- web, api, sheet (the pull from the spreadsheets), system (jobs and scripts), unknown (not named)
  source      text not null,
  user_id     text,
  key_id      text
);
create index change_log_at_idx on public.change_log (at desc);
create index change_log_row_idx on public.change_log (table_name, row_app_id, at desc);

alter table public.change_log enable row level security;
revoke all on public.change_log from anon, authenticated;
grant select, insert, delete on public.change_log to service_role;

-- The trigger's arguments are the table's formula columns: sums and labels the sheet works out, which
-- the sync copies back and which are no one's change.
create or replace function public.log_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  ignored text[] := array['updated_at', 'synced_at', 'sheet_hash'];
  old_row jsonb;
  new_row jsonb;
  before_part jsonb;
  after_part jsonb;
  col text;
  i integer;
begin
  if current_setting('prime.skip_log', true) = 'on' then
    return null;
  end if;
  -- the history must never break a save
  begin
    for i in 0 .. tg_nargs - 1 loop
      ignored := ignored || tg_argv[i]::text;
    end loop;
    if tg_op <> 'INSERT' then
      old_row := to_jsonb(old);
    end if;
    if tg_op <> 'DELETE' then
      new_row := to_jsonb(new);
    end if;
    if tg_op = 'UPDATE' then
      before_part := '{}';
      after_part := '{}';
      for col in select jsonb_object_keys(new_row) loop
        continue when col = any (ignored);
        -- a name beside its link id changes only when the link does: a rename elsewhere is not this row's change
        continue when new_row ? (col || '_app_id') and old_row -> (col || '_app_id') is not distinct from new_row -> (col || '_app_id');
        if old_row -> col is distinct from new_row -> col then
          before_part := before_part || jsonb_build_object(col, old_row -> col);
          after_part := after_part || jsonb_build_object(col, new_row -> col);
        end if;
      end loop;
      if after_part = '{}'::jsonb then
        return null;
      end if;
    else
      before_part := old_row - 'synced_at' - 'sheet_hash';
      after_part := new_row - 'synced_at' - 'sheet_hash';
    end if;
    insert into public.change_log (table_name, row_app_id, op, before, after, source, user_id, key_id)
    values (
      tg_table_name,
      coalesce(new_row, old_row) ->> 'app_id',
      case tg_op when 'INSERT' then 'create' when 'UPDATE' then 'update' else 'delete' end,
      before_part,
      after_part,
      coalesce(nullif(current_setting('prime.source', true), ''), 'unknown'),
      nullif(current_setting('prime.user', true), ''),
      nullif(current_setting('prime.key', true), '')
    );
  exception when others then
    raise warning 'change_log: %', sqlerrm;
  end;
  return null;
end;
$$;

do $$
declare
  t text;
  formulas text;
begin
  for t in select table_name from information_schema.tables where table_schema = 'public' and table_name like 'data\_%' loop
    formulas := case t
      when 'data_transaction' then '''readable_id'', ''type'', ''curr'', ''amount_idr'''
      when 'data_account' then '''balance'', ''balance_idr'', ''remaining'''
      when 'data_debt' then '''payment'', ''remaining'', ''active'', ''initial_transaction_readable_id'''
      when 'data_analytics_account' then '''total'''
      when 'data_recurring' then '''active'''
      when 'data_asset' then '''transaction_readable_id'''
      when 'data_maintenance_log' then '''transaction_readable_id'''
      when 'data_fuel_log' then '''transaction_readable_id'''
      else ''
    end;
    execute format(
      'create trigger log_change after insert or update or delete on public.%I for each row execute function public.log_change(%s)',
      t, formulas);
  end loop;
end;
$$;

-- The import replaces a whole table: one line in the history, not a delete and a create per row.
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
  perform set_config('prime.skip_log', 'on', true);
  execute format('delete from public.%I where true', p_table);
  execute format('insert into public.%I select * from jsonb_populate_recordset(null::public.%I, $1)', p_table, p_table)
    using p_rows;
  get diagnostics written = row_count;
  perform set_config('prime.skip_log', 'off', true);
  insert into public.change_log (table_name, op, after, source)
  values (p_table, 'replace', jsonb_build_object('rows', written), 'sheet');
  return written;
end;
$$;
