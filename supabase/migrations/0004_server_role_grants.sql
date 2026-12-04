-- 0004 Table privileges for the server role.
-- Newer Supabase projects do not expose new tables automatically: tables created in
-- SQL give service_role no SELECT, INSERT, UPDATE or DELETE, so the app's server
-- client (service role key) got "permission denied". The server needs them on every
-- table. The public roles (anon, authenticated) get nothing: the browser never talks
-- to these tables, and row security without policies stays as a second guard.

grant select, insert, update, delete on all tables in schema public to service_role;
revoke all on all tables in schema public from anon, authenticated;

-- The same for tables that later migrations create.
alter default privileges for role postgres in schema public
  grant select, insert, update, delete on tables to service_role;
alter default privileges for role postgres in schema public
  revoke all on tables from anon, authenticated;
