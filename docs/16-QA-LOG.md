# 16. Q&A LOG: every planning question and its answer

**Status:** Complete. All questions are answered. New questions get the next `Q` number; design direction questions use `DS`.
**Last updated:** 2026-12-04
**Related:** [1 PRD](01-PRD.md) · [4 DATABASE](04-DATABASE.md)

This is where the references in the other docs point. `(Q30)`, `(Q P5 c)` or `(Q A1 to A3)` means "see that entry below".

## How to read it
- **IDs.** `A1` to `P12` are the first round, grouped by topic. `Q1` onwards are the later rounds, numbered in order. `DS1` to `DS34` are the design direction round. A letter after an ID is the option picked, for example `P5 c`.
- **Status.**
  - ❓ Open, waiting for the owner.
  - ✅ The answer is current.
  - ↪ The answer was replaced later. The entry names the question that replaced it.
- Answers are short English summaries of what the owner wrote, which was sometimes in Indonesian. The decision itself lives in the doc listed in each section.

---

## Round 1 (A to P), answered 2026-11-24

### A. Architecture → [3 ARCHITECTURE](03-ARCHITECTURE.md)
| ID | Question | Answer | Status |
|---|---|---|---|
| A1 | Folder name for features | (a) `features/` | ✅ |
| A2 | Inside a feature: layer folders or flat files | (b) Flat files with a layer suffix (`transaction.model.ts`) | ✅ |
| A3 | What counts as one feature | One business entity (`transactions/`, `accounts/`, `recurring/`, `debts/`) | ✅ |
| A4 | How thin is `page.tsx` | One import and one render. Logic, view, metadata and loading live in the feature | ✅ |
| A5 | Where business rules live | Pure functions in `*.rules.ts` | ✅ |
| A6 | Calls between features | Only through the target feature's `index.ts` | ✅ |
| A7 | Client data fetching | TanStack Query and TanStack Table | ✅ |
| A8 | Shared UI | `components/`, grouped in entity folders such as `components/sidebar/` | ✅ |
| A9 | Validation | One shared zod schema per entity | ✅ |
| A10 | Tests | Test-based development | ↪ Q22, then Q38 (tests deferred) |

### B. Data → [4 DATABASE](04-DATABASE.md)
| ID | Question | Answer | Status |
|---|---|---|---|
| B1 | Where each entity is stored | Sheets main, Supabase backup | ↪ Q5, Q33, Q34 (auth and reminders in Supabase) |
| B2 | Reminders computed or stored | (b) Stored as rows by the daily job | ✅ |
| B3 | Transaction volume | About 1,900 rows a year. One tab per entity, no yearly split | ✅ |
| B4 | Reuse the old ledger or a new schema | (b) New clean schema | ✅ (confirmed by Q1) |
| B5 | Row ids | Reuse `TransId` and `ID` | ↪ Q37, Q45, Q58, Q70 (`app_id` UUID v7) |
| B6 | Track who changed what | Not needed | ✅ |
| B7 | What the backup copies | All data | ✅ |

### C. Money → [1 PRD](01-PRD.md) "Money"
| ID | Question | Answer | Status |
|---|---|---|---|
| C1 | What the home screen shows first | (d) Summary cards on top, quick access below | ✅ |
| C2 | Meaning of "stable cash flow" | Budget tracking, month-end projection and bill coverage | ✅ |
| C3 | Budget style | (a) Fixed amount per category per month, no rollover | ✅ |
| C4 | Budget month | Calendar month with a buffer for income on the 25th and 5th | ↪ Q12 (plain calendar month) |
| C5 | Account types | Cash, Debit, E-Wallet, Credit Card, Savings. Cards have limit, statement day and due day. Installments link to Debt | ✅ (Debit became `BANK`, Q3) |
| C6 | Opening balance and reconcile | Old yearly `Opening Balance Plus/Minus` rows must not double count. Reconcile checks one account in a date range with add and edit in place | ✅ (refined by Q4, Q32) |
| C7 | Transfers and split payments | `GroupID` for transfers (two real amounts across currencies) and splits | ✅ |
| C8 | Currency value over time | History at the transaction's rate, current value at today's rate | ↪ Q2, Q30 (current rate everywhere) |
| C9 | What `Debt ID` is | Link to the `Debt` table for payments and remaining balance | ✅ |
| C10 | What `Analytics Account` is | A cross-category tag (project or event) to track total spent | ✅ |
| C11 | Categories | ~~Flat~~ Groups one level deep (owner, 2026-12-07, [19](19-CATEGORIES.md)). "Most used" suggestions, keyword dictionary first, AI as fallback | ✅ |
| C12 | Person | `Suami`, `Istri`, `Bersama`, `Kids`, used in reports | ✅ (fixed enum, Q76) |
| C13 | Fast entry | Calculator on the amount is required. Chatbot later, dictionary first | ✅ |

### D. Recurring bills → [1 PRD](01-PRD.md) "Recurring and debts"
| ID | Question | Answer | Status |
|---|---|---|---|
| D1 | Fixed and variable amounts | Both. Status comes from transactions with the recurring id. Unpaid bills stay visible next month | ✅ (refined by Q11, Q43, Q54) |
| D2 | Repeat rules, missing day | A missing day such as the 31st uses the last day of the month | ✅ |
| D3 | Installments | `End_Date` only, no "X of Y" progress | ✅ |
| D4 | When the transaction is created | Manual "Pay Tagihan" that fills the form | ✅ |
| D5 | Overdue reminder timeline | A separate column for the reminder schedule | ✅ |
| D6 | A person responsible per bill | No, bills are shared | ✅ |

### E. Assets and maintenance → [1 PRD](01-PRD.md) "Assets, maintenance and fuel"
| ID | Question | Answer | Status |
|---|---|---|---|
| E1 | How detailed an asset is | Standard: current value, sale price, location, serial, warranty, owner. No depreciation | ✅ |
| E2 | Vehicle date templates | Keep service logs, notes and asset dates | ✅ (presets added by Q25) |
| E3 | Maintenance trigger and usage | KM required at service. Date or KM, whichever comes first | ✅ (refined by Q16, Q40) |
| E4 | Next due counted from | The real completion date | ✅ |
| E5 | Service cost creates an expense | Yes by default | ✅ |
| E6 | Maintenance rules | Rules bound per asset | ↪ Q15 (separate rule tab) |
| E7 | Documents and photos | Not stored. Receipt images only temporary for the chatbot | ✅ |
| E8 | Asset lifecycle | Active, sold, disposed, linked to the purchase transaction | ✅ |

