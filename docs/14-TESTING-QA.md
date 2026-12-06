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

## 5. F14 Foundation check, automated part (2026-12-06)
Playwright with Chrome against the local dev server, signed in as the Developer login `dev`, the install guide marked as seen. Every page below in five setups: desktop 1366 px, Android phone 360 × 780, Android tablet 800 × 1280, desktop dark, phone dark. Per page: the HTTP status and final address, the frame (sidebar on desktop, tab bar on phone and tablet, never both), browser console errors, horizontal overflow, and axe-core WCAG 2.1 AA rules, color contrast included.

Pages: dashboard, transactions, accounts, more, progress, design system, design draft, every Settings section (profile, alerts, security, categories, analytics accounts, members, spreadsheets, email sender, data, developer), login, forgot password, and under `/id`: login, dashboard, transactions, accounts, more, progress, Settings profile, categories and developer (with a session whose language is Indonesian; a session in English sends `/id/...` to the English page on purpose).

**Result:** 112 page checks in English and 45 under `/id`, all clean after the fixes below, except `/design/draft`.

| # | Found | Fix |
|---|---|---|
| 1 | More, dark theme: the Dark mode switch rendered off on the server and on in the browser (hydration error in the console) | The switch shows its state only once the page runs in the browser (`features/more/more-account.tsx`) |
| 2 | Destructive button and badge: red text on its 10 % tint at 4.42:1 in light | `--destructive` light from L 0.550 to 0.530 |
| 3 | Inactive tab text at 4.48:1 on the tab list in light (the transaction form's mode tabs) | `text-muted-foreground` in both themes (`components/ui/tabs.tsx`, noted in the DESIGN.md shadcn guardrail) |
| 4 | Design system: the scroll-area specimen could not be reached by keyboard | A focusable, named region with a focus ring |
| 5 | Phone and tablet transaction list: date headers and the virtual-list spacers had `role="presentation"` inside the `<ul>` | Headers are list items; spacers stay `aria-hidden` |

**Not fixed, on purpose:** `/design/draft` is the Figma draft kept as a reference copy for Developers (Q97). Its inline-styled buttons have no names, some of its text fails contrast and it logs a hydration error. It is not the product and is not deployed to members.

**Left for the owner (needs a real device):** install the PWA on the Android phone and open it from the home screen; pin a Layout in Settings → Profile and see the frame switch; open a bottom sheet, the filter sheet and a toast and check they clear the tab bar and the home indicator.
