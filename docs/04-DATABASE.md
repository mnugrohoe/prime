# 4. DATABASE: data dictionary

**Status:** The columns of the spreadsheet tabs and the Supabase tables. Tabs marked R3 or later are not built yet.
**Last updated:** 2026-12-10
**Related:** [1 PRD](01-PRD.md) · [3 ARCHITECTURE](03-ARCHITECTURE.md) · [5 API](05-API.md) · [9 SETUP](09-SETUP.md)

Items marked 🟡 are proposals.

---

## 1. Conventions 🟡
- One tab per entity. One header row. Headers in `snake_case` (`snake_case`, as in `account_app_id`). The tab name is the entity name below.
- Types: `text`, `integer`, `number`, `boolean` (TRUE or FALSE), `date` (a real date, shown as `dd/MM/yyyy`), `datetime`.
- Money is stored as a plain number. The `Rp 1.250.000` look is only a cell format. `curr` stores an ISO code (`IDR`, `USD`), and `Rp` is only for display (Q47).
- An empty cell means no value.
- **F** in the Formula column means the sheet shows the value as a visual aid. The app never writes it. The app computes the real value itself (Q44 b).
- **Every tab has `app_id` in its last column** (Q58, Q70, Q101): a permanent **UUID v7** written by the app, never a formula. It is the only key. Short sample values such as `A01` or `7f3a..` stand for UUID v7 values.
- **`updated_at`** (datetime) sits just before `app_id`, set by the app on each create and change (Q70). It is not repeated in the tables below.
- **Column order (Q101):** the columns people read and type come first, in the order of the tables below; the `*_app_id` link columns, `updated_at` and `app_id` come last. The models give that order, and `pnpm sheets:setup --yes` puts a tab in it (gsheet-orm `arrange()`); `pnpm sheets:check` reports a tab out of order.
- **Only `transaction` has a `readable_id`**: a formula of date plus row number for people, for example `2611231701`. It can change, so nothing links to it (Q70).
- **Links to category, account, recurring, debt and analytics_account are names people pick** (Q101, owner 2026-12-06, replaces the `<target>_name` helpers of Q74). The column is named after the target (`category`, `account`, ...) and has a dropdown of that Table's `name` column (gsheet-orm `dropdownFrom`), so a row can be typed in Sheets. Near the end of the row, `<target>_app_id` is a formula that looks the id up from the name; the app reads that id (Q64 b still holds for the app) and writes the name. So the `name` of these five Tables is unique, and renaming one in the app rewrites the name in every row that uses it (`renameLinked` in `lib/db.ts`). **Older year spreadsheets** (owner, 2026-12-06) hold only their transactions, so they get a copy of the lists from the main spreadsheet under the same Table names: `category` (name, type), `account` (name, curr), `analytics_account`, `recurring` and `debt` (name), `exchange_rate` (code, rate), each with `app_id`. Their dropdowns and id formulas read the copy. The main spreadsheet is the source: the copy is replaced whenever it differs, after a list is saved in the app, every midnight, and by `pnpm sheets:setup --yes` and `pnpm sheets:names --yes` (`lib/sheet-lists.ts`). Edit the lists in the app or in the main spreadsheet, never in a copy. Links to other Tables (asset, vendor, transaction, ...) still hold the `app_id`, with a `<target>_readable_id` helper for a transaction link (Q74). One-to-many links sit on the many side (Q72).
- `person` is a fixed enum in the app (`Suami`, `Istri`, `Bersama`, `Kids`), stored as text, not a tab (Q76).

## 2. Formula columns (visual aids only, Q44 b) ✅
| Tab | Formula columns | Meaning |
|---|---|---|
| transaction | `readable_id`, `type`, `curr`, `amount_idr`, the five `*_app_id` links | `readable_id` = date plus row number, `type` from the category, `curr` from the account, `amount_idr` = signed amount x current rate, each `*_app_id` looked up from the name in its link column |
| category_keyword, budget | `category_app_id` | looked up from `category` |
| recurring | `category_app_id`, `account_app_id`, `debt_app_id` | looked up from the names |
| fuel_log, maintenance_log, asset | `transaction_readable_id` | lookup of the linked transaction's `readable_id` |
| account | `balance`, `balance_idr`, `remaining` | `balance` = sum of signed transactions of the account, `balance_idr` = balance x current rate, `remaining` = limit or target minus balance |
| debt | `payment`, `remaining`, `active`, `account_app_id` | `payment` = sum of transactions with this debt id, `remaining` = amount minus payment, `active` = remaining above 0 |
| analytics_account | `total` | sum of `amount_idr` of its transactions |
| recurring | `active` | no end date, or end date not passed |
| all others | none | |

The app does not read these columns for its own results. It computes balances, IDR values and payment status from the raw rows. The one exception is the `*_app_id` link formulas (Q101): they are how the app learns which row a name points to.