### F. Important dates → [1 PRD](01-PRD.md) "Important dates"
| ID | Question | Answer | Status |
|---|---|---|---|
| F1 | Date types | Birthdays, document renewals, other dates | ✅ |
| F2 | Lead times | "H-N days" and "every N days, X times" | ✅ (format in Q17) |
| F3 | Recipients | `user_ids` per item, channels in user settings | ✅ |
| F4 | Event budget | Through `Analytics Account` | ✅ |
| F5 | Calendar system | Gregorian only | ✅ |
| F6 | Calendar sync and view | Google Calendar sync later, plus a calendar view of daily in, out and net | ✅ |

### G. Reminders → [1 PRD](01-PRD.md) "Reminders, email and scheduling"
| ID | Question | Answer | Status |
|---|---|---|---|
| G1 | Delivery style | (b) One daily digest | ✅ (plus instant notice, Q71) |
| G2 | Scheduler | (a) Vercel Cron, once a day | ✅ (two schedules, Q35) |
| G3 | Settings granularity | Keep it simple | ✅ |
| G4 | Quiet hours, snooze, quick actions | None | ✅ |
| G5 | Email | Minimal | ✅ (types in Q36) |
| G6 | In-app reminder center | Inbox plus time groups, with "see all" | ✅ |
| G7 | iOS install guide | Show "Add to Home Screen" at first login | ✅ |

### H. Reports → [1 PRD](01-PRD.md) "UX and reports"
| ID | Question | Answer | Status |
|---|---|---|---|
| H1 | Reports in v1 | Cash flow, category vs budget, accounts and analytics accounts, month and person comparison, filtered table | ✅ |
| H2 | "Analytics" and "Performance" menus | One Analytics / Reports section, no Performance | ✅ |
| H3 | Export | PDF | ✅ (server-side, Q24) |

### I. UX → [2 DESIGN](02-DESIGN.md)
| ID | Question | Answer | Status |
|---|---|---|---|
| I1 | Phone navigation | (a) Bottom tab bar on phone, sidebar on desktop | ✅ |
| I2 | Global quick-add button | No | ✅ |
| I3 | Dashboard blocks | Follow standard finance-app practice | ✅ |
| I4 | "Tasks" menu | (c) Maintenance to-do list | ✅ (both menus kept, Q26) |
| I5 | Look and density | Same theme, density toggle on tables | ✅ |
| I6 | Language scope | UI translation. Number, currency and region formats in Settings | ✅ |
| I7 | Offline | Online only | ✅ |
| I8 | First-run wizard | No | ✅ |

### J. Security and members → [11 AUTH & SECURITY](11-AUTH-SECURITY.md)
| ID | Question | Answer | Status |
|---|---|---|---|
| J1 | Roles | A separate Admin role | ✅ (Q41) |
| J2 | Who adds members | Only Admin | ✅ |
| J3 | Forgotten password | Members reset it themselves | ✅ (by email, Q6) |
| J4 | Session and app lock | 30 days, passkey or fingerprint lock | ✅ (lock after R2, Q8) |
| J5 | Failed logins | Lock, with a "request unlock" page that notifies Admin | ✅ |
| J6 | Private entries | No, everything is shared | ✅ |

### K. Scope → [8 IMPLEMENTATION](08-IMPLEMENTATION.md)
| ID | Question | Answer | Status |
|---|---|---|---|
| K1 | Success measures | Expense logging, expense reporting, bills paid on time | ✅ |
| K2 | Release slices | R1 to R4, expense logging first | ✅ (confirmed by Q27) |
| K3 | First feature to use | Finance transactions | ✅ |

### L. Existing spreadsheet → [3 ARCHITECTURE](03-ARCHITECTURE.md) "Legacy spreadsheet"
| ID | Question | Answer | Status |
|---|---|---|---|
| L1 | Header rows of every tab | Transaction, Account, Recurring, Debt, Analytics Account, ExchangeRate, Category (listed in 3 ARCHITECTURE) | ✅ (migration source) |
| L2 | Formula columns | (b) The app leaves them empty | ↪ Q1, Q44 (formulas stay as visual aids) |
| L3 | Hand editing | (b) Sometimes | ✅ |
| L4 | Account balance | Sum of transactions, without the opening-balance bridge rows | ✅ |
| L5 | Old sheet reports | Rebuilt on the new schema later | ✅ |
| L6 | Test data | A partial copy of transactions as dummy data | ✅ |
| L7 | Transaction form details | Lists with suggestions (Person too). Type follows the category | ✅ |

### M. Money gaps → [1 PRD](01-PRD.md) "Money"
| ID | Question | Answer | Status |
|---|---|---|---|
| M1 | Base currency and format | IDR, shown as `Rp 1.250.000` | ✅ |
| M2 | Currencies and rates | IDR and USD. Daily API update. On error keep the last rate. Weekends use the last rate. Override allowed | ✅ (provider in Q67) |
| M3 | Income | A normal transaction with an income category | ✅ |
| M4 | Reserve funds | (c) Savings goals and an emergency fund target | ✅ (as account targets, Q13) |
| M5 | Yearly costs | (a) Counted in the month paid | ✅ |
| M6 | Loans | Installment rows in transactions, details in Debt | ✅ |
| M7 | Duplicate warning | No | ✅ |
| M8 | Delete | (a) Hard delete | ✅ |
| M9 | Closing a month | (a) Past months stay editable | ✅ |
| M10 | Time of day | Date only | ✅ |
| M11 | List filters | Date range, category, account, text, amount range | ✅ |
| M12 | Planned entries | Yes, in the forecast and the calendar | ✅ |

### N. Assets and dates gaps → [1 PRD](01-PRD.md) "Assets, maintenance and fuel"
| ID | Question | Answer | Status |
|---|---|---|---|
| N1 | Usage units | KM and months | ✅ |
| N2 | Fuel log | Late in development, with fuel prices | ↪ Q40 (full fuel log in R3) |
| N3 | Service providers | Included | ✅ |
| N4 | Parts and consumables | Plain notes | ✅ |
| N5 | Asset dates that remind | Service date | ✅ |
| N6 | Document expiry | An important date | ✅ |
| N7 | Property extras | Later | ✅ |
| N8 | Non-banking days | (a) Ignored | ✅ |

### O. People and devices → [11 AUTH & SECURITY](11-AUTH-SECURITY.md), [13 INTEGRATIONS](13-INTEGRATIONS.md)
| ID | Question | Answer | Status |
|---|---|---|---|
| O1 | Who the members are | Me, wife, kid. No simplified screens | ✅ |
| O2 | Devices | 3 to 4 Android phones. Standard PWA so iPhone works later | ✅ |
| O3 | Lock-screen text | (a) Short and generic | ✅ (Q75) |
| O4 | Digest time | Lunch time | ✅ (12:00 WIB, Q35) |
| O5 | Reminder status | Shared: done for one is done for all | ✅ |

