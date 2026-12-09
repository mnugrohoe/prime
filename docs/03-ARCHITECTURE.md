# 3. ARCHITECTURE

**Status:** DRAFT.
**Last updated:** 2026-12-04
**Related:** [1 PRD](01-PRD.md) · [4 DATABASE](04-DATABASE.md) · [5 API](05-API.md) · [6 AGENTS](06-AGENTS.md) · [13 INTEGRATIONS](13-INTEGRATIONS.md)

---

## 1. Layers and rules ✅
Feature folders under `features/`, one feature per business entity, flat files with a layer suffix (Q A1 to A3).

| MVC part | In Prime | Files (flat, suffix style) |
|---|---|---|
| **Model** | Data shape and pure rules | `*.model.ts` (gsheet-orm model, shared zod schema, types), `*.rules.ts` |
| **View** | React components | `*-screen.tsx` (server component that `page.tsx` renders), client pieces such as `*-form.tsx`, `*-list.tsx` |
| **Controller** | Reads and writes | `*.queries.ts` (reads, server only), `*.actions.ts` (writes, `"use server"`) |
| Route file | `app/**/page.tsx` | One import and one render of the feature screen |

### Dependency rules
1. A view calls controllers and reads model types. A view never touches Sheets or Supabase directly.
2. A controller checks the session, validates with the model's schema, calls the model, revalidates, and returns a result. It never renders UI.
3. A model imports nothing from view or controller.
4. A feature uses another feature only through that feature's `index.ts`. A client component imports the feature's `client.ts` instead: the same door limited to pure rules and types, because `index.ts` also exports server-only queries.
5. Anything used by two or more features moves to `lib/` (logic) or `components/` (UI).

---

## 2. Folder layout 🟡 (base in place since 2026-12-04, Q77)
```
app/
  globals.css, favicon.ico
  global-not-found.tsx                404 for URLs that match no route
  [locale]/                           default language has no prefix
    layout.tsx                        root layout: <html lang>, providers only
    page.tsx                          "/" redirects (to login or dashboard)
    login/page.tsx                    -> features/auth
    (app)/layout.tsx                  -> authenticated shell
    (app)/dashboard/page.tsx          -> features/dashboard
    (app)/transactions/page.tsx       -> features/transactions
    (app)/accounts/page.tsx           -> features/accounts
    (app)/budget/page.tsx             -> features/budgets
    (app)/recurring/page.tsx          -> features/recurring
    (app)/debts/page.tsx              -> features/debts
    (app)/assets/page.tsx             -> features/assets
    (app)/maintenance/page.tsx        -> features/maintenance
    (app)/tasks/page.tsx              -> features/tasks
    (app)/important-dates/page.tsx    -> features/important-dates
    (app)/todo/page.tsx               -> features/todos
    (app)/calendar/page.tsx           -> features/calendar
    (app)/reports/page.tsx            -> features/reports
    (app)/settings/page.tsx           -> features/settings
  api/auth/signout/route.ts          clears a dead session cookie, then login
  api/cron/...                        thin: call job controllers
  api/push/subscribe/route.ts         thin
  manifest.ts
proxy.ts                              project root: locale rewrite and the optimistic auth check
messages/en.json                      UI text, English is the source of the keys

features/
  auth/  users/  dashboard/  transactions/  accounts/  categories/
  budgets/  recurring/  debts/  analytics-accounts/  reports/
  assets/  maintenance/  tasks/  vendors/  important-dates/  calendar/
  reminders/  exchange-rates/  backup/  settings/  fuel/  todos/

lib/         db.ts (Sheets), supabase.ts, session helpers, date and currency utils,
             i18n/ (config.ts: locales and path helpers, dictionaries.ts: server getters, messages.ts: type)
components/  ui/ (shadcn), app-shell.tsx, sidebar/, tabbar/, and entity folders
scripts/     one-time migration script (not part of the app)
```