**Formula definitions (Q90).** The formulas of every module are defined once, in `lib/sheet-formulas.ts`, in the Table format of the sheet: `{column}` is that column's cell in the same row, other Tables are read by structured reference (`category[name]`), and the separator is the `in_ID` `;`. A model spreads its module's entry into its schema, for example `defineModel("transaction", { ..., ...sheetFormulas.transaction })`, and gsheet-orm (0.6.0 `formula` fields) writes these formulas into every row the app adds. Every formula starts with `=IF(app_id="";"";…)`, so a row without an id shows blanks. Example, `transaction.type`: `=IF(W7="";"";XLOOKUP(C7;category[name];category[type];""))`, and `transaction.category_app_id`: `=IF(W7="";"";IF(C7="";"";XLOOKUP(C7;category[name];category[app_id];"")))`. `readable_id` is `TEXT(date;"yymmdd")&TEXT(ROW();"0000")`. Account `remaining` is `credit_limit + balance` for `CREDIT_CARD` (spending makes the balance negative) and `target - balance` for `SAVINGS`.

**Formula row.** Row 2 of each Table with formula columns holds the same formulas and nothing else, so a row someone adds in Sheets copies them. gsheet-orm never reads a row that holds only formula results, and never gives it an id (0.6.1). The first row the app adds to a Table fills that row (its formulas are written again from `lib/sheet-formulas.ts`), and deleting a Table's last row clears the values and keeps the formulas (0.5.5), so the formula row comes back.

**Column types and formats.** In a Sheets Table the column type decides the display format, and the `DATE` type always shows `M/d/yyyy`. So text columns use `TEXT`, booleans `BOOLEAN`, fixed lists `DROPDOWN`, and date, datetime and number columns have no column type and carry a cell format: `dd/MM/yyyy`, `dd/MM/yyyy HH:mm`, `"Rp "#,##0` for IDR amounts, `#,##0.00` for amounts in the account currency.

Sign rule: `INCOME`, `TRANSFER_IN` and `OFFICE_INCOME` add. `EXPENSE`, `TRANSFER_OUT` and `OFFICE_EXPENSE` subtract. Report totals only use categories with `in_reports` = TRUE. Office rows count in account balances, but not in wealth or normal reports (Q59). See the table in section 5.

## 3. Sheets tabs

**transaction** (R1)
| Column | Type | Required | Formula | Rule |
|---|---|---|---|---|
| date | date | yes | | date only |
| person | text | yes | | `Suami`, `Istri`, `Bersama`, `Kids` |
| category | text | yes | | category name, picked from a dropdown (Q101) |
| type | text | | F | `EXPENSE`, `INCOME`, `TRANSFER_IN`, `TRANSFER_OUT`, `OFFICE_INCOME`, `OFFICE_EXPENSE` |
| description | text | | | free text, feeds the keyword dictionary |
| curr | text | | F | from the account |
| amount | number | yes | | always above 0 |
| amount_idr | number | | F | signed, at the current rate |
| account | text | yes | | account name, dropdown |
| recurring | text | | | recurring name, dropdown (many payments to one bill) |
| debt | text | | | debt name, dropdown (many rows to one debt) |
| analytics_account | text | | | analytics account name, dropdown |
| readable_id | text | | F | formula date plus row number, for people only, not a key |
| group_id | text | | | links legs of a transfer or split: a new UUID shared by the legs |
| source_type | text | | | `FUEL_LOG` or `MAINTENANCE_LOG` when the row was created by that log (Q63) |
| source_app_id | text | | | `app_id` of that log |
| category_app_id, account_app_id, recurring_app_id, debt_app_id, analytics_account_app_id | text | | F | the id of the row named in the link column; what the app reads |
| app_id | text | yes | | UUID v7, written by the app |

Sample rows (the Q31 cash withdrawal; other formula columns left out):
```
date       | person | category     | amount | account    | readable_id | group_id | category_app_id | account_app_id | app_id
23/11/2026 | Suami  | Transfer Out | 100000 | Mandiri    | 2611231701  | 5c1e..   | c0a1..          | a001..         | 7f3a..
23/11/2026 | Suami  | Transfer In  | 100000 | Cash Suami | 2611231702  | 5c1e..   | c0a2..          | a002..         | 9b2d..
```
The two legs share one new UUID v7 in `group_id` 🟡. `readable_id` can change later. `app_id` and `group_id` never do.
A transfer group may hold more than two rows (owner 2026-12-05): one or more Transfer Out rows, one or more Transfer In rows, and expense rows for fees paid for it. In one currency the out rows add up to the in rows; fees are not counted. Two currencies are one out row and one in row. Rows entered apart can be joined later (`linkRows`, which writes only `group_id`) and separated again (`unlinkGroup`).