### P. Technical → [3 ARCHITECTURE](03-ARCHITECTURE.md), [9 SETUP](09-SETUP.md)
| ID | Question | Answer | Status |
|---|---|---|---|
| P1 | Where users live | (b) A Sheets tab | ↪ Q5, Q33 (Supabase) |
| P2 | Backup of Supabase-only data | Export at midnight | ↪ Q51 (manual download button) |
| P3 | Free Supabase pause | A notification plus a manual backup | ✅ |
| P4 | Lost phone and token life | (a) 30-day session | ✅ |
| P5 | Cache freshness | (c) Fresh after a write, short cache for reads | ✅ |
| P6 | Environments and domain | As needed, default Vercel Hobby domain | ✅ |
| P7 | i18n URL style | A prefix such as `/id/...` | ✅ (default without prefix, Q20) |
| P8 | Job monitoring | Consider Sentry free tier, plus "last run" in Settings | ✅ |
| P9 | PWA extras | Standard PWA | ✅ |
| P10 | Full CSV export | No | ✅ |
| P11 | Start date and history | Use history from the sheet running since 2025 | ✅ (migrated, Q1) |
| P12 | Deliverables before code | Screen sketches, data dictionary and acceptance criteria | ✅ |

---

## Round 2 (Q1 to Q27), answered 2026-11-25

| ID | Question | Answer | Status |
|---|---|---|---|
| Q1 | Which schema | Full schema overhaul. Migrate 2025 and 2026 by script | ✅ |
| Q2 | IDR value of a USD row | Current rate, for wealth over time. Cross-currency transfers keep each account's currency, with a manual override | ✅ |
| Q3 | Sign and type values | `amount` always positive. `type`, `account.type` (`CASH`, `BANK`, `EWALLET`, `CREDIT_CARD`, `SAVINGS`), logo as icon key or emoji | ✅ (six types, Q46) |
| Q4 | Opening balances across yearly sheets | Drop the bridge rows, keep only the true initial baseline | ✅ |
| Q5 | Users in a sheet | (b) Family can open the sheet, so credentials move out of it | ✅ |
| Q6 | Password reset | (a) By email. Admin follows the same rules | ✅ |
| Q7 | Email channel | (a) Gmail SMTP with an App Password | ✅ |
| Q8 | Passkey and fingerprint | (b) After R2. Foundation uses a 30-day credential session | ✅ |
| Q9 | Scheduler | Vercel Cron at midnight | ✅ (two schedules, Q35) |
| Q10 | Chatbot and receipts | In the web app, providers Gemini, GPT, Grok, Perplexity, switched off on quota errors. After R4 | ✅ |
| Q11 | Recurring status | `PAID` and `UNPAID` computed in app code. Types and due day defined | ✅ (structure in Q43) |
| Q12 | Income "buffer" | Dropped. Plain calendar month | ✅ |
| Q13 | Savings goals | Account with a target column, no Goal table | ✅ |
| Q14 | Credit card cycle | Statement and due day set only the bill and forecast schedule | ✅ |
| Q15 | Maintenance rules | A separate tab | ✅ |
| Q16 | KM without a fuel log | Odometer required on service and fuel entries | ✅ |
| Q17 | Reminder format | `7,3,1` for days before, plus an interval pattern | ✅ |
| Q18 | People and roles | Role on the user table. Admin left out of the Person list | ✅ |
| Q19 | Bottom tabs | Most-used actions in the tab bar (proposal in 2 DESIGN) | ✅ |
| Q20 | i18n prefix | Default language without prefix, others with `/id/...` | ✅ |
| Q21 | TanStack Query | Server prefetch and client hydrate | ✅ |
| Q22 | Test style | Test-driven on all code | ↪ Q38 (deferred) |
| Q23 | Backup format | Structured Supabase tables mirroring the schema | ✅ |
| Q24 | PDF | Generated on the server from a template | ✅ |
| Q25 | Vehicle presets and prediction | Yes to both | ✅ |
| Q26 | Maintenance and Tasks menus | Keep both: Tasks for due items, Maintenance for all records | ✅ |
| Q27 | Scope vs time | Keep the order Foundation, R1, R2, R3, R4, Later | ✅ |

## Round 3 (Q28 to Q43), answered 2026-11-27

| ID | Question | Answer | Status |
|---|---|---|---|
| Q28 | Where the new schema lives | (a) A new spreadsheet file for Prime, made by the owner | ✅ |
| Q29 | Cutover | Handled by the owner outside the app | ✅ |
| Q30 | Rate for spending reports | (a) Current rate too | ✅ |
| Q31 | Transfer direction | Categories `Transfer Out` and `Transfer In` with matching types | ✅ |
| Q32 | Opening balance | (b) A transaction row in an opening-balance category. Adjustments are normal rows | ✅ |
| Q33 | Auth store | Supabase for users, tokens, lock counters, push subscriptions | ✅ |
| Q34 | Reminder rows | (a) In Supabase, with per-user read state | ✅ |
| Q35 | Cron timing | (a) Midnight job (17:00 UTC) and lunch job (05:00 UTC) | ✅ |
| Q36 | Email types and settings | All types. Per-user `email` and `receive_email`. Sender in Admin settings | ✅ (password in env, Q52) |
| Q37 | Formula-free sheet and id style | Formulas stay. Readable short ids | ✅ (formulas as aids Q44, ids Q58, Q70) |
| Q38 | Test-driven everywhere | Defer tests until the core app runs | ↪ Q99 (unit tests started 2026-12-06) |
| Q39 | Chatbot providers | Keys later, provider list in settings, quota errors switch off, vision models for receipts | ✅ |
| Q40 | Fuel log timing | Full Drivvo-style fuel log in R3 (fields listed in 1 PRD) | ✅ |
| Q41 | Admin login | A separate technical login. Owner uses `Suami` | ✅ |
| Q42 | Person mapping | Each login has a default Person. `Bersama` chosen by hand | ✅ |
| Q43 | Recurring details | A missed earlier period is skipped. Columns `recurring_type`, `recurring_interval`, `recurring_schedule` | ✅ |

## Round 4 (Q44 to Q57), answered 2026-11-28

