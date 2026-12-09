-- The write journal (owner, 2026-12-09: journal + replay). Every save to a `data_<tab>` table is written
-- here first, with the rows or the change as the database will hold them, then applied at once and
-- removed. A save whose apply failed for a passing reason (a dropped connection, a timeout) stays here,
-- and lib/write-queue.ts replays it after the next save, on Sync now and at midnight, up to five tries;
-- Home tells Admins while any wait. A replay is safe to repeat: a create skips rows already there, an
-- update sets the same values, a delete finds nothing. Server role only, like every table.

create table public.write_queue (
  id          bigint generated always as identity primary key,
  tab         text not null,
  op          text not null check (op in ('create', 'update', 'delete')),
  payload     jsonb not null,
  queued_at   timestamptz not null default now(),
  claimed_at  timestamptz,
  tries       integer not null default 0,
  last_error  text
);

alter table public.write_queue enable row level security;

-- Takes up to p_limit waiting writes, oldest first, that have not used up their tries; a claim older than
-- five minutes (a save or replay that died) is free again.
create or replace function public.write_claim(p_limit integer, p_max_tries integer)
returns setof public.write_queue
language sql
security definer
set search_path = public
as $$
  update public.write_queue set claimed_at = now()
  where id in (
    select id from public.write_queue
    where (claimed_at is null or claimed_at < now() - interval '5 minutes') and tries < p_max_tries
    order by id
    limit p_limit
    for update skip locked
  )
  returning *;
$$;
