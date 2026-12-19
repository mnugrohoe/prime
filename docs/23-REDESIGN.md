# 23. REDESIGN: page-by-page rebuild after the full UI audit

**Status:** stages 1 to 4 built (2026-12-18); next a look at stage 4 on the preview, then stages 5 and 6 ([HANDOVER](HANDOVER.md) §R)
**Last updated:** 2026-12-18
**Related:** [2 DESIGN](02-DESIGN.md) §1 (UX rules) · root [`DESIGN.md`](../DESIGN.md) (look) · [16 QA LOG](16-QA-LOG.md)

---

## 0. The ask
Owner, 2026-12-18: inspect every page of the preview, on a phone and on a computer, missing none, and rebuild the pages to fit the laws of UX, antislop and plain copy; do not hold on to today's layouts; charts, forms, views and cards may change. Use **layering color**: the deeper a component sits, the more its background differs. Phone mode is checked through Settings → Profile → Layout (owner: "mode mobile pake settingan manifest bisa"). Cards may carry a shadow, kept thin (owner question, answered 2026-12-18).

The audit covered 37 screens on a computer (1440 × 900) and the same 37 plus the add sheet on a phone (Layout pinned to Phone, 500 × 900), read-only, signed in as the Developer account on the preview. The raw notes stay in the task's working notes; this file keeps what is decided and what is next.

## 1. Foundations (stage 1)
### 1.1 Surfaces in layers
Four surface steps, each one a clear step from the one it sits on, in both themes. A component takes the step after its parent; it never takes its parent's step.

| Token | Light | Dark | Use |
|---|---|---|---|
| `surface-0` | page, a little darker than today's paper | darkest | The page behind everything (`background`) |
| `surface-1` | white | one step lighter | Cards, sheets, dialogs, menus (`card`, `popover`) |
| `surface-2` | a soft gray step below white | one more step lighter | A block inside a card: a stat inside a tile, a group of rows, a chart well, a field's fill |
| `surface-3` | one more gray step | one more step lighter | A thing inside that block: a chip, a selected segment's track, a field inside a well, row hover |

In light mode the inner steps go darker than the card, in dark mode lighter; either way each step is about 3 to 4 points of lightness apart, so the layer reads without a border.

### 1.2 Shadows
- `shadow-card`: very soft, light mode only (two layers, 1 px and 2 px, at 4 to 6 % of the text color). Page cards only.
- `shadow-float`: clear, for what floats over the page: menus, select lists, popovers, dialogs, sheets, toasts.
- Inside a card: no shadow; the next surface step does the work.
- At most two of (shadow, border, surface step) per layer. A card is surface-1 + a hairline + shadow-card in light mode, surface-1 + hairline in dark mode.
- Still no large or glass shadows (DESIGN.md §0, antislop R-10).

### 1.3 Shown first on /design/system
A new "Surfaces and depth" section shows the four steps nested inside each other, a card with a stat block and chips, and a floating menu, in the theme that is on.

## 2. What the audit found that shows wrong numbers (stage 2, fix before any new look)
1. **Done 2026-12-18.** **Rows dated after today count now.** Future rows (19 to 31 Dec, the December salary on the 25th) sit above Today and count in balances, "paid" and Wealth; five accounts show a negative balance. Balances, Wealth and "paid" should be as of today; future rows show as Scheduled. Built: balances and Wealth as of today, later rows shown as Scheduled. A bill paid by a row dated later still reads as paid; that is left for the bills page in stage 4.
2. **Reconcile.** Book balance (-Rp 572.428,69 on Mandiri) matches neither the listed rows nor the account; there is no difference line, no cleared tick and no Finish.
3. **Reports.** "Adjustment In" counts as Income (Rp 3,98 jt): that is the category's own "Count in reports" switch (Settings → Categories), left to the owner, not changed in code; "Last 12 months" shows 8 on a phone; Wealth shows negative cash balances (follows from 1).
4. **Notifications.** The Budgets tab says 5, its section 4; overdue to-dos (8 and 15 Dec), the car insurance due 20 Dec and a to-do due today are missing; bills and card payments never show though the subtitle promises them; a service 25 days out sits under This week.
5. **Done 2026-12-18.** **Service due.** "in 24 days · 5720 km past" beside an Overdue badge: due is whichever comes first, so it reads "Overdue by 5.720 km"; km has no thousands mark; Watching is not sorted by due. Built: only the past measure is said once one is past, km grouped in the reader's language, every group soonest first (`bySoonest`).
6. **Done 2026-12-18.** **Calendar.** "Nothing on this day" on a day with Rp 563.500 spent. Built: the line now says no bills, dates or services on this day, above the day's money.
7. **Done 2026-12-18.** **Assets.** Expired warranties shown as valid. Built: "Warranty ended 5 Aug 2026" after its last day.
8. **Debts.** The card debt is missing; no installment or next due. Moved to the Debts rebuild in stage 4.
9. **Budget.** Expired lines still listed; "over" said three times. Moved to the Budget rebuild in stage 4.
10. **Not a bug.** **Short amounts in Indonesian.** "Rp 35 M" reads as miliar; the id locale writes jt, rb, M(iliar) per DESIGN.md §3, so check where the English suffix leaks into an Indonesian page. Checked: the audit account reads Prime in English, where M is million by the owner's rule of 2026-12-10; Indonesian pages write jt.