| ID | Question | Answer | Status |
|---|---|---|---|
| Q44 | Who computes derived values | (b) The app. Sheet formulas are visual aids and are never written | ✅ |
| Q45 | Short id rule | (c) A sheet formula of date plus row number | ✅ (display only, Q58, Q70) |
| Q46 | Transaction types | Six: `EXPENSE`, `INCOME`, `TRANSFER_IN`, `TRANSFER_OUT`, `OFFICE_INCOME`, `OFFICE_EXPENSE` | ✅ |
| Q47 | Currency and date values | ISO codes in data, `Rp` on screen. Dates in text in words in the reader's language (`25 Des 2026`), date fields `dd/MM/yyyy` (owner 2026-12-18; was `dd/MM/yyyy` everywhere) | ✅ |
| Q48 | Adjustments in reports | Included. Opening balance and transfers excluded | ✅ |
| Q49 | Budget storage | Rows with `start_date` and `end_date` | ✅ |
| Q50 | Debt types | Hutang and Piutang, settled by `Loan Expense` and `Loan Income` | ✅ |
| Q51 | Export of Supabase-only data | (d) Manual download button in Settings | ✅ |
| Q52 | Gmail App Password | In a server environment variable. Address and toggles in Admin settings | ✅ |
| Q53 | Migration script | One-time script in `scripts/`, run by the owner | ✅ |
| Q54 | Recurring period matching | A payment counts for the period that contains its date. Earlier unpaid periods are skipped | ✅ |
| Q55 | Fuel log details | Creates an expense in `Transportation/Travel`, has an account field. Gas station from OpenStreetMap | ✅ |
| Q56 | Mandatory KM | Only for vehicle service logs | ✅ |
| Q57 | Vehicle presets | Important-date rows linked to the asset. Plate every 5 years | ✅ |

## Round 5 (Q58 to Q63), answered 2026-11-30

| ID | Question | Answer | Status |
|---|---|---|---|
| Q58 | Short id stability | Add a permanent `app_id`. Hand-added rows get one when read. Sync compares by id | ✅ (UUID v7, Q70) |
| Q59 | Office funds | Example: event treasurer money. In balances, not in wealth or normal reports, own filter | ✅ |
| Q60 | Wealth and its history | (a) Current rate, no rate history. Leave out non-wealth categories | ✅ (baseline and debts, Q65) |
| Q61 | Loans | Receiving is income, paying or lending is expense. Stays in reports. English identifiers | ✅ |
| Q62 | Budget rows | Whole months, empty end is open-ended, latest start wins on overlap | ✅ |
| Q63 | Linked entries | Editing or deleting a fuel or maintenance log updates its expense. The expense opens the log form | ✅ |

The owner also asked in this round for the Seruma and Drivvo benchmarks and for the numbered docs. See [2 DESIGN](02-DESIGN.md).

## Round 6 (Q64 to Q71), answered 2026-12-02

| ID | Question | Answer | Status |
|---|---|---|---|
| Q64 | How rows link | (b) UUID v7 `app_id` everywhere, with helper name formulas | ✅ |
| Q65 | Wealth definition | Include the initial baseline, skip bridge rows. Count open debts. Add an `in_wealth` flag | ✅ |
| Q66 | Debt mechanics | `BORROWED`: income = received, expense = repayment. `LENT`: expense = lent, income = repayment received | ✅ |
| Q67 | Exchange rate API | frankfurter.dev | ✅ |
| Q68 | Docs location and names | `docs/01-PRD.md` and onwards. Rules in `docs/06-AGENTS.md` | ✅ |
| Q69 | MCP document | Development MCP servers, a `.mcp.json` template, read-only guardrails | ✅ |
| Q70 | `app_id` details | UUID v7, `updated_at` everywhere, `readable_id` only on transaction, `transaction_app_id` on rows that point to one transaction | ✅ |
| Q71 | Instant notice to others | Yes, Web Push on transaction save with a per-user toggle, not through cron | ✅ |

## Round 7 (Q72 to Q76), answered 2026-12-04

| ID | Question | Answer | Status |
|---|---|---|---|
| Q72 | Direction of debt and recurring links | The link sits on each transaction. `debt` may store `initial_transaction_app_id`. Fuel log, maintenance log and asset hold `transaction_app_id` | ✅ |
| Q73 | `maintenance_log` or `service_log` | `maintenance_log`, because it covers appliances too | ✅ |
| Q74 | Link column names | `<target>_app_id`, with a helper `<target>_name` or `<target>_readable_id` | ✅ |
| Q75 | Instant notice text and release | Generic "A new transaction was added". Ships in R2 | ✅ |
| Q76 | Person as enum or tab | A fixed enum in the app | ✅ |
| Q77 | i18n setup and root layout | Root layout moves to `app/[locale]/layout.tsx` and the locale is read with `next/root-params`. Built-in dictionaries from the Next.js guide, no i18n library. Nav labels go through `messages/en.json` now. gsheet-orm (branch `claude`) is installed with the first model. Applied as proposals at "start", confirmed by the owner on 2026-12-04 | ✅ |

## Round 8 (Q78 to Q82), answered 2026-12-04

| ID | Question | Answer | Status |
|---|---|---|---|
| Q78 | `session_version` to end sessions on a lost phone (B2) | Yes. Integer column on the Supabase user, default 1, copied into the session token. Raising it ends every older session: password reset, Admin lock, Admin "end sessions" | ✅ |
| Q79 | Unlock request push in Foundation (B4) | Foundation sends the unlock request to Admin by email only. Web Push for it is added in R2 | ✅ |
| Q80 | Nightly mirror on the checklist (B5) | Yes. Generic mirror step in R1 (step R1.2), each tab added as its feature ships | ✅ |
| Q81 | Shared household to-do list | Yes, in R2. `todo` tab in Sheets (mirrored nightly) with `title`, `notes`, `assignee` (person enum), `due_date`, `status` (`OPEN`, `DONE`), `completed_at`. Filterable list (All, Mine, Open, Done), quick-add, one-tap complete, optional instant push to the assignee when a to-do is assigned or completed | ✅ |
| Q82 | To-do details | Route `/todo`, feature `todos`, label "To-do" so it is not confused with the maintenance Tasks screen. "Mine" = assignee is my person or `Bersama`. Push goes to the logins of the assignee (`Bersama` = every member), never to the member who made the change, only with the per-user `todo_push` toggle on; generic lock-screen text as in Q75. Hard delete after a confirmation. To-dos do not go into the daily digest in v1 | 🟡 |

## Round 9 (Q83 to Q88), answered 2026-12-04
The blockers B3 and B6 to B10 from 17 V1 PLAN (now [8 IMPLEMENTATION](08-IMPLEMENTATION.md) §2).