### Example feature
```
features/transactions/
  manifest.ts                what it is, what it needs and owns (lib/feature-manifest.ts)
  index.ts                   public door
  transaction.model.ts       gsheet-orm model + shared zod schema + types
  transaction.rules.ts       pure rules: sign from type, IDR value, rate override
  transaction.queries.ts     reads (server only)
  transaction.actions.ts     writes ("use server")
  transactions-screen.tsx    what page.tsx renders: prefetches, then picks the list for the device
  transaction-form.tsx       client
  use-transaction-list.ts    client hook: filter, pages, grouping, delete (both lists)
  transaction-list.phone.tsx client, rows and a bottom filter sheet
  transaction-list.desktop.tsx client, TanStack Table
```

### Feature manifests (owner, 2026-12-08, after Odoo's `__manifest__.py`)
Every folder under `features/` has a `manifest.ts`: its name, a one-line summary, category, status (stable, beta, experimental, internal), the version it first reached `master` in, `depends` (the other features it imports), its routes, the tables or tabs it owns, the outside services it needs, and where it is written down. The type is `lib/feature-manifest.ts`; `features/manifests.ts` lists them all for the About page (Settings). `features/manifests.test.ts` fails when a folder has no manifest, `depends` differs from the feature's real imports, a route has no page, or a doc is missing, so the manifests stay true. Unlike Odoo, `depends` may form a cycle (accounts and transactions use each other); it records what is, it does not decide a load order.

---

## 3. Request flow
- **Read:** `page.tsx` renders the screen. The screen prefetches through a query and hands the data to TanStack Query on the client. The query reads the model, which reads Google Sheets.
- **Write:** the form calls an action. The action checks the session, validates, applies rules, writes through the model, revalidates, and returns `{ ok }` or `{ error }`. The client then invalidates the matching query.
Result shape of every action: `{ ok: true, data }` or `{ ok: false, error: { code, message } }`. See [5 API](05-API.md).

---

## 4. Reminder engine 🟡
`features/reminders` is the only feature that knows about notifications. Recurring, maintenance and important dates each expose "what is coming up" through their `index.ts`. The midnight job writes reminder rows in Supabase, and the lunch job builds one digest per user and sends push and the email types of Q36. Shared status means one row per reminder plus a per-user "read" state for the inbox.

**Instant notice (Q71).** After a transaction is saved, the transaction action calls `reminders` through its `index.ts` to push a short generic notice ("A new transaction was added", Q75) to the other members who turned on `instant_push`. It ships in R2. It runs after the save succeeds (for example with Next.js `after()`, check the current API in the docs folder), never blocks the save, and logs to `notification_log`. It does not use the cron schedules.

---

## 5. Data placement and the sync with the spreadsheets
| Entity | Where | Why |
|---|---|---|
| Transaction, Account, Category, CategoryKeyword, ExchangeRate, Budget, Recurring, Debt, AnalyticsAccount, Asset, MaintenanceRule, MaintenanceLog, FuelType, FuelLog, Vendor, ImportantDate, Todo | Supabase `data_<tab>` tables, kept in step with Google Sheets (one tab each, clean schema, formulas allowed) | Supabase first (owner, 2026-12-06): pages read and write Supabase; the spreadsheets stay a copy family members may read and edit |
| Users, password hashes, reset tokens, unlock requests, push subscriptions | Supabase | Family members can open the spreadsheet |
| Reminders, per-user read state, job runs, notification log, app settings | Supabase | Written by jobs and per user |

### One-time migration
A one-time script in `scripts/` (not a feature of the app). It reads the legacy yearly sheets (2025 and 2026), drops `Opening Balance` bridge rows, keeps the true baseline, maps old columns to the new ones, and writes the new tabs. The owner runs it and handles the cutover (confirmed, Q53).

