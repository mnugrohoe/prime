-- 0006 Settings screen (F9): spreadsheets move from environment variables to app settings,
-- a number format per user, and who changed an app setting last.

-- How amounts are grouped on screen: 'id' = 1.250.000,50 and 'en' = 1,250,000.50. Dates stay dd/MM/yyyy (Q47).
alter table public.users
  add column number_format text not null default 'id' check (number_format in ('id', 'en'));

alter table public.app_settings
  add column updated_by uuid references public.users (id) on delete set null;

-- The spreadsheets the app reads and writes (was SHEET_ID and GSHEET_SPREADSHEET_SHARDS).
-- spreadsheetId holds the tabs that are not split by year; shards are the year spreadsheets (Q89).
-- Not secret: the service account key stays in the environment. Set by the Admin in Settings.
insert into public.app_settings (key, value) values
  ('sheets', '{"spreadsheetId": null, "shards": []}')
on conflict (key) do nothing;
