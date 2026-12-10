# 10. FEATURE DEVELOPMENT: how to build a feature, and when it is done

**Status:** The build steps and the acceptance criteria each release is checked against.
**Last updated:** 2026-12-10
**Related:** [3 ARCHITECTURE](03-ARCHITECTURE.md) · [4 DATABASE](04-DATABASE.md) · [5 API](05-API.md) · [6 AGENTS](06-AGENTS.md) · [8 IMPLEMENTATION](08-IMPLEMENTATION.md)

---

## 1. Steps to build one feature 🟡
Work inside `features/<entity>/` with flat files (Q A2). Use the transaction feature in [3 ARCHITECTURE](03-ARCHITECTURE.md) as the template.

1. **Read first.** The entity's tab in [4 DATABASE](04-DATABASE.md), its actions in [5 API](05-API.md), its sketch in [2 DESIGN](02-DESIGN.md), and its criteria below. If anything is marked ❓, ask the owner.
2. **Model** (`*.model.ts`): the gsheet-orm model with the id column `app_id` (UUID v7), `updated_at` as an auto field, links as `*_app_id`, formula and helper columns marked computed, and the shared zod schema and types.
3. **Rules** (`*.rules.ts`): pure functions for signs, conversions, dates, statuses. No reading or writing.
4. **Queries** (`*.queries.ts`): server-only reads that return plain data.
5. **Actions** (`*.actions.ts`): check the session (and role), validate, apply rules, write, invalidate the cache tag, return the result shape from [5 API](05-API.md).
6. **Screen** (`*-screen.tsx`): server component that prefetches through the queries. Client pieces (form, list) use TanStack Query and Table.
7. **Page** (`app/[locale]/(app)/<route>/page.tsx`): one import and one render of the screen.
8. **Text:** every visible string goes through the i18n messages (English first).
9. **Public door** (`index.ts`): export only what other features and pages need.
9b. **Manifest** (`manifest.ts`, [3 ARCHITECTURE](03-ARCHITECTURE.md) §2): name, summary, category, status, `since`, `depends`, routes, owned data, services and docs; add it to `features/manifests.ts`. `pnpm test` checks it against the code: a new import of another feature means a new entry in `depends`.
10. **Check** against the acceptance criteria and the "Always check" list in [14 TESTING & QA](14-TESTING-QA.md).

## 2. Definition of done
- Every criterion of the feature passes on a real Android phone (installed PWA) and on desktop.
- No formula column is written, no link uses a row number, a name or the transaction `readable_id`.
- English text complete, nothing hard-coded in the screen.
- Docs updated if a decision changed, and a line added to the change log in [1 PRD](01-PRD.md).

---

## 3. Acceptance criteria
A star (★) marks a default chosen by the assistant that the owner has not confirmed.

### 3.1 Foundation
1. A user logs in with username and password. A wrong password shows a generic error (not which part was wrong).
2. After 5 failed attempts in a row (★) the account is locked. The counter resets on a successful login.
3. A locked user can tap "Request unlock". Admin receives an email (the push is added in R2, Q79), and unlocks from Settings, Users.
4. A signed-in session lasts 30 days. Without a session, any page redirects to login. With a session, `/login` redirects to the dashboard.
5. "Forgot password?" sends a one-time link by email, valid for 60 minutes (★). A new password needs at least 8 characters (★). A used or expired link is refused.
6. Only Admin can add, lock, unlock or change the role of a user. A normal member cannot open the Users screen or call its actions.
7. `admin` is not shown in the Person selector. Each family login has a default Person.
8. The app installs from the home screen on Android with a proper icon (PNG). The first-login guide appears once.
9. English is the default language with no URL prefix. Indonesian, Korean, Japanese, Simplified and Traditional Chinese live under `/id`, `/ko`, `/ja`, `/zh-Hans` and `/zh-Hant`; a missing key falls back to English (Q84). Timezone defaults to the phone's timezone (Jakarta if unknown) and can be changed in Settings.
10. Email and push are optional per user. A user with no email or `receive_email` off never gets email.
11. Settings shows the last run of each scheduled job (success or failure).
12. A manual button in Settings (Admin only) downloads the non-secret Supabase data.
13. A password reset, an Admin lock or the Admin "End sessions" action signs the user out on every device at their next page load or action (Q78).

