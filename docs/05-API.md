# 5. API: server actions, route handlers and cron endpoints

**Status:** Contracts. R1 actions and the REST API are built; for later releases the names are plans and may change.
**Last updated:** 2026-12-10
**Related:** [3 ARCHITECTURE](03-ARCHITECTURE.md) · [4 DATABASE](04-DATABASE.md) · [11 AUTH & SECURITY](11-AUTH-SECURITY.md) · [13 INTEGRATIONS](13-INTEGRATIONS.md)

---

## 1. Conventions
- Reads are query functions (`*.queries.ts`, server only). Writes are server actions (`*.actions.ts`). Route handlers (`route.ts`) are thin and call a controller.
- Every action checks the session first. Admin-only actions also check the role.
- Input is validated with the entity's shared zod schema before anything is written.
- Every action returns `{ ok: true, data }` or `{ ok: false, error: { code, message, details? } }`.
- A successful write invalidates the entity's cache tag, and the client invalidates the matching TanStack Query key.
- Dates in and out are calendar dates (`yyyy-MM-dd`). Money is a number in the account currency.

### Error codes
| Code | Meaning |
|---|---|
| `UNAUTHENTICATED` | No valid session |
| `FORBIDDEN` | Role is not allowed |
| `VALIDATION` | Input rejected, `details` lists the fields |
| `NOT_FOUND` | Row not found (for example it was deleted by someone else) |
| `CONFLICT` | The row changed since it was read, retry with fresh data |
| `LINKED` | The row belongs to a fuel or maintenance log, `details` holds the source so the screen opens that form (Q63) |
| `RATE_MISSING` | No exchange rate stored for a currency |
| `LOCKED` | Account locked after failed logins |
| `SHEETS_BUSY` | Google's per-minute quota still refused after gsheet-orm's retries (Settings → Spreadsheets save and Sync now only); nothing is lost, try again in a minute |
| `STORAGE` | Sheets or Supabase failed, logged, no raw error shown |

---

## 2. Server actions by feature

### Foundation
| Feature | Actions and queries | Who |
|---|---|---|
| auth | `login`, `logout`, `requestPasswordReset(email)`, `resetPassword(token, newPassword)`, `requestUnlock(username)` (always answers "sent") | public (login and reset), member (logout) |
| users (members) | `listMembers`, `createMember` (username, name, role, person, email, starting password), `saveMember` (name, role, person, email, email alerts; a role change ends sessions), `setMemberLocked(id, locked)` (unlock closes open unlock requests), `resetMemberPassword(id, password)`, `endSessionsOf(id)` (raises `session_version`, Q78); `sendPasswordReset`. Refuses a change of your own role, locking yourself, and leaving no unlocked Admin or Developer | Admin, Developer |
| settings | `saveProfile` (name, language, timezone, number format), `saveAlerts` (email, receive email, daily digest push, instant push, to-do push), `changePassword` (current and new; raises `session_version`, so other devices sign out), `signOutOtherDevices`, `registerPushSubscription`, `removePushSubscription` (R2) | member |
| settings (app) | `saveSheets` (main and year spreadsheets; rejects overlapping years and spreadsheets the service account cannot open, `SHEETS_ACCESS`), `saveEmailSender` (address, name, on or off), later the AI provider list | Admin |
| settings (data) | `latestJobRuns`, `GET /api/export/data` (non-secret Supabase data as JSON) | Admin |

