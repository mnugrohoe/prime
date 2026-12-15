-- 0009 Chat events (C7b, Q123): one row per bot reply or member correction, with no text and no amounts, so the
-- chat can be judged (how often it did not understand, how often a save was undone or fixed) without reading
-- anyone's messages. `detail` is a tool name or the missing field; `transaction_app_id` is an id, not a value.

create table public.chat_events (
  id                 uuid primary key default gen_random_uuid(),
  user_id            uuid not null references public.users (id) on delete cascade,
  message_id         uuid,
  kind               text not null check (kind in ('answer', 'saved', 'todo', 'ask', 'unknown', 'error', 'undone', 'corrected', 'repeat')),
  detail             text,
  transaction_app_id text,
  created_at         timestamptz not null default now()
);
create index chat_events_user_idx on public.chat_events (user_id, created_at desc);
create index chat_events_transaction_idx on public.chat_events (transaction_app_id) where transaction_app_id is not null;
alter table public.chat_events enable row level security;