### 3.2 R1: accounts, categories, transactions
1. **Add an expense.** Required: date, account, category, amount above 0. The currency follows the account. The type follows the category. The amount is stored positive.
2. **Calculator.** The amount field has a calculator. `12.500+7.500` gives `20.000`.
3. **Category help.** The form suggests the most used categories. Typing a description that matches a keyword suggests its category. The user can always override.
4. **Person.** Default from the login. `Bersama` is chosen by hand.
5. **Transfer, same currency.** Saving creates two rows (`TRANSFER_OUT` and `TRANSFER_IN`) with the same `group_id`.
6. **Transfer, two currencies.** The user enters both real amounts. Each account keeps its own currency.
7. **Split payment.** One purchase can be split into several lines (several accounts or categories) that share a `group_id`.
8. **Balances.** Account balance equals the sum of its signed transactions, including the opening balance row. USD accounts show their own currency and the IDR value at the current rate.
9. **Opening balance.** Created as a transaction in the `Opening Balance` category. It counts toward the balance and is not in the income and expense reports.
10. **Reconcile.** For an account and a date range, the user can add or edit transactions, enter the real balance, and create an `Adjustment In` or `Adjustment Out` row for the difference. Adjustments appear in reports.
11. **List.** Filters: date range, category, account, text and amount range. The list stays usable with about 2,000 rows (★ target: first screen under 3 seconds on a normal phone connection).
12. **Edit and delete.** Any member can edit any transaction. Delete is a hard delete after a confirmation.
13. **Past months** stay editable.
14. **Exchange rates.** The midnight job updates `IDR` and `USD` rates. If the update fails, the old rate and its date stay and the failure shows in Settings.
15. **Dashboard v1.** Shows this month's income, expense and net, the account balances and recent transactions. It reads current data after any save.
16. **Never overwrite formulas.** Saving or editing a row never changes a formula column, and a row added by hand is not damaged.
17. **Two members at once.** If two members save at the same moment, both transactions are saved and neither overwrites the other.
18. **Language.** Every screen text exists in English first, then in `id`, `ko`, `ja`, `zh-Hans` and `zh-Hant` in the same change (the assistant drafts them; the owner reviews).
19. **Permanent ids.** Every new row gets a UUID v7 `app_id` and an `updated_at`. A row added by hand gets an `app_id` the next time the app reads it, without changing any other cell. Deleting a row above it never changes its links.
20. **Links by id.** The app reads `account_app_id` and `category_app_id`. Renaming an account or category in the app keeps every link and rewrites the name shown in the transaction rows (Q101).