### Permanent row identity (Q58)
- Every Sheets tab has an `app_id` column holding a **UUID v7** (Q70). UUID v7 starts with a timestamp, so ids sort by creation time. The app makes it (for example with the `uuid` package's v7 function) and passes it on create. A row added by hand has none, so the app writes one when it next reads that row (id healing, library 0.5.0).
- **Every link uses `app_id`** (Q64 b), including account and category, in a column named `<target>_app_id` with a helper formula `<target>_name` or `<target>_readable_id` next to it (Q74). One-to-many links sit on the many side, for example `transaction.debt_app_id` (Q72). The reminder rows and the `data_<tab>` tables use `app_id` too. Only `transaction` has a `readable_id` formula, for people.
- Every tab has `updated_at`, set by the app on every write. The library already supports this with a date field marked `auto: "update"`.
- Every update and delete reads the sheet fresh, finds the row by `app_id` in that read, and writes right away. A separate second check was dropped, because it would only add one more read without closing the short gap (Sheets has no locks). A hand delete in that gap of about a second could still hit the wrong row. The risk is accepted for a household of four.

### Supabase first, the spreadsheets kept in step (owner, 2026-12-06; replaces the nightly mirror of Q23)
The owner's decisions: Supabase is the master; the spreadsheets follow within seconds; hand edits in a spreadsheet stay allowed and come back, **two-way, the newer change wins**.
- **Tables.** Each tab has `data_<tab>` (migration 0015, the old `mirror_<tab>`): the model's columns plus `synced_at` (when the row last matched its spreadsheet row; null: never) and `sheet_hash` (the spreadsheet values at that moment).
- **Models.** `defineModel` and `defineShardedModel` (lib/db.ts) give the same methods on both sides. With `data_master` = 'supabase' they are `SupabaseModel`s (lib/data-store.ts): reads and writes go to the table, the link ids are looked up from the names as the sheet's formulas would, and every write queues its rows in `sync_outbox`. Features do not know which side they use.
- **Write journal (owner, 2026-12-09: journal + replay; lib/write-queue.ts, table `write_queue`).** Every create, update and delete of a `data_<tab>` table is first written to `write_queue` as the rows or the change the table will hold (checks, link ids and unique names are settled before, so their errors still reach the form). It is then applied in one database transaction together with its `sync_outbox` entries and its removal from the journal: a write is either applied and queued for the spreadsheets, or still in the journal, never half. When the apply fails for a passing reason (a dropped connection, a timeout), the write stays, the save answers as done, and it is replayed once the response of the next save is sent, by Sync now and by the midnight job, up to five tries; a write that can never pass (a unique index, a refused value) goes back to the person who saved, or gives up at once on a replay. Replays are safe to repeat: a create skips rows already there. The journal is in Supabase too: when Supabase cannot be reached at all, the save fails with a message, and the page, which shows a plain entry at once, rolls it back. Before migration 0002 has run, writes go straight to the tables as before.
- **When the database fails (hotfix 0.1.9).** `data_master` is never guessed: an unreadable setting fails the save (hotfix 0.1.9). The database pool tries a failed connect twice more (250 and 750 ms, lib/prisma.ts), never a query, so nothing runs twice. Home tells Admins and Developers, worst first, and each notice says what to do (owner 2026-12-09): saves that gave up after five tries (Sync now tries them again; if they still fail, enter them again), then the errors the log holds for the last 24 hours, with a link to the log (Settings → Developer) for Developers. A save still waiting in the journal says nothing: it retries by itself and is logged as a warning, not an error. Developers watch both queues (the journal and the copy to the spreadsheets) on Settings → Developer → Queues (`lib/queue-monitor.ts`), with Refresh and a Live switch that reads them again every 5 seconds while the tab is visible. A person whose save failed gets a toast saying it is not saved, with the entry open again to save once more. The same notices sit under System on the Notifications page.
- **Push, seconds after a save** (lib/sheet-sync.ts `drainOutbox`, run with `after()` once the response is sent): the queued rows are written one batch per tab with gsheet-orm `saveMany` (one read per spreadsheet; a transaction whose year changed moves to its year spreadsheet), the lists first, renames next, deletes with their tab. Each row then records `synced_at` = its `updated_at` and `sheet_hash`. A failure stays queued, is logged, and is tried again by the next save or the midnight job; one bad row is retried alone so it never holds back the others. Renames rewrite the name columns in Supabase and queue one bulk rename per tab for the spreadsheets.
- **Pull, every night and on Sync now** (`pullTab`): each tab is read fresh (a row typed by hand gets its `app_id` here) and compared row by row (`decide`, lib/sheet-sync.rules.ts). Only the spreadsheet changed since the last match (its hash differs): the row comes in. Only the app changed (`updated_at` after `synced_at`): it goes out. Both: the newer wins; a hand edit has no time of its own, so it counts as made at the last match unless the row's `updated_at` cell was raised past the app's change. A row added by hand comes in; a row deleted by hand is deleted, unless the app changed it since. Values the sheet computes (readable ids, sums) are copied in without counting as a change. A row with a queued change waits for the push.
- **Safety.** A spreadsheet that reads empty, or loses more than a fifth of a tab at once (at least 5 rows), deletes nothing; the run reports it (`dropsLookSafe`). Setting other spreadsheets in Settings marks every row as never copied, so the next sync (run at once) fills the new files instead of reading them as deleted.
- **Switch.** Migration 0015 changes nothing by itself: `data_master` stays 'sheets' and the models keep using the spreadsheets until the first full import (`importTab`, each tab replaced in one transaction by `data_replace`) succeeds, in the midnight job or with Settings → Spreadsheets → Sync now. Then it is 'supabase' for good.
- **Status.** Settings → Spreadsheets shows where the data lives, the last run (`app_settings.data_sync`), the changes waiting, hand edits, conflicts and kept deletes, and Sync now (Admins). Failures go to the server log (Settings → Developer).
- **Speed.** Pages no longer wait for Google: a read is one Supabase query, a save one insert or update. The read cache (lib/sheets-cache.ts) stays. Google is read once a night per spreadsheet, and written once per save batch.
- **Read budget (R1.10, measured 2026-12-07).** The service account may make about 60 reads and 60 writes a minute. Pages make none: Home, Transactions, Accounts, an account and Settings → Categories, on a computer and a phone, reached Google 0 times. Google is reached by the push after a save, the nightly job, and an Admin's Settings → Spreadsheets (save, Sync now). Every Sheets client counts its requests (gsheet-orm 0.12.0 `onRequest`, lib/sheets-usage.ts): a 429 is logged as `sheets.quota` once a minute, and `PRIME_LOG_SHEETS=1` prints each request to measure a path. A Table's layout is read before every Table read; the clients reuse it for 10 s (gsheet-orm 0.13.0 `metaTtlMs`, forgotten after any write of ours), which took Sync now on the development copy from 70 reads with four 429s to 20 reads in 14 s. gsheet-orm waits and retries a 429 (5 to 30 s); if it still fails, the two Admin paths answer `SHEETS_BUSY` ("try again in a minute"), never a raw error. A user's save never waits for Google, so a 429 cannot reach anyone else. Reads are one request per Table; a bulk read (`values.batchGet`) is kept for when it is needed ([8 IMPLEMENTATION](08-IMPLEMENTATION.md) §9).
- Supabase-only data (users, tokens, reminders, push subscriptions, settings) has no automatic export. A manual download button in Settings exports the non-secret parts (Q51 d).

---

## 6. Library changes in gsheet-orm ✅ (0.5.0, then up to 0.6.1, branches `claude` and `main`)
Formula columns stay in the sheet as visual aids (Q44 b), so the library had to stop treating every column as its own. Before 0.5.0 it:
1. Writes the whole row on every update, using the values it read. A formula cell would be replaced by its number.
2. Cannot mark a column as read-only or computed.
3. Fills missing ids with a full-row update (`healIds`), which has the same problem.

Done:
- **Partial writes:** an update writes only the changed fields and `updated_at`; id healing writes only the id and empty timestamps. Every other cell is left untouched.
- **Computed columns:** the field option `computed: true`. The model reads them but never writes them on create, update or id healing.
- **UUID v7 ids:** a `generateId` option, used on create and when ids are filled in. Healing can be turned on with a custom `idColumn`.
- **Model options for Prime:** `idColumn: "app_id"`, id healing on, the v7 generator, `updated_at` as `auto: "update"`, formula and helper columns marked computed.
- **Tested on the copy (F2, 2026-12-04):** a Sheets Table copies its formula columns only into rows that are appended **empty**. A row appended with values gets no formulas, and the formula cells stay empty. Writing the values afterwards into the non-formula columns keeps the formulas. So, as gsheet-orm writes today, a new row has empty formula columns until someone fills them, and nothing in the app may depend on them. A Table also needs one row that holds the formula before it can copy it, and gsheet-orm reads a formula-only row as data. The owner chose a formula row per Table without changing gsheet-orm: every formula returns blank while `app_id` is empty, so gsheet-orm skips the row ([4 DATABASE](04-DATABASE.md) §2). Since gsheet-orm 0.6.0 app rows get their formulas too: the models take them from `lib/sheet-formulas.ts` as `formula` fields, and the library writes them after adding the rows (Q90).
- **gsheet-orm 0.5.3:** `appendCells` now sends `sheetId` with `tableId`. With `tableId` alone Google added the row but dropped its values, so every create on a real Table lost its data.
- **0.5.4 (debug audit):** a create with an existing id throws `UNIQUE`; a blank header cell no longer shifts plain-tab columns; a year shard is picked from an `auto` or `default` date; new Tables fill their empty first row and show dates in the sheet locale.
- **0.5.5:** a Table is never left with only its header (Google answers every insert into one with a 500): deleting the last row clears it and keeps its formulas. 429 quota errors wait about a minute. The service account may read 60 times a minute, and the first use of a Table costs about four reads, so keep the read cache on.
- **0.6.0 and 0.6.1:** `formula` fields. The library adds the rows, reads back their row numbers by id and writes the formulas, parsed like typing, so app rows get the same formulas as rows typed in Sheets. Rows that hold only formula results are never read as data or given an id.

---

## 7. Cross-cutting decisions
- **Cache (Q P5 c, Q100).** The spreadsheet reads that pages show (categories, accounts, analytics accounts, rates, the ledger and each page of the transaction list) are `'use cache: remote'` functions with the tag `sheets` (`lib/sheets-cache.ts`). On Vercel the cache is shared by every server instance, so a page view rarely reaches Google Sheets. Every write to the spreadsheets is a server action that calls `sheetsChanged()`: `updateTag("sheets")` expires the tag everywhere at once and `revalidatePath("/", "layout")` clears the browser's page cache, so a save always shows on the next view. A hand edit in the sheet shows within a minute (`cacheLife` profile `sheets`: revalidate 60 s, expire 1 h). The browser reuses a visited page for 30 seconds (`staleTimes.dynamic`). Not cached: the raw rows (they grow with the years; the ledger keeps balances, use counts and month totals instead) and every read a write checks before writing (`findTransactionRow`, `findGroupRows`, the model reads in actions), which goes to the sheet with gsheet-orm's 5-second read cache. An error leaving a cached read loses its class and message, so `loggedRead` logs it first.
- **Sheets quota.** Google allows about 60 reads a minute for the service account, shared by every user. Rows changed or deleted together go in one call per year spreadsheet (`{ id: { in } }`), never one per row.
- **Client data (Q21).** The server screen prefetches data and hands it to TanStack Query on the client (hydrate). An action success invalidates the matching query.
- **Session (Q P4).** A signed cookie holds the session for 30 days. It contains the user id, role, person, timezone, locale and `session_version`, never a password. A raised `session_version` in Supabase ends older sessions (Q78). See [11 AUTH & SECURITY](11-AUTH-SECURITY.md).
  - Built without Auth.js (F5): its Next.js 16 release (v5) was still a beta, and the stateless session pattern of the Next.js authentication guide fits credentials only. The cookie `prime_session` is an HS256 JWT signed with `AUTH_SECRET` by `jose` (`lib/session-token.ts`).
  - Two checks. `proxy.ts` verifies only the signature and expiry, no database, because it runs on every request and prefetch. `features/auth` (`getCurrentUser`, `requireSession`, `requireAdmin`) reads the user from Supabase once per request (React `cache`) and checks `session_version` and the lock. The app shell calls `requireSession` behind a Suspense boundary (Cache Components). A dead session is sent to `/api/auth/signout`, which deletes the cookie, because a page cannot set cookies.
- **i18n (Q20, Q77).** English is the default and has no URL prefix. Other languages use a prefix such as `/id/...`. Every route lives under a `[locale]` segment, and the auth proxy and the i18n proxy must work together.
  - The root layout is `app/[locale]/layout.tsx`, so `locale` is a root parameter read with `next/root-params` in any server component. `generateStaticParams` lists the locales (Cache Components needs it). Unmatched URLs use `app/global-not-found.tsx`.
  - `proxy.ts` rewrites `/x` to `/en/x` internally and redirects a typed `/en/x` to `/x`. A prefixed non-default locale passes through.
  - Text uses the built-in dictionary pattern from the Next.js guide, with no i18n library: `messages/<locale>.json`, loaded on the server by `getMessages()`. Client components receive the slice of messages they need as props. Locales (2026-12-05): `en`, `id`, `ko`, `ja`, `zh-Hans`, `zh-Hant`. Adding one means adding it to `locales` and `intlLocales` in `lib/i18n/config.ts`, a loader in `lib/i18n/dictionaries.ts`, `messages/<locale>.json`, its own name in `settings.profile.languages` of `en.json` and `id.json`, and a migration that widens `users_locale_check` (see `0008_more_locales.sql`). A key missing from a translation falls back to the English text (Q84); the Developer-only design system page stays English in every language. Language names show in their own script whatever the interface language.
- **Dates.** A transaction date is a calendar date, stored as that day at 00:00 UTC. "Today" and digests use the user's timezone (default: phone timezone, else Jakarta).
- **Jobs (Q35).** Two daily schedules on Vercel Hobby: midnight WIB (17:00 UTC) for exchange rates, the sync with the spreadsheets and reminder rows, and 12:00 WIB (05:00 UTC) for the digest. Each job is safe to run twice, protected by a secret, and records its run in `job_runs`. See [13 INTEGRATIONS](13-INTEGRATIONS.md).
- **Errors.** Validation errors are shown next to the field. Storage or network errors show a short message and are logged. Never show raw errors to the user.
- **Toasts.** One toast system (see [2 DESIGN](02-DESIGN.md)).
- **Phone and desktop (owner, 2026-12-05).** The server picks the UX by device, not by width: `lib/device.ts` reads the pinned cookie `prime_device`, then `Sec-CH-UA-Mobile`, then the user agent; tablets count as phones. `components/app-shell.tsx` reads it behind a Suspense boundary (no I/O, so the frame streams at once), renders the phone frame (tab bar, More page, no sidebar) or the desktop frame (sidebar), forces the sidebar's `isMobile`, and provides `useDevice()` to client parts. Screens call `getDevice()` and render `*.phone.tsx` or `*.desktop.tsx`, so a client module for the other device is never sent. See DESIGN.md §5.

---

## 8. Current codebase (updated 2026-12-04, after the template cleanup)
**Stack:** Next.js 16.5.0 (App Router, no `src/`), React 19.3, TypeScript strict, Tailwind 4, shadcn "base-maia" on `@base-ui/react` (its toast is the only toast system), next-themes, recharts, TanStack Table v9, zod 4, lucide. `cacheComponents`, `partialPrefetching` and `globalNotFound` are on, and `agentFeedback` makes `next dev` keep a managed block in the root `AGENTS.md` (committed). pnpm. Alias `@/*` points to the project root. TanStack Query 5, `uuid` (v7 ids) and `server-only` are installed (F3); Prisma 7 replaced `@supabase/supabase-js` on 2026-12-08 (docs/04-DATABASE.md §8). gsheet-orm (0.6.1) is installed from `github:mnugrohoe/gsheet-orm#claude`; `lib/db.ts` gives `defineModel` with the Prime defaults (`app_id`, UUID v7, id healing, `updated_at`, Tables only, no structure changes, 5-second read cache) and `defineShardedModel` for tabs split by year over the year spreadsheets (Q89); both are async getters, and the spreadsheets come from the Supabase `sheets` setting (Q98, `lib/sheets-config.ts`), and `lib/sheet-formulas.ts` holds the formula columns of each module (Q90). Node 22 or newer (`engines`). `sonner` and `dnd-kit` were removed with the demo files.

**Current structure**
```
app/
  [locale]/layout.tsx           root layout, providers only
  [locale]/page.tsx             redirects to /dashboard
  [locale]/(app)/layout.tsx     authenticated shell (components/app-shell.tsx)
  [locale]/(app)/dashboard/     -> features/dashboard (placeholder)
  [locale]/(app)/settings/      -> features/settings (placeholder)
  global-not-found.tsx
components/
  app-shell.tsx                 sidebar shell; the tab bar joins in the App shell task
  query-provider.tsx            TanStack Query provider, mounted in the root layout
  sidebar/                      takes locale, messages and a user prop (null until login)
  theme/, ui/
features/dashboard/, features/settings/
hooks/use-mobile.ts
lib/env.ts                      checked server env, per group
lib/prisma.ts                   server-only Prisma client (docs/04-DATABASE.md §8; supabase-js until 2026-12-08)
lib/id.ts                       newAppId() (UUID v7), appIdSchema
lib/action-result.ts            { ok, data } / { ok, error } and error codes
lib/query/                      TanStack Query client (browser) and per-request server client
lib/i18n/, lib/utils/
messages/en.json
proxy.ts
public/                         Prime logos and icons, site.webmanifest (AVIF icons)
```

**Still open from the first snapshot (2026-11-23)**
1. ✅ `/login` sits outside `(app)` (F5).
2. ✅ The sidebar user comes from the session; the skeleton shows while it streams in (F5).
3. Navigation points to routes that are built release by release.
4. The PWA manifest uses `.avif` icons. PNG icons are needed for reliable install (PWA task).
5. `hooks/use-mobile.ts` (shadcn) fails the `react-hooks/set-state-in-effect` lint rule. Fix it with the App shell task.

Fixed in the cleanup: demo pages and template components removed, one toast system, `module/` replaced by `features/`, `[locale]` routing, sidebar user no longer hardcoded, "Performance" removed from the navigation.

### Legacy spreadsheet (the migration source, not the new schema)
| Tab | Headers |
|---|---|
| Transaction | `TransId, Date, Person, Category, TransferType, Description, Curr, Amount, AmountIdr, Account, RecurringID, DebtID, AnalyticsAccount, GroupID` |
| Account | `Name, Curr, Amount, Amount IDR, Transfer Type, Limit / Target, Sisa Limit / Kekurangan Target, Remarks, Logo, Active` |
| Recurring | `ID, Name, Amount, Transfer Type, Category, Start_Date, End_Date, Recurring_Date, Recurring_Type, Account, Active, Paid Current Month, Remarks` |
| Debt | `ID, Date, Type, Name, Description, Amount, Account, Payment, Sisa, Active` |
| Analytics Account | `ID, Name, Amount` |
| ExchangeRate | `symbol, code, name, rate` |
| Category | `Name, Type, id` |

Legacy formula columns (`TransId`, `TransferType`, `Curr`, `AmountIdr`, account `Amount`, debt `Payment` and `Sisa`, recurring `ID`, `Active`, `Paid Current Month`) are recomputed by the migration script or by the app. They are not copied as formulas.
