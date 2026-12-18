# 14. TESTING & QA

**Status:** Unit tests of the pure rules run since 2026-12-06 (Q99, changes Q38). Component tests (React Testing Library) and end-to-end tests (Playwright) since 2026-12-06, set up as the Next.js testing guide recommends. Saving through the UI is tested end to end since 2026-12-10 (`e2e/crud.spec.ts`, opt-in); the controllers, Sheets and Supabase writes have no tests of their own yet.
**Last updated:** 2026-12-10
**Related:** [10 FEATURE DEVELOPMENT](10-FEATURE-DEVELOPMENT.md) · [15 DEBUGGING](15-DEBUGGING.md)

---

## 1. Policy
Three layers, as the Next.js testing guide recommends (`node_modules/next/dist/docs/app/guides/testing/`):

| Layer | Tool | Files | Runs in | For |
|---|---|---|---|---|
| Unit | Vitest | `*.test.ts` | Node | Pure rules: money, dates, filters, parsing |
| Component | Vitest + React Testing Library | `*.test.tsx` | jsdom | A client component's behaviour: what it shows, what a click or a key does, what it reports, focus |
| End to end | Playwright | `e2e/*.spec.ts` | Chrome | What jsdom cannot see: layout, what scrolls, phone drawers, whole screens (async Server Components), console and hydration errors |

- `pnpm test` runs the unit and component projects (`vitest.config.mts`), in seconds (`pnpm test:watch` while working). No Sheets, no Supabase, no browser. `test/setup-dom.ts` stubs the browser features jsdom lacks (media queries, `ResizeObserver`, `getAnimations`); jsdom draws no CSS, so never test sizes there. `test/memory-store.ts` is an in-memory store model (the methods of lib/data-store.ts) for testing a write path without Sheets or Supabase; `features/transactions/transaction.writer.test.ts` shows how.
- `pnpm test:e2e` runs Playwright (`playwright.config.ts`) in the installed Chrome, on a computer (1366 × 900) and a phone (360 × 780). It starts `pnpm dev` unless a server already runs on port 3000; `E2E_BASE_URL=http://localhost:3010` points it at another local server, for example a production build (`pnpm build && pnpm start -p 3010`), which the guide prefers. `e2e/global-setup.ts` signs a session for the Developer login `dev` of the Supabase project in `.env.local` (development only, never production) into `e2e/.auth/` (not committed). The tests read and never save, except `e2e/crud.spec.ts` (owner 2026-12-10): it adds, edits and deletes one entry through the UI, and runs only when `E2E_WRITE=1` is set (`E2E_WRITE=1 pnpm test:e2e e2e/crud.spec.ts` in Git Bash, `$env:E2E_WRITE=1; pnpm test:e2e e2e/crud.spec.ts` in PowerShell). It writes to the Supabase project and spreadsheet copy in `.env.local`, so check first that they are the development ones; it refuses any server but `localhost`. Run it when a change touches the entry form, the list's background save or the transaction actions. Every test fails on a browser error, a hydration mismatch or a failed request (`e2e/helpers.ts`), except Vercel Speed Insights, which exists only on Vercel.
- A test sits next to the file it tests: `lib/money.ts` → `lib/money.test.ts`, `components/date-range-field.tsx` → `components/date-range-field.test.tsx`. End-to-end tests sit in `e2e/`, one file per screen or shared part.
- A new or changed pure rule gets a test in the same change. `pnpm test`, `pnpm exec tsc --noEmit` and `pnpm lint` pass before every commit.
- A file that imports `server-only` or Supabase is tested through `vi.mock` of those imports, only for its pure parts (see `lib/sheets-config.test.ts`).
- The manual checks in section 3 stay for what unit tests cannot see.