### 3.3 R2: recurring, debts, reminders 🟡
1. **Recurring schedule.** `DAILY`, `WEEKLY`, `MONTHLY` and `YEARLY` with an interval work. A monthly day that does not exist (31st) falls on the last day of the month. Nothing is due after `end_date`.
2. **Status is computed, never stored.** A payment (a transaction with the bill's `recurring_app_id`) counts for the period that contains its date. A period past its due date without payment is overdue. A period before the latest paid period shows as skipped (Q54).
3. **Pay bill.** The button opens the transaction form filled with category, account, amount and the bill link. Saving it marks the current period paid. For a variable bill the last paid amount is shown as a guide.
4. **Debts.** For `BORROWED`, income rows linked to the debt add to the principal and expense rows are repayments. For `LENT`, expense rows add to the principal and income rows are repayments. Remaining equals principal minus repayments (Q66). Screens show Hutang and Piutang labels.
5. **Reminder rows.** The midnight job creates one reminder per source and due date in Supabase, following each item's reminder schedule (for example `7,3,1`). Running the job twice creates no duplicates. Bills and credit card due dates are covered first (Q109). A bill with auto pay gets no reminder (Q110). A bill with no schedule reminds 3 days before, 1 day before and on the due day (Q111). Recording the payment marks the reminder done.
6. **Shared status.** When one member marks a reminder done, it disappears for everyone. Read state is per member.
7. **Daily digest.** Around 12:00 WIB (Hobby timing can drift up to about an hour) each member with push on gets one digest. Members with email on also get the email copy.
8. **Email types.** Password reset, unlock request, bill overdue more than 7 days, important date the day before, digest copy. Only members with an email and `receive_email` on receive email.
9. **Instant notice (Q71).** After a member saves a transaction, other members with "instant notice" on get a push within a minute that says only "A new transaction was added" (Q75). The member who saved gets none. A failed push never stops or slows the save and is logged.
10. **Inbox.** Grouped as Overdue, Today, This week, with a "see all" page. The dashboard shows a Today block.
11. **Expired push.** A subscription the push service rejects is removed and logged.
12. **Unlock push.** An unlock request also sends Admin a push (Q79).
13. **To-do list (Q81).** Any member adds a to-do with a title and an assignee in one line, and can add notes and a due date. The list filters All, Mine (my person or `Bersama`), Open and Done. One tap completes a to-do and sets `completed_at`. Reopening clears it. Delete asks for a confirmation.
14. **To-do push (Q82).** Creating a to-do, changing its assignee, or completing it sends a push to the assignee's logins (`Bersama`: every member) who have `todo_push` on, never to the member who made the change. The lock screen text is generic. A failed push never blocks the save.

### 3.4 R3: assets, maintenance, fuel 🟡
1. **Assets.** Add, edit, change status (`ACTIVE`, `SOLD`, `DISPOSED`). A purchase can link to its transaction by `transaction_app_id`, and the sheet shows its `readable_id`.
2. **Rules.** A rule can use months, KM or both. With both, the earlier due one wins. Next due counts from the last real service date and odometer.
3. **Maintenance log.** Odometer is required for vehicles and not asked for other assets (Q56). Saving with a cost creates one expense linked by `source_type` and `source_app_id` (Q63).
4. **Linked expense.** Editing the log updates the expense. Deleting the log deletes the expense. Opening the expense from the transaction list opens the maintenance or fuel form instead of the plain form.
5. **Fuel entry.** Odometer is required and must not be lower than the last reading for that vehicle (the form shows the last value). Entering total cost calculates liters, and entering liters calculates total cost, using the price per liter. Changing the price updates the fuel type price.
6. **Fuel expense.** Saving creates an `EXPENSE` in `Fuel` on the chosen account (Q55).
7. **Fuel economy.** KM per liter appears after the second full-tank entry and is computed between full tanks only.
8. **Gas station.** The form suggests the nearest station from OpenStreetMap data when the phone allows location. The user can always type a name. The form still works with location denied.
9. **Vehicle presets.** Adding a vehicle can create important dates for PKB tax (yearly), plate renewal (every 5 years) and insurance, linked to the asset (Q57).
10. **Tasks.** Shows only overdue, soon and watched items. Maintenance shows all rules and logs.
11. **Vehicle detail.** Shows a timeline (fuel and services), cost this month and cost per km.

### 3.5 R4: important dates, calendar, budget, reports 🟡
1. **Important dates.** Birthdays, documents, vehicle dates and others, one time or repeating (yearly, or every N years). Reminders go only to the chosen members.
2. **Calendar.** A month view shows bills, planned entries, important dates and maintenance due dates. Tapping a day lists them and shows that day's in, out and net.
3. **Budget.** A budget line covers whole months from `start_date` to `end_date`, or open-ended. If two lines for one category overlap, the line with the later `start_date` applies (Q62). The screen shows spent, budget and percent, and marks lines over 100%.
4. **Reports.** Cash flow, categories against budget, accounts, analytics accounts (events), month comparison and person filter (transactions by their person, accounts by their optional `person`, Q85). Report totals leave out Opening Balance, transfers and office funds, and include adjustments and loan rows.
5. **Wealth.** Equals the IDR value of rows in `in_wealth` categories (initial baseline included, office funds left out) minus open borrowed debt plus open lent debt (Q65). Borrowing money does not change wealth.
6. **PDF.** The selected report downloads as a PDF made on the server, with the period and filters printed on it.
7. **Current rate.** USD values in reports and wealth use the current rate, and the report says so.
