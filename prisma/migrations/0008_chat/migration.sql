-- 0008 The chat (C4), a member's conversation with the assistant. A message's text and data are sealed by
-- the app before they are stored (`payload`), so a database dump or an SQL reader sees no chat text.

create table public.chat_conversations (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references public.users (id) on delete cascade,
  kind       text not null default 'bot',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index chat_conversations_user_idx on public.chat_conversations (user_id, kind);
alter table public.chat_conversations enable row level security;

create table public.chat_messages (
  id              uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.chat_conversations (id) on delete cascade,
  author          text not null check (author in ('member', 'bot')),
  payload         text not null,
  created_at      timestamptz not null default now()
);
create index chat_messages_conversation_idx on public.chat_messages (conversation_id, created_at);
alter table public.chat_messages enable row level security;