| ID | Question | Answer | Status |
|---|---|---|---|
| Q83 | Login rate limiting beyond the lockout counter (B3) | (a) No. The 5-failure lockout per account is enough for now. No IP-wide limit | ✅ |
| Q84 | Who writes `messages/id.json`, and must it be complete for Foundation (B6) | The coding assistant drafts it and the owner reviews. For Foundation it only has to exist: the locale switch works and missing keys fall back to English. Full Indonesian text once the screens settle after R1 | ✅ |
| Q85 | Owner column on accounts (B7) | (b) Yes. Optional `person` column on `account` (`Suami`, `Istri`, `Bersama`, `Kids`), used for filtering and the person filter in reports (R4.4) | ✅ |
| Q86 | Reminder schedule text format (B8) | Both formats in `remind_schedule`: `7,3,1` (days before the due date) and `every:2x3` (every 2 days, 3 times). Picked in a form, not typed | ✅ |
| Q87 | `important_date` needed by vehicle presets in R3 (B9) | Model and rules in R3.7 (vehicle tax, STNK and insurance presets), screen in R4.1 | ✅ |
| Q88 | Server PDF library (B10) | (b) A lightweight JavaScript PDF library such as `@react-pdf/renderer`, no headless browser, to stay inside Vercel Hobby size and time limits. Check React 19 and Next.js 16 support before R4.6 | ✅ |
| Q89 | One spreadsheet per year | ↪ Q98 for where it is stored. Optional `GSHEET_SPREADSHEET_SHARDS` (JSON list of `{spreadsheetId, years, label}`) next to `SHEET_ID`. Tabs split by year use `defineShardedModel(name, schema, dateField)`; the rest stay in `SHEET_ID`, else the open-ended shard. Which tabs are split is decided with each feature. Development uses the same pattern with spreadsheet copies only | ✅ |
| Q90 | Formula columns in rows the app adds | Each module's formulas are defined in Table format in `lib/sheet-formulas.ts` (for example `type = XLOOKUP({category_app_id};category[app_id];category[type];"")`) and given to the models as gsheet-orm `formula` fields, which write them into every app row. Row 2 of each Table keeps the same formulas for rows typed in Sheets | ✅ |

---

## Round 10 (DS1 to DS34): design direction, answered 2026-12-04 → [`DESIGN.md`](../DESIGN.md)
Antislop rule R-37 asks for a design direction file: identity, personality, palette, typography, mood and the three dials. [2 DESIGN](02-DESIGN.md) §0 already sets the dials and the app rules; these questions fill the rest. ★ marks the option that was recommended.

### Identity
| ID | Question | Options (★ recommended) | Answer | Status |
|---|---|---|---|---|
| DS1 | Where the design direction lives | (a★) Root `DESIGN.md` holds the direction (identity, mood, palette, type, dials); [2 DESIGN](02-DESIGN.md) §0 keeps the app rules (tokens per use, cursor, radius, criteria) and links to it. (b) Everything stays in 02 §0, `DESIGN.md` stays a pointer. (c) Everything moves to `DESIGN.md`, 02 §0 is removed | (c) Everything moves to the root `DESIGN.md`; 02 §0 becomes a pointer | ✅ |
| DS2 | One sentence: what Prime is to the family | (a★) "The household's quiet ledger: what we spent, what is due, what comes next." (b) "A calm co-pilot for the family's money and home." (c) Your own sentence | (b) "A calm co-pilot for the family's money and home." | ✅ |
| DS3 | Personality in three words | (a★) calm, trustworthy, plain. (b) warm, friendly, homely. (c) sharp, efficient, precise. (d) Your own three | (a) Calm, trustworthy, plain | ✅ |
| DS4 | What it must never feel like | (a★) a corporate bank, a game, a flashy startup. (b) childish, cluttered, salesy. (c) Your own | (b) Childish, cluttered, salesy | ✅ |
| DS5 | Look-and-feel references (the Seruma and Drivvo benchmarks cover interaction only) | (a★) Linear and GOV.UK: calm utility. (b) Monzo and Jenius: friendly consumer banking. (c) Notion and Things: simple and personal. (d) Your own apps | (b) Monzo and Jenius | ✅ |
| DS6 | Mood of the surfaces | (a★) Clean paper, soft teal mist, plenty of air. (b) Warm home: cream and stone tones. (c) Dark first, for evening use | (a) Clean paper, soft teal mist, plenty of space, with the 60/30/10 color proportion | ✅ |

### Dials
| ID | Question | Options (★ recommended) | Answer | Status |
|---|---|---|---|---|
| DS7 | Dials | (a★) Keep ENERGY 1 / RHYTHM 1 / MOTION 1 everywhere. (b) Same, but the Dashboard gets ENERGY 2. (c) Other values | (a) Keep ENERGY 1 / RHYTHM 1 / MOTION 1 | ✅ |
| DS8 | One bold element on the Dashboard | (a★) Yes: this month's net as one large number, everything else quiet. (b) No, the Dashboard follows the same rules as every list | (a) This month's net as one large number | ✅ |

### Palette
| ID | Question | Options (★ recommended) | Answer | Status |
|---|---|---|---|---|
| DS9 | Brand hue | (a★) Keep the teal "mist" primary (`oklch(0.52 0.105 223)`). (b) Take it from the Prime logo colors (the assistant samples `assets/brand/`). (c) Another hue | (c) The Teal Ocean palette: `#062c30` `#0b6b6e` `#0fa3a8` `#2ed4c7` `#82ece4` `#d9faf6` | ✅ |
| DS10 | Neutral base (backgrounds, borders, muted text) | (a★) Cool gray with a slight teal tint. (b) Pure neutral gray. (c) Warm gray (stone) | (a) Cool gray with a slight teal tint | ✅ |
| DS11 | Income and expense colors | (a★) Income green, expense rose red, transfers neutral. (b) Income in the brand teal, expense in normal text with a minus sign, no red. (c) Income green, expense in normal text | (a) Income green, expense rose red, transfers neutral | ✅ |
| DS12 | How an amount shows its direction | (a★) Sign and color: `+Rp 500.000` green, `-Rp 120.000` red. (b) Color only. (c) Sign only, no color | (a) Sign and color | ✅ |
| DS13 | Status colors for bills and tasks | (a★) Due soon amber, overdue red (`destructive`), paid or done green. (b) Only overdue gets red, the rest are neutral badges | (b) Only overdue is colored | ✅ |
| DS14 | Person colors (Suami, Istri, Bersama, Kids) | (a★) One fixed token color per person, used only on avatars and person chips. (b) None: initials on a neutral circle. (c) Keep the current color picked from the name | (c) Keep the color made from the name | ✅ |
| DS15 | Chart colors | (a★) `chart-1` to `chart-5` built from the teal with one contrasting hue, checked for color blindness. (b) A multi-hue categorical palette. (c) Teal shades only | (a) Teal-based plus one contrasting hue (amber), checked for color blindness | ✅ |
| DS16 | Default theme | (a★) Follow the phone or computer setting. (b) Light by default. (c) Dark by default | (a) Follow the device | ✅ |
| DS17 | Dark theme priority | (a★) Equal to light: every screen is checked in both. (b) Supported, but light is the reference | (a) Checked on every screen, same standard as light | ✅ |

