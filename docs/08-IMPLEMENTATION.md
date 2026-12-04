# 8. IMPLEMENTATION: release-by-release plan

**Status:** DRAFT. Estimates are rough and count 2-hour sessions. Revise after the first release.
**Last updated:** 2026-12-04
**Related:** [1 PRD](01-PRD.md) · [10 FEATURE DEVELOPMENT](10-FEATURE-DEVELOPMENT.md) · [9 SETUP](09-SETUP.md) · [17 V1 PLAN](17-V1-PLAN.md)

The order of steps inside each release, and the blockers to settle first, are in [17 V1 PLAN](17-V1-PLAN.md).

Rule: finish a release before starting the next. The release order is fixed (Q27). Open questions in [1 PRD](01-PRD.md) must be answered before the tasks that depend on them.

---

## Foundation (about 12 sessions) 🟡
- [ ] Owner: create the new spreadsheet file, tabs and Tables from [4 DATABASE](04-DATABASE.md), share it ([9 SETUP](09-SETUP.md)). Development copy done (17 Tables, formula rows); the production spreadsheet and its yearly shards are still open.
- [x] Library changes in gsheet-orm 0.5.0: partial writes, computed columns, `generateId`, `app_id` healing with a custom id column (branch `claude`). Then 0.5.3 to 0.6.1: Table append fix, debug audit, never-empty Tables, quota backoff, `formula` fields.
- [x] Test on a copy of the spreadsheet: do Tables fill formula columns for rows added through the API? No, so the formulas are defined in `lib/sheet-formulas.ts` and written by gsheet-orm (Q90, [3 ARCHITECTURE](03-ARCHITECTURE.md) §6).
- [x] Spreadsheets split by year: `GSHEET_SPREADSHEET_SHARDS` and `defineShardedModel` (Q89).
- [x] Clean the template: remove demo pages and files, move to the `features/` layout, add the `[locale]` routing, fix the sidebar user and the toast leftovers.
- [x] Supabase tables for users and settings (every v1 table, migrations 0001 to 0004). First Admin created by a script (`pnpm create-admin`).
- [x] Credential login, 30-day session, route protection.
- [ ] Lockout, unlock request (email to Admin only, push in R2, Q79), email password reset through Gmail SMTP, `session_version` (Q78).
- [ ] Members screen (Admin) and Settings (profile, alerts).
- [ ] App shell: bottom tab bar on phone, sidebar on desktop.
- [ ] PWA: manifest, PNG icons, install guide.
- [ ] i18n skeleton with English messages, and a draft `messages/id.json` with English fallback (Q84).
- [ ] One-time migration script in `scripts/` with the agreed mapping.
- Done when: all Foundation criteria in [10 FEATURE DEVELOPMENT](10-FEATURE-DEVELOPMENT.md) pass.

## R1: expense logging (about 12 sessions) 🟡
- [ ] Exchange rate job (midnight) and the rate tab.
- [ ] Nightly Supabase mirror job (R1.2, Q80): a generic step in the midnight job, each tab added as its feature ships.
- [ ] Accounts: list, balances, form, reconcile, opening balance.
- [ ] Categories, keywords, most-used suggestions.
- [ ] Transactions: list with filters and density toggle, form with calculator, transfers (same and two currencies), splits.
- [ ] Dashboard v1.
- Done when: all R1 criteria pass and the owner logs real expenses for a week.

## R2: recurring, debts, reminders (about 12 sessions) 🟡
- [ ] Recurring: schema, period and status rules, list, form, "Pay Tagihan".
- [ ] Debts and loan flows.
- [ ] Reminder rows, midnight job steps, lunch digest, push, the email types, inbox and "see all".
- [ ] Instant notice on transaction save (Q71).
- [ ] Dashboard "Today" block.
- [ ] Shared household to-do list (Q81): `todo` tab, list with All, Mine, Open, Done, quick-add, one-tap complete, to-do push to the assignee.
- [ ] Unlock request push to Admin (Q79).
- Done when: all R2 criteria in [10 FEATURE DEVELOPMENT](10-FEATURE-DEVELOPMENT.md) pass.

## After R2: app lock (about 3 sessions) 🟡
- [ ] Passkey or fingerprint lock, with credentials stored in Supabase.

## R3: assets, maintenance, fuel (about 12 sessions) 🟡
- [ ] Assets, vendors, maintenance rules and maintenance logs, Tasks.
- [ ] Fuel types and fuel log with the automatic expense, nearest gas station from OpenStreetMap.
- [ ] Vehicle presets as important-date rows (`important_date` model and rules built here, screen in R4, Q87), vehicle detail with timeline and cost per km.

## R4: dates, calendar, budget, reports (about 12 sessions) 🟡
- [ ] Important dates, calendar view.
- [ ] Budgets with start and end dates.
- [ ] Reports, wealth, server-side PDF with a JavaScript PDF library (Q88).

## Later
- [ ] Automated tests ([14 TESTING & QA](14-TESTING-QA.md)).
- [ ] Google Calendar sync, chatbot with receipt reading, property extras, Sentry.