**account** (R1)
| Column | Type | Required | Formula | Rule |
|---|---|---|---|---|
| app_id | text | yes | | UUID v7 |
| name | text | yes | | unique, for example `Mandiri`, `Cash Suami` |
| curr | text | yes | | `IDR` or `USD` |
| type | text | yes | | `CASH`, `BANK`, `EWALLET`, `CREDIT_CARD`, `SAVINGS` |
| person | text | | | optional owner: `Suami`, `Istri`, `Bersama`, `Kids` (Q85). For filters and the report person filter |
| balance | number | | F | in the account currency |
| balance_idr | number | | F | at the current rate |
| credit_limit | number | | | only `CREDIT_CARD` |
| statement_day | integer | | | 1 to 31, only `CREDIT_CARD` |
| due_day | integer | | | 1 to 31, only `CREDIT_CARD` |
| target | number | | | only `SAVINGS` (goal or emergency fund) |
| remaining | number | | F | limit or target minus balance |
| logo | text | | | card brand and network: empty (match the name), `<brand>`, another bank's website such as `bsi.co.id` (2026-12-06), each optionally followed by `/<network>`, or `/<network>` alone; ids in `lib/account-brands.ts` and `lib/card-networks.ts` (2026-12-05) |
| color | text | | | the owner's card color `#rrggbb`, empty for the brand's; tuned per theme before use, never drawn raw (2026-12-05). Added with `pnpm sheets:setup --yes` |
| remarks | text | | | |
| active | boolean | yes | | default TRUE |

Sample: `A01 | Mandiri | IDR | BANK | 4500000 | 4500000 | | | | | | landmark | | TRUE`

**category** (R1)
| Column | Type | Required | Formula | Rule |
|---|---|---|---|---|
| app_id | text | yes | | UUID v7 |
| name | text | yes | | unique |
| type | text | yes | | the six types of Q46 |
| in_reports | boolean | yes | | FALSE for opening balance, transfers and office categories. TRUE for adjustments (Q48) and loan categories (Q61) |
| in_wealth | boolean | yes | | FALSE only for office categories. TRUE for Opening Balance (initial baseline), transfers, adjustments and loans (Q65) |
| parent | text | | | the group's name, a dropdown of category names (Q101). Same type, top level, not fixed; one level deep (owner, 2026-12-07) |
| remarks | text | | | what it is for, at most 300 characters |
| icon | text | | | a lucide icon name from `features/categories/category.icons.ts`; empty shows the default for the name (owner 2026-12-10, migration 0004) |
| active | boolean | yes | | default TRUE. FALSE is archived: a category is never deleted, so old rows keep it (owner, 2026-12-07). A group is archived after its children |
| parent_app_id | text | | F | `parent`'s id, looked up by name |

Migration 0017 adds `parent`, `remarks` and `parent_app_id` to `data_category`; `pnpm sheets:setup --yes` adds them to the Table. Renaming a group rewrites its children's `parent` (`nameLinks`). The target set, what each is for and its keywords: [19 CATEGORIES](19-CATEGORIES.md), from `features/categories/category.plan.ts`.

Fixed categories 🟡: `Opening Balance` (INCOME, in_reports FALSE), `Transfer Out`, `Transfer In` (in_reports FALSE), `Adjustment In` (INCOME) and `Adjustment Out` (EXPENSE) (in_reports TRUE), `Loan Income` (INCOME) and `Loan Expense` (EXPENSE) (in_reports TRUE), `Office Income` (OFFICE_INCOME) and `Office Expense` (OFFICE_EXPENSE) (both flags FALSE), `Fuel` (EXPENSE, the fuel log writes here; it replaced Transportation/Travel on 2026-12-07, which became the ordinary Ride-hailing & Transit). A fixed category is never a group.
Sample: `C03 | Groceries | EXPENSE | TRUE | TRUE`

**category_keyword** (R1) 🟡
`keyword | category | category_app_id (F) | app_id`. Sample: `indomaret | Groceries | C03 | K01`. Used before any AI fallback.

**exchange_rate** (R1)
| Column | Type | Rule |
|---|---|---|
| app_id | text | UUID v7 |
| code | text | `IDR`, `USD`, unique |
| name | text | for example `US Dollar` |
| symbol | text | for example `$`, `Rp` |
| rate | number | 1 unit of `code` in IDR. `IDR` is 1 |
| updated_at | datetime | set by the midnight job. On an error the old rate and date stay |

Sample: `USD | US Dollar | $ | 16200 | 27/11/2026 00:00`

**budget** (R4)
`category | amount_idr | start_date | end_date | category_app_id (F) | app_id`. The amount is per month, and one row covers every month from `start_date` to `end_date` (Q49). Dates align to whole calendar months, an empty `end_date` is open-ended, and overlapping rows for one category resolve to the row with the latest `start_date` (Q62; not built yet, they add up for now). Sample: `B01 | C03 | 2500000 | 01/11/2026 | 30/04/2027`

