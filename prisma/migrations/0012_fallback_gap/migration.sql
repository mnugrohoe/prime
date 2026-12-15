-- 0012 Fallback gap (C2b, Q127): when a model answers a question in its own words, it also says WHY the dictionary could
-- not (a missing synonym, several questions in one message, no tool for it, small talk) and which tools the dictionary
-- should have run. The app cuts that note out of the chat and keeps it here, so the next development step can teach the
-- dictionary and call the model less. Only fixed words and tool names: no message text, no amounts (Q123).

alter table public.assistant_fallbacks drop constraint if exists assistant_fallbacks_reason_check;
alter table public.assistant_fallbacks
  add constraint assistant_fallbacks_reason_check check (reason in ('no_route', 'category_none', 'partial_route'));

alter table public.assistant_fallbacks
  add column gap text check (gap in ('synonym', 'multi_question', 'needs_new_tool', 'advice_or_chat', 'other')),
  add column tools text[] not null default '{}',
  add column dictionary_tools text[] not null default '{}';
