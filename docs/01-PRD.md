# 1. PRD: Product Requirements

**Status:** DRAFT. Q1 to Q76 are answered and merged. No application code is written until the owner says "start".
**Last updated:** 2026-12-04
**Legend:** ✅ decided by the owner · 🟡 my proposal · ❓ open question · ⚠ conflict or consequence to confirm
**Question references** such as (Q30) or (Q P5 c) point to [16 Q&A LOG](16-QA-LOG.md).

**Related:** [2 DESIGN](02-DESIGN.md) · [3 ARCHITECTURE](03-ARCHITECTURE.md) · [4 DATABASE](04-DATABASE.md) · [5 API](05-API.md) · [6 AGENTS](06-AGENTS.md) · [8 IMPLEMENTATION](08-IMPLEMENTATION.md) · [10 FEATURE DEVELOPMENT](10-FEATURE-DEVELOPMENT.md)

---

## 1. Concept
**Main goal ✅**
Help a user and their family keep monthly cash flow stable, and prevent unexpected costs (missed bills, asset or vehicle breakdowns, forgotten important moments), through one central place usable personally or together with family.

**One-sentence concept 🟡**
Prime is a shared household PWA that keeps monthly cash flow stable by tracking spending against a budget, and by reminding the family of bills, maintenance and important dates before they become expensive surprises.

**Users ✅**
- One household: the owner, wife and kid. Devices today: 3 to 4 Android phones, built as standard PWA and Web Push so iPhone works later.
- Everyone sees and edits all household data. No private entries.
- Role (including `admin`) is a column on the user table. An admin entry follows the same rules and the same recovery flow as any account. If an admin entry exists as a person, it is excluded from the transaction Person selector (Q18). Only Admin adds users.
- Family members have access to the spreadsheet, so nothing secret may be stored in it (Q5).
- Own household first. No public launch planned.

---

## 2. Success measures ✅
Focus on **expense logging**, **expense reporting** and **bills paid on time** (Q K1).

---

## 3. Decision log
### Platform and data
- Next.js installable PWA. English first, UI translation only. Number, currency and region format are set in Settings.
- **Full schema overhaul** with a clean new schema in a **new spreadsheet file** made for Prime and shared with the family. The owner creates and shares the file. The entity tables with headers and sample rows are in [4 DATABASE](04-DATABASE.md) (Q1, Q28).
- History of 2025 and 2026 is migrated by a script. The cutover is handled by the owner outside the app, so the app has no cutover logic or date switch (Q29). The script is not an app feature. Confirmed (Q53): a one-time script in `scripts/`, run by the owner with an agreed column and category mapping.
- Google Sheets stays the database for domain data. Volume is about 1,900 rows a year, one tab per entity, no yearly split.
- **The new spreadsheet still has sheet formulas, but only as visual aids** (Q37, Q44 b). The **app computes the real derived values** itself (balances, IDR conversion, payment status) and never writes or overwrites a formula column. The library changes in [3 ARCHITECTURE](03-ARCHITECTURE.md) are needed for this.
- **Row identity (Q58, Q64, Q70).** Every row in every tab has a permanent **`app_id`**, a **UUID v7**. The app creates it for new rows and assigns one when it reads a row added by hand. **Every link between rows uses `app_id`**, including account and category (Q64 b), and the nightly mirror compares by `app_id`. Helper formula columns next to a link show the readable name. Links are no longer edited by hand in the sheet: change them in the app.
- Only the **transaction** tab keeps a human `readable_id` (sheet formula of date plus row number, for example `2611231701`). It is for people only and can change. Tabs that point to one transaction (`fuel_log`, `maintenance_log`, `asset`) store `transaction_app_id` plus a `transaction_readable_id` lookup formula (Q70, Q72). One-to-many links (debt, recurring) sit on the transaction row.
- Link columns are named `<target>_app_id`, with a helper formula column `<target>_name` next to them (Q74).
- Every tab has an **`updated_at`** column that the app sets on each change (Q70).
- See [4 DATABASE](04-DATABASE.md).
- **Credentials do not go in the spreadsheet** (Q5). Supabase stores users, reset tokens, lock counters and push subscriptions (Q33). Daily reminder rows and per-user read state also live in Supabase (Q34).
- Supabase also holds a nightly **structured-table mirror** of the clean schema (Q23). Supabase-only data has no automatic export. A **manual download button in Settings** exports the non-secret data (Q51 d).
- Cache: always fresh after a write, short cache for plain reading. Server prefetch and hydrate with TanStack Query (Q21). TanStack Table for lists.
- **Unit tests of the pure rules** with Vitest (`pnpm test`), started on 2026-12-06 at the owner's request (Q99, changes Q38). Tests of controllers, Sheets and Supabase come later ([14 TESTING & QA](14-TESTING-QA.md)).
- i18n: the default language has no URL prefix, other languages use a prefix such as `/id/...` (Q20). Built-in Next.js dictionaries with the root layout under `[locale]`, no i18n library (Q77).
- Environments follow need. Domain is the default Vercel Hobby domain. Monitoring may use Sentry free tier plus a "last run" status in Settings. PWA is standard. No full CSV export. PDF is generated on the server from a dedicated template.

### Architecture
- Folder `features/`, one feature per business entity, flat files with a layer suffix (`transaction.model.ts`, `.rules.ts`, `.queries.ts`, `.actions.ts`).
- `page.tsx` is one import and one render. Logic, view, metadata and loading state live in the feature. Next.js still needs `loading.tsx`, `error.tsx`, `layout.tsx` and `route.ts` in `app/`, so those are thin wrappers.
- Pure rules live in `*.rules.ts`. Cross-feature calls only through the other feature's `index.ts`. One shared zod schema per entity. Components in `components/`, grouped by entity folders.

### Schema conventions
- `amount` is always positive (Q3). The sign comes from the transaction `type`.
- Transfers use two dedicated categories, `Transfer Out` and `Transfer In`, each with a matching type. There is no separate direction column (Q31).
- **Six transaction types** (Q46): `EXPENSE`, `INCOME`, `TRANSFER_IN`, `TRANSFER_OUT`, `OFFICE_INCOME`, `OFFICE_EXPENSE`. The two `OFFICE_*` types are held or office funds. They are **included in account balances, excluded from wealth and from the normal income and expense reports, and have their own filter** in the transaction list (Q59). Example: the owner acts as treasurer of an office event, and the event money lands in a dedicated account (such as `Mandiri Kantor`) or sometimes next to personal money, which would otherwise create false spikes in the wealth chart.
- `account.type`: `CASH`, `BANK`, `EWALLET`, `CREDIT_CARD`, `SAVINGS`. The old "Debit" becomes `BANK`. `account.logo` is an icon key or emoji.
- A savings goal is the same account structure with a target column (Q13). Credit card `Statement Day` and `Due Day` decide the bill and forecast schedule only, not the report month (Q14).
- Opening balance is a **transaction row** in a dedicated opening-balance category. It counts toward account balances and is excluded from spending and income reports. Reconcile adjustments are normal rows in an "Adjustment" category, and **adjustments are included in reports** (Q32, Q48). Legacy `Opening Balance` bridge rows between yearly sheets are dropped, only the true initial baseline stays (Q4).