**recurring** (R2)
| Column | Type | Required | Formula | Rule |
|---|---|---|---|---|
| app_id | text | yes | | UUID v7 |
| name | text | yes | | |
| amount | number | yes | | expected amount, above 0 |
| is_variable | boolean | yes | | TRUE when the real amount changes (electricity) |
| category | text | yes | | category name, dropdown |
| account | text | yes | | default account for "Pay bill", dropdown |
| recurring_type | text | yes | | `DAILY`, `WEEKLY`, `MONTHLY`, `YEARLY` |
| recurring_interval | integer | yes | | above 0, default 1 |
| recurring_schedule | text | | | `null` (daily), 1 to 7 (weekly), 1 to 31 (monthly), `MM-DD` (yearly) |
| start_date | date | yes | | |
| end_date | date | | | expires after this date |
| remind_schedule | text | | | `7,3,1` or `every:2x3` (Q86) |
| debt | text | | | debt name, dropdown, for installments |
| remarks | text | | | |
| active | boolean | | F | |
| category_app_id, account_app_id, debt_app_id | text | | F | ids looked up from the names |
| auto_pay | boolean | | | TRUE when the bill is paid by itself (a credit card charge): the midnight job records each payment on its due day, for periods due in the last 7 days (owner 2026-12-09, migration 0003) |

No status column: `PAID`, `UNPAID`, `OVERDUE`, `SKIPPED` are computed by the app (Q54).
Sample: `R01 | Internet | 450000 | FALSE | Internet | Mandiri | MONTHLY | 1 | 5 | 01/01/2026 | | 3,1 | | | TRUE`

**debt** (R2)
| Column | Type | Formula | Rule |
|---|---|---|---|
| app_id | text | | UUID v7 |
| date | date | | start date |
| type | text | | `BORROWED` (label Borrowed, `id`: Hutang) or `LENT` (label Lent, `id`: Piutang) (Q61, Q66) |
| name | text | | |
| description | text | | |
| amount | number | | principal |
| account | text | | account name, dropdown: where the money came from or went |
| initial_transaction_app_id | text | | optional: the transaction that recorded the money borrowed or lent (Q72) |
| initial_transaction_readable_id | text | F | helper lookup |
| payment | number | F | sum of linked repayment rows |
| remaining | number | F | principal minus repayments (Q66) |
| active | boolean | F | remaining above 0 |
| remarks | text | | |
| account_app_id | text | F | id looked up from `account` |

**analytics_account** (R1)
`app_id | name | budget_idr (optional) | total (F) | start_date | end_date | active | remarks`. A cross-category tag for a project or event. Sample: `AN01 | Family trip | 8000000 | 3200000 | 20/12/2026 | 27/12/2026 | TRUE |`

**asset** (R3)
| Column | Type | Required | Rule |
|---|---|---|---|
| app_id | text | yes | UUID v7 |
| name | text | yes | |
| type | text | yes | `PROPERTY`, `VEHICLE`, `GADGET`, `APPLIANCE` |
| purchase_date | date | | |
| purchase_price_idr | number | | |
| transaction_app_id | text | | the purchase transaction (Q70) |
| transaction_readable_id | text | | formula lookup of its `readable_id` |
| current_value_idr | number | | manual |
| location | text | | |
| serial_number | text | | |
| warranty_end | date | | |
| owner | text | | person |
| plate_number | text | | `VEHICLE` only |
| status | text | yes | `ACTIVE`, `SOLD`, `DISPOSED` |
| sold_date | date | | |
| sold_price_idr | number | | |
| remarks | text | | |

Sample: `AS01 | Honda Brio | VEHICLE | 15/03/2022 | 190000000 | TRX... | 150000000 | Garage | | | Suami | B 1234 XYZ | ACTIVE | | | `

**maintenance_rule** (R3) — separate tab
| Column | Type | Rule |
|---|---|---|
| app_id | text | UUID v7 |
| asset_app_id | text | required |
| name | text | for example `Oil change` |
| interval_months | integer | optional |
| interval_km | integer | optional. If both are set, whichever comes first |
| estimated_cost_idr | number | optional, feeds the forecast |
| vendor_app_id | text | optional preferred provider |
| remind_schedule | text | |
| notes | text | parts and consumables as plain text |
| active | boolean | |

Sample: `MR01 | AS01 | Oil change | 6 | 10000 | 450000 | V01 | 14,7,1 | Oil 5W-30, filter OEM | TRUE`

**maintenance_log** (R3, Q73: covers vehicles and appliances)
`app_id | asset_app_id | rule_app_id | date | odometer_km (mandatory for vehicles only, Q56) | cost_idr | vendor_app_id | account_app_id | transaction_app_id (created expense) | transaction_readable_id (F) | notes`
Next due is counted from this `date` and `odometer_km`. Sample: `ML01 | AS01 | MR01 | 10/10/2026 | 48200 | 450000 | V01 | e41c.. | Oil and filter`

**fuel_type** (R3) `app_id | name | price_per_liter | updated_at`. Sample: `FT01 | Pertamax | 12400 | 27/11/2026`

