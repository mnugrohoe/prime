# 15. DEBUGGING: known pitfalls and recovery

**Status:** Grows as problems are found.
**Last updated:** 2026-12-10
**Related:** [3 ARCHITECTURE](03-ARCHITECTURE.md) · [13 INTEGRATIONS](13-INTEGRATIONS.md) · [14 TESTING & QA](14-TESTING-QA.md)

| Symptom | Likely cause | Check or fix |
|---|---|---|
| A formula column turned into plain numbers | An update wrote the whole row | Library partial writes missing. Restore the formula from the sheet's version history, then fix the library |
| Rows added by the app have empty formula cells | The model does not spread its module from `lib/sheet-formulas.ts` (a Table never fills formulas for API rows) | Add `...sheetFormulas.<module>` to the schema. Nothing in the app may depend on formula cells |
| A formula cell shows `#ERROR!` | Wrong argument separator for the sheet locale | The sheets use `in_ID`: write `;`, not `,` |
| Every insert into a Table fails with API error 500 | The Table has only its header (its last row was deleted by hand, or by gsheet-orm before 0.5.5) | Insert once with gsheet-orm 0.5.5 or newer (it adds an empty row), or extend the Table by one row in Sheets |
| A row with no data but formulas shows up in the app, with an id | A formula row whose formulas show a value without a blank guard, read by gsheet-orm before 0.6.1 | Clear its `app_id`, start every formula with `=IF(app_id="";"";…)` (as `lib/sheet-formulas.ts` does) |
| Dates in a Table show as `11/23/2026` | The column has the `DATE` or `DATE_TIME` Table column type, which ignores the locale | Remove the column type and give the cells a `dd/MM/yyyy` format ([4 DATABASE](04-DATABASE.md) §2) |
| Links point to the wrong row | A link used the readable `id` or a row number | Links must use `app_id`. Check the migration mapping |
| A row has no `app_id` | It was added by hand | It gets one on the next read. If not, check the id healing setting and the v7 generator |
| A link shows a blank name | The helper formula cannot find the `app_id` | The target row was deleted, or the link was typed by hand. Fix it in the app |
| Other members get no instant notice | `instant_push` off, no push subscription, or the push failed after save | Check the user settings and `notification_log` (kind `INSTANT`) |
| Build error: data accessed outside Suspense | `cacheComponents` is on and a page reads cookies without a Suspense boundary | Put the session read under the layout's Suspense |
| Sheets error 429 | Too many reads: 60 a minute for the service account, about four on the first use of each Table | Check the read cache, look for loops that load a table per row. gsheet-orm retries for about a minute |
| Dates shift by one day | A date was stored with a local time | Store calendar dates at 00:00 UTC |
| IDR totals changed overnight | The exchange rate job updated the rate | Expected under the current-rate rule (Q30) |
| No daily digest | Cron did not run, or the user has no subscription or email | Check `job_runs` and `notification_log`, and the Vercel schedule list |
| The job ran about an hour late | Hobby timing precision | Expected |
| Login fails for everyone | Supabase project paused, or the key is wrong | Resume the project, check the variables |
| "permission denied for table ..." with the service role key | The project does not grant new tables to `service_role` (newer Supabase default) | `0004_server_role_grants.sql` (in `prisma/migrations/0000_baseline`) grants them; since Prisma (2026-12-08) the app connects as the database owner, so this only matters for other roles, which also covers later tables |
| A signed-out user keeps landing on a blank page | The session was ended (Q78) but the browser has no JavaScript to follow the redirect | Open `/api/auth/signout` |
| Push works on Android but not on iPhone | The app is not installed to the Home Screen | Install it, iOS 16.4 or newer |
| Email is not sent | App Password wrong, or 2-Step off | Check the Gmail account and the variable |
| The PWA will not install | Manifest icons are not PNG | Use PNG icons at 192 and 512 |
| Toasts do not appear | A second toast library is not mounted | Use the one mounted toast system |
| Login redirects loop under `/id` | Auth proxy and i18n proxy conflict | Check the proxy order and the matcher |
| A new entry is saved but not in the list; it is in the spreadsheet | Before 0.1.9 a failed read of `data_master` counted as 'sheets', so the save went to the spreadsheet (seen after the Prisma switch, 2026-12-09) | Settings → Spreadsheets → Sync now pulls it in. Since 0.1.9 `dataMaster()` retries once, then fails the save |
| Home says saves have not reached the database | Their apply failed for a passing reason and they wait in `write_queue` (lib/write-queue.ts) | They are replayed after the next save; Sync now tries at once, those that gave up included. `last_error` and the log (`writes.*`) say why |
| The spreadsheets are behind the app | The push failed or the midnight job did not run | Settings → Spreadsheets shows what waits; press Sync now. Then read the last `job_runs` row |

## Recovery
- **Sheet damaged:** use the sheet's version history, or let the sync write it again: Supabase keeps the data. A spreadsheet that suddenly misses many rows deletes nothing (Settings → Spreadsheets says so).
- **Supabase lost:** users are recreated by the setup script, members use the email reset. Set `data_master` back to 'sheets' and run Sync now: the spreadsheets are imported again.
- **Wrong data from a bad import:** restore from version history and rerun the migration on the copy first.
