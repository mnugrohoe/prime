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