**fuel_log** (R3)
| Column | Type | Rule |
|---|---|---|
| app_id | text | UUID v7 |
| asset_app_id | text | the vehicle |
| date | date | default today |
| time | text | default now (HH:mm) |
| odometer_km | integer | mandatory, helper "last odometer: ... km" |
| fuel_type_app_id | text | |
| price_per_liter | number | filled from the fuel type; editing updates the fuel type price |
| total_cost | number | linked both ways with liters |
| liters | number | linked both ways with total cost |
| is_full_tank | boolean | for full-to-full KM per liter |
| gas_station | text | detected from location, manual override |
| account_app_id | text | the payment account, required (Q55) |
| transaction_app_id | text | the expense created in `Fuel` (Q55). Editing or deleting the log updates or removes it (Q63) |
| transaction_readable_id | text | formula lookup of its `readable_id` |

KM per liter is computed in the app between two full-tank entries.

**vendor** (R3)
`app_id | name | type | phone | address | notes | active`. Sample: `V01 | Bengkel Maju | WORKSHOP | 0812xxxx | Jl. Mawar 5 | Brio specialist | TRUE`

**important_date** (model and rules in R3.7 for vehicle presets, screen in R4.1, Q87)
| Column | Type | Rule |
|---|---|---|
| app_id | text | UUID v7 |
| title | text | |
| kind | text | `BIRTHDAY`, `DOCUMENT`, `VEHICLE_TAX`, `VEHICLE_PLATE`, `INSURANCE`, `OTHER` |
| date | date | the first or next date |
| repeat | text | `NONE` or `YEARLY` |
| repeat_every_years | integer | default 1 (5 for the plate) |
| asset_app_id | text | optional link |
| remind_schedule | text | `7,3,1` or `every:2x3` (Q86) |
| user_ids | text | comma list of Supabase user ids to remind |
| analytics_account_app_id | text | optional, for event spending |
| notes | text | |
| active | boolean | |

Sample: `D01 | Istri birthday | BIRTHDAY | 14/02/1990 | YEARLY | 1 | | 7,1 | u-istri,u-suami | | | TRUE`

**todo** (R2, Q81, Q82)
| Column | Type | Required | Formula | Rule |
|---|---|---|---|---|
| app_id | text | yes | | UUID v7 |
| title | text | yes | | short task text |
| notes | text | | | optional |
| assignee | text | yes | | `Suami`, `Istri`, `Bersama`, `Kids` (the person enum, Q76). Default: the person of the login that adds it, `Bersama` for admin |
| due_date | date | | | optional calendar date |
| status | text | yes | | `OPEN` or `DONE` |
| completed_at | datetime | | | set by the app when the status becomes `DONE`, cleared when it is reopened |

Sample: `T01 | Buy gas refill | 3 kg tabung | Suami | 06/12/2026 | OPEN | | 04/12/2026 09:12`

