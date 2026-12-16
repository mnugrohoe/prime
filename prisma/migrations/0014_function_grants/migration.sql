-- 0014 Close two database functions to the browser roles (Supabase security advisor, 2026-12-16).
-- `write_claim` (0002) and `log_change` (0005) are SECURITY DEFINER and kept Postgres's default EXECUTE for PUBLIC,
-- so anyone holding the project's anon key could call them through /rest/v1/rpc. `write_claim` would hand back the
-- queued writes and hold them for five minutes. Only the server calls them (as the owner, postgres), and a trigger
-- runs `log_change` without checking EXECUTE, so nothing in the app changes. The other SECURITY DEFINER functions
-- were already closed in the baseline.

revoke all on function public.write_claim(integer, integer) from public, anon, authenticated;
revoke all on function public.log_change() from public, anon, authenticated;

