# 8. IMPLEMENTATION: plan, build steps and to-do list

**Status:** DRAFT. Estimates are rough and count 2-hour sessions. Revise after each release.
**Last updated:** 2026-12-05
**Related:** [1 PRD](01-PRD.md) · [3 ARCHITECTURE](03-ARCHITECTURE.md) · [5 API](05-API.md) · [9 SETUP](09-SETUP.md) · [10 FEATURE DEVELOPMENT](10-FEATURE-DEVELOPMENT.md)

This is the single plan of record (the former 17 V1 PLAN is merged in here). Section 1 is the short list of what to do next. The sections after it cut every release into steps of about one session, each ending in one or a few small commits on `claude`. "Closes" names the acceptance criteria a step meets: "10: 3.1 #4" is criterion 4 of section 3.1 in [10 FEATURE DEVELOPMENT](10-FEATURE-DEVELOPMENT.md). Every feature step follows the build steps in section 1 of that document.

v1 is everything up to R4 (the PRD's "Out of scope for v1" list sets the boundary). The release order is fixed (Q27): finish a release before starting the next. An open question blocks only the steps that depend on it.

Who: **O** = owner, **C** = coding assistant, **O+C** = together. Status: ✅ done, 🟡 started, no mark = not started.

---

## 1. Next up (to-do list, in order)
Update this list in the same commit that finishes or adds a step.

The Developer page **Project progress** (`/progress`, `features/progress`) draws this file on every visit: the numbered lists under **Owner** and **Coding** here, every table with a `Step` column (✅ done, 🟡 started) and the bullets of section 9. Keep those shapes, or the page loses them.

**Owner**
1. ~~Gmail sender~~ done on 2026-12-05 for development (`primehome.notifications@gmail.com`, Gmail login checked, Settings → Email sender on, a test email sent from Settings → Developer tools). Still to do: try "Forgot password?" once on your own login, and for production the same `GMAIL_APP_PASSWORD` in Vercel and the sender in production Settings (F16).
2. Decide the production layout: which spreadsheets, which years each year spreadsheet holds (entered in Settings → Spreadsheets). The real 2025 and 2026 sheets still have the legacy layout, so production gets new Prime spreadsheets and F13 moves the data (F1).
3. Create the production Supabase project (the current one is development) and the Vercel project (F16).
4. Before production, make fresh secrets: Google service account key, Supabase service key, `AUTH_SECRET`. The development ones were pasted into assistant sessions.

5. Run `pnpm db:migrate` on production too: 0008 adds the four new languages (F12), 0009 the test email kind (F7).
6. For F13, create the new production spreadsheets yourself in your own Google Drive (blank, one per year shard), share each with the service account as Editor and enter them in Settings → Spreadsheets. The service account cannot create them: a file it creates is owned by the service account, not by you, does not show in your Drive, and new service accounts get no Drive storage at all. The legacy files need no copy: `pnpm migrate-legacy --source <legacy id>` only reads them.

**Coding**
1. F13 for production: **script ready (2026-12-05).** `migrate-legacy` reads several legacy files in one run (`--source` per file, oldest first), drops the later file's carry-over opening rows, can take the spreadsheets from `GSHEET_SPREADSHEET_SHARDS` (`--shards-from-env`) and creates missing Tables (`--create-tables`). Dry run on the two production files (owner decision: migrate in place, the files are backed up): 3,017 transactions (1,308 from 2025, 1,721 from 2026), 12 carry-over rows dropped, 256 transfer pairs linked, all 15 account balances match. Waiting for the production Supabase (`pnpm db:migrate` needs its Session pooler URL). Open: in the 2025 file the lookup formula columns show `#ERROR!`, because `category` and `account` live only in the 2026 file (visual aids only; the app does not read them).
2. Done on 2026-12-05: the Project progress page for Developers (`/progress`, owner), read from this file; Settings → Categories as a table on a computer with search, type filter, sorting, entry counts and a ⋯ menu, and Delete for an unused category (owner), F10 desktop top bar (breadcrumb), F17 states inside the transaction list, Add beside the title on Categories (antislop audit 004 #2), the Developer test email, and emails from server actions (reset, unlock) fixed: they read the locale from the route, which a server action has none of, so every send failed before Gmail was reached; they now go out in the receiver's language. Earlier on 2026-12-05: F15 sheet scripts, F7 code (needs the owner's Gmail App Password), F8, F11, F12 (now six languages), the F10 tab bar, F18 phone and desktop layouts by device, per-page skeletons and a Suspense boundary per page (F17), Home as a 12-column grid on desktop, account card extras, antislop audit 004 #1, #3, #4, #6, #7, #8.
3. F16 first deploy, F14 Foundation check (also covers audit 004 #9).
4. Then R1 from R1.1.

---

## 2. Blockers (all settled)
The ten blockers were settled on 2026-12-04: B1 template cleanup (Q77), B2 `session_version` (Q78), B3 no IP rate limit, only the per-account lockout (Q83), B4 unlock request by email in Foundation and push in R2.5 (Q79), B5 mirror as R1.2 (Q80), B6 `messages/id.json` drafted by the assistant with English fallback (Q84), B7 optional `person` on `account` (Q85), B8 both `7,3,1` and `every:2x3` (Q86), B9 `important_date` model in R3.7 and screen in R4.1 (Q87), B10 a JavaScript PDF library, no headless browser (Q88). A new blocker gets a B number here and a Q number in [16 Q&A LOG](16-QA-LOG.md).

---

## 3. Foundation (about 16 sessions) 🟡
Done when: every Foundation criterion in [10 FEATURE DEVELOPMENT](10-FEATURE-DEVELOPMENT.md) 3.1 passes on an installed Android PWA and on desktop.

Already done outside the steps: gsheet-orm 0.5.0 to 0.7.0 (`check()`, partial writes, `computed` and `formula` fields, `generateId`, `app_id` healing, Table append fix, debug audit, never-empty Tables, quota backoff, see [3 ARCHITECTURE](03-ARCHITECTURE.md) §6), template cleanup (Q77), year shards (Q89), formula definitions per module (Q90), antislop audit 001 items 1 to 5, 7 and 15, audit 002 items 1 to 9, 11 to 14 and 16 to 20, design direction in the root `DESIGN.md` (DS1 to DS34, Teal Ocean tokens in `app/globals.css`).

| Step | Who | What | Main files | Closes |
|---|---|---|---|---|
| F1 🟡 | O | **Development copy done** (2026-12-04): 17 Tables in `Family Expense Tracker 2026-Development`, a guarded formula row in 8 of them, dropdowns, `dd/MM/yyyy` and `Rp` formats, clashing legacy Tables and tabs renamed `legacy_*` and kept as the F13 source. **Open:** the production spreadsheets, one per shard, set up the same way ([9 SETUP](09-SETUP.md) §2), shared with the service account | | |
| F2 ✅ | O+C | Do Tables fill formula columns for rows the API adds? No, only for rows appended empty. Answer in [3 ARCHITECTURE](03-ARCHITECTURE.md) §6; fixed an append bug in gsheet-orm 0.5.3 on the way | | |
| F3 ✅ | C | Base libraries: gsheet-orm from `github:mnugrohoe/gsheet-orm#claude` (0.6.1), `defineModel` and `defineShardedModel` with the Prime defaults (`app_id`, UUID v7, healing, `updated_at`, read cache), formula columns per module, env checked with zod, Supabase server client, action result type, query provider. Checked against all 17 Tables of the development copy | `lib/env.ts`, `lib/db.ts`, `lib/sheet-formulas.ts`, `lib/supabase.ts`, `lib/action-result.ts`, `components/query-provider.tsx` | |
| F4 ✅ | O+C | Migrations 0001 to 0004 (every Supabase table of v1, row security on, grants for the server role) applied to the development project, `pnpm db:migrate`, `pnpm create-admin`. The owner created the first Admin on 2026-12-04 | `supabase/migrations/*`, `scripts/create-admin.mts`, `scripts/db-migrate.mts` | |
| F5 ✅ | C | Credential login without Auth.js: bcrypt, 30-day `jose` cookie (id, role, person, timezone, locale, `session_version`, Q78), `requireSession` and `requireAdmin`, auth check in `proxy.ts` with the locale rewrite, logout, sidebar user from the session | `features/auth/*`, `features/users/*`, `lib/session*.ts`, `proxy.ts`, `app/api/auth/signout/route.ts` | 10: 3.1 #1, #4, #7, #13 |
| F6 ✅ | C | **Done** (2026-12-04; the Admin email added with F7 on 2026-12-05): 5 wrong passwords lock the account (counted in the database, migration 0005), a correct one resets the count, "Request unlock" under the login form stores one open request per account and answers the same for every name ([11 AUTH & SECURITY](11-AUTH-SECURITY.md) §4). **Open:** the Admin email, sent in F7 | `features/auth/auth.rules.ts`, `features/auth/unlock-*` | 10: 3.1 #2, #3 |
| F7 🟡 | C | **Code done (2026-12-05):** `lib/email.ts` (nodemailer, Gmail SMTP, every send in `notification_log`), "Forgot password?" on the login card, `/forgot-password` and `/reset-password` (`features/auth/reset-*`), tokens in `features/users/reset.model.ts` (SHA-256 stored, single use, 60 minutes, older links cancelled, the reset ends every session), the unlock request emails every unlocked Admin and Developer with an email, and Members has "Send reset email". **Test email (2026-12-05, owner):** Settings → Developer tools sends a test email to any address and shows Gmail's reason when it fails (`features/settings/test-email-form.tsx`, kind `TEST`, migration 0009). **Fixed (2026-12-05):** the reset and unlock emails called `getMessages()` inside a server action, which has no locale segment, so they threw before sending (logged as `auth.forgot`); `messagesFor(locale)` now loads the receiver's language. **Development set up (2026-12-05):** sender `primehome.notifications@gmail.com`, App Password in `.env.local`, Gmail SMTP login verified, Email sender on. A test email reached the sender's inbox on 2026-12-05. **Open:** the same setup in production (F16). Planned: Email sender through Gmail SMTP (sender name and toggles from app settings, every send logged). The unlock request email to every Admin with an email (F6, Q79). Forgot password: one-time link for 60 minutes, stored hashed, minimum 8 characters, same reply whether the account exists or not, `session_version` bumped on reset | `lib/email.ts`, `features/auth/reset-*` | 10: 3.1 #5 |
| F8 ✅ | C | Members screen (Admin and Developer), Settings → Members. **Done (2026-12-05):** list with role, person, lock and open unlock requests; add with a starting password; edit name, role (any role, Developer included), person, email and email alerts; lock, unlock (closes the unlock requests), set a new password, sign out everywhere (Q78). Nobody changes their own role or locks themselves, and an unlocked Admin or Developer always remains. Send reset email added with F7 (2026-12-05) | `features/users/*`, Settings section `members` | 10: 3.1 #6 |
| F9 ✅ | C | **Done** (2026-12-04): Settings with profile (name, language, timezone, number format), alerts (email and four toggles), password change and sign out other devices, and for Admin: spreadsheets (moved from the environment to Supabase, access checked on save, Q98), email sender, data download, last job runs. Migration 0006 | `features/settings/*`, `app/api/export/data/route.ts` | 10: 3.1 #10, #11, #12 |
| F10 ✅ | C | **Desktop top bar (2026-12-05):** sticky, 48 px, a breadcrumb of where you are (`components/top-bar`, an account page names itself with `<TopBarTitle>`); the bell and the palette button join it in R2 and R4.8. **Phone header dropped (2026-12-05, antislop audit 004 #4):** pages start with their own title; tab labels at 14 px (#7). **More is a page (owner, 2026-12-05):** `features/more` lists your settings first, then every page by category, then dark mode and Log out; the phone frame has no sidebar, settings pages link back to More. The install guide keeps Chrome's install prompt from a script in the page head, so Install shows even when Chrome offers it before React runs, and says when Prime is already installed. Earlier: phone header with the mark, 44 px rows, 1200 px content width and the logo use are done (antislop audit 002). **Tab bar done (2026-12-05):** Home, Transactions, Accounts, More (opens the sidebar sheet), [2 DESIGN](02-DESIGN.md) §3.1. Offline line on top of every page done. The desktop top bar waits for its first content, the bell (R2); page titles are the `h1` of each page until then. Still to do: sidebar on desktop (horizontal logo; the mark alone in the phone header), content at most 1200 px, offline message, 44 px tap targets (antislop 8). Desktop top bar: page title, command palette button (inactive until R4.8, so hidden until then), bell (Q94). The `use-mobile` lint error is fixed. Pointer cursor on `select.tsx` items | `components/tabbar/*`, `components/app-shell.tsx`, `hooks/use-mobile.ts`, `components/ui/select.tsx` | |
| F11 ✅ | C | **Done (2026-12-05):** manifest, PNG icons from `pnpm make-icons` (`scripts/make-icons.mts`, sharp), theme colors, `viewport-fit=cover`, install guide as a bottom drawer (once on a phone, again from Settings → Profile), old AVIF icons and `site.webmanifest` removed. Planned: PWA: `app/manifest.ts`, PNG icons, white mark on teal `#0b6b6e`, made from `assets/brand/` (antislop 13, DS27), "Add to Home Screen" guide shown once after the first login. Remove `public/site.webmanifest` and the AVIF icons it lists | `app/manifest.ts`, `public/icons/*`, `features/settings/install-guide.tsx` | 10: 3.1 #8 |
| F12 ✅ | C | **Six languages (2026-12-05, owner):** `ko`, `ja`, `zh-Hans` and `zh-Hant` added, drafted by the assistant for review, migration 0008 widens `users_locale_check`; Indonesian now covers Developer tools. **Done (2026-12-05):** `id` locale with `messages/id.json` drafted by the assistant (every screen except the Developer-only design system page), English fallback per key in `lib/i18n/dictionaries.ts`, Bahasa Indonesia in Settings → Profile, which reopens the page under `/id`; the proxy keeps a signed-in user on their profile's language. Money and dates already come from `lib/money.ts` and `lib/dates.ts`. The owner should read the Indonesian draft. Planned: i18n: every Foundation string in `messages/en.json`, `id` drafted with English fallback (Q84), language switch in Settings, money and date helpers (`Rp 1.250.000`, `dd/MM/yyyy`). Rewrite the generic screen descriptions (antislop 9) | `messages/*.json`, `lib/i18n/*`, `lib/format.ts` | 10: 3.1 #9 |
| F13 🟡 | O+C | **Development copy done** (2026-12-05): `pnpm migrate-legacy`, mapping in [4 DATABASE](04-DATABASE.md) §7, all balances matched, the migrated legacy tabs deleted, and the 12 unmigrated legacy tabs (planning, dashboards, charts, calendar, menu and others) deleted on 2026-12-05 at the owner's request; the copy now holds only the 17 model tabs. **Open:** the two production legacy files with the 2025 bridge rows, run on copies first. Legacy migration. First a mapping table (legacy column to new column, legacy category to new category, what to do with `#REF!` cells from `IMAGE` and `IMPORTRANGE`), agreed with the owner and written in [4 DATABASE](04-DATABASE.md). Then the script, idempotent, with a dry run that prints counts. The owner runs it on a copy first ([9 SETUP](09-SETUP.md) §9) | `scripts/migrate-legacy.mts` | |
| F14 | O+C | Foundation check on an installed Android PWA and on desktop against 10: 3.1 and [14 TESTING & QA](14-TESTING-QA.md). Both layouts (F18): a phone, an Android tablet and a desktop get the right frame; a pinned Layout in Settings → Profile switches it; bottom sheets, the filter sheet and toasts clear the tab bar and the home indicator. Includes the dark-theme contrast check (antislop 10) and a written click-through log (antislop 11). Also the design system page `/design/system` (antislop audit 003 #5): light and dark at 360 px and on desktop, the contents chips, every specimen control (sample toast, menus, sheet, drawer, tabs, collapsible, toggles, table views) and the chart labels and tooltips | | Done when |
| F15 ✅ | C | **Done (2026-12-05):** `pnpm sheets:check` (read-only, gsheet-orm 0.7.0 `model.check()`, per year spreadsheet too) and `pnpm sheets:setup` (the same report; with `--yes` it creates missing Tables and columns, enum columns get dropdowns, then checks again). Both use only the spreadsheets in Settings → Spreadsheets and every model in `lib/db.ts` `modelRegistry`; `scripts/lib/register-app.mjs` lets Node load app modules. The development copy passes. Not done by the script: number and date formats and the guarded formula row (still by hand, [9 SETUP](09-SETUP.md) §2). Planned: Sheet scripts: `pnpm sheets:setup` creates the Tables, column types, dropdowns, formats and the guarded formula row of a spreadsheet from the model schemas and `lib/sheet-formulas.ts`; `pnpm sheets:check` reports the differences without writing. Both take the spreadsheet from the env and refuse any id not in it. Replaces the scratch scripts used for the development copy | `scripts/sheets-setup.mts`, `scripts/sheets-check.mts` | |
| F16 | O+C | First deploy: Vercel project with the Node version and env variables, production Supabase project with `pnpm db:migrate`, production spreadsheets checked with `pnpm sheets:check`, fresh secrets. Pin gsheet-orm to a release commit or tag instead of the moving `#claude` branch | `vercel.json`, `package.json` | |
| F18 ✅ | C | **Done (2026-12-05, owner decision):** phone and desktop are separate layouts picked on the server by device, tablets as phones ([`DESIGN.md`](../DESIGN.md) §5). `lib/device.ts` (pinned cookie, `Sec-CH-UA-Mobile`, user agent), the shell sends one frame and forces the sidebar's mode, `useDevice()` and `FormSheetContent` (forms from the bottom on a phone), "Layout on this device" in Settings → Profile. Home, Accounts, an account's page and Transactions have `.phone.tsx` and `.desktop.tsx` on one loader or hook (`use-transaction-list.ts`); only the device's client module is sent. Covers antislop audit 004 #1 and #3, and #2 on Accounts | `lib/device.ts`, `components/device/*`, `components/app-shell.tsx`, `features/*/*.phone.tsx`, `features/*/*.desktop.tsx` | |
| F17 ✅ | C | Baseline done (antislop audit 002 #8): `loading.tsx`, `error.tsx` and `not-found.tsx` in the `(app)` group render `components/states/`. **2026-12-05:** every `page.tsx` wraps its screen in `<Suspense>` with a skeleton in the page's own layout per device (`components/states/page-skeletons.tsx`), which also makes navigation instant (Next.js instant validation passes on every page). **In-list states (2026-12-05):** the transaction list shows skeleton rows for a new search or filter, the error with Try again when the first page fails, and keeps its rows with Try again below when a later page or a refresh fails. Forms already had a pending label and an error line. New lists and forms follow the same rule (DESIGN.md §6 states) | `app/[locale]/(app)/*`, `features/*` | |

---

## 4. R1: expense logging (about 13 sessions)
Done when: every R1 criterion in [10 FEATURE DEVELOPMENT](10-FEATURE-DEVELOPMENT.md) 3.2 passes and the owner logs real expenses for a week.

| Step | What | Main files | Closes |
|---|---|---|---|
| R1.1 ✅ | Shared pure helpers (done 2026-12-04; `evaluateAmount` is the form calculator): transaction types and sign rule, person enum, calendar dates at 00:00 UTC, "today" in the user's timezone, IDR conversion at the current rate | `lib/money.ts`, `lib/dates.ts`, `lib/domain.ts` | |
| R1.2 | Midnight job skeleton: cron route with the secret, `job_runs`, id-healing step, Frankfurter rate step (check its current endpoint version), generic Supabase mirror step that gets each tab as its feature ships (Q80). Vercel schedules | `app/api/cron/midnight/route.ts`, `features/exchange-rates/*`, `features/backup/*`, `vercel.json` | 10: 3.2 #14 |
| R1.3 ✅ | Categories (done 2026-12-05): model with `in_reports` and `in_wealth`, Settings → Categories (Q96) grouped by type with keywords, `suggestCategory` (longest keyword wins), `mostUsed`. Fixed categories keep their name and stay active; no category changes its type once made. Analytics accounts got the same treatment (Settings → Analytics accounts, spent so far in IDR) | `features/categories/*`, `features/analytics-accounts/*` | 10: 3.2 #3 |
| R1.4 ✅ | Accounts (done 2026-12-05): model, balances summed from the rows (checked equal to the sheet's `balance` formula on the development spreadsheet), IDR value at the stored rate, list by type with the IDR total, account page with its transactions, form with the optional `person` (Q85), card and savings fields, opening balance on create, deactivate. The currency is fixed once rows exist. `exchange_rate` is read by `features/exchange-rates` | `features/accounts/*`, `features/exchange-rates/*` | 10: 3.2 #8, #20 |
| R1.5 ✅ | Transactions read side: sharded model by year (Q89), filtered and paged query (`findPage` without row filters, else one read of the date range), `/transactions` with TanStack Table (rows under date headers, transfers and splits collapsed into one expandable line), filters (month, account, category, person, text, amount), density toggle kept per device, "Load more" through TanStack Query, first page prefetched by the screen | `features/transactions/*` | 10: 3.2 #11, #13 **2026-12-05:** windowed with TanStack Virtual (`use-virtual-rows.ts`): about 30 rows in the page, the next page loads near the end (checked: 10 pages scrolled on phone and computer, account page included) |
| R1.6 ✅ | Transaction form in a sheet: Expense, Income, Transfer and Office tabs, calculator in every amount field, keyword suggestion and often-used chips, default person from the login, analytics account, update and delete (re-read by `app_id`, `LINKED` guard, confirmation; a transfer or split is deleted as a whole). Every write checks that its category and account exist and are active and that the category type fits | `features/transactions/transaction-form.tsx`, `transaction.actions.ts` | 10: 3.2 #1, #2, #4, #12, #16, #17, #19 |
| R1.7 ✅ | Transfers (one amount for one currency, both amounts and the implied rate for two) and splits (2 to 20 lines) with one `group_id`. **2026-12-05:** a transfer or split is edited as one form (`updateTransfer`, `updateSplit`, `groupShape` in `transaction.rules.ts`; checked in the browser: add, edit and delete a transfer) | `features/transactions/*` | 10: 3.2 #5, #6, #7 **2026-12-05:** a transfer may go from several accounts or to several, with fees in the same group (`transfer-fields.tsx`, `transferBalance`); rows entered apart are joined with `linkRows` and separated with `unlinkGroup` (checked in the browser: the 25 Nov 2026 transfer Mandiri → CIMB, Mandiri CC linked on the development copy) |
| R1.8 🟡 | Opening balance row and reconcile with Adjustment rows. **Done:** the opening balance on a new account. **Open:** reconcile | `features/accounts/reconcile-*`, `features/transactions/*` | 10: 3.2 #9, #10 |
| R1.9 ✅ | Dashboard v1 (done 2026-12-05, banking-style home): this month's income, expense and net, balances, recent transactions | `features/dashboard/*` | 10: 3.2 #15 |
| R1.10 | Read budget: count the Sheets reads of the dashboard and the transaction list (60 a minute for the service account, about four on the first use of each Table), one load per Table per request, model cache on. A 429 must never reach a user | `lib/db.ts`, `features/*/*.queries.ts` | |
| R1.11 | R1 check, then the owner logs real expenses for a week | | 10: 3.2 #18 |

---

## 5. R2: recurring, debts, reminders, to-do (about 14 sessions)
Done when: every R2 criterion in [10 FEATURE DEVELOPMENT](10-FEATURE-DEVELOPMENT.md) 3.3 passes.

| Step | What | Main files | Closes |
|---|---|---|---|
| R2.1 | Recurring model and period rules: types, interval, last day of month, `end_date`, payment-to-period matching, `SKIPPED` (pure, the most bug-prone rules) | `features/recurring/recurring.rules.ts` | 10: 3.3 #1, #2 |
| R2.2 | Recurring list and form, "Pay bill" prefill | `features/recurring/*` | 10: 3.3 #3 |
| R2.3 | Debts: model, Q66 mechanics, Borrowed and Lent screens | `features/debts/*` | 10: 3.3 #4 |
| R2.4 | Reminder rows in Supabase, schedule rules for `7,3,1` and `every:2x3` (Q86), midnight job step that is safe to run twice, shared done status and per-user read | `features/reminders/*` | 10: 3.3 #5, #6 |
| R2.5 | Web Push: VAPID, service worker, subscribe route, send helper, expired subscriptions removed. Unlock request push to the Admin (Q79) | `lib/push.ts`, `public/sw.js`, `app/api/push/subscribe/route.ts` | 10: 3.3 #11, #12 |
| R2.6 | Lunch job: digest per user, push and email copy, the other email types | `app/api/cron/lunch/route.ts`, `features/reminders/*` | 10: 3.3 #7, #8 |
| R2.7 | Inbox (Overdue, Today, This week), "see all", dashboard Today block | `features/reminders/*`, `features/dashboard/*` | 10: 3.3 #10 |
| R2.8 | Instant notice after a transaction save with `after()` (check the current API), generic text, logged (Q71) | `features/transactions/transaction.actions.ts`, `features/reminders/index.ts` | 10: 3.3 #9 |
| R2.9 | To-do (Q81): `todo` model, rules (Mine filter, `completed_at`), list with All, Mine, Open, Done, quick-add, one-tap complete, edit sheet, delete, mirror entry | `features/todos/*`, `app/[locale]/(app)/todo/page.tsx` | 10: 3.3 #13 |
| R2.10 | To-do push to the assignee's logins with `todo_push` on (Q82), after the response | `features/todos/todo.actions.ts`, `features/reminders/index.ts` | 10: 3.3 #14 |
| R2.11 | R2 check | | Done when |

## 6. After R2: app lock (about 3 sessions)
| Step | What |
|---|---|
| L1 | Passkey or fingerprint registration and check (WebAuthn), credentials in Supabase (`0002` already has the table) |
| L2 | Lock screen on app open, fallback to password, Settings toggle |

---

## 7. R3: assets, maintenance, fuel (about 12 sessions)
| Step | What | Closes |
|---|---|---|
| R3.1 | Vendors (a section of Settings, Q96), assets with status and purchase link | 10: 3.4 #1 |
| R3.2 | Maintenance rules: months, KM or both, the earlier one wins, next due from the last real service | 10: 3.4 #2 |
| R3.3 | Maintenance log with its linked expense (`source_type`, `source_app_id`), edit and delete carry over, the transaction list opens the log form | 10: 3.4 #3, #4 |
| R3.4 | Tasks screen (due and watched items) and reminder hookup | 10: 3.4 #10 |
| R3.5 | Fuel types and fuel log: odometer check, cost and liters linked both ways, price update, automatic expense, full-to-full KM per liter | 10: 3.4 #5, #6, #7 |
| R3.6 | Nearest gas station from OpenStreetMap with a cache and a manual field | 10: 3.4 #8 |
| R3.7 | `important_date` model and rules (Q87), vehicle presets as important-date rows | 10: 3.4 #9 |
| R3.8 | Vehicle detail: timeline, cost this month, cost per km | 10: 3.4 #11 |
| R3.9 | R3 check | |

## 8. R4: dates, calendar, budget, reports (about 12 sessions)
| Step | What | Closes |
|---|---|---|
| R4.1 | Important dates screen, recipients, reminder hookup | 10: 3.5 #1 |
| R4.2 | Calendar month view with day details (in, out, net) | 10: 3.5 #2 |
| R4.3 | Budgets with `start_date` and `end_date`, overlap rule (Q62), spent against budget | 10: 3.5 #3 |
| R4.4 | Reports: cash flow, categories against budget, accounts, analytics accounts, month comparison, person filter. **Reference (owner, 2026-12-05):** the legacy "Dashboard Monthly" tab: a month picker; tiles for income, saved this month, cash balance and expense; this month's cash flow as a line; income, savings and expense each as a chart above a Category and Amount table with a Grand Total; "Expense vs Income by Account" as bars either side of zero. Prime's chart rules still apply ([`DESIGN.md`](../DESIGN.md) §3: at most two series, teal and amber, a table view) | 10: 3.5 #4, #7 |
| R4.5 | Wealth with baseline and debt netting (Q65) and its history. **Reference (owner, 2026-12-05):** the legacy "Account Summary" tab: each account's share of the balance (a donut there), wealth over time as a line with 1m, 3m, 6m, 1y and max ranges, and the open Borrowed and Lent total. A donut of many accounts breaks the two-series rule, so the shares become a sorted bar list | 10: 3.5 #5 |
| R4.6 | Server PDF of the selected report with a JavaScript PDF library; check React 19 and Next.js 16 support first (Q88) | 10: 3.5 #6 |
| R4.7 | Yearly rollover: before 1 January, create next year's spreadsheet with `pnpm sheets:setup`, add it in Settings → Spreadsheets, close the current shard's year range. Written as a runbook in [9 SETUP](09-SETUP.md) | |
| R4.8 | Command palette (Ctrl+K, and the top bar button): go to every page, "add" actions that open the form on its own screen (Q I2), search transactions, assets and vendors (Q92, Q93) | |
| R4.9 | R4 check, v1 done | |

---

## 9. Later (after v1)
- Automated tests ([14 TESTING & QA](14-TESTING-QA.md), Q38): the pure `*.rules.ts` first.
- Google Calendar sync, chatbot with receipt reading, property extras, Sentry.

## 10. Rules that apply to every step
- Work on `claude`, small commits, push `claude` without asking, never merge into `master` ([6 AGENTS](06-AGENTS.md) §7).
- Read the matching Next.js guide in `node_modules/next/dist/docs/` before touching a Next.js API.
- Never write a formula or computed column from app code; formula columns come only from `lib/sheet-formulas.ts`. Every link is an `app_id` (UUID v7).
- No secrets in the repo or in `NEXT_PUBLIC_` variables.
- UI work follows the root [`DESIGN.md`](../DESIGN.md) and passes its §10 check. Desktop layouts start from the screen's page in the Figma draft (`design/figma-draft/`, [`DESIGN.md`](../DESIGN.md) §0), with Prime's tokens.
- No test infrastructure (Q38). Keep rules pure.
- A changed decision updates its document in the same commit, with a line in the [1 PRD](01-PRD.md) change log, and a finished step updates sections 1 and 3 to 8 here.