## 3. Page rebuilds (stages 3 to 6)
Each page is rebuilt on the same blocks for the phone and the computer (UX-R7), checked on both, then committed alone.

| Stage | Pages | The main change |
|---|---|---|
| 3 Shell (done 2026-12-18) | Menu, sidebar, tab bar, install sheet | Menu in the four task groups of UX-N4 with Developer pages (Progress, Design system, Draft, Chat review) behind the Developer role; no install sheet on the first open; /more on a computer goes to Settings |
| 4 Money | Home, Accounts, Account, Reconcile, Transactions, Budget, Recurring, Debts | Home: Now (tiles), Needs attention, Do, Look. Accounts: Wealth as accounts + assets − debts on top, compact card rows. Reconcile: Bank says / Prime says / difference, tick rows, Finish. Add sheet: the amount as the hero |
| 5 Things and plan | Assets, Asset, Fuel, Maintenance, Service due, Vendors, To-do, Important dates, Calendar | One urgency language (overdue, today, this week, later) across all five plan pages; vendor phone taps to call; vehicle opens on the household's car, not a test vehicle |
| 6 Reports, alerts, chat, settings | Reports, Notifications, Chat, Categories, Analytics accounts, Settings pages, Guide, About | Reports rotated labels gone, Wealth trend on a phone; Notifications covers every source with one count; chat answers in the member's language, no model chip on every bubble; Settings: the selected accent and base show, one place for dark mode, sync status at the top of Data; About: what's new first, old versions and feature list behind links |

## 3.1 Stage 3, built 2026-12-18
- Sidebar groups by task (UX-N4): Reports moved into Money; Experimental adds Chat review (Developers).
- Phone Menu: no group of one. Notifications leads with no heading; Categories and Analytics accounts join Reports under Money; the Design draft (computer only) is left out.
- Settings: Developer closes the App group instead of a group of one.
- /more on a computer opens Settings → Profile; the sidebar already lists every page.
- The install guide opens on the third day the app is opened on a phone (`features/settings/install.rules.ts`), not on arrival; the notifications prompt waits only while the guide is open.
- Kept as decided: the raised centre tab is the Assistant (owner C1).

## 3.2 Stage 4, built so far (2026-12-18)
- **Budget:** over is said once, by the red amount under the bar (no Over badge, no red percent); budget lines that ended before this month wait behind "{count} lines that ended" (`splitLines`); the lines section lost its second Add, the header's adds a line.
- **Recurring:** a bill whose period is paid by an entry dated after today sits in its own section, "Entered for a later day", with "entered for 25 Dec" and no Pay, instead of "Paid this month" (`billBoard`, section `scheduled`).
- **Debts:** the credit cards that owe money are listed under Credit cards, soonest payment first, each opening its account (`cardDebts`); You owe and Owed to you leave out a side at zero; each open debt says how much is paid back in words and, for an installment, its charge a month; settled debts wait behind "{count} settled".
- **Accounts:** Wealth shows its parts under the number (In accounts, Owed to you, You owe; `openDebtSides`), so a negative Wealth explains itself; its tip no longer says debts are left out. A phone opens on the number and its parts, then the accounts, then Wealth over time and Where the money is (audit 013 A1 kept: the accounts still come before the charts). The list is the first view on a phone too; active accounts at exactly zero wait behind "{count} empty accounts" (`splitEmpty`). An account's tabs on a phone read Transactions and Summary.
- **Reconcile:** the book-balance rule was checked and is right: the audit's mismatch was the rows dated after today, which the account's balance counted before stage 2.1. "Book balance" reads "Balance in Prime"; before a statement balance is typed, a line says what to type to see the difference. A tick per row needs a new column in the transactions sheet, so it waits for the owner (§4).
- **Home:** Wealth's change this month shows a percent only when the month started above zero (`trendRatio`): "-395,9%" on a negative Wealth said nothing. The accounts card's bars are each account's share of the money in accounts (`moneyShare`), and an account at or below zero has no bar, where every row read 0% of a negative Wealth. The tiles already follow the proposal in §4 (Wealth has its 30-day line, Budget its pace meter). The month's net keeps its tinted panel: it is the page's one bold element (DESIGN.md UX-R9), not a layering slip.
- **Transactions:** grouped by day, a day after today starts folded, so the list opens on Today with the scheduled days above it as one header each, their count and total showing; a tap opens one (`groupHeaders`).
- **Add sheet:** the amount is the hero field: large, with the currency sign before it (`AmountInput hero`), first in the form as before. It does not take the focus by itself: on a phone that would open the keypad over the sheet.
- Stage 4 is built; next is a look at the preview on a phone and a computer, then stage 5.