### R1
| Feature | Actions and queries |
|---|---|
| accounts | `listAccounts`, `listAccountsWithBalances`, `getAccountWithBalance(id)`, `saveAccount(appId | null, input)` (a new account may carry `openingBalance` and `openingDate`, written as an `Opening Balance` or `Opening Balance Out` row; the currency is fixed once rows exist), `setAccountActive(appId, active)`; `addAdjustment({ accountAppId, to, realBalance })` (R1.8: sums the account up to `to` from fresh rows and writes one `Adjustment In` or `Adjustment Out` row on `to` for the difference; `VALIDATION` with `realBalance: ["equal"]` when nothing differs, `NOT_FOUND` with `realBalance: ["category"]` when the category is missing). The page reads `getRangeSums(accountAppId, from, to, currency)` |
| categories | `listCategories` (keywords included), `saveCategory(appId | null, input)` (replaces the keywords; a keyword points to one category only; fixed names stay; the type never changes), `setCategoryActive` (archive or restore; fixed ones stay active, a group only after its children). No delete: a category is only archived (owner, 2026-12-07, [19 CATEGORIES](19-CATEGORIES.md)). `saveCategory` takes `parentAppId` (a group of the same type, one level deep, checked by `parentProblem`) and `remarks`. Transaction saves refuse a group for a new row (`categoryAppId: group`). Pure: `suggestCategory(description, categories, types)`, `mostUsed(categories, useCount, types)` |
| analytics-accounts | `listAnalyticsAccounts`, `saveAnalyticsAccount(appId | null, input)`, `setAnalyticsAccountActive` |
| transactions | `listTransactions(filter, cursor)`, `fetchTransactions(filter, cursor)` (the same as an action, for the client list), `getTransaction`, `getLedger` (per account balance and row count, per category use count, per analytics account sums), `createTransaction` (no transfer category), `createTransfer` (`from`, `to` and `fees` lines, one row each under one `group_id`; in one currency the from and to totals must match, two currencies go one to one; `VALIDATION` with `fields.to` `unbalanced`, `currencies` or `tooMany`), `createSplit` (2 to 20 lines, one `group_id`), `updateTransaction` (a transfer leg keeps its type), `updateTransfer(groupId, input)` and `updateSplit(groupId, input)` (a whole transfer or split from one form; the legs keep their ids and their recurring, debt and analytics links; a line with `appId` updates that row, a line without one is added, a row left out is deleted; `VALIDATION` with `fields.group ["shape"]` when the group is not that shape, `LINKED` when a log made it), `deleteTransaction`. Every write answers `VALIDATION` with `fields.categoryAppId`, `accountAppId` or `analyticsAccountAppId` (`missing`, `transfer`, `notTransfer`, `keepType`) when a link is unusable |
| exchange-rates | `getRates` (IDR per unit; IDR is always 1; the job writes them) |
| dashboard | `getDashboardSummary(month)` |

After `createTransaction`, `createTransfer` and `createSplit` succeed, the action sends the instant notice to other members with `instant_push` on (Q71). It runs after the response and never changes the result. Push ships in R2. The notice text is generic: "A new transaction was added" (Q75).

All ids in inputs and outputs are `app_id` values (UUID v7). Links are passed as `*_app_id`.

`deleteTransactions(items)` deletes the rows picked in the list (1 to 200, each a plain row or a whole transfer or split) and returns the deleted ids and a `skipped` count for rows made by a log or already gone, so one bad row never stops the rest.

`linkRows(items)` joins rows entered apart into one group (owner 2026-12-05), 2 to 20 rows in all: at most one picked row may already be in a group, and the others then join that group, counted whole. They must share a date, belong to no log, and make a transfer (balanced, as above) or a split by their category types. Only `group_id` is written; the answer has the rows, the new `groupId` and the `shape`. `VALIDATION` with `fields.group` `grouped`, `dates`, `shape`, `unbalanced` or `currencies`. `unlinkGroup(groupId)` clears `group_id` on every row of a group; `LINKED` when a log made one of them.

Rules of `updateTransaction` and `deleteTransaction`: if the row has a `source_type`, return `LINKED` so the screen opens the fuel or maintenance form (Q63). Deleting is a hard delete after a confirmation in the screen.

### R2
| Feature | Actions and queries |
|---|---|
| recurring | `listRecurring`, `createRecurring`, `updateRecurring`, `deleteRecurring`, `listPeriods(recurringId, range)` (status computed), `prefillPayment(recurringId)` (returns a draft for the transaction form, writes nothing) |
| debts | `listDebts`, `createDebt`, `updateDebt`, `deleteDebt` |
| reminders | `reminderStates(keys, userId)` (the lists are worked out live and joined to their rows), `markDone(reminderId)`, `markRead(reminderId)` |
| todos | `listTodos(filter)` (`ALL`, `MINE`, `OPEN`, `DONE`), `createTodo`, `updateTodo`, `setTodoStatus(todoId, status)` (sets or clears `completed_at`), `deleteTodo`. Create, a changed assignee, and completion send the to-do push after the response (Q81, Q82) |