### Money
- Base currency IDR, shown as `Rp 1.250.000`. Currencies in use: IDR and USD.
- Rates update daily from **frankfurter.dev** (Q67, check its current endpoint version before coding). If the update fails, keep the last stored rate. Weekends and holidays use the last available rate.
- **IDR value uses the current exchange rate everywhere, spending reports included** (Q2, Q30), to keep the implementation simple. Old USD spending therefore changes in IDR when the rate changes.
- Cross-currency transfers (for example CIMB IDR to CIMB USD) keep the USD account in USD, and the IDR side converts with the current rate or a manual override.
- Currency codes in the data are ISO codes, `Rp` is only for display. Dates are shown as `dd/MM/yyyy` (Q47).
- **Wealth** (Q60 a, Q65) uses the current rate and no historical rate table. Wealth = the IDR value of all transaction rows whose category has `in_wealth` TRUE, **including the initial opening-balance baseline** (yearly bridge rows are dropped by the migration so nothing counts twice), **minus the open remaining of `BORROWED` debts, plus the open remaining of `LENT` debts**. Office categories have `in_wealth` FALSE. Each category has an `in_wealth` flag next to `in_reports`.
- Income is a normal transaction. Yearly or irregular costs count in the month they are paid. Budget is a fixed amount per category per month, no rollover. Month is the plain calendar month (Q12).
- Budget rows use `start_date` and `end_date`, so one record covers many months when the amount stays the same (Q49). Dates align to whole calendar months, an empty `end_date` means open-ended, and when rows for one category overlap, the row with the latest `start_date` wins (Q62).
- Transfers and split payments use `GroupID`. Reconcile checks transactions of one account in a date range, with add or edit in place. Account balance is the sum of transactions.
- Categories sit in **groups, one level deep** (owner, 2026-12-07): a category may have a parent of its type; a group's total shows with its categories under it, new entries pick a category, never a group, and filtering by a group finds its children's rows. The target set (8 expense groups, 32 expense and 8 income categories), with a note on what each is for and the keywords, is in [19 CATEGORIES](19-CATEGORIES.md). "Most used" suggestions plus a keyword dictionary, AI only as last fallback. A category is never deleted, only archived (owner, 2026-12-07). A calculator on the amount field is required. Person values: `Suami`, `Istri`, `Bersama`, `Kids`, a fixed enum in the app (Q76). Each family login maps to a default Person, `Bersama` is chosen by hand (Q42).
- Transaction filters: date range, category, account, text, amount range. Date only, no time. No duplicate warning. Hard delete. Past months stay editable. Planned entries count in the forecast and show in a calendar with recurring items.

### Recurring and debts
- Fixed and variable amounts. `UNPAID` or `PAID` is computed in application code from transactions that carry the recurring id (Q11). Custom sheet functions or Apps Script are optional and not part of the plan.
- Schedule is split into three structured columns (Q43):
  - `recurring_type`: `DAILY`, `WEEKLY`, `MONTHLY`, `YEARLY`
  - `recurring_interval`: positive integer step, default 1 (every 1 month, every 2 weeks)
  - `recurring_schedule`: `null` for `DAILY`, day of week 1 to 7 for `WEEKLY`, day of month 1 to 31 for `MONTHLY`, `MM-DD` for `YEARLY`
- A day that does not exist (31st) uses the last day of the month. `End_Date` expires an item, no "X of Y" progress.
- **Missed periods:** if an earlier period was missed and a later payment is made, the earlier period is treated as **skipped**, not settled retroactively (Q43). **Matching rule (Q54):** a payment belongs to the period that contains its date, and earlier unpaid periods are automatically `SKIPPED`. "Pay Tagihan" has no selector for older periods.
- Manual only: a "Pay bill" action autofills the transaction form. A separate column holds the reminder schedule. Bills are shared, no per-bill owner. `Debt` tracks payments and remaining balance. Debt types are `Hutang` (borrowed) and `Piutang` (lent). Payments are settled with two dedicated categories: `Loan Expense` (an `EXPENSE` linked to the debt) and `Loan Income` (an `INCOME` linked to the debt) (Q50). Receiving a loan or a repayment uses an income category. Paying a debt or lending money uses an expense category. Loan rows stay in the reports. Debt type identifiers are in English (Q61). **Debt mechanics (Q66):** for `BORROWED` (label Hutang) an income row linked to the debt is money received and an expense row is a repayment. For `LENT` (label Piutang) an expense row is money lent and an income row is a repayment received. Remaining = principal (borrowed or lent rows) minus repayments.

### Assets, maintenance and fuel
- Standard detail level, no depreciation journal. Lifecycle status (active, sold, disposed) linked to the purchase transaction.
- Maintenance rules live in a separate tab (Q15). A maintenance log has notes, and its cost creates an expense by default. Editing or deleting a maintenance or fuel log updates or removes its linked expense, and opening that expense in the app opens the log form instead (Q63). Odometer reading is mandatory when logging a service or fuel entry (Q16). Rule "whichever comes first" (date or KM). Next service counts from the real completion date. Units: KM and months.
- Preset vehicle dates (annual PKB tax, 5-year plate renewal, insurance) and a predicted due date from average usage (Q25). The presets are created as `important_date` rows linked by `asset_app_id`, so they reuse the shared reminder engine. The plate renewal repeats every 5 years (Q57). Odometer is mandatory only for **vehicle** service logs. Appliances use months only (Q56).
- **A complete fuel log (inspired by the Drivvo app) is in R3**, with the vehicle service and document reminders, so odometer reminders and KM per liter work continuously (Q40). Fields:
  - `vehicle` (linked to Asset), `date` and `time` (auto-filled with now)
  - `odometer` (mandatory, helper text "last odometer: ... km")
  - `fuel_type` (linked to a Fuel Type master table)
  - `price_per_liter` (auto-filled from the fuel type; editing it during entry updates the stored price on the fuel type)
  - `total_cost` and `liters`, linked both ways with `price_per_liter`: entering one calculates the other
  - `is_full_tank` ("Are you filling up the tank?"), used for full-to-full KM per liter
  - `gas_station` (nearest station detected from the device location using **OpenStreetMap** data, with manual override)
  - `account` (**added**: the payment account)
  - Saving a fuel entry **automatically creates an `EXPENSE` transaction** in the category `Transportation/Travel` on that account (Q55). Linked-entry behavior: see Q63 above.
- Parts and consumables are plain notes. A service provider directory is included. Documents and photos are not stored. Property extras come later.
- Two menus: **Tasks** shows due and actively monitored maintenance items. **Maintenance** shows all records and does full CRUD and rule settings (Q26).

### Important dates
- Gregorian only. Types: birthdays, document renewals, other dates. Reminder schedule supports "H-N days" such as `7,3,1`, and an interval pattern such as every 2 days, 3 times (Q17). Recipients by user ids per item. Channel settings in user settings.
- Google Calendar sync for important dates, and a calendar view of per-day input, output and net +/-. Event spending goes through `Analytics Account`.

### Reminders, email and scheduling
- One daily digest. Reminder rows are stored by a job. Status is shared: when one member marks done, reminders stop for everyone. Lock-screen text is short and generic. Inbox plus time-grouped view with a "see all" page. No quiet hours, snooze or quick actions. An "Add to Home Screen" guide at first login.
- **Two daily schedules on Vercel Hobby** if the limits allow (Q35). I checked the docs: Hobby allows up to 100 cron jobs per project, each once a day with about ±59 minutes of timing drift, in UTC.
  - Midnight job, 00:00 WIB (17:00 UTC): backup, exchange rates, reminder rows.
  - Lunch job, 12:00 WIB (05:00 UTC): send the daily digest.
