-- 0010 Assistant fallbacks (C2, Q125): one row each time the dictionary could not settle a message and a model was
-- asked. It records WHY (the reason the dictionary gave up), what the model filled, what came of it and what it
-- cost, never the message text or an amount, so the next development step can teach the dictionary that reason
-- and call the model less. `suggested_*` are ids the model's names were matched to by code, not the model's words.

create table public.assistant_fallbacks (
  id                       uuid primary key default gen_random_uuid(),
  user_id                  uuid not null references public.users (id) on delete cascade,
  message_id               uuid,
  bot_message_id           uuid,
  reason                   text not null check (reason in ('no_route', 'category_none')),
  outcome                  text not null check (outcome in ('valid', 'not_a_transaction', 'invalid_json', 'timeout', 'error', 'capped')),
  filled                   text[] not null default '{}',
  suggested_account_app_id text,
  suggested_category_app_id text,
  verdict                  text check (verdict in ('accepted', 'chose_other')),
  model                    text,
  latency_ms               integer,
  tokens_in                integer,
  tokens_out               integer,
  created_at               timestamptz not null default now()
);
create index assistant_fallbacks_user_idx on public.assistant_fallbacks (user_id, created_at desc);
create index assistant_fallbacks_bot_message_idx on public.assistant_fallbacks (bot_message_id) where bot_message_id is not null;
alter table public.assistant_fallbacks enable row level security;
