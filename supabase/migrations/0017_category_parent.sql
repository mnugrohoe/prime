-- Categories get a parent (one level of groups) and a note (owner, 2026-12-07; docs/19-CATEGORIES.md).
-- `parent` holds the parent's name like every link (Q101); `parent_app_id` is the id the app looks up
-- from it, as the spreadsheet's formula does.
alter table public.data_category add column if not exists parent text;
alter table public.data_category add column if not exists parent_app_id text;
alter table public.data_category add column if not exists remarks text;