- **Instant notice (Q71):** when a member saves a transaction, the other members who turned on "instant notice" in their settings get a Web Push right away. It is sent from the save itself, not from a cron job, so it does not use the daily schedules. A failed push never blocks the save. The lock screen shows only "A new transaction was added" (Q75). It ships in R2.
- **All email types are included** (Q36): password reset, unlock request to Admin, recurring overdue more than 7 days, important date day-before, digest copy.
  - Receivers: per user in Supabase user settings with `email` and `receive_email` (opt-in). Members without an email, or who opt out, are skipped.
  - Sender: a dedicated Gmail account. The **App Password stays in a server environment variable**. The sender address, display name and notification toggles are configurable in Admin App Settings (Q52).

### Shared to-do list (R2, Q81, Q82)
- A shared household to-do list in its own `todo` tab, mirrored nightly like the other tabs. Fields: `title`, optional `notes`, `assignee` (the person enum), optional `due_date`, `status` (`OPEN`, `DONE`), `completed_at`, plus `app_id` and `updated_at`.
- A simple list with filters All, Mine, Open and Done, a quick-add line and one-tap completion. Named "To-do" in the app, separate from the maintenance Tasks screen.
- Optional instant Web Push to the assignee when a to-do is assigned or completed, with a per-user toggle and generic lock-screen text. To-dos are not in the daily digest in v1.

### Authentication
- Standard credential login, 30-day session. Passkey and fingerprint app lock come **after R2**.
- A `session_version` on each user is carried in the session. Raising it (password reset, Admin lock, Admin "End sessions") signs that user out everywhere, for example after a lost phone (Q78).
- In Foundation an unlock request reaches Admin by email only. The push is added in R2 (Q79).
- Password reset is email-based through Gmail SMTP with an App Password (Q6, Q7). Lock after repeated failed logins, with a "request unlock" page that notifies Admin.
- `admin` is a separate technical login, excluded from the Person list. The owner uses a normal family login (`Suami`) (Q41).

### UX and reports
- Bottom tab bar on phone, sidebar on desktop. I propose the exact tabs in the screen sketches (Q19). One Analytics / Reports section, no "Performance" menu. Reports: cash-flow summary, category vs budget, accounts and `Analytics Account`, month comparison and person, filtered table, PDF export.
- Same theme. Tables have a density toggle. No global quick-add. Online only. No first-run wizard.

### Planned later (after R4)
- Chatbot inside the web app. Provider list (`Gemini`, `GPT`, `Grok`, `Perplexity`) configured in App Settings, with API keys added later. A provider that returns a quota or token error is disabled gracefully. Receipt images use vision models (Gemini Vision or OpenAI Vision) and are kept only temporarily. Keyword dictionary first, AI as fallback (Q10, Q39).

---

## 4. Features and releases
| Release | Content |
|---|---|
| Foundation | Login, Admin and members, 30-day session, Gmail SMTP password reset, lockout and unlock request, shell with bottom tab bar, PWA, i18n skeleton, new spreadsheet file (owner) and one-time migration script |
| R1 | Expense logging first: accounts, categories, transactions (list, filters, form with calculator, `GroupID` transfers and splits, opening balance and adjustment rows), exchange rate job |
| R2 | Recurring and debts, "Pay bill", reminder rows, midnight and lunch jobs, daily digest, inbox, email types, instant notice, **shared to-do list** |
| After R2 | Passkey and fingerprint app lock |
| R3 | Assets, maintenance rules and log, vendors, Tasks, service cost to expense, **fuel log with fuel types** |
| R4 | Important dates, calendar view, budget and reports (including wealth history, Q60), PDF export |
| Later | Automated tests, Google Calendar sync, chatbot and receipt text recognition, property extras, Sentry |

---

## 5. Out of scope for v1
Bank sync, SMS or e-statement import (the xlsx template import is in, 2026-12-07), WhatsApp reminders, native app, multiple households per user, investment tracking, private entries, full CSV export, offline use, permanent document and photo storage.

---

## 6. Open questions

None. Q1 to Q98 are answered and merged. New questions will be added here as they come up.

Last answers merged (Q72 to Q76):
- **Link direction (Q72).** One-to-many links sit on the transaction (`debt_app_id`, `recurring_app_id`). `debt` may also store `initial_transaction_app_id` for the row that recorded the principal. One-to-one links stay on the child: `transaction_app_id` on `fuel_log`, `maintenance_log` and `asset`.
- **Tab name (Q73).** `maintenance_log`, because it also covers appliances such as AC cleaning.
- **Column names (Q74).** Every link is `<target>_app_id`, with a helper formula column `<target>_name`, or `<target>_readable_id` for a transaction link.
- **Instant notice (Q75).** The lock screen shows a generic line, "A new transaction was added", with no name or amount. It ships in R2 with Web Push.
- **Person (Q76).** `Suami`, `Istri`, `Bersama`, `Kids` are a fixed enum in the app, not a tab.

---

## 7. Risks
- Formulas plus manual edits plus app writes: the app must never overwrite a formula ([3 ARCHITECTURE](03-ARCHITECTURE.md), library changes).
- Google Sheets as the main database: whole-table reads, quota of about 60 reads per minute, no transactions, several people editing, and the app and the formulas can disagree because both compute values (Q44 b).
- Row-number IDs are unstable, so links use `app_id` (Q58). Links can no longer be edited by hand in the sheet (Q64 b), only in the app.
- Instant push on every save adds work to each save. It must run after the save succeeds and never block it (Q71).
- Login and reminders depend on Supabase. The free plan pauses idle projects. The midnight job keeps it active. Supabase-only data has **no automatic backup**, only a manual download button (Q51 d). If the project is lost, users are recreated and members use the email reset.
- Cron timing on Hobby has about ±59 minutes of drift, and Cron Jobs are marked legacy. Check that Schedules work on Hobby before relying on them.
- Valuing everything at the current rate makes old reports and the wealth history shift (Q30, Q60).
- Gas station detection uses OpenStreetMap data. Public services have usage limits, so cache results and keep a manual field.
- Tests are deferred. Money logic (rates, balances, recurrence) is where bugs hide, so keep rules pure ([14 TESTING & QA](14-TESTING-QA.md)).
- Scope against 2 hours a day: fuel log with location, passkey, chatbot, calendar sync.
- iPhone push needs the app installed.

---

## 8. Document map
| # | Document | What it holds |
|---|---|---|
| 1 | [PRD](01-PRD.md) | Scope, decisions, releases, open questions |
| 2 | [DESIGN](02-DESIGN.md) | UX rules, benchmarks, screen sketches |
| 3 | [ARCHITECTURE](03-ARCHITECTURE.md) | Layers, folders, sync, library changes |
| 4 | [DATABASE](04-DATABASE.md) | Data dictionary for Sheets and Supabase |
| 5 | [API](05-API.md) | Server actions, route handlers, cron endpoints |
| 6 | [AGENTS](06-AGENTS.md) | Rules for AI coding assistants |
| 7 | [README](../README.md) | Overview and quick links (the repo root README) |
| 8 | [IMPLEMENTATION](08-IMPLEMENTATION.md) | Next to-do list, build steps from Foundation to R4, settled blockers |
| 9 | [SETUP](09-SETUP.md) | Accounts, environment, first run |
| 10 | [FEATURE DEVELOPMENT](10-FEATURE-DEVELOPMENT.md) | Build steps and acceptance criteria |
| 11 | [AUTH & SECURITY](11-AUTH-SECURITY.md) | Sessions, roles, reset, lockout |
| 12 | [MCP CONNECTION](12-MCP-CONNECTION.md) | Development MCP servers, config template, guardrails |
| 13 | [INTEGRATIONS](13-INTEGRATIONS.md) | External services, limits, failure behavior |
| 14 | [TESTING & QA](14-TESTING-QA.md) | Deferred test plan and manual checks |
| 15 | [DEBUGGING](15-DEBUGGING.md) | Known pitfalls and recovery |
| 16 | [Q&A LOG](16-QA-LOG.md) | Every question (A1 to P12, Q1 to Q90) with its answer and status |
| 17 | [PERFORMANCE](17-PERFORMANCE.md) | Speed targets, how to measure, the 35-point checklist with its status |
| 18 | [REST API](18-REST-API.md) | API keys, the `/api/v1` endpoints, security, how it is built |
| 19 | [CATEGORIES](19-CATEGORIES.md) | Category groups, the target set, what each is for, the keywords, and `pnpm categories:restructure` |
| 20 | [ANIMATED GUIDE](20-ANIMATED-GUIDE.md) | Thirteen small UI animations and a checklist (reference) |

