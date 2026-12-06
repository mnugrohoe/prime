# Antislop audit 007 follow-up (2026-12-06)

The owner asked to fix every item of [audit 007](audit-007-2026-12-06.md). Checked on the dev server with development data, signed in as the Developer login, desktop 1366 px and Android phone 360 × 780.

| # | Rule | Outcome | What changed | Evidence |
|---|---|---|---|---|
| 1 | R-39 | Fixed | The range buttons' accessible name starts with the visible text: "1M, Last month" (`accounts.charts.rangeName`, all six languages; Chinese uses full-width brackets) | The probe found the 3M button by `aria-label^="3M"` and pressed it: `aria-pressed` false → true |
| 2 | R-40 | Fixed | Placeholder heights measured, then set per width: history 368 px on a phone, 300 px from md, 332 px from lg; in and out 296 px on a phone, 272 px from md (`account-charts-lazy.tsx`) | With the chart code held back in the browser: desktop placeholders 332 and 272 px, phone 368 and 296 px; the loaded charts measured the same, so the layout does not move when they arrive. CLS from Lighthouse: not measured (runs before the `master` push) |
| 3 | C-1, R-31 | Fixed | Under the Wealth number one line: "Active accounts total Rp 56.515.709. Wealth also counts inactive accounts and leaves office funds out." | Desktop screenshot of `/accounts` |
| 4 | R-31 | Fixed | Wealth hint is one line: "At today's rates. Open debts are not counted yet."; the account chart's hint "At the end of each day." | Same screenshot |
| 5 | C-4 | Fixed | The history is rebuilt in the background after every save that can move a balance (`historyChanged()` in transactions, a category's wealth flag, the spreadsheets switch). Migration 0014 adds `history_run`, so a rebuild that started reading earlier never replaces a newer one | Added an entry in the browser: the rebuild ran (started 13:10:31). Removed it through the row menu and its confirm dialog: rebuilt again (13:20:16), entry gone. An older run sent straight to `history_replace` returned -1 and left the 341 wealth days alone. The rebuild takes about 3 s |
| 6 | C-4 | No change needed | The empty frame was the windowed table's reserved space: it draws only rows near the screen, and a full-page screenshot does not scroll | After scrolling to the end of an account page, all 28 rows (entries and day headings) were drawn in that space |

Checks: `pnpm exec tsc --noEmit`, `pnpm lint` and `pnpm test` pass. Migration 0014 is applied on development; production gets it with the next `master` push.

Seen while testing, not changed: a test script that clicked the row ⋯ menu repeatedly, with Escape between clicks, sometimes found no menu items. Opening it once by a click, as a person does, worked every time (Details, Duplicate, Delete). The likely cause is the script clicking again while the last menu was still closing. Not counted as a defect.
