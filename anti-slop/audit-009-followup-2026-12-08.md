# Antislop audit 009 follow-up (2026-12-08)

The owner asked to audit first, then fix ("mode after, audit first then fix"), so every item of [audit 009](audit-009-2026-12-08.md) was fixed. During the fixes the owner also asked for a chart's table view to open in a popup or drawer, with the chart drawn again in it (item 10). Checked on the dev server with development data, signed in as the Developer login, desktop 1366 × 900 and an Android phone 360 × 780. Nothing was saved.

| # | Rule | Outcome | What changed | Evidence |
|---|---|---|---|---|
| 1 | R-03 | Fixed | Home's phone stat tiles: Net worth and Card debt take the full width (`StatTiles` `moneyClassName`), Bills and Budget share a row | Phone screenshot: "Rp 46.478.488⁷⁶" inside its tile; no element's text wider than its box on any checked page |
| 2 | R-03, R-05 | Fixed | Home on a phone: every section is a card with its title and See all inside, the computer's `Tile` (moved to `dashboard-tile.tsx`, shared); the accounts strip scrolls inside its card; cards 16 px apart like the computer grid | Phone screenshot of `/dashboard` |
| 3 | R-03, R-06 | Fixed | Debts totals: one row each on a phone (label left, amount right, 20 px, never broken), side by side at 24 px from `sm` | Phone screenshot of `/debts` |
| 4 | R-06 | Fixed | Budget total: the spent amount at 24 px, "of Rp …" in 14 px muted, following each language's word order in `spentOf` | Phone screenshot of `/budget` |
| 5 | R-05, R-31 | Fixed | Recurring, Debts and Categories: Add and the view switch share one header row; no row holds only the switch (Analytics accounts and Budget already did) | Phone screenshots: one control row under the description |
| 6 | R-06 | Fixed | About: "What's new" and "Features" are section titles (`font-heading text-base font-semibold`); in the version card "Prime" is the label and "Version 0.1.x" the 20 px number; group labels `text-sm font-medium` | Desktop screenshot of `/settings/about` |
| 7 | R-06 | Fixed | `max-w-prose` on page descriptions (Recurring, Debts, Categories, Budget), Budget's lines hint, About's features hint and summaries | Desktop screenshot of About: hints stop near 65 characters |
| 8 | R-05 | Fixed | Recurring rows: the amount stays beside the name; the dates wrap under it | Phone screenshot of `/recurring` |
| 9 | §4 roles | Fixed | Spreadsheet sync panel and the Transactions "Find" panel titles are `font-semibold` | Code |
| 10 | Owner request | Done | `components/chart-table.tsx`: "Show as a table" is a button that opens a sheet (bottom on a phone, right on a computer) titled with the chart's name; the accounts' line and month bars (also used by Home, Budget and Transactions) are drawn again above the table. The running net line and the debt bars show the table only: each holds its own table button | Phone and desktop: the sheet opens with 31 (Home) and 92 (Accounts) rows, the Accounts sheet has the chart, Escape closes it; no console errors |

Written down in `DESIGN.md`: §3 (the table view opens in a sheet), §5 (Home phone as cards, one header on list pages, `max-w-prose` for explanations, a headline pairing two amounts).

Checks: `tsc --noEmit` and lint pass; tests below.