---

## 9. Change log
- 2026-11-23: First draft. Codebase snapshot. MVC feature structure proposed.
- 2026-11-24: Review pass. First batch of answers merged.
- 2026-11-26: Q1 to Q27 merged. Credentials moved out of the spreadsheet.
- 2026-11-27: Q28 to Q43 merged. Formulas and short IDs came back. Tests deferred. Fuel log moved into R3.
- 2026-11-28: Q44 to Q57 merged. Six transaction types. Budget with start and end dates.
- 2026-11-30: Q58 to Q63 merged (permanent `app_id`, office funds, wealth, loans, budget rules, linked entries). The PRD was split into the numbered documents of this folder. Seruma and Drivvo benchmarks added to the design document. New questions Q64 to Q71.
- 2026-12-04: Q64 to Q71 merged (UUID v7 for every link, `readable_id` only on transaction, `updated_at` everywhere, wealth with baseline and debt netting, debt mechanics, Frankfurter, docs naming, MCP document, instant push). New questions Q72 to Q76. R2 to R4 sketches and acceptance criteria added.
- 2026-12-04: Q72 to Q76 merged (link direction, `maintenance_log` name, `<target>_app_id` naming, generic instant notice in R2, person as a fixed enum). No open questions left.
- 2026-12-04: Added [16 Q&A LOG](16-QA-LOG.md) with every question and answer.
- 2026-12-04: Template cleanup done. Root layout moved to `app/[locale]`, built-in dictionaries for i18n, `sonner` and `dnd-kit` removed (Q77 🟡, proposals applied at "start"). [3 ARCHITECTURE](03-ARCHITECTURE.md) sections 2, 7 and 8 updated.
- 2026-12-04: Added 17 V1 PLAN (now in [8 IMPLEMENTATION](08-IMPLEMENTATION.md)): session-sized steps for Foundation to R4, and ten blockers (B1 to B10) to settle before their steps.
- 2026-12-04: Next.js upgraded from 16.4.3 to 16.5.0 for the advisories on 16.4.4 and older (two of them are cache leaks across root params, which the `[locale]` routing uses). The `agentFeedback` block in `AGENTS.md` is committed.
- 2026-12-04: Q77 confirmed. Q78 to Q82 merged: `session_version` on users, unlock request by email only in Foundation, nightly mirror on the R1 checklist, and a shared household to-do list in R2 (`todo` tab). Updated [2 DESIGN](02-DESIGN.md), [3 ARCHITECTURE](03-ARCHITECTURE.md), [4 DATABASE](04-DATABASE.md), [5 API](05-API.md), [8 IMPLEMENTATION](08-IMPLEMENTATION.md), [10 FEATURE DEVELOPMENT](10-FEATURE-DEVELOPMENT.md), [11 AUTH & SECURITY](11-AUTH-SECURITY.md) and 17 V1 PLAN (now in [8 IMPLEMENTATION](08-IMPLEMENTATION.md)).
- 2026-12-04: F3 base libraries: TanStack Query provider, checked server env (`.env.example`), Supabase server client, UUID v7 helper, action result shape, Node 22 engine. gsheet-orm and `lib/db.ts` wait for the `claude` branch of the library, which is not on GitHub yet.
- 2026-12-04: Q83 to Q88 merged (blockers B3, B6 to B10): no IP rate limit beyond the lockout, `messages/id.json` drafted with English fallback for Foundation, optional `person` on `account`, both `remind_schedule` formats, `important_date` model in R3.7 and screen in R4.1, a JavaScript PDF library for reports. Updated [3 ARCHITECTURE](03-ARCHITECTURE.md), [4 DATABASE](04-DATABASE.md), [8 IMPLEMENTATION](08-IMPLEMENTATION.md), [10 FEATURE DEVELOPMENT](10-FEATURE-DEVELOPMENT.md), [11 AUTH & SECURITY](11-AUTH-SECURITY.md), [13 INTEGRATIONS](13-INTEGRATIONS.md) and 17 V1 PLAN (now in [8 IMPLEMENTATION](08-IMPLEMENTATION.md)).
- 2026-12-04: gsheet-orm 0.5.0 (partial writes, `computed` fields, `generateId`) pushed and installed; F3 done with `lib/db.ts`. Git rules added to [6 AGENTS](06-AGENTS.md) §7: commit and push `claude` without asking, never merge into `master`, update gsheet-orm in Prime after each library push.
- 2026-12-04: F4 written: `supabase/migrations/0001_foundation.sql` (users, reset tokens, unlock requests, push subscriptions, notification log, job runs, app settings, row security on) and `pnpm create-admin` with bcryptjs. Push toggles default on, email off. Reminder tables follow in R2.4, mirror tables in R1.2.
- 2026-12-04: Every Supabase table of v1 is created up front at the owner's request (Q80 said each mirror tab ships with its feature): `0002_reminders_and_app_lock.sql` (reminders, reminder reads, WebAuthn credentials) and `0003_mirror.sql` (17 mirror tables). `pnpm db:migrate` applies migrations through `SUPABASE_DB_URL` (local only).
- 2026-12-04: F5 done. Login with a `jose`-signed 30-day cookie instead of Auth.js (v5 still beta): optimistic check in `proxy.ts`, real check (`session_version`, lock) in `features/auth`, sign-out route for dead sessions, logout in the sidebar. Migration 0004 grants the tables to `service_role` (the project did not by default). Updated [3 ARCHITECTURE](03-ARCHITECTURE.md), [5 API](05-API.md), [8 IMPLEMENTATION](08-IMPLEMENTATION.md), [9 SETUP](09-SETUP.md), [11 AUTH & SECURITY](11-AUTH-SECURITY.md), [15 DEBUGGING](15-DEBUGGING.md) and 17 V1 PLAN (now in [8 IMPLEMENTATION](08-IMPLEMENTATION.md)).
- 2026-12-04: [2 DESIGN](02-DESIGN.md) §0 names one use per color token and requires a pointer cursor on every interactive control (`cursor-pointer` added to the button base class). shadcn re-generation guardrail added to §0 and to [6 AGENTS](06-AGENTS.md) §5. gsheet-orm updated to 0.5.2 (repository field for TanStack Intent).
- 2026-12-04: Q89: spreadsheets split by year. `GSHEET_SPREADSHEET_SHARDS` (optional, JSON in single quotes, checked in `lib/env.ts`) and `defineShardedModel` in `lib/db.ts` on gsheet-orm shards; `SHEET_ID` is optional when shards are set. Updated [3 ARCHITECTURE](03-ARCHITECTURE.md), [9 SETUP](09-SETUP.md), [16 Q&A LOG](16-QA-LOG.md) and `.env.example`.
- 2026-12-04: F1 on the development copy (17 Tables, legacy Tables renamed `legacy_*`) and F2 done: Tables fill formula columns only for rows appended empty ([3 ARCHITECTURE](03-ARCHITECTURE.md) §6). gsheet-orm 0.5.3 fixes appends to real Tables (`sheetId` with `tableId`).
- 2026-12-04: Formula row (row 2) in each Table with formula columns on the development copy, every formula blank while `app_id` is empty; date and number columns have no Table column type so `dd/MM/yyyy` and `Rp` formats apply ([4 DATABASE](04-DATABASE.md) §2).
- 2026-12-04: gsheet-orm 0.5.4 (debug audit): duplicate ids on create now throw `UNIQUE`, blank header cells no longer shift plain-tab columns, sharded models route an `auto`/`default` partition value, new Tables fill their empty first row and show dates in the sheet locale. Formula-row effect noted in [4 DATABASE](04-DATABASE.md) §2.
- 2026-12-04: gsheet-orm 0.5.5 after a Prime-style check of all 17 Tables on the development copy (schemas, links, formula columns, unique, enum, id healing, year shards: all pass). Deleting a Table's last row no longer leaves it header-only (inserts failed after that) and keeps its formulas; 429 quota errors wait about a minute. The service account may read 60 times a minute, and the first use of each Table costs about four reads, so keep the model read cache on.
- 2026-12-04: Q90: formula columns defined per module in `lib/sheet-formulas.ts` (Table format, `in_ID` separators, blank while `app_id` is empty) and written into every app row by gsheet-orm 0.6.1 `formula` fields; checked on the development copy (lookups, signed IDR amount, card balance and remaining credit). Updated [3 ARCHITECTURE](03-ARCHITECTURE.md), [4 DATABASE](04-DATABASE.md) and [16 Q&A LOG](16-QA-LOG.md).
- 2026-12-04: Cleanup. 17 V1 PLAN merged into [8 IMPLEMENTATION](08-IMPLEMENTATION.md), which now opens with the next to-do list and adds steps F15 (sheet setup and check scripts), F16 (first deploy, fresh secrets, pinned gsheet-orm), F17 (screen states), R1.10 (read budget) and R4.7 (yearly rollover). 7 README moved to the repo root `README.md` (replacing the create-next-app text). The handoff note, the unused `public/favicon.ico` (shadowed by `app/favicon.ico`) and `favicon-nx.ico` removed; unused logo sources moved to `assets/brand/` for F11.
- 2026-12-04: Design direction round DS1 to DS34 answered ([16 Q&A LOG](16-QA-LOG.md) round 10). The direction moves from [2 DESIGN](02-DESIGN.md) §0 to the root [`DESIGN.md`](../DESIGN.md): a calm co-pilot, Monzo and Jenius as references, the Teal Ocean palette with the 60/30/10 rule, `income`, `expense` and `highlight` tokens in `app/globals.css` (contrast checked in both themes), only overdue colored, pure English labels in the English UI ("Pay bill", "Borrowed", "Lent"), no emoji, no vibration.
- 2026-12-04: Antislop audit 002 (`anti-slop/audit-002-2026-12-04.md`), items 1 to 9, 11 to 14 and 16 to 20 fixed: phone header with the menu toggle, no nested buttons, contrast fixes (active nav, avatars, button hover), reduced motion and the pointer cursor in the base CSS layer, page states for the `(app)` group, honest placeholders, horizontal logo, expense and error colors apart. [`DESIGN.md`](../DESIGN.md) records the reasons (fonts, Lucide, avatar gradient, uppercase group labels). Items 10, 15 and 21 stay with F14, F12 and the first chart.
- 2026-12-04: F4 done (first Admin created by the owner). F6 lockout: 5 wrong passwords lock the account through `record_login_failure` (migration 0005, one statement, so parallel attempts count correctly), a correct password resets the count, and "Request unlock" under the login form stores one open request per account with the same answer for every name. The Admin email follows with the Gmail sender in F7. Updated [4 DATABASE](04-DATABASE.md), [5 API](05-API.md), [8 IMPLEMENTATION](08-IMPLEMENTATION.md), [9 SETUP](09-SETUP.md) and [11 AUTH & SECURITY](11-AUTH-SECURITY.md).
- 2026-12-04: The owner's Figma Make draft is the visual reference for desktop layouts, copied to `design/figma-draft/` (excluded from type check and lint). [`DESIGN.md`](../DESIGN.md) §0 maps each draft page to its Prime screen and lists what is not taken: its palette (Prime keeps the Teal Ocean tokens), emoji, glass and animations, the global Quick Add (Q I2), the command palette, USD amounts. Pointers in [2 DESIGN](02-DESIGN.md), [6 AGENTS](06-AGENTS.md) and [8 IMPLEMENTATION](08-IMPLEMENTATION.md).
- 2026-12-04: The Figma draft runs inside Prime at `/design/draft` (sidebar group "Experimental"), converted from Vite to a client component with its styles scoped to `.figma-draft` and its colors and dark mode taken from Prime. The active sidebar item now follows the draft: a light `sidebar-active` fill, teal text and a 3 px left stripe (new tokens in `app/globals.css`, [`DESIGN.md`](../DESIGN.md) §3 and §9).
- 2026-12-04: Q91: the command palette (Ctrl+K) is in v1 (owner). Round 11 opened with Q92 to Q97, points the Figma draft raises that the plan had not decided.
- 2026-12-04: Round 11 answered (Q92 to Q97). The command palette ships in R4 (new step R4.8) and covers pages, add actions that open the form on their own screen, and record search. Desktop gets a slim top bar (title, palette button, bell) in F10; theme and account stay in the user menu; no currency switch. Period pickers are per screen. Categories and Vendors live inside Settings. The design draft page is Admin only, in the sidebar and on the page itself. Updated [`DESIGN.md`](../DESIGN.md) §0, [2 DESIGN](02-DESIGN.md) §3, [8 IMPLEMENTATION](08-IMPLEMENTATION.md).
- 2026-12-04: Owner rule: every element made in a loop has a key, fragments included (`<Fragment key>`). Enforced by `react/jsx-key` with `checkFragmentShorthand` in `eslint.config.mjs`, written in [6 AGENTS](06-AGENTS.md) §2. The one miss was in the Figma draft (`Transactions.tsx`) and is fixed.
- 2026-12-04: F9 Settings built (owner request). Every user: profile (name, language, timezone with "use this device", number format), alerts (email and the four toggles), password change and "sign out other devices" (both raise `session_version`). Admin: spreadsheets, email sender, data download (`/api/export/data`, no secrets, no mirror tables) and the last run of each job. Q98: the spreadsheet ids moved from `SHEET_ID` and `GSHEET_SPREADSHEET_SHARDS` to Supabase `app_settings.sheets`; saving checks overlapping years and that the service account can open each spreadsheet. `lib/db.ts` now gives async model getters and rebuilds the Sheets client when the setting changes. Migration 0006 (`number_format`, `updated_by`). Updated [4 DATABASE](04-DATABASE.md), [5 API](05-API.md), [8 IMPLEMENTATION](08-IMPLEMENTATION.md), [9 SETUP](09-SETUP.md).
- 2026-12-04: R1 started (owner request). R1.1 helpers: `lib/domain.ts` (persons, transaction types, sign rule), `lib/dates.ts` (calendar dates at 00:00 UTC, today in a time zone, `dd/MM/yyyy`), `lib/money.ts` (signed amount, IDR value, `Rp` format by number format, the amount calculator without `eval`). Transaction entity, server side: model split by year, one zod schema per input (transaction, transfer, split, filter), pure rules, paged and filtered list, create, transfer, split, update (a leg alone, a new date moves the row to its year) and delete (a transfer or split as a whole; rows made by a log answer `LINKED`). The list and form screens follow (R1.5, R1.6).
- 2026-12-04: Settings split into one page per section with its own sidebar menu (Your account: Profile, Alerts, Sign-in and security; Household for Admin: Spreadsheets, Email sender, Data and jobs; "Back to Prime" on top). Sections live in `lib/settings-sections.ts`. Each spreadsheet field links to the sheet in Google Sheets.
- 2026-12-05: F13 on the development copy (owner request): `pnpm migrate-legacy` moved the legacy tabs into the Prime Tables (1,721 transactions and every related tab), checked every account balance against the legacy sheet (all 15 match; the sheet formulas show no errors) and deleted the 9 migrated legacy tabs. New category `Opening Balance Out` (EXPENSE) for negative opening balances. The dev year spreadsheet now covers 2025 onwards, for the opening balances dated 31/12/2025. Mapping in [4 DATABASE](04-DATABASE.md) §7.
- 2026-12-05: Design system page `/design/system` for Developers (every component and variant, charts and KPI tiles, sample data marked), antislop audit 003 and its fixes. Owner UI preferences written in [`DESIGN.md`](../DESIGN.md): at most two chart series (teal and amber); the amount field has a keypad behind a calculator icon with a quiet `= n` helper and no error while typing; empty, error and not-found states are centered; tabs are underlined. New shared components get a specimen on the design system page ([6 AGENTS](06-AGENTS.md) §6). The 12 unmigrated legacy tabs were deleted from the development copy.
- 2026-12-05: Accounts get a card view (owner): each account as a payment card in its bank's or wallet's color, network marks for Visa, Mastercard and others, `logo` column used for the choice. See [`DESIGN.md`](../DESIGN.md) §9.
- 2026-12-05: Transaction table reordered (owner): checkbox, person avatar, category and description (one cell below desktop width), amount, ⋯ menu with Open details, Duplicate and Delete. Rows can be picked and deleted together (`deleteTransactions`), always after a confirm dialog. Also: the amount keypad, centered states, underlined tabs and thin scrollbars, all in [`DESIGN.md`](../DESIGN.md).
- 2026-12-05: Phone and desktop UX split (owner): the server picks the layout by device, not by window width, and sends only that one; tablets get the phone layout. Phones get the tab bar, bottom sheets for forms and filters, and their own Home, Accounts and Transactions screens; computers keep the sidebar and the transaction table. Settings → Profile can pin the layout per device. See [`DESIGN.md`](../DESIGN.md) §5.
- 2026-12-05: Account cards take over the owner's sheet summary: the IDR value of a foreign-currency balance, a progress bar for a savings target (named from the remarks) or a card's limit used, and a subtotal per account type on Accounts. See [`DESIGN.md`](../DESIGN.md) §9.
- 2026-12-05: Korean, Japanese, Simplified Chinese and Traditional Chinese join English and Indonesian (owner). Drafted by the assistant for the owner to review; chosen per user in Settings → Profile. Indonesian now also covers the Developer tools page.
- 2026-12-05: Desktop top bar with a breadcrumb (F10), in-list states on Transactions (F17), Add beside the title on Categories, a Developer test email (F7). Reset and unlock emails fixed: they failed inside server actions before reaching Gmail.
- 2026-12-05: Settings → Categories becomes a table on a computer (search, type filter, sorting, entry counts, row menu); an unused category can now be deleted (owner).
- 2026-12-05: A transfer or split is edited in one form, from its row, a leg or Details (owner). Also: show password on every password field, the design draft's line-icon checkbox with a part-picked state, visible Group by and Row density labels, "Details" in row menus, and less space above the page title on a computer (the top bar already names the page).
- 2026-12-05: The suggested and often-used category chips in the transaction form become small badges (owner).
- 2026-12-05: Transactions on a computer: the title and toolbar stay put and only the table scrolls, its headings fixed (owner).
- 2026-12-05: The transaction lists scroll without end: the next 50 rows load by themselves and only the rows on screen are drawn, on the phone and the computer (owner). New dependency: @tanstack/react-virtual.
- 2026-12-05: Transfers can go from one account to several (or several to one), with fees in the same group; rows entered apart can be linked into one transfer or split from the list, and unlinked (owner).
- 2026-12-05: Transfer totals show Out and In and whether they match while typing; the form shows its errors before saving, and two owner rules join the DESIGN.md check: nothing to guess, errors before the server.
- 2026-12-05: Project progress page for Developers (`/progress`): done, started and to-do steps per release and the Next up lists, read from [8 IMPLEMENTATION](08-IMPLEMENTATION.md) on every visit (owner). The owner's legacy monthly report and account summary are the references for R4.4 and R4.5.
- 2026-12-05: Production data migrated in place in the owner's backed-up 2025 and 2026 spreadsheets (F13): production Supabase set up, logins copied from development, 3,017 transactions with all account balances matched, transfers to or from several accounts linked, only Prime Tables left (owner). Viewing production from the dev server was dropped as too risky.
- 2026-12-06: Unit tests started (Q99, changes Q38): Vitest on the pure rules (money, dates, login, categories, transactions, the transfer form check, spreadsheet settings, card colors, the progress page), run with `pnpm test` before every commit. Production deploy prepared (F16): gsheet-orm pinned to 0.7.0, region Tokyo, steps in [9 SETUP](09-SETUP.md) §7.
- 2026-12-06: The transfer totals moved to the end of the form as a summary before Save (total out, total in, fees, total out with fees, balanced or not), with plainer wording (owner).
- 2026-12-06: A transfer fee starts as Service & Admin Fee, paid from the sender's account, and follows the sender (owner). Members: a new member with an email gets their login details by email, and "Send login details" sends a new temporary password; both ask them to change it after signing in (owner, migration 0010).
- 2026-12-06: Foundation done (v0.1.0, live at primehome-app.vercel.app). Sign in, Request unlock and Forgot password take a username or an email; the reset page names the login, catches a dead link at once and ends on a Password changed screen with Sign in (owner). Versions: x.y.Z for every change that reaches production (owner).
- 2026-12-06: Speed (owner, Q100): page views read a shared server cache of the spreadsheets instead of Google Sheets; a save shows at once, a hand edit in the sheet within a minute. Bulk delete, link and unlink write in one call per year spreadsheet. A settings page no longer errors when a link prefetches it.
- 2026-12-06: Reconcile (R1.8): an account's page has Reconcile. Pick a date range, see Prime's balance before it, money in and out and the balance on the last day, fix the rows in the range, then enter the real balance; one button adds the Adjustment In or Out row for the difference. The midnight job updates exchange rates from Frankfurter and copies every tab to the Supabase backup (R1.2).
- 2026-12-06: The spreadsheet reads like the old one again (Q101): transactions, bills, debts, budgets and keywords show the category, account, bill, debt and analytics account by **name**, picked from a dropdown, so a row can be typed in Sheets; the ids sit at the end of the row as formulas. Names of those five lists are unique, and renaming one in the app updates every row that uses it. The old Account Summary and Dashboard Monthly tabs come back with `pnpm sheets:reports`.
- 2026-12-06: Settings → Spreadsheets has a switch, on by default: the main spreadsheet is the latest year spreadsheet; turn it off to pick another one (owner, Q102). Profile: "Number format" shows an example amount for each choice and says what it changes (owner). Renaming a category, account or analytics account puts the old name back if the spreadsheet rows cannot follow, and an empty list in the main spreadsheet no longer empties the copies in older files.
- 2026-12-06: Speed (owner, [17 PERFORMANCE](17-PERFORMANCE.md)): the Transactions list arrives drawn from the server (main content on a slow phone in 2.2 s instead of 5.6 s); a new or edited plain entry shows in the list at once while it saves; a Google Sheets request gives up after 25 s; the forms load only when opened; Vercel Speed Insights reports the speed on the family's phones.
- 2026-12-06: Accounts open like a dashboard (owner): wealth by day with 1M to All ranges next to "Where the money is" (sorted shares, the total, accounts below zero); each account's page has its balance by day, this and last month, and money in and out by month. The midnight job stores balance and wealth by day in Supabase (`account_day`, `wealth_day`, migration 0013); today comes from the live ledger. Wealth leaves office funds out; debt netting waits for debts (Q65). `pnpm perf` now runs only before a push to `master` (owner). Proposal recorded, not started: Supabase first with the spreadsheets kept in step in the background ([8 IMPLEMENTATION](08-IMPLEMENTATION.md) §1, Coding 5).
- 2026-12-06: One date range picker everywhere (owner): pick days, months, quarters or years, then Apply. Transactions filters by any period instead of one month; Reconcile, an analytics account's dates and the accounts charts (a Custom range next to 1M to All) use the same picker. On a phone it opens from the bottom.
- 2026-12-06: Tests as the Next.js guide recommends (owner): besides the unit tests, component tests with React Testing Library (`*.test.tsx`, in `pnpm test`) and Playwright end-to-end tests in Chrome on a computer and a phone (`pnpm test:e2e`, signed in as the dev login, reading only). First ones: the date range picker and the Reconcile layout ([14 TESTING](14-TESTING-QA.md)).
- 2026-12-06: Desktop content up to 1440 px instead of 1200 px (owner), so data pages such as Reconcile use the wide screen.
- 2026-12-06: Supabase first (owner): Prime reads and writes its own copy of the household data in Supabase, so pages no longer wait for Google. Every save reaches the spreadsheets within seconds; edits made in a spreadsheet come back every night or with Settings → Spreadsheets → Sync now, and when a row changed on both sides the newer change wins. The first sync imports the spreadsheets and makes the switch. Also: Tailwind class names in their canonical form (46).
- 2026-12-07: ReUI where it does more than shadcn (owner): a number field with − and + for a card's statement and due day, notices with their action beside them, a color picker with suggestions for a card, a search box in pickers of ten choices or more, a timeline for the steps on the progress page, and filter chips on Transactions: account, category or person "is" or "is not" one or more picks, and the amount at least, at most or between. ReUI's data grid was compared and not taken.
- 2026-12-07: Home tells Admins when the sync with the spreadsheets needs them (not imported yet, a failed run, stuck saves, hand deletes kept, no run for 36 hours), with the way to Settings → Spreadsheets.
- 2026-12-07: Import from Excel on Transactions (owner): a downloaded `.xlsx` template in the person's language (an Import sheet with dropdowns for person, account, category and To account, a Guide sheet, a Lists sheet), dropped or picked on desktop Transactions → Import. Every row is checked and shown first (its problems, and possible duplicates: same date, account, amount and direction as a saved row); nothing is written while a row has a problem, and duplicates are left out unless ticked. The file is sent again on Import with the SHA-256 the preview returned and refused when the bytes differ; a file imported once is refused again (`app_settings.transaction_imports`). An entry or a transfer between two own accounts in one currency per row, at most 500 rows and 900 KB, checked to be a real xlsx that does not unpack past 20 MB. Bank statements (PDF, SMS) are still not read (§5): they are copied into the template. Phones keep the form only.
- 2026-12-07: Home's charts tuned (owner): the cash flow shows as many months as the card is wide (up to a year), its two bars a month side by side with the values upright, named Income and Expenses (Inflow and Outflow on an account, where transfers count); the month's net has a line of its running total day by day; net worth's line is weekly over six months; budget used has a meter with a mark for how far the month is.
- 2026-12-07: R1 check (R1.11): adding, the calculator, category help, transfers, splits, editing, deleting and Home following each save were tried on the development data; 19 of 20 criteria pass, the two-currency transfer and a week of real use are left for the owner.
- 2026-12-07: Read budget (R1.10): no page reads Google Sheets any more (measured), the sync reads a third of what it did and no longer hits Google's limit, and if Google is still busy an Admin sees "try again in a minute" instead of an error.
- 2026-12-07: `pnpm perf` runs only when the owner asks (owner), no longer before every `master` push; a push to `master` reminds the owner of the last measurement instead ([17 PERFORMANCE](17-PERFORMANCE.md) §1, [6 AGENTS](06-AGENTS.md) §6).
- 2026-12-08: Clean screens (owner): explanations move from caption lines into info tips; one total for money held (Wealth); Home and Profile built from cards on a phone, the accounts as a short list, spending detail in a sheet; the More tab is Profile. Transactions search after Odoo: facets in one bar, a Filters and Group by panel, two-level groups that fold with count and total, Import and Export (coming) in an Actions menu; on a phone each day is a card ([DESIGN](../DESIGN.md) §5, antislop audit 010).
- 2026-12-08: v0.1.7 on `master`. Feature manifests (owner, after Odoo): every feature folder has a `manifest.ts` with what it is, the features it needs (`depends`, checked against its imports) and what it owns ([3 ARCHITECTURE](03-ARCHITECTURE.md) §2). A versioned `CHANGELOG.md` for every version that reached `master`, written before each master push ([6 AGENTS](06-AGENTS.md) §7), and an About page in Settings that shows it with the features ([2 DESIGN](02-DESIGN.md) §3.4). Home's latest entries are the ones entered or changed last (`updated_at`), not the latest by date (owner).
- 2026-12-08: Sen shown (owner, after Livin): IDR amounts keep their sen, drawn small and raised when there are any; balances and reconcile round to sen instead of whole rupiah ([DESIGN](../DESIGN.md) §3 Money).
- 2026-12-08: View modes standardized (owner, after Odoo's view types): one switch for List, Cards, Graph and Calendar on every page that lists records; a record opens in its form sheet ([2 DESIGN](02-DESIGN.md) §1, [DESIGN](../DESIGN.md) §9).
- 2026-12-08: Budget, Recurring and Debts pages built (owner: R1 features had no pages). Categories and Analytics accounts moved from Settings into the sidebar's Finance group ([2 DESIGN](02-DESIGN.md) §3.9, §3.10, §3.16).
- 2026-12-08: Accounts as a table on a computer (owner: the list was hard to read): one row per account under its type with the type's total; name, owner, balance (the IDR value under another currency), limit or target left and entries; the whole row opens the account. It is the first view on a computer; Cards stay on the toggle, and a phone keeps its list.
- 2026-12-08: Prisma ORM (owner): the app reads and writes Supabase through Prisma, and Prisma owns the migrations (`prisma/migrations`, the 17 earlier SQL files as one baseline). supabase-js is gone; the app needs `DATABASE_URL` on Vercel ([4 DATABASE](04-DATABASE.md) §8, [9 SETUP](09-SETUP.md) §3).
- 2026-12-08: Owner's UI review (antislop audit 011, [DESIGN.md](../DESIGN.md) §5): Transactions back to the plain search and filters with one level of Group by and only the List view; the transaction form asks amount, description, category, account, then date and person, the rest under More; a full-screen keypad for amounts on a phone; Home's bill notices have Pay, dated today; reconcile in one row with finance terms; budget bands past 100 %; debts as cards with loan terms; category groups fold; a savings account shows its gain or loss (growth less deposits).
- 2026-12-08: Reconcile and date ranges (owner): the page holds its range, its sums and the typed real balance as client state. A new range moves the list and Prime's numbers at once, without loading the page again, and the URL follows for a reload or a link; the typed balance stays until a reload, and the difference is worked out again from the current sums. The date field holds one draft (the tab and the two ends) and the picker draws it, so picking the last month first, then the first, marks the months between.
- 2026-12-07: Chart colors (owner): five series colors made from the brand hue turned 72° (360° / 5) each time, at one lightness per theme (teal, amber, blue, green, rose), checked for color-blind readers in both themes. Inside a chart the 60/30/10 rule holds: teal carries the main series, amber the one it is compared with, the other three are small accents ([DESIGN](../DESIGN.md) §3 Charts).
- 2026-12-07: Date range days fixed (owner): tapping a day only focused it. The calendar's parts were written as arrows inside its render, so every render rebuilt the whole grid; pressing a day re-renders it, the pressed button was gone before the release, and no click came. The parts are now made once (`components/ui/calendar.tsx`). Each tap also goes to the selector as the day tapped: start, then end (swapped when earlier), then a new range, where the calendar's own range rules had answered a tap before the start with the wrong day. A month shows only its own days.
- 2026-12-07: Home in the draft's 12-column card grid (owner): stat tiles for net worth (with a six-month line), card debt, bills this week and budget used; six months of cash flow beside the month's net; spending by category against the budgets; Needs attention as notices, red for an overdue bill or a budget gone over, plain for a bill or card payment due within a week, once per bill however many periods it missed. Budgets and bills are read for Home ahead of their own pages. The design system page shows the same cards with sample numbers and no links.
- 2026-12-07: REST API (owner): scripts and other apps read and change every feature at `/api/v1`: transactions, transfers, splits, accounts, categories, analytics accounts, budgets, bills, debts and exchange rates. Each can be created, changed or deleted one at a time or up to 200 at once, and lists take filters. Every user makes their own keys in Settings → API keys. A key signs in as them, with their role or a lower one, read only or read and write, and expires after the time they pick (from 5 minutes) or never. Keys are stored as a fingerprint only and are shown once. Requests are limited to 120 a minute per key, and writes are kept in a log for 90 days. The OpenAPI description is at `/api/v1/openapi.json`; the agent skill is `skills/prime-api` ([18 REST API](18-REST-API.md)).
- 2026-12-07: Categories (owner): a category is never deleted, only archived (made inactive); Delete is gone from Settings → Categories and the API. The target category set is written down in [19 CATEGORIES](19-CATEGORIES.md). It has 32 expense and 8 income categories, ready for a child (Baby & Kids, Education, Household Staff for a maid or nanny) and for the R3 fuel and maintenance logs. Each category gets a note saying what it is for, and a keyword dictionary for the entry form and the future chatbot. It also has the rules to move every existing row, measured on production (read only). The move itself runs later, on the owner's go.
- 2026-12-07: Category groups (owner: "in my report I can see a big parent category spending and its detail child"). Categories may sit under a parent of their type, one level deep (replaces Q C11 "flat"), and each has a note (`remarks`), in migration 0017. Home's spending card shows each group with its categories. The target set and its keywords live in `features/categories/category.plan.ts`. `pnpm categories:restructure` brings a database to it and moves rows by their description: a dry run first, safe to run again, and every type's rows and totals checked. It was applied on development; production follows the next `master` push. Fuel replaces Transportation/Travel as the fixed category. [19 CATEGORIES](19-CATEGORIES.md).
- 2026-12-08: v0.1.6 on `master`. The category restructure ran on production: 640 rows moved, totals unchanged. The owner answered the unclear rows. A pull during the midnight job had reverted 437 renamed rows; they were repaired the same night. The sync now holds a tab's pull while a rename that touches it is queued ([19 CATEGORIES](19-CATEGORIES.md) §6).
- 2026-12-09: Added [20 ANIMATED GUIDE](20-ANIMATED-GUIDE.md) (owner request): thirteen small animations, kept as a reference. Nothing decided or built. Version 0.1.9.
- 2026-12-09: Hotfix (owner): after the Prisma switch, new transactions saved on a cold server went to the spreadsheet and did not show in the app. `dataMaster()` no longer guesses 'sheets' when its read fails: it retries once, then fails the save. Sync now brings in the entries already in the spreadsheet.
- 2026-12-09: After the hotfix (owner: a queue that writes both sides, the page updated at once, and failures Admins and Developers can see). Kept: the Supabase write inside the save (the queue lives in Supabase, so it cannot hold a save Supabase refused), the queued copy to the spreadsheets with its retries and the Home notice when it is stuck, plain entries shown before the server answers. Added: the pool retries a failed connect twice, and Home shows Admins and Developers the errors of the last 24 hours, with a link to the log for Developers ([3 ARCHITECTURE](03-ARCHITECTURE.md) §5).
- 2026-12-09: Write journal (owner: "write supabase queue table too", then journal + replay over a fully queued write). Every write of a `data_<tab>` table goes to `write_queue` first and is applied with its removal and its spreadsheet copy in one transaction; a write whose apply fails for a passing reason waits and is replayed after the next save, by Sync now and at midnight, up to five tries. Home shows Admins saves still waiting before the other notices. Prisma migration 0002 ([3 ARCHITECTURE](03-ARCHITECTURE.md) §5, [4 DATABASE](04-DATABASE.md) §4, [9 SETUP](09-SETUP.md) §3).
- 2026-12-09: Hotfix 0.1.10: on a database without migration 0002 (production), the replay's raw `write_claim` call fails with Prisma P2010 / Postgres 42883, which the missing-table check (P2021 only) did not catch, so every save, Sync now and midnight logged a `writes.replay` error and Home warned Admins. `isMissingJournal` (`lib/write-queue.rules.ts`) now also knows P2010 with 42883 or 42P01.
- 2026-12-09: Owner requests in 0.1.10. (1) Learned keywords: the midnight job works out again, from all entries, which words of a description go to which category (3 entries or more, 80 % in one category) and keeps them in `app_settings.category_learned`; the entry form suggests from them when no keyword matches ([19 CATEGORIES](19-CATEGORIES.md) §4). (2) "Most used" accounts under the Account field. (3) The calculator groups digits as they are typed and keeps the total when the keypad closes, Enter no longer needed. (4) Home's Add and Pay open the entry form on Home itself. (5) Auto pay on a recurring bill (`auto_pay`, Prisma migration 0003, a new column in the `recurring` Table): the midnight job records the payment of each period due in the last 7 days, dated its due day, as Shared; on by default for a new bill on a credit card ([4 DATABASE](04-DATABASE.md)). Applied on development (database and spreadsheet); production needs migrations 0002 and 0003 and `pnpm sheets:setup --yes` before the `master` push.