## 4. Supabase tables 🟡
| Table | Columns |
|---|---|
| users | `id` (uuid), `username` (unique, lowercase `a-z 0-9 . _ -`, 3 to 32), `display_name`, `password_hash`, `role` (`DEVELOPER`, `ADMIN`, `MEMBER`, migration 0007), `person` (`Suami`, `Istri`, `Kids`, null for an Admin or Developer), `debug_mode` (Developer only), `email`, `receive_email` (opt-in), `receive_push`, `instant_push` (Q71), `todo_push` (Q82, default on; `receive_push` and `instant_push` also default on, `receive_email` off), `timezone`, `locale`, `number_format` (`id` = 1.250.000,50 or `en` = 1,250,000.50, default `id`), `failed_attempts`, `locked_at`, `session_version` (integer, default 1, Q78), `created_at`, `last_login_at` |
| password_reset_tokens | `id`, `user_id`, `token_hash`, `expires_at`, `used_at` |
| unlock_requests | `id`, `user_id`, `created_at`, `handled_by`, `handled_at`. At most one open request (`handled_at` null) per user |
| push_subscriptions | `id`, `user_id`, `endpoint`, `p256dh`, `auth`, `user_agent`, `created_at`, `session_id` (the device's `sessions` row, migration 0007) |
| sessions | `id`, `user_id`, `created_at`, `expires_at`, `last_seen_at`, `user_agent`, `ip`, `city`, `region`, `country`, `revoked_at`. One per signed-in device (11 AUTH & SECURITY §3); not part of the data download |
| reminders | `id`, `source_type` (`RECURRING`, `CARD_DUE` from migration 0006, `MAINTENANCE`, `IMPORTANT_DATE`), `source_id`, `due_date`, `title`, `status` (`PENDING`, `DONE`, `SKIPPED`), `done_by`, `done_at`, `created_at`. Unique on `source_type` + `source_id` + `due_date` so a job can run twice safely |
| reminder_reads | `reminder_id`, `user_id`, `read_at` |
| webauthn_credentials | `id`, `user_id`, `credential_id` (unique), `public_key`, `counter`, `transports`, `device_name`, `created_at`, `last_used_at`. App lock passkeys (L1) |
| schema_migrations | `name`, `applied_at`: written by the old migration runner up to 0017; kept as the record. Prisma's `_prisma_migrations` (row security on) took over on 2026-12-08 (§8) |
| notification_log | `id`, `user_id`, `channel` (`PUSH`, `EMAIL`), `kind` (`DIGEST`, `INSTANT`, `TODO`, `RESET`, `UNLOCK`, `OVERDUE`, `DATE`, `TEST` from migration 0009, `WELCOME` from migration 0010), `sent_at`, `status`, `error` |
| job_runs | `id`, `job` (`MIDNIGHT`, `LUNCH`), `started_at`, `finished_at`, `status`, `details`. Feeds the "last run" line in Settings → Developer |
| app_logs | `id`, `created_at`, `level` (`error`, `warn`, `info`), `context`, `message`. Server errors behind a `STORAGE` answer (`storageFailed`), shown in Settings → Developer. Context and error message only, never input values or personal data |
| app_settings | `key`, `value`, `updated_at`, `updated_by`. Keys: `sheets` (the main spreadsheet id and the year spreadsheets `{spreadsheetId, years, label}`, Q98; an empty main id means "use the latest year spreadsheet": the one with an empty "to", else the newest. That is the default, a switch in Settings → Spreadsheets (Q102). Saving refuses with `NO_LISTS` when the main spreadsheet would move from one holding the `account` and `category` Tables to one without them), `email_enabled`, `email_sender_address`, `email_sender_name`, `data_master` ('sheets' until the first import, then 'supabase'), `data_sync` (the last sync run, for Settings); later the AI provider list. Each key has a zod schema in `lib/app-settings.ts`. Secrets (App Password, service account key, API keys) stay in environment variables (Q52) |
| account_day | `account_app_id`, `day` (date), `balance`, `wealth` (both in the account currency; `wealth` sums only rows whose category has `in_wealth`). One row per account and day that had rows, the running total at the end of that day. Migration 0013 |
| wealth_day | `day` (date, key), `value_idr`. Wealth at the end of every day from the first row, at the rates of that night (Q30, Q65 without debt netting until debts are built). Migration 0013 |
| history_run | `id` (always 1), `started_at`: when the last written history rebuild started reading. `history_replace` drops a run that started earlier, so overlapping rebuilds after saves never put older days back. Migration 0014 |
| data_* | one table per Sheets tab with the model's columns plus `synced_at` (last match with its spreadsheet row, null: never) and `sheet_hash` (the spreadsheet values then), primary key `app_id` (the link names of Q101 since migration 0012). Supabase first (owner, 2026-12-06, migration 0015 renamed them from `mirror_*`): the app reads and writes them once `data_master` is 'supabase', and the spreadsheets are kept in step (docs/03-ARCHITECTURE.md §5). `data_replace` fills one table in a transaction (the first import), `sync_mark` records matches |
| api_keys | `id`, `name`, `prefix` (first 12 characters), `key_hash` (SHA-256 hex, unique), `role`, `access` (`read`, `write`), `created_by`, `created_at`, `expires_at` (null: never), `last_used_at`, `revoked_at`, `revoked_by`. REST API keys; the key itself is never stored. Migration 0016 |
| api_rate | `key_id`, `window_start`, `hits`: requests per key per minute, counted by `api_hit`; windows older than a day go. Migration 0016 |
| api_requests | `key_id`, `method`, `path`, `status`, `items`, `ms`, `created_at`: every write made with a key, kept 90 days (midnight job). Migration 0016 |
| sync_outbox | `id`, `tab`, `app_id`, `op` (`save`, `delete`, `rename`), `hint` (the partition date of the spreadsheet copy), `payload` (`{from, to}` of a rename), `queued_at`, `claimed_at`, `tries`, `last_error`. Changes waiting for the spreadsheets; `sync_claim` takes a batch, a claim older than five minutes is free again. Migration 0015 |
| change_log | `id`, `at`, `table_name`, `row_app_id`, `op` (`create`, `update`, `delete`, `replace`), `before`, `after` (an update keeps only the changed columns), `source` (`web`, `api`, `sheet`, `system`, `unknown`), `user_id`, `key_id`. The change history (owner, 2026-12-14): a trigger on every `data_*` table writes it; formula columns, sync stamps and renames of a linked row are not changes. Kept 365 days. Prisma migration 0005; `log_change` closed to anon and authenticated in 0014 |
| write_queue | `id`, `tab`, `op` (`create`, `update`, `delete`), `payload` (the rows, or the ids with the change, as the table holds them), `queued_at`, `claimed_at`, `tries`, `last_error`. The write journal (owner, 2026-12-09): a save is written here, then applied with its removal in one transaction; what failed for a passing reason waits for a replay, up to five tries. `write_claim` takes a batch; only the server may call it (anon and authenticated closed in Prisma migration 0014). Prisma migration 0002 ([3 ARCHITECTURE](03-ARCHITECTURE.md) §5) |

---

## 5. Rules in one place

### Which rows count where
| Row kind | In account balance | In wealth | In normal reports |
|---|---|---|---|
| Normal `EXPENSE` and `INCOME` | yes | yes | yes |
| `Opening Balance` row (initial baseline only) | yes | yes | no |
| `TRANSFER_IN` and `TRANSFER_OUT` | yes | yes | no |
| `Adjustment In` and `Adjustment Out` | yes | yes | yes |
| `OFFICE_INCOME` and `OFFICE_EXPENSE` | yes | no | no |
| `Loan Income` and `Loan Expense` | yes | yes, with debt netting below | yes |

### Money rules
- `amount` is always above 0. The sign comes from the type: `INCOME`, `TRANSFER_IN` and `OFFICE_INCOME` add, `EXPENSE`, `TRANSFER_OUT` and `OFFICE_EXPENSE` subtract.
- IDR value of any row = signed amount times the current rate of its currency (Q30). IDR has rate 1.
- Sums, balances and a reconcile difference round to two decimals in every currency (`roundMoney`), so sen on a bank statement match (owner, 2026-12-08).
- Account balance = sum of its signed rows, in the account's own currency.
- Wealth = IDR value of all rows whose category has `in_wealth` TRUE, minus the open remaining of `BORROWED` debts, plus the open remaining of `LENT` debts (Q60, Q65). Example: borrowing Rp 10.000.000 adds 10.000.000 cash and 10.000.000 open debt, so wealth does not change.

### Recurring status (computed by the app, never stored)
- A payment belongs to the period that contains its date (Q54). A period is overdue when its due date has passed unpaid. A period before the latest paid period is `SKIPPED`.
- Debt: for `BORROWED`, income rows with the debt link are money received and expense rows are repayments. For `LENT`, expense rows are money lent and income rows are repayments received. Remaining = principal minus repayments (Q66).

### Maintenance and fuel
- Next due for a rule is counted from the real completion date and odometer of the last log, whichever of months or KM comes first.
- KM per liter is computed between two full-tank fuel entries (Q40).
- Fuel and maintenance logs create an `EXPENSE` row linked by `source_type` and `source_app_id`. Editing or deleting the log updates or removes that row. Opening that row in the app opens the log form (Q63).

### Budget
- A row covers every month from `start_date` to `end_date`. If rows overlap for one category, the latest `start_date` wins (Q62).

---

## 6. Open points in the dictionary
None. Settled on 2026-12-04:
- Reminder schedule text (Q86): `7,3,1` means 7, 3 and 1 days before the due date. `every:2x3` means every 2 days, 3 times, ending on the due day: 4, 2 and 0 days before (owner, 2026-12-15). A card is paid once the money paid into it since its statement day covers what was owed on that day; without a statement day, once it owes nothing (owner, 2026-12-15). Both are valid in every `remind_schedule` column and are picked in a form.
- Account owner (Q85): optional `person` column on `account`.

## 7. Legacy migration mapping (F13)
`pnpm migrate-legacy` (`scripts/migrate-legacy.mts`) reads the legacy tabs and writes the Prime Tables of the spreadsheets in Settings. Dry run by default; `--apply` writes into empty Tables only and then compares every account balance with the legacy `Amount`; `--delete-legacy` also deletes the migrated legacy tabs, only when they sit in the target spreadsheet. Every row gets a new UUID v7 `app_id`, and links by name become links by `app_id`. Run on the development copy on 2026-12-05: 1,721 transactions, 36 categories, 15 accounts, 14 bills, 4 debts, 3 analytics accounts, 5 budgets, 2 rates; all 15 balances matched.

| Legacy | Prime | Rule |
|---|---|---|
| Category `Name`, `Type` | `category` | `Expense` → `EXPENSE`, `Income` → `INCOME`, `Transfer In/Out` → `TRANSFER_IN/OUT`, `Office Income/Expense` → `OFFICE_*`. `in_reports` FALSE for transfer, office and opening balance; `in_wealth` FALSE for office. The old `id` (UUID v4) is dropped |
| `Opening Ballance Plus` / `Min` | `Opening Balance` (INCOME) / `Opening Balance Out` (EXPENSE) | Same sign as before. The second one is new: a negative opening balance (credit card) needs a subtracting category |
| `Income Adjustment` / `Expense Adjustment` | `Adjustment In` / `Adjustment Out` | The fixed names; in reports (Q48) |
| `Transportation / Travel` | `Transportation/Travel` | The name at migration time; the restructure of 2026-12-07 replaced it ([19 CATEGORIES](19-CATEGORIES.md)) |
| Account `Curr` | `curr` | `Rp` → `IDR`, `$` → `USD` |
| Account `Transfer Type` | `type` | `Debit` → `BANK`, `Cash` → `CASH`, `Tabungan` → `SAVINGS`, `Kredit` → `CREDIT_CARD` |
| Account `Limit / Target` | `credit_limit` or `target` | By type |
| Account name | `person` | `Suami` or `Istri` when the name holds it (Cash Suami, Pluang Istri); otherwise empty |
| Account `Logo` (an `IMAGE` formula, `#REF!` outside the browser), `Amount`, `Amount IDR`, `Sisa …` | dropped | Logos are picked again in the app; balances are formulas now |
| ExchangeRate | `exchange_rate` | Copied |
| Analytics Account `ID`, `Name` | `analytics_account` | `start_date` = the first linked transaction; `Amount` (a total) dropped |
| Debt `Hutang` / `Piutang` | `type` `BORROWED` / `LENT` | `initial_transaction_app_id` = the linked row on the debt date that moves money in the principal's direction, so it is not counted as a repayment |
| Recurring | `recurring` | `Monthly` → `MONTHLY`, interval 1, `Recurring_Date` → `recurring_schedule`. `debt_app_id` when every payment of the bill is linked to one debt (installments). `Active` and `Paid Current Month` dropped (computed) |
| Budgeting (one row per month) | `budget` | Consecutive months with the same amount become one row, from the first day of the first month to the last day of the last |
| Transaction `TransId` | dropped | `readable_id` is a formula now (date plus row) |
| Transaction `Date` (serial), `Person`, `Description`, `Amount` | `date`, `person`, `description`, `amount` | Calendar date at 00:00 UTC; amount rounded to cents |
| Transaction `Category`, `Account`, `RecurringID`, `DebtID`, `AnalyticsAccount` | the `*_app_id` links | By name or legacy id |
| Transaction `GroupID` | `group_id` | One new UUID v7 per legacy group. Loose transfers are paired too when certain: on one date, exactly one transfer out and one transfer in of the same amount on two accounts (126 pairs on the development copy) |
| `TransferType`, `Curr`, `CalcAmount` / `AmountIdr` | dropped | Formulas from the category and account |
| Person tab | none | A fixed list in the app (Q76) |

Production was migrated in place on 2026-12-05 (F13). The note below describes the script's limit: the legacy 2025 and 2026 files are separate spreadsheets, and the 2026 file opens with `Opening Ballance` bridge rows that repeat the 2025 closing balance. Running both into one set of Tables needs those bridge rows dropped ([3 ARCHITECTURE](03-ARCHITECTURE.md) "One-time migration"); the script handles one legacy file today.

## 8. Prisma (owner, 2026-12-08)
The app reads and writes Supabase through Prisma 7 (`@prisma/client` with `@prisma/adapter-pg`), and Prisma owns the migrations.
- **Schema.** `prisma/schema.prisma` was pulled from the development database (`prisma db pull`); one model per table, named as the table. Expression indexes (`users_email_key` on `lower(email)`), check constraints, row security and the database functions are not in it: they live in the migrations' SQL.
- **Migrations.** `prisma/migrations/0000_baseline` is the 17 earlier SQL migrations unchanged; `0001_prisma_migrations_rls` turns row security on for `_prisma_migrations`. How to add one: [9 SETUP](09-SETUP.md) §3. A new table always gets `enable row level security` without policies.
- **Client.** `lib/prisma.ts` (server-only) connects as the database owner through the pooler: `DATABASE_URL`, or `SUPABASE_DB_URL` on a computer. It is generated into `lib/generated/prisma` (not committed; `postinstall` and `pnpm db:generate` write it) with `.ts` imports, so the node scripts load it too (`scripts/script-db.mts`).
- **Plain rows.** Prisma returns Dates, `Decimal` and `BigInt`; the code reads days as `yyyy-MM-dd`, times as ISO text and numbers as numbers, as supabase-js gave them. `lib/prisma-rows.ts` converts both ways with the column kinds of `lib/prisma-fields.ts`, written from the schema by `pnpm db:generate` (a test fails when it is older than the schema). It also turns the data store's filters into a Prisma `where`, and orders put nulls last only on columns that can be empty.
- **Data tables.** `lib/data-store.ts` reaches a `data_<tab>` model by name. The sheet pull's insert-or-update of many rows is one SQL statement (`lib/prisma-sql.ts`, `jsonb_populate_recordset`, identifiers checked); the functions `history_replace`, `data_replace`, `sync_claim`, `sync_mark`, `api_hit` and `record_login_failure` are called with `$queryRaw` and bound values.
- A JSON column set to null on a write is left out (Prisma takes no bare null there); every JSON column the app writes has a value.
- **Chat tables.** `chat_conversations` and `chat_messages` (0008: one bot conversation per member, text sealed with AES-256-GCM); `chat_events` (0009: one row per bot reply or correction, no text, no amounts); `assistant_fallbacks` (0010: one row per model call with its reason, outcome, matched ids, verdict, model, latency and tokens, no text, no amounts). All have row security on and no policy: the app reads them as the database owner.
- **Telegram tables.** `telegram_links` (0011: one chat per member, one member per chat), `telegram_link_codes` (a hash and an expiry, used once) and `telegram_updates` (handled update ids, so a retry does nothing). Row security on, no policy.