### Typography
| ID | Question | Options (★ recommended) | Answer | Status |
|---|---|---|---|---|
| DS18 | Fonts | (a★) Keep Instrument Sans (headings), Inter (body), JetBrains Mono (chart labels). (b) Inter only, fewer downloads. (c) Other fonts | (a) Keep Instrument Sans, Inter and JetBrains Mono | ✅ |
| DS19 | Money digits | (a★) Inter with tabular numbers everywhere. (b) A mono font for amounts | (a) Inter with tabular digits | ✅ |
| DS20 | Text size on a phone | (a★) Compact: body 14 px, page title 20 px. (b) Comfortable: body 16 px, page title 24 px | (a) 14 px body, 20 px page title | ✅ |
| DS21 | Size of the big numbers (Dashboard totals, balances) | (a★) 28 to 32 px, semibold. (b) Same size as page titles | (a) 28 to 32 px semibold | ✅ |

### Layout
| ID | Question | Options (★ recommended) | Answer | Status |
|---|---|---|---|---|
| DS22 | List density | (a★) Comfortable on phone, compact on desktop, with the user toggle. (b) Compact everywhere | (a) Comfortable on phone, compact on desktop, plus the toggle | ✅ |
| DS23 | Transaction row on a phone | (a★) Two lines: category and note on the left, amount on the right, grouped under date headers. (b) One line, like a table | (a) Two lines, grouped under date headers | ✅ |
| DS24 | Content width on desktop | (a★) Centered, at most 1200 px. (b) Full width | (a) Centered, at most 1200 px | ✅ |
| DS25 | Cards or flat lists | (a★) Flat rows inside one card per section. (b) Every item in its own card | (a) Flat rows inside one card per section | ✅ |

### Brand assets and imagery
| ID | Question | Options (★ recommended) | Answer | Status |
|---|---|---|---|---|
| DS26 | Logo use | (a★) Horizontal logo in the desktop sidebar and on the login page, the mark alone in the phone header and the app icon. (b) The mark alone everywhere inside the app | (a) Horizontal logo in the sidebar and on login, the mark alone on phone | ✅ |
| DS27 | App icon | (a★) White mark on a teal background. (b) Teal mark on white | (a) White mark on teal | ✅ |
| DS28 | Images in empty states and onboarding | (a★) None: one Lucide icon and one sentence. (b) Simple line illustrations | (a) One icon and one sentence | ✅ |
| DS29 | Category look | (a★) One Lucide icon per category, picked from a fixed set. (b) A color dot. (c) An emoji. (d) Name only | (a) One icon per category | ✅ |

### Voice
| ID | Question | Options (★ recommended) | Answer | Status |
|---|---|---|---|---|
| DS30 | Writing voice | (a★) Plain and short, speaking to the user: "You spent Rp 1.250.000 this week." (b) Warm family "we": "We spent ...". (c) Labels only, no sentences | (a) Plain and short: "You spent Rp 1.250.000 this week." | ✅ |
| DS31 | Indonesian words in the English UI | (a★) Keep the words the family uses: Tagihan, Hutang, Piutang, STNK, Bersama. (b) Pure English. (c) Indonesian first | (b) Pure English in the English UI ("Pay bill", "Borrowed", "Lent"); Indonesian words only in `messages/id.json` | ✅ |
| DS32 | Emoji in the app | (a★) Never. (b) In notifications only | (a) Never | ✅ |

### Motion and feedback
| ID | Question | Options (★ recommended) | Answer | Status |
|---|---|---|---|---|
| DS33 | Feedback after a save | (a★) A toast, and the new or changed row is highlighted for about a second. (b) A toast only | (a) A toast, plus the row highlighted for about one second | ✅ |
| DS34 | Phone vibration on save | (a★) No. (b) Yes, one short buzz | (a) No | ✅ |

## Round 11 (Q91 to Q98): from the Figma draft and Settings, answered 2026-12-04
Points where the draft ([`DESIGN.md`](../DESIGN.md) §0) shows something the plan has not decided. ★ marks the recommended option.