### R3
| Feature | Actions and queries |
|---|---|
| assets | `listAssets`, `getAsset` (with timeline and cost per km), `createAsset`, `updateAsset`, `setAssetStatus` |
| maintenance | `listRules`, `createRule`, `updateRule`, `listMaintenanceLogs`, `createMaintenanceLog` (creates the expense), `updateMaintenanceLog`, `deleteMaintenanceLog` (updates or removes the expense) |
| tasks | `listTasks` (due and monitored maintenance items) |
| fuel | `listFuelTypes`, `saveFuelType`, `listFuelLogs`, `createFuelLog` (creates the expense, may update the fuel type price), `updateFuelLog`, `deleteFuelLog`, `nearestGasStation(lat, lng)` |
| vendors | `listVendors`, `createVendor`, `updateVendor` |

### R4
| Feature | Actions and queries |
|---|---|
| important-dates | `listDates`, `createDate`, `updateDate`, `deleteDate`, `createVehiclePresets(assetId)` |
| calendar | `getCalendar(month)` (recurring, planned entries, dates, maintenance) |
| budgets | `listBudgets`, `createBudget`, `updateBudget`, `deleteBudget` |
| reports | `cashFlowSummary`, `categoryVsBudget`, `accountsReport`, `analyticsReport`, `monthComparison`, `wealth` (baseline included, debt netting, Q65), `exportReportPdf(params)` |

### REST API (2026-12-07)
`createApiKey`, `revokeApiKey` (Settings → API keys, every user for themselves); for the API: `createTransactions` (bulk, all or none), `saveBudget`/`deleteBudget`, `saveRecurring`/`deleteRecurring`, `saveDebt`/`deleteDebt`, `saveExchangeRate`/`deleteExchangeRate` (Admin). The API runs these and the actions above as the key's user ([18 REST API](18-REST-API.md) §5).

### Later
`chatbot.send`, `chatbot.readReceipt`, `calendarSync.run`.

---

## 3. Route handlers
| Route | Method | Purpose | Auth |
|---|---|---|---|
| `/api/auth/signout` | GET | Deletes the session cookie and opens login. Used when a session is no longer valid (Q78). Signing out on purpose is the `logout` action | public |
| (server actions) | | `subscribePush`, `unsubscribePush`, `hasPushSubscription`, `sendTestPush` (`features/reminders`): no push route | session |
| `/api/export/data` | GET | Download non-secret Supabase data (Q51 d) | Admin |
| `/api/reports/pdf` | GET | Server-generated PDF (R4) | session |
| `/api/search?q=` | GET | The command palette's record search (R4.8): up to five transactions (from 1 January last year), assets and vendors each, as `{kind, url, label, detail}` | session |
| `/api/cron/midnight` | GET | Sync with the spreadsheets, exchange rates, auto-pay bills' payments, reminder rows, balance and wealth by day, the learned category words | cron secret |
| `/api/cron/lunch` | GET | Send the daily digest | cron secret |
| `/api/v1/{resource}`, `/api/v1/{resource}/{appId}` | GET, POST, PATCH, PUT, DELETE | The REST API for scripts and other apps: every feature, one item or up to 200, lists with filters ([18 REST API](18-REST-API.md)) | API key |
| `/api/v1/openapi.json` | GET | OpenAPI 3.1 description of the REST API | public |

Password reset and unlock pages are normal pages that call the actions above.

---

## 4. Cron endpoints
- Both endpoints require the header `Authorization: Bearer <CRON_SECRET>`. Vercel sends it when the `CRON_SECRET` environment variable exists (verify in the Vercel docs at setup).
- They are safe to run twice. Reminder rows are unique per source and due date.
- Each run writes a row to `job_runs` (start, end, status, details). Settings shows the last run.
- Midnight job order: update exchange rates, sync with the spreadsheets (`features/sync`: queued changes out, then each tab compared and hand edits in, the newer side winning, which also assigns missing `app_id` values; before the switch, the first import), then copy the lists into the older year spreadsheets (`lib/sheet-lists.ts`, Q101), then expire the spreadsheet cache, write the reminder rows (`features/reminders`, after the sync and auto pay so their payments count) and rebuild balance and wealth by day (`account_day`, `wealth_day`, `features/accounts/account-history.job.ts`) from every row at the new rates, in one transaction (`history_replace`). The same rebuild runs after each save that can move a balance (`historyChanged()`, migration 0014 keeps an older run from overwriting a newer one). A failed step is recorded and does not stop the later steps.
- Lunch job: build one digest per user who has push or email on, send, and write `notification_log`.
