-- 0010 Login details email (owner request 2026-12-06): a new member, and the Admin's "Send login details",
-- email the username and a password to change after signing in, logged in notification_log as kind
-- WELCOME. Keep in step with `EmailKind` in lib/email.ts.

alter table public.notification_log drop constraint if exists notification_log_kind_check;
alter table public.notification_log
  add constraint notification_log_kind_check
  check (kind in ('DIGEST', 'INSTANT', 'TODO', 'RESET', 'UNLOCK', 'OVERDUE', 'DATE', 'TEST', 'WELCOME'));