| ID | Question | Options | Answer | Status |
|---|---|---|---|---|
| Q91 | Command palette (Ctrl+K) in v1 | | Yes, in v1 | ✅ |
| Q92 | What the palette does | (a★) Go to any page, and run "add" actions that open the form on its own screen (keeps Q I2: no global Quick Add dialog). (b) Go to pages only. (c) (a) plus searching records (transactions, assets, vendors) | (c) Pages, "add" actions that open the form on its own screen (Q I2 holds), and searching records: transactions, assets, vendors | ✅ |
| Q93 | When the palette ships | (a★) R1, once there are pages to jump to (step R1.10 next to the read budget). (b) Foundation, in the F10 app shell. (c) R4, with the last pages | (c) R4, once every page and record type exists (step R4.8) | ✅ |
| Q94 | Desktop top bar (the draft has search, month picker, currency switch, Add, bell, theme, avatar) | (a★) A slim bar: page title, palette button, bell. Theme and account stay in the sidebar user menu; no currency switch (each account has its own currency, Q30). (b) No top bar; everything in the sidebar. (c) The draft's full bar | (a) A slim bar: page title, palette button, bell. Theme and account stay in the sidebar user menu; no currency switch | ✅ |
| Q95 | Month or period picker | (a★) Per screen, in its filter row ([2 DESIGN](02-DESIGN.md) §3.6). (b) One global period in the top bar that every screen follows | (a) Per screen, in its filter row | ✅ |
| Q96 | Where Categories and Vendors sit in the sidebar | (a★) Categories under Finance, Vendors under Assets, both as their own items (as the draft). (b) Both inside Settings. (c) Categories in Settings, Vendors under Assets | (b) Both inside Settings, not in the sidebar | ✅ |
| Q97 | The "Experimental" design draft page after the first deploy (F16) | (a★) Admin only, hidden from members. (b) Development only, never deployed. (c) Everyone | (a) Admin only: hidden from members in the sidebar, and the page sends them to the dashboard | ✅ |
| Q98 | Where the spreadsheet ids live | Owner: not in the environment. In Supabase `app_settings.sheets`, set by the Admin in Settings → Spreadsheets (main spreadsheet plus year spreadsheets). Only the service account key stays in the environment | ✅ |
| Q99 | Automated tests (changes Q38) | Owner, 2026-12-06: "create unit testing" | Vitest unit tests of the pure rules now, next to each file, `pnpm test` before every commit; controllers and Supabase later | ✅ |
| Q100 | Server cache of the spreadsheet reads (adds to P5 c) | Owner, 2026-12-06: "go with B" (A: a longer per-instance read cache; B: Next.js `use cache: remote`, shared, cleared by every write) | B. Page views read the shared cache, a write clears it everywhere at once, a hand edit in the sheet shows within a minute. Uses Vercel's cache (billed by Vercel); the household data sits in it | ✅ |
| Q101 | Links people can edit in Sheets (changes Q74 and the column order of Q58) | Owner, 2026-12-06: "i cant input uuid to set what categories i want", "relation or not human read col put on last column", "gimme back my dashboard and account summary", "yes require unique name" | The link columns hold **names** picked from a dropdown (category, account, recurring, debt, analytics_account); `<target>_app_id` is a formula that looks the id up, and the app reads it. Those five Tables have unique names; a rename in the app rewrites the rows that use it. Columns in model order, ids and `updated_at` last. The old "Account Summary" and "Dashboard Monthly" tabs (with the hidden `chart_data`) are copied back from the backup with `pnpm sheets:reports`. Column names stay snake_case ("i dont mind with new col name"). Older year spreadsheets (the 2025 file has no lists): "sync or copy 2026 cat & list", the lists of the latest spreadsheet are copied into them, after every list change and every midnight | ✅ |
| Q102 | Which spreadsheet is the main one | Owner, 2026-12-06: "for Main spreadsheet have switch to use last transaction or ovverride, default is last spreadsheet year"; and on Profile: "my wife confuste what is amount for" | A switch "Use the latest year spreadsheet", on by default: the main spreadsheet is the year spreadsheet with an empty "to" (else the newest), shown with an Open link. Off: pick one by link or id. A move to a spreadsheet without the lists is refused (`NO_LISTS`). Profile: the setting is called "Number format", each choice shows an example amount and what it means | ✅ |

---

## Round 12 (Q103 to Q108): the plan ahead, answered 2026-12-10 → [8 IMPLEMENTATION](08-IMPLEMENTATION.md)
★ marks the recommended option.

| ID | Question | Options | Answer | Status |
|---|---|---|---|---|
| Q103 | What is built next | (a★) R2 reminders. (b) Finish budget and reports. (c) Assets and fuel (R3) | (a) R2 reminders | ✅ |
| Q104 | Order of the reminder channels | (a★) Inbox in the app, then push, then email. (b) Push first. (c) Email first | (a) Inbox, then push, then email | ✅ |
| Q105 | Shared to-do list in R2 (changes the release of Q81) | (a) Stays in R2. (b★) After the reminders run. (c) Dropped | (b) After the reminders run | ✅ |
| Q106 | App lock (passkey, fingerprint) after R2 (changes Q8 b) | (a) Stays after R2. (b★) Moves to Later | (b) Later | ✅ |
| Q107 | Does the family still edit data in the spreadsheet | (a) Yes, keep the sync two-way. (b) No, make it one way, app to sheet | (a) The sync stays two-way | ✅ |
| Q108 | Two budget lines of one category overlap (confirms Q62) | (a★) The later `start_date` wins. (b) They add up | (a) The later start wins | ✅ |

## Round 13 (Q109 to Q111): the first reminders, answered 2026-12-10 → [8 IMPLEMENTATION](08-IMPLEMENTATION.md) §5
★ marks the recommended option. Stated with the questions and not objected to: a bill's reminder is done by itself once its payment is recorded.

| ID | Question | Options | Answer | Status |
|---|---|---|---|---|
| Q109 | What the first reminders cover (maintenance and important dates are not built yet) | (a★) Recurring bills and credit card due dates. (b) Recurring bills only. (c) (a) plus budgets gone over | (a) Bills and card due dates | ✅ |
| Q110 | Are bills with auto pay reminded | (a★) No, they record themselves. (b) Yes | (a) No | ✅ |
| Q111 | A bill with an empty reminder schedule | (a★) Reminds 3 days before, 1 day before and on the due day. (b) No reminder | (a) 3 days, 1 day and the due day | ✅ |

## Round 14 (Q112 to Q116): the chatbot before R3, asked 2026-12-15 → [8 IMPLEMENTATION](08-IMPLEMENTATION.md) §6b
★ marks the recommended option.

