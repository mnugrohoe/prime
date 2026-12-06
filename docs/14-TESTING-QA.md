# 14. TESTING & QA

**Status:** Unit tests of the pure rules run since 2026-12-06 (Q99, changes Q38). Controllers, Sheets and Supabase are not tested yet.
**Last updated:** 2026-12-06
**Related:** [10 FEATURE DEVELOPMENT](10-FEATURE-DEVELOPMENT.md) · [15 DEBUGGING](15-DEBUGGING.md)

---

## 1. Policy
- Vitest (`vitest.config.mts`), run with `pnpm test` (`pnpm test:watch` while working). No Sheets, no Supabase, no browser.
- A test sits next to the file it tests: `lib/money.ts` → `lib/money.test.ts`.
- A new or changed pure rule gets a test in the same change. `pnpm test`, `pnpm exec tsc --noEmit` and `pnpm lint` pass before every commit.
- A file that imports `server-only` or Supabase is tested through `vi.mock` of those imports, only for its pure parts (see `lib/sheets-config.test.ts`).
- The manual checks in section 3 stay for what unit tests cannot see.

## 2. What is tested
| File | Covers |
|---|---|
| `lib/money.test.ts` | Sign by type, IDR conversion, rounding, money format, the amount calculator (and that it refuses anything but arithmetic) |
| `lib/dates.test.ts` | Calendar dates at 00:00 UTC, today in the user's time zone, `dd/MM/yyyy` parsing (no 31/02), month ranges |
| `features/auth/auth.rules.test.ts` | Public paths, the safe `next` redirect (no other site, no `//`, no login loop), session versions and locks |
| `features/categories/category.rules.test.ts` | Fixed categories, default report and wealth flags, entry modes, keyword suggestion (longest wins), most used |
| `features/transactions/transaction.rules.test.ts` | Rows to write, transfer legs (one to many, fees, own text), transfer balance in cents and currencies, group shapes, split lines, list filters, balances by type |
| `features/transactions/transfer-fields.test.ts` | The transfer form's own check: mirroring, live conflicts, empty fields only after Save, two currencies one to one |
| `lib/sheets-config.test.ts` | Spreadsheet settings: year overlaps, reversed years, open year not last, a file used twice; spreadsheet links |
| `lib/card-color.test.ts` | Card colors keep text at 4.5:1 in both themes for dark, light and saturated picks |
| `features/progress/progress.rules.test.ts` | The plan parser, on a sample and on the real [8 IMPLEMENTATION](08-IMPLEMENTATION.md) |

### Next 🟡
| Area | What to test |
|---|---|
| Wealth | Initial baseline included, borrowed debt subtracted, lent debt added, office left out |
| Recurrence | `DAILY`, `WEEKLY`, `MONTHLY`, `YEARLY` with interval, month-end day, `End_Date` |
| Period status | Paid, overdue, `SKIPPED` after a later payment |
| Maintenance due | Months or KM, whichever first, counted from the last real log |
| Budget | Month alignment, open-ended rows, latest `start_date` wins on overlap |
| Reminder schedule | Parse `7,3,1` and interval patterns, no duplicate reminder rows |
| Controllers | Actions with the library's in-memory Sheets driver and a small Supabase fake |

Each rule gets its tests when its release builds it.

## 3. Manual QA checklist per release
Use the acceptance criteria in [10 FEATURE DEVELOPMENT](10-FEATURE-DEVELOPMENT.md) as the checklist.

### Always check
- A formula column is never changed by saving, editing or deleting.
- A row added by hand in the sheet gets an `app_id` and is not damaged.
- Two phones saving at the same time keep both rows.
- Deleting a row above does not break any link.
- The app works on a real Android phone as an installed PWA, in English and under `/id`.
- Dark mode and light mode.
- An exchange rate failure keeps the old rate and shows in Settings.

## 4. Data safety drills (before real data)
1. Run the migration script on a copy and compare totals per account and per month with the legacy sheets.
2. Break the Supabase connection on purpose and check the messages.
3. Delete and restore a row by hand and check links.
