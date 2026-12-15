-- 0006 Credit card due dates join the reminder sources (R2.4, Q109).

alter table public.reminders drop constraint reminders_source_type_check;
alter table public.reminders add constraint reminders_source_type_check
  check (source_type in ('RECURRING', 'CARD_DUE', 'MAINTENANCE', 'IMPORTANT_DATE'));
