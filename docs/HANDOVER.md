# HANDOVER: checks still to run

**Before running anything below, ask the owner whether this session may run the full checks** (owner, 2026-12-15). This PC has crashed under heavy commands: run one at a time, never the whole e2e suite.

## Open after R2.7 (2026-12-15, version 0.1.15, branch `claude`)

Quick checks passed: Vitest for `dashboard`, `reminders`, `notifications`, the manifests and `lib/i18n`; `tsc --noEmit`; ESLint on the changed files. **R2.7 has not been opened in a browser.**

Full checks, in this order:

1. `pnpm test` (on 2026-12-15 three `date-range-field` tests failed in the full run under load and passed alone: `pnpm exec vitest run components/date-range-field --testTimeout=30000`).
2. `pnpm lint` (over 10 minutes on this PC).
3. `pnpm test:e2e e2e/notifications.spec.ts`, then `pnpm test:e2e e2e/home-entry.spec.ts`.
4. By eye, phone and desktop, light and dark, on development data with a bill due within 3 days (run `/api/cron/midnight` first, so it has a reminder row): Home's Needs attention shows Done and the unread dot; Notifications shows Overdue, Today and This week; a tap on the name opens the bill or card and clears the dot; Done removes the item for every member; `/design/system` shows the grouped list. Budgets sit under their own heading.
5. The `DESIGN.md` §10 check on Home and Notifications.

## Before `master`

- Apply migration 0006 to production, or card reminders fail to save.
