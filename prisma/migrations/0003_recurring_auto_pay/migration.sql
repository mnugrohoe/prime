-- Auto pay (owner, 2026-12-09: "switch recurring auto pay, if using cc it does that"). A bill charged by
-- itself, such as one on a credit card, has its payment recorded by the midnight job on its due day
-- (features/recurring/recurring.autopay.ts). Empty on the existing bills: off.
alter table public.data_recurring add column auto_pay boolean;
