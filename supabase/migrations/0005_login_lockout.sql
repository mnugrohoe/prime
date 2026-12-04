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
