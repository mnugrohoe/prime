-- Prisma owns the migrations from here (owner, 2026-12-08). Its history table gets row security like
-- every other table (no policies: only the server roles read it). The old runner's schema_migrations
-- stays as the record of migrations 0001 to 0017.
alter table public._prisma_migrations enable row level security;