## 3.3 Stage 5, begun (2026-12-19)
- **One urgency language:** `lib/urgency.ts` (`urgencyOf(day, today)`: overdue, today, this week up to 7 days, later) is the shared rule for the plan pages.
- **To-do:** the list is cut into Overdue, Today, This week, Later, No date and Done (`groupTodos`); each section is a card with its count. Left on stage 5: Calendar and Assets on the same rule (the Calendar is a month grid, so it needs a design decision first), a look at all of it in a browser. Service due already has Overdue, Soon and Watching sorted soonest first, and Fuel opens on the vehicle of the latest fill-up (data, no fixed id), so neither needed a change.
- **Important dates:** sections Today, This week, Later, Passed and Switched off (`groupDates`), each a card with its count.
- **Vendors:** a vendor with a phone number has a Call button (`tel:` link, 44 px) beside its row.

## 3.4 Stage 6, begun (2026-12-19)
- **Notifications:** audit item 4. A to-do had no category and fell into Budgets, so the Budgets tab counted 5 and its section 4; there is a To-dos category now (`categoryOf`). `dueGroup` put everything after today under This week, even a service 25 days out; more than 7 days (`WEEK_DAYS`) is Later now, on Home's Needs attention too.
- **The audit's missing items, explained (read from the code, not checked in a browser):** the audit ran as the Developer account, which has no person. `todoDues` keeps a member's own and Bersama's to-dos (owner 2026-12-18, audit 014 R1), so another person's overdue to-dos are left out by design; `dateDues` keeps only the dates a member was chosen for, which would hide the car insurance date; bills and card payments show only within the 7-day horizon (`SOON_DAYS`). Check once as a member with a person to be sure. Left on stage 6: Reports (rotated labels, Wealth trend on a phone), Chat, Categories, Analytics accounts, the Settings pages, Guide and About.
- **About:** the version card, What's new (earlier versions were already folded), the beta note, then the feature list folded behind one tap (`details`, with its count). Looked at on a phone with a screenshot.
- **Reports:** audit item 3 ("Last 12 months shows 8 on a phone", rotated labels). `FlowChart` kept only as many months as had room for an upright value column per bar (6 at 360 px). Under that room (`dense`: less than 48 px a month) it now draws every month, the month name without the year, a compact value axis, and no value labels; the amounts are in the tooltip and the table below. Wider charts are unchanged. Looked at on a phone with a screenshot. Wealth trend on a phone: not looked at yet.
- **Settings:** Data (the spreadsheets page) puts the Sync card above the form. Theme was looked at on a phone and already met the plan: the Mode choice is the one place for dark mode, and the chosen accent (outline and check) and base (outline) show. Not changed: Categories, Analytics accounts, Guide, Calendar, Assets and the Wealth trend on a phone are not looked at yet.
- **Chat:** after the Claude app (owner 2026-12-19). One quiet line under a reply ("How it was read", or "Tools n" when it read data) opens a bottom sheet with the score, its steps, the typing pattern, the model and the tools. It replaces the "Prime-1.3 n%" label and the two dropdowns. The thread holds one sheet for all replies (`chat-steps.tsx`).

## 4. Points that change an earlier owner decision (asked first, docs/02-DESIGN.md §1.6)
- **A tick per reconciled row.** Marking each entry as seen on the statement needs a cleared column in the transactions sheet. Not built; to ask the owner.
- **Sen on IDR.** DESIGN.md §3 keeps two decimals (owner 2026-12-08, 2026-12-18). The audit found sen on cash and on Wealth hard to read on a phone. Asked; **answered 2026-12-18: sen stay** ("sen tetap ada di rupiah").
- **KPI tiles with a sparkline** (the Figma draft) were left out on 2026-12-05 (antislop R-14). Asked how a number tile should look (owner: "Tile angka bagusnya gmn"); proposed 2026-12-18, used in stage 4 unless the owner says otherwise: each tile is a small label, one large figure and one comparison line against last month (red only when it is worse); a 30-day line only on Wealth and on This month's spending (running total, with last month as a thin line), from real rows only and left out when there are too few; the other tiles carry no line.

## 5. Owner items seen in the Developer log (not code)
- The AI Gateway fallback answers 403 and asks for a card in Vercel; Gemini times out at times. Billing is the owner's step.
- The midnight job last ran 15 Dec and the lunch job never ran on the preview: crons run on production only.