## 2. What is tested
| File | Covers |
|---|---|
| `lib/money.test.ts` | Sign by type, IDR conversion, rounding, money format, the amount calculator (and that it refuses anything but arithmetic), the short number shared by cards and charts (`formatNumberShort`) |
| `lib/dates.test.ts` | Calendar dates at 00:00 UTC, today in the user's time zone, `dd/MM/yyyy` parsing (no 31/02), month ranges, dates in words per language (`dayText`, `momentText`) |
| `features/auth/auth.rules.test.ts` | Public paths, the safe `next` redirect (no other site, no `//`, no login loop), session versions and locks |
| `features/categories/category.rules.test.ts` | Fixed categories, default report and wealth flags, entry modes, keyword suggestion (longest wins), most used |
| `features/transactions/transaction.rules.test.ts` | Rows to write, transfer legs (one to many, fees, own text), transfer balance in cents and currencies, group shapes, split lines, list filters, balances by type |
| `features/transactions/transfer-fields.test.ts` | The transfer form's own check: mirroring, live conflicts, empty fields only after Save, two currencies one to one |
| `lib/sheets-config.test.ts` | Spreadsheet settings: year overlaps, reversed years, open year not last, a file used twice; spreadsheet links |
| `lib/card-color.test.ts` | Card colors keep text at 4.5:1 in both themes for dark, light and saturated picks |
| `features/progress/progress.rules.test.ts` | The plan parser, on a sample and on the real [8 IMPLEMENTATION](08-IMPLEMENTATION.md) |
| `lib/data-store.rules.test.ts` | Supabase first: table rows to model rows and back (days, numbers, empty text), `where` to filters (operators, null, escaped text search), the link columns filled from names, defaults and required fields before a write |
| `features/dashboard/dashboard.rules.test.ts` | Home's numbers: the last months across a year end, cash flow in IDR (no rate counts nothing), net worth at month ends and weekly over six months, the month's net added up day by day (through today or the last day with entries), budgets that touch the month, spending per category with budgeted categories at zero, card payment days (a day the month lacks is its last), bills overdue once per bill with the count and due within a week, the attention order |
| `lib/sheets-usage.rules.test.ts` | A Google quota error (429) told from other Sheets failures, by message or cause |
| `features/sync/sync.rules.test.ts` | The sync notice on Home: quiet when healthy, the first import, failed tabs once each, saves stuck on an error, hand deletes kept, a late nightly run |
| `lib/sheet-sync.rules.test.ts` | The sync with the spreadsheets: what counts as a hand edit, who wins when both sides changed (newer wins, a raised `updated_at` cell), hand deletes, rows never copied, and the guard against a spreadsheet that lost too much |
| `components/reui/color-picker.rules.test.ts` | The color picker's math: hex codes read in any case and length 3 or 6, hex to HSV and back for the brand colors, a gray keeps its hue, black or white ink on a swatch |
| `components/date-range.rules.test.ts` | Date range field rules: picks to days, the tab an empty field opens on, the range in words in every locale |
| `features/transactions/transaction-filter-chips.test.ts` | The filter chips and the list filter both ways: is and is not, several picks, the three amount shapes, unfinished chips ignored, a later chip wins, the picks sent to the server, a page's own account kept, an unsaved row placed by its picks |
| `components/choice-select.test.tsx` (component) | The picker: a short list stays a plain select, a long one gets a search box that narrows it and reports the pick, the empty message, no search without its texts |
| `features/chat/chat-reply.test.tsx` (component) | A data answer's table shows five rows and opens the rest with "Show N more"; nothing to open at five rows; an old answer keeps "and N more" |
| `features/notifications/notification-list.test.tsx` (component) | Notifications in sections (Overdue, This week, Budgets) of plain rows with no notice boxes; a budget says how far over with its percent, furthest first; all clear when empty |
| `components/ui/sidebar.test.tsx` (component) | The desktop layout's sidebar starts as icons in a window under 768 px and open in a wide one (audit L1) |
| `components/date-range-field.test.tsx` (component) | The date range field: the range in words, picks wait for Apply, months in order whichever end comes first, days in the order tapped (end before start, a new range after a finished one), only the month's own days, Cancel changes nothing, the named empty choice, Apply off until a pick, focus on the hint |
| `e2e/date-range.spec.ts` (end to end) | Transactions: a month picked in the Period popover names the filter. Reconcile on a phone: the dates drawer and its Apply fit the screen, focus on the hint, Escape closes |
| `e2e/reconcile.spec.ts` (end to end) | Reconcile on a computer: the helper column right of the entries, the page one screen high, no sideways scroll, no helper card cut short |
| `e2e/crud.spec.ts` (end to end, saves, `E2E_WRITE=1`) | Reconcile on a computer: an entry added, edited (the background save) and deleted through the UI, each saved with no "Not saved" toast and still there after a reload; the entry carries a marker and is deleted even when a step fails |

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

