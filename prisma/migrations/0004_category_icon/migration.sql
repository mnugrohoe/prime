-- Category icons (owner, 2026-12-10: "we need category icon, can change by setting, set existing ones").
-- A key from features/categories/category.icons.ts; empty shows the default for the name, and
-- `pnpm categories:icons --apply` writes those defaults into the existing categories.
alter table public.data_category add column icon text;
