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
