# 14. TESTING & QA

**Status:** DEFERRED by the owner (Q38): automated tests start after the core app runs smoothly. This document prepares that work.
**Last updated:** 2026-12-04
**Related:** [10 FEATURE DEVELOPMENT](10-FEATURE-DEVELOPMENT.md) · [15 DEBUGGING](15-DEBUGGING.md)

---

## 1. Policy
- No automated tests are written during Foundation and R1 unless the owner asks.
- Keep rules pure (`*.rules.ts`) so adding tests later is cheap.
- Suggested start: after R1 works end to end (🟡, to confirm). Begin with rules, then controllers.
- Manual checks below replace automated tests until then.

## 2. First automated tests (when started) 🟡
| Area | What to test |
|---|---|
| Signs and balances | Sign by type, balance sum, office rows in balance but not in wealth |
| Wealth | Initial baseline included, borrowed debt subtracted, lent debt added, office left out |
| IDR conversion | Current rate, IDR rate 1, missing rate |
| Recurrence | `DAILY`, `WEEKLY`, `MONTHLY`, `YEARLY` with interval, month-end day, `End_Date` |
| Period status | Paid, overdue, `SKIPPED` after a later payment |
| Maintenance due | Months or KM, whichever first, counted from the last real log |
| Budget | Month alignment, open-ended rows, latest `start_date` wins on overlap |
| Reminder schedule | Parse `7,3,1` and interval patterns, no duplicate reminder rows |
| Transfers | Two legs, one group, cross-currency amounts |

Tools: Vitest for rules and controllers, the library's in-memory driver for Sheets, a small fake for Supabase.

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
