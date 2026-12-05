-- 0009 Test email (F7, owner request 2026-12-05): Settings → Developer sends a test email to any
-- address, logged in notification_log as kind TEST. Keep in step with `EmailKind` in lib/email.ts.

alter table public.notification_log drop constraint if exists notification_log_kind_check;
alter table public.notification_log
  add constraint notification_log_kind_check
  check (kind in ('DIGEST', 'INSTANT', 'TODO', 'RESET', 'UNLOCK', 'OVERDUE', 'DATE', 'TEST'));