## 6. R1 check (R1.11, 2026-12-07)
Each criterion of [10 FEATURE DEVELOPMENT](10-FEATURE-DEVELOPMENT.md) §3.2 against what shows it. "Browser" is a one-off check on a production build (`pnpm start`) of the development project, Supabase first: it saved entries marked `R1CHECK`, read them back in the list, on Home and in `data_transaction`, then deleted them through the app (none left).

| # | Criterion | Result | Evidence |
|---|---|---|---|
| 1 | Add an expense | ✅ | Browser: saved from the form, stored as 20.000 (positive), the type from the category |
| 2 | Calculator | ✅ | Browser: `12.500+7.500` shows `= 20.000` and saves 20.000; `lib/money.test.ts` |
| 3 | Category help | ✅ | Browser: "indomaret" picks Groceries & Household Supplies (a keyword of the development data), often-used chips shown, another chip overrides it; `category.rules.test.ts` |
| 4 | Person | ✅ | The login's person, else Shared (`transaction.lookups.ts`); the Developer login has none and gets Shared |
| 5 | Transfer, same currency | ✅ | Browser: BCA → Mandiri 1.000 made Transfer Out and Transfer In with one `group_id` |
| 6 | Transfer, two currencies | 🟡 | `transferBalance` tests (one to one, both amounts); in the browser on 2026-12-05, before Supabase first. Owner: one real transfer to CIMB USD |
| 7 | Split payment | ✅ | Browser: 15.000 Food & Beverage + 5.000 Groceries, two rows, one `group_id` |
| 8 | Balances | ✅ | `summarize` tests; equal to the sheet's formula (R1.4); CIMB USD shows $152,00 with its IDR value |
| 9 | Opening balance | ✅ | Made with a new account (R1.8); its category is out of the reports |
| 10 | Reconcile | ✅ | R1.8 in the browser; `e2e/reconcile.spec.ts`, `e2e/date-range.spec.ts` |
| 11 | List | ✅ | Browser: the text filter finds the entry; `transaction-filter-chips.test.ts`; 1,955 rows in the development list. The ★ first-screen time is measured by `pnpm perf` when the owner asks |
| 12 | Edit and delete | ✅ | Browser: the amount edited (Home follows), a delete after its confirmation, a transfer and a split deleted as a whole |
| 13 | Past months | ✅ | No month is locked in the actions; the 2025 rows edit like any other |
| 14 | Exchange rates | ✅ | The midnight job (R1.2): a failed currency keeps its rate, the run shows in Settings |
| 15 | Dashboard | ✅ | Browser: Home's expense rose by the 20.000 saved, by 5.000 more after the edit, and fell back after the delete |
| 16 | Never overwrite formulas | ✅ | gsheet-orm partial writes and `saveMany` (its tests); the push writes app rows only |
| 17 | Two members at once | ✅ | A save is its own insert in Supabase, no read-modify-write; the push queues each row |
| 18 | Language | ✅ | Every text in six languages, in the same change |
| 19 | Permanent ids | ✅ | UUID v7 on create; a hand-typed row gets its `app_id` when the sync pulls it |
| 20 | Links by id | ✅ | `*_app_id` columns; a rename rewrites the name columns only (`renameLinked`) |

Also seen: one save sends 8 requests to Google a few seconds later (lib/sheets-usage.ts counted it), and no page reads Google ([3 ARCHITECTURE](03-ARCHITECTURE.md) §5 "Read budget"). Fixed on the way: a page closed during a slow Sync now made the history rebuild log an error (Next refused to expire the cache tag); the cache now refreshes within a minute instead (`account-history.job.ts`).

**Left for the owner:** a transfer between two currencies on the phone (#6), then real expenses for a week.
