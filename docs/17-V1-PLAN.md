# 17. V1 PLAN: ordered build steps from Foundation to R4

**Status:** DRAFT. A proposal for the order of work. [8 IMPLEMENTATION](08-IMPLEMENTATION.md) stays the checklist of record; this document says how each item is cut into steps.
**Last updated:** 2026-12-04
**Related:** [1 PRD](01-PRD.md) · [3 ARCHITECTURE](03-ARCHITECTURE.md) · [5 API](05-API.md) · [8 IMPLEMENTATION](08-IMPLEMENTATION.md) · [10 FEATURE DEVELOPMENT](10-FEATURE-DEVELOPMENT.md)

v1 is everything up to R4 (the PRD's "Out of scope for v1" list sets the boundary). Each step is about one 2-hour session, ends in one or a few small commits on `claude`, and names the acceptance criteria it closes (for example "10: 3.1 #4" is criterion 4 of section 3.1 in [10 FEATURE DEVELOPMENT](10-FEATURE-DEVELOPMENT.md)). Every feature step follows the build steps in section 1 of that document.

Who: **O** = owner, **C** = coding assistant, **O+C** = together.

---

## 0. Blockers to settle first
These are open in the docs and block a step below. Each needs an owner answer (a new Q number) before its step starts. All resolved on 2026-12-04: B1 (Q77), B2 (Q78), B3 (Q83), B4 (Q79), B5 (Q80), B6 (Q84), B7 (Q85), B8 (Q86), B9 (Q87), B10 (Q88).

| # | Question | Blocks | Where it is open |
|---|---|---|---|
| B1 ✅ | Confirmed (Q77) | F12 | [16 Q&A LOG](16-QA-LOG.md) |
| B2 ✅ | Yes (Q78) | F5 | [11 AUTH & SECURITY](11-AUTH-SECURITY.md) §6 |
| B3 ✅ | No IP rate limit, the per-account lockout only (Q83) | F6 | [11 AUTH & SECURITY](11-AUTH-SECURITY.md) §8 |
| B4 ✅ | Email only in Foundation, push added in R2.5 (Q79) | F6 | [10](10-FEATURE-DEVELOPMENT.md) 3.1 #3 |
| B5 ✅ | Mirror on the checklist as R1.2 (Q80) | R1.2 | [3 ARCHITECTURE](03-ARCHITECTURE.md) §5 |
| B6 ✅ | Assistant drafts, owner reviews. Only has to exist in Foundation, English fallback (Q84) | F12 | [16 Q&A LOG](16-QA-LOG.md) |
| B7 ✅ | Optional `person` column on `account` (Q85) | R1.4 | [4 DATABASE](04-DATABASE.md) §6 |
| B8 ✅ | Both `7,3,1` and `every:2x3` (Q86) | R2.4 | [4 DATABASE](04-DATABASE.md) §6 |
| B9 ✅ | `important_date` model and rules in R3.7, screen in R4.1 (Q87) | R3.7 | [8 IMPLEMENTATION](08-IMPLEMENTATION.md) |
| B10 ✅ | JavaScript PDF library such as `@react-pdf/renderer`, no headless browser (Q88) | R4.6 | [13 INTEGRATIONS](13-INTEGRATIONS.md) §9 |

---

## Foundation (about 13 sessions)
Done: library changes in gsheet-orm 0.5.0 (now 0.6.1, see [3 ARCHITECTURE](03-ARCHITECTURE.md) §6), template cleanup (Q77), year shards (Q89), formula definitions per module (Q90).

| Step | Who | What | Main files | Closes |
|---|---|---|---|---|
| F1 🟡 | O | **Development copy done** (2026-12-04): 17 Tables with a formula row each where needed in `Family Expense Tracker 2026-Development` (typed columns, dropdowns, `dd/MM/yyyy` and `Rp` formats), clashing legacy Tables and tabs renamed `legacy_*` and kept as the F13 source. Still open: the production spreadsheet. Create the new spreadsheet, tabs and Tables, share it ([9 SETUP](09-SETUP.md) §2). Create a **copy** and a development Supabase project | | |
| F2 ✅ | O+C | **Done** (2026-12-04): only rows appended empty get the formulas, see [3 ARCHITECTURE](03-ARCHITECTURE.md) §6. Found and fixed an append bug in gsheet-orm 0.5.3. Test on the copy: do Tables fill formula columns for rows added through the API? Record the answer in [3 ARCHITECTURE](03-ARCHITECTURE.md) §6 | scratch script, not committed | 08 item 3 |
| F3 ✅ | C | **Done** (2026-12-04). gsheet-orm installed from its `claude` branch (0.6.1 now); `lib/db.ts` has `defineModel` and `defineShardedModel` with the Prime defaults, `lib/sheet-formulas.ts` the formula columns of each module. Checked against all 17 Tables of the development copy. Base libraries. Install gsheet-orm from the `claude` branch (`github:mnugrohoe/gsheet-orm#claude`), `uuid`, TanStack Query. Node 22 engine. Server env read and checked with zod. Sheets client with the Prime model defaults (`idColumn: "app_id"`, v7 `generateId`, healing on, `updated_at` auto). Supabase server client. Action result type and error codes from [5 API](05-API.md). Query provider in the root layout | `lib/env.ts`, `lib/db.ts`, `lib/supabase.ts`, `lib/action-result.ts`, `components/query-provider.tsx` | |
| F4 🟡 | C | **Written** (2026-12-04): migrations 0001 to 0003 (every Supabase table of v1, created up front at the owner's request), `pnpm db:migrate` and `pnpm create-admin`. Applied to the development project on 2026-12-04 (28 tables, row security on everywhere, 0004 grants the server role). Waits for the owner to run `pnpm create-admin`. Supabase tables for users, settings, tokens, unlock requests, push subscriptions, job runs, notification log ([4 DATABASE](04-DATABASE.md) §4), row security on without policies. Script that creates the first Admin | `supabase/migrations/0001_foundation.sql`, `scripts/create-admin.mts` | |
| F5 ✅ | C | **Done** (2026-12-04), without Auth.js (v5 still beta): `jose` cookie, see [3 ARCHITECTURE](03-ARCHITECTURE.md) §7. Credential login, bcrypt, 30-day signed cookie with id, role, person, timezone, locale. `requireSession` and `requireAdmin`. Auth check joins `proxy.ts` with the locale rewrite. `session_version` in the token, checked against Supabase (Q78). Login screen outside `(app)`, logout, sidebar user from the session | `features/auth/*`, `features/users/*`, `lib/session.ts`, `lib/session-token.ts`, `app/[locale]/login/page.tsx`, `app/api/auth/signout/route.ts`, `proxy.ts` | 10: 3.1 #1, #4, #7, #13 |
| F6 | C | Lockout after 5 failures, reset on success. "Request unlock" page, Admin email only (Q79) | `features/auth/auth.rules.ts`, `features/auth/unlock-*` | 10: 3.1 #2, #3 |
| F7 | C | Email sender through Gmail SMTP. Forgot password, one-time link for 60 minutes, minimum 8 characters, generic replies | `lib/email.ts`, `features/auth/reset-*` | 10: 3.1 #5 |
| F8 | C | Members screen (Admin): list, add, lock, unlock, role, person, email flags, send reset, end sessions (Q78) | `features/users/*`, `app/[locale]/(app)/settings/members/page.tsx` | 10: 3.1 #6 |
| F9 | C | Settings: profile (language, timezone, region format), alerts (email, receive email, receive push, instant push), last job runs, Admin data download | `features/settings/*`, `app/api/export/data/route.ts` | 10: 3.1 #10, #11, #12 |
| F10 | C | App shell: bottom tab bar with 5 tabs on phone ([2 DESIGN](02-DESIGN.md) §3.1), sidebar on desktop, offline message. Fix the `use-mobile` lint error | `components/tabbar/*`, `components/app-shell.tsx`, `hooks/use-mobile.ts` | |
| F11 | C | PWA: `app/manifest.ts`, PNG icons from the Prime logo, "Add to Home Screen" guide shown once after the first login | `app/manifest.ts`, `public/icons/*`, `features/settings/install-guide.tsx` | 10: 3.1 #8 |
| F12 | C | i18n skeleton: every Foundation string in `messages/en.json`, `id` locale drafted with English fallback (Q84), language switch in Settings, money and date format helpers (`Rp 1.250.000`, `dd/MM/yyyy`) | `messages/*.json`, `lib/i18n/*`, `lib/format.ts` | 10: 3.1 #9 |
| F13 | O+C | One-time migration script with the agreed column and category mapping. The owner runs it on a copy first ([9 SETUP](09-SETUP.md) §9) | `scripts/migrate-legacy.ts` | |
| F14 | O+C | Foundation check on an installed Android PWA and desktop against 10: 3.1 and [14 TESTING & QA](14-TESTING-QA.md) | | 08 "Done when" |

---

## R1: expense logging (about 12 sessions)
| Step | What | Main files | Closes |
|---|---|---|---|
| R1.1 | Shared pure helpers: transaction types and sign rule, person enum, calendar dates at 00:00 UTC, "today" in the user's timezone, IDR conversion at the current rate | `lib/money.ts`, `lib/dates.ts`, `lib/domain.ts` | |
| R1.2 | Midnight job skeleton: cron route with the secret, `job_runs`, id-healing step, Frankfurter rate step (check its current endpoint version), generic mirror step (Q80). Vercel schedules | `app/api/cron/midnight/route.ts`, `features/exchange-rates/*`, `features/backup/*`, `vercel.json` | 10: 3.2 #14 |
| R1.3 | Categories: model with `in_reports` and `in_wealth`, list and form, keywords, `suggestCategory`, `mostUsedCategories` | `features/categories/*` | 10: 3.2 #3 |
| R1.4 | Accounts: model, balance rules (sum of signed rows, IDR value), list with balances, form with the optional `person` (Q85), deactivate | `features/accounts/*` | 10: 3.2 #8, #20 |
| R1.5 | Transactions read side: model, rules, filtered and paged query, list with TanStack Table, filters and density toggle | `features/transactions/*` | 10: 3.2 #11, #13 |
| R1.6 | Transaction form: calculator, category suggestions, default person, create, update, delete (re-read by `app_id`, `LINKED` guard, confirmation) | `features/transactions/transaction-form.tsx`, `transaction.actions.ts` | 10: 3.2 #1, #2, #4, #12, #16, #17, #19 |
| R1.7 | Transfers (same and two currencies) and splits with one `group_id` | `features/transactions/*` | 10: 3.2 #5, #6, #7 |
| R1.8 | Opening balance row and reconcile with Adjustment rows | `features/accounts/reconcile-*`, `features/transactions/*` | 10: 3.2 #9, #10 |
| R1.9 | Dashboard v1: this month's income, expense and net, balances, recent transactions | `features/dashboard/*` | 10: 3.2 #15 |
| R1.10 | R1 check, then the owner logs real expenses for a week | | 10: 3.2 #18, 08 "Done when" |

---

## R2: recurring, debts, reminders, to-do (about 14 sessions)
| Step | What | Main files | Closes |
|---|---|---|---|
| R2.1 | Recurring model and period rules: types, interval, last day of month, `end_date`, payment-to-period matching, `SKIPPED` (pure, the most bug-prone rules) | `features/recurring/recurring.rules.ts` | 10: 3.3 #1, #2 |
| R2.2 | Recurring list and form, "Pay Tagihan" prefill | `features/recurring/*` | 10: 3.3 #3 |
| R2.3 | Debts: model, Q66 mechanics, Hutang and Piutang screens | `features/debts/*` | 10: 3.3 #4 |
| R2.4 | Reminder tables in Supabase, schedule rules for `7,3,1` and `every:2x3` (Q86), midnight job step that is safe to run twice, shared done status and per-user read | `features/reminders/*` | 10: 3.3 #5, #6 |
| R2.5 | Web Push: VAPID, service worker, subscribe route, send helper, expired subscriptions removed. Unlock request push (Q79) | `lib/push.ts`, `public/sw.js`, `app/api/push/subscribe/route.ts` | 10: 3.3 #11, #12 |
| R2.6 | Lunch job: digest per user, push and email copy, the other email types | `app/api/cron/lunch/route.ts`, `features/reminders/*` | 10: 3.3 #7, #8 |
| R2.7 | Inbox (Overdue, Today, This week), "see all", dashboard Today block | `features/reminders/*`, `features/dashboard/*` | 10: 3.3 #10 |
| R2.8 | Instant notice after a transaction save with `after()` (check the current API), generic text, logged | `features/transactions/transaction.actions.ts`, `features/reminders/index.ts` | 10: 3.3 #9 |
| R2.9 | To-do (Q81): `todo` model, rules (Mine filter, `completed_at`), list with filters, quick-add, one-tap complete, edit sheet, delete, mirror entry | `features/todos/*`, `app/[locale]/(app)/todo/page.tsx` | 10: 3.3 #13 |
| R2.10 | To-do push to the assignee's logins with `todo_push` on (Q82), after the response | `features/todos/todo.actions.ts`, `features/reminders/index.ts` | 10: 3.3 #14 |
| R2.11 | R2 check | | 08 "Done when" |

## After R2: app lock (about 3 sessions)
| Step | What |
|---|---|
| L1 | Passkey or fingerprint registration and check (WebAuthn), credentials in Supabase |
| L2 | Lock screen on app open, fallback to password, Settings toggle |

---

## R3: assets, maintenance, fuel (about 12 sessions)
| Step | What | Closes |
|---|---|---|
| R3.1 | Vendors, assets with status and purchase link | 10: 3.4 #1 |
| R3.2 | Maintenance rules: months, KM or both, the earlier one wins, next due from the last real service | 10: 3.4 #2 |
| R3.3 | Maintenance log with its linked expense (`source_type`, `source_app_id`), edit and delete carry over, the transaction list opens the log form | 10: 3.4 #3, #4 |
| R3.4 | Tasks screen (due and watched items) and reminder hookup | 10: 3.4 #10 |
| R3.5 | Fuel types and fuel log: odometer check, cost and liters linked both ways, price update, automatic expense, full-to-full KM per liter | 10: 3.4 #5, #6, #7 |
| R3.6 | Nearest gas station from OpenStreetMap with a cache and a manual field | 10: 3.4 #8 |
| R3.7 | `important_date` model and rules (Q87), vehicle presets | 10: 3.4 #9 |
| R3.8 | Vehicle detail: timeline, cost this month, cost per km | 10: 3.4 #11 |
| R3.9 | R3 check | |

## R4: dates, calendar, budget, reports (about 12 sessions)
| Step | What | Closes |
|---|---|---|
| R4.1 | Important dates screen, recipients, reminder hookup | 10: 3.5 #1 |
| R4.2 | Calendar month view with day details (in, out, net) | 10: 3.5 #2 |
| R4.3 | Budgets with `start_date` and `end_date`, overlap rule (Q62), spent against budget | 10: 3.5 #3 |
| R4.4 | Reports: cash flow, categories against budget, accounts, analytics accounts, month comparison, person filter | 10: 3.5 #4, #7 |
| R4.5 | Wealth with baseline and debt netting (Q65) and its history | 10: 3.5 #5 |
| R4.6 | Server PDF of the selected report with a JavaScript PDF library; check React 19 and Next.js 16 support first (Q88) | 10: 3.5 #6 |
| R4.7 | R4 check, v1 done | |

---

## Rules that apply to every step
- Work on `claude`, small commits, push `claude` without asking, never merge into `master` ([6 AGENTS](06-AGENTS.md) §7).
- Read the matching Next.js guide in `node_modules/next/dist/docs/` before touching a Next.js API.
- Never write a formula or computed column. Every link is an `app_id` (UUID v7).
- No secrets in the repo or in `NEXT_PUBLIC_` variables.
- No test infrastructure (Q38). Keep rules pure.
- A changed decision updates its document in the same commit, with a line in the [1 PRD](01-PRD.md) change log.