| ID | Question | Options | Answer | Status |
|---|---|---|---|---|
| Q112 | Build a chatbot before the R3 assets | (a) Assets first. (b★) Chatbot first | (b) Chatbot first (owner request) | ✅ |
| Q113 | Where it runs | (a) In the app only. (b) Telegram only. (c★) Both, one core with two doors | (c) In the app or on Telegram (owner request) | ✅ |
| Q114 | What answers | (a★) The Claude API with tool use, calling Prime's own actions. (b) Fixed commands only, no model. | Several model providers (Claude, ChatGPT, Gemini and others), switchable by hand, and switching by itself to the next one when one fails (owner 2026-12-15) | ✅ |
| Q115 | Does it write without asking | (a) Never. (b) Saves at once, with Undo. | When the context is clear and nothing is ambiguous, it saves at once and offers Undo; when anything is unclear it must ask first (owner 2026-12-15) | ✅ |
| Q116 | Who may use the bots, and what is kept | (a) Only chats linked to a member by a one-time code. (b) Any chat. | Every member has their own chat history with each bot; members can also chat with each other, one to one or in a group, and a bot can sit in a group (owner 2026-12-15). Telegram chats are linked to a member by a one-time code from Settings (assumed, not asked) | ✅ |
| Q117 | How a message reaches the other member's screen at once | (a★) Supabase Realtime, already in the project. (b) The page asks again every few seconds | (a) Real time (owner 2026-12-15) | ✅ |
| Q118 | Bots: one assistant whose model can be switched, or several bots each with its own model and name | (a★) One assistant, any member may pick the model in a chat. (b) A bot per provider | (a) As recommended (owner 2026-12-15) | ✅ |
| Q119 | What may leave Prime to a model provider | (a★) Only what the question needs (a balance, a month's spending), never the password, keys or the spreadsheet; each provider can be switched off in Settings. (b) Anything the tools return | (a), and the data is compiled first and summarized, so fewer input tokens are sent (owner 2026-12-15). Entry descriptions may be among it, to the model and over MCP (owner 2026-12-16: "biarkan terbuka") | ✅ |
| Q120 | How a message is understood | (a★) Dictionary first (category keywords, account names, amount and date words); the model only for what the dictionary cannot settle; a stronger model only for complex questions. (b) Model for every message | (a) Dictionary first, then a model; a cheaper model answers, a stronger one (Opus) is asked only for complex things, like an advisor (owner 2026-12-15). A correction in chat ("no, that is Dining") teaches the dictionary at once, once the member confirms it (owner 2026-12-15, "that is the goal"), so the model is called less over time. What counts as "unclear" and as "complex" is assumed, not asked: see 08 §6b | ✅ |
| Q121 | Where AI keys live, and several keys for one model | (a★) Server environment variables, a comma list per provider, rotated on a limit. (b) Stored in the database | (a) Env, with several keys per provider (owner 2026-12-15 asked; assumed, not asked: terms of each provider must allow the extra keys, see 08 §6b C2) | ✅ |
| Q122 | Who sees the chat first, and how it is protected | (a★) Beta for Developers only, then Members when it can hold a basic conversation; messages sealed at rest. (b) End to end encryption | (a) Beta, Developers only, 1 to 1 bot chat first; secured (owner 2026-12-15). End to end encryption is not possible with a bot that must read the message on the server, so the text is sealed with a server key before it is stored (assumed, not asked). Members chatting with each other can get real end to end later; a bot cannot be in that chat | ✅ |
| Q123 | How the owner and Claude judge what the chat lacks | (a★) Counts without text (`chat_events`) plus an export of the Developer's own chat with names and amounts masked. (b) Read every chat with the key. (c) Nothing | (a) Both, events first (owner 2026-12-15: "update doc for implement plan"). Changed 2026-12-16 (owner): members see only their own chat, Admins no one else's; a Developer lists the chatrooms and exports another member's with every number masked, dates kept. Claude reads production chats only when the owner asks, and then masked | ✅ |
| Q124 | How the chat gets feedback | (a★) Automatic signals in `chat_events` (not understood, errors, Undo, asked first, asked again, edited or deleted later), a one-tap fix on a saved reply's chips, and the phrases the bot could not read taken from the Developer's own opened chat. (b) Thumbs up and down. (c) Store the missed phrases | (a) Built 2026-12-15 (owner: "implement that, you can build now"). The missed phrases are opened from the Developer's own sealed chat when `/chat/review` opens and never stored, so the database still holds no chat text (assumed, not asked). A chip fix goes through the transactions feature's own update and is kept as a `corrected` reply; the midnight job then learns from the corrected row, so learning is nightly, not instant. Thumbs stay out until wanted | ✅ |
| Q125 | Which model reads what the dictionary cannot, and how its use shrinks | (a★) Gemini first, behind a provider-neutral interface, off until a member picks a model in the chat, reading only (it also fixes typos and writes the description properly) (validated JSON, names matched by code, category asked with its guess, never saves alone), every call recorded with its reason in `assistant_fallbacks` and shown on `/chat/review`; tool list for function calling and a later MCP door is one read-only catalog. (b) Sonnet then Opus tiers (Q120 as planned). (c) No model | (a) Built 2026-12-15 on the owner's word ("setup my ai fallback (gemini), prepare for mcp as thin layer, feedback to a db table"), development only: migration 0010 applied to development, not production. The live Gemini call is unverified until a key is set. No MCP endpoint is opened (assumed, not asked: it is a new outside door that needs auth and the owner's go-ahead). Claude tiers stay possible as another provider | ✅ |
| Q126 | How a Telegram chat is tied to a member | (a★) A one-time code made in the app (Developer, 10 minutes, kept as a hash) and sent to the bot as `/start CODE`; the chat is then linked to that member, private chats only, and the webhook is checked by Telegram's secret header. (b) Telegram Login (OIDC) on the web, which proves the Telegram user id and needs a public domain registered with BotFather. (c) Anyone who writes to the bot | (a) Built 2026-12-15 on the owner's word ("develop telegram"), development only (migration 0011 applied to development). The owner also asked for Telegram's own login to bind the user: it is the better proof once the app has a public address, and fills the same `telegram_links` row, so it is planned, not built (assumed, not asked). Telegram uses the dictionary alone unless GEMINI_MODEL names a model (there is no picker there) | ✅ |
| Q127 | Where a model may answer in its own words | (a★) When the dictionary cannot route a message and a model is picked, the model picks which READ tools to run, the app runs them as the member, and the model writes the answer from those numbers only (Markdown, the member's language). It also fills a note for the developers (why a keyword reader could not do it, which tools it should have run), which the app cuts out of the chat and keeps in `assistant_fallbacks` (`gap`, `tools`, `dictionary_tools`: fixed words and tool names, no text). (b) The model reads only. (c) Every message goes to the model first | (a) Built 2026-12-15 on the owner's word ("entire question goes to model, pick what tools, then answer; feedback silently to the db"), development only (migration 0012 applied to development). The dictionary still goes first, because it is free and instant (assumed, not asked). The picker shows the newest free Flash and Flash-Lite and a "Show all models" popup; Pro answers quota exceeded on a free key | ✅ |
| Q128 | The MCP door and its write policy | (a★) `POST /api/mcp` (Streamable HTTP, stateless): the assistant's read tools plus generic list/get/create/update/delete over the REST API's resources, run as the member through the app's own actions; a connection is read-only unless it was given write; deletes say so in their description and annotations. (b) Read only. (c) One tool per resource | (a) Slices 1 and 2 built 2026-12-15 on the owner's word ("progress mcp full feature"); `write` stays a separate grant. OAuth 2 for other AI apps (slice 3) built the same day on the owner's word ("for safety use like oauth2 like vercel"): authorization code + PKCE S256, dynamic client registration, a consent page with write off by default, rotated refresh tokens, a Connected apps list (migration 0013, development only). Tested on localhost; claude.ai, ChatGPT and the Gemini app are not tested (they need a public HTTPS address, and the owner's word to deploy). See docs/21-MCP-DOOR.md | ✅ |
| Q129 | May the model see the member's previous message | (a) Only the one message (the rule until now). (b) Also their previous line | (b) Widened the same day (owner: "ada kemungkinan gap kontek di 4-5 chat kedepan"): the member's own last six lines from the past thirty minutes; never the bot's replies | ✅ |

## Small points still open (not numbered yet)
None.
