-- 0004 Newer Supabase projects give service_role no rights on SQL-created tables ("permission denied").
-- anon and authenticated get nothing: the browser never talks to these tables.

grant select, insert, update, delete on all tables in schema public to service_role;
revoke all on all tables in schema public from anon, authenticated;

-- The same for tables that later migrations create.
alter default privileges for role postgres in schema public
  grant select, insert, update, delete on tables to service_role;
alter default privileges for role postgres in schema public
  revoke all on tables from anon, authenticated;
