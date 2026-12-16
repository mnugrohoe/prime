# HANDOVER: finish the checks before `master`

For a new Claude Code session (cloud or another computer). State on 2026-12-15: branch `claude` is 11+ commits ahead of `master` (card reminders, notification inbox, Web Push, session manager, version 0.1.15). Migrations 0006 and 0007 are on production, and the owner asked for the `master` push before T1 to T3 ran: **try sign-in on production first**, then finish the plan.

## Prompt to paste

> Read `docs/HANDOVER.md` and `docs/06-AGENTS.md`, work on branch `claude`, and run the test plan in order of urgency. You may run the full checks in it, one command at a time. Tick each box only when it ran and passed, write the result beside it, fix what fails, commit and push `claude`. Do not push `master` and never touch the production database or the real household spreadsheet. Reply in simple Indonesian.

## Setup

1. `git fetch origin && git switch claude && git pull`
2. Node 22 or newer, then `pnpm install` (pnpm 12.16.1, see `package.json`).
3. Variables, **development project only, never production**: copy `.env.local` to the other computer, or set them in the cloud environment's settings. Never commit or print them.
   - Needed for T0 to T2: `AUTH_SECRET`, `SUPABASE_DB_URL` (or `DATABASE_URL`).
   - Needed for more pages, push and cron: `SHEET_ID`, `GSHEET_SPREADSHEET_SHARDS`, `GOOGLE_SERVICE_ACCOUNT_EMAIL`, `GOOGLE_PRIVATE_KEY`, `GMAIL_APP_PASSWORD`, `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `CRON_SECRET` (docs/09-SETUP.md).
4. `pnpm db:status`: it must reach the development database and list 0006 and 0007 as applied. A cloud sandbox may block the Postgres port; then T0, T1, T2, T5, T6 and T8 cannot run there, so say so and do the rest.
5. For the browser tests: `pnpm exec playwright install chrome` (the config uses the installed Chrome). The development project needs the login `dev`.

**On the owner's PC** (8 GB): it restarted by itself four times on 2026-12-15 (Kernel-Power 41 at 09:06, 09:55, 11:21, 11:43), the last two while T1 ran. Do not run T1 to T3, T5 or T6 there unless the owner agrees again. Commit before any heavy command. A dev server killed this way left a broken cache: delete `.next/dev`.

**Cloud run 2026-12-15 (blocked part):** `pnpm db:status` returned P1001, the sandbox cannot reach the Supabase pooler port. T0, T1, T2, T5, T6, T8 were **not run** and stay unticked. The owner's `.env.local` could not be proven to be the development project from here, so it was not used for any test. `pnpm install` also needed gsheet-orm's pinned commit from a local clone (the tarball URL returns 403 in the sandbox); `package.json` and the lockfile were restored afterwards.

## Test plan, in order of urgency

**P0: a failure locks everyone out or stops the deploy**

- [x] T0. Sign-in actions against development, no server: `DEV_DB_TEST=1 pnpm exec vitest run lib/sign-in.dev --environment=node`. **Passed 2026-12-15**: two sign-ins listed, sign one out, sign out others, log out (copied cookie refused), an Admin signs a member's device out, a member cannot. Does not cover pages, the proxy or the buttons.
- [x] T1. **Passed 2026-12-15** (home PC, production build on port 3005 with `E2E_BASE_URL`; the spec's two sign-out selectors matched "Sign out other devices" and "Sign out everywhere" too, fixed). Sign-in and sessions in the browser, desktop: `E2E_WRITE=1 pnpm test:e2e e2e/sessions.spec.ts --project=desktop`. **The spec has never completed a run**, so a failure may be the spec's own selectors. It adds two temporary logins and removes them; if a run is killed, delete users whose name starts `e2e-member-` or `e2e-admin-`.
- [x] T2. **Passed 2026-12-15**, same run, phone layout: `--project=phone`
- [x] T3. `pnpm build`. **Passed 2026-12-15, again at 159ba82 on the home PC** (cloud sandbox, no `.env.local` loaded; all routes listed).

**P1: regressions**

- [x] T4. `pnpm test`. **Passed 2026-12-15 again after syncing to 159ba82: 627 passed, 1 skipped; `tsc` and `pnpm lint` clean; T0 passed again.** Earlier the same day with `--maxWorkers=1`: 556 passed, 1 skipped (T0, gated). Run again 2026-12-15 in the cloud sandbox: same, 556 passed, 1 skipped. Run again 2026-12-15 before the `master` push: 573 passed, 1 skipped, tsc and `pnpm lint` clean. Run it again if code changes.
- [x] T5. **Passed 2026-12-15** (desktop and phone; it failed first because the new notification pop-up covered Home, so `e2e/global-setup.ts` now sets `prime.pushPrompt.never`). `pnpm test:e2e e2e/notifications.spec.ts`
- [x] T6. **Passed 2026-12-15** (desktop and phone, same pop-up fix). `pnpm test:e2e e2e/home-entry.spec.ts`
- [x] T7. `pnpm lint`. **Passed 2026-12-15** in the cloud sandbox: no errors, 25 s. `pnpm exec next typegen` then `pnpm exec tsc --noEmit` also clean.

**P2: by eye** (phone and desktop, light and dark, development data)

- [ ] T8a. Settings → Security: the current browser is marked "This device" with browser and system named; sign another out, its next click lands on login; after log out and sign in the old row is gone.
- [ ] T8b. Members: an Admin sees each member's devices and can sign one out; the open sheet updates.
- [ ] T8c. With a bill due within 3 days (run `/api/cron/midnight` with `CRON_SECRET` first): Home's Needs attention shows Done and the unread dot; Notifications shows Overdue, Today and This week, budgets under their own heading; a tap on the name opens the bill or card and clears the dot; Done removes it for every member; `/design/system` shows the grouped list.
- [ ] T10. R2.6 lunch job on development: `curl -H "Authorization: Bearer $CRON_SECRET" http://localhost:3000/api/cron/lunch` with a bill due within 3 days: a push with the counts and, with email on, an email listing it; run it twice, the second sends nothing. Not run.
- [ ] T11. R2.8: with two logins, one adds a transaction, the other (instant notice on) gets "A new transaction was added"; the one who added gets nothing. Not run.
- [ ] T12. R2.9, R2.10: `/todo` on phone and desktop: quick-add, tick, reopen, edit, delete; the assignee's phone gets the push, the actor's does not. The `todo` tab must exist in the dev spreadsheet (`pnpm sheets:setup`). Not run.
- [ ] T8d. The `DESIGN.md` §10 check on Home, Notifications and Security.

## Only the owner

- [ ] T9. Push on an Android phone: install Prime, Settings → Alerts, turn on "Push on this phone", Settings → Developer → Send test push, tap the notice (opens Notifications). Block notifications and send again: the row leaves `push_subscriptions`. Lock a test login from another browser and request an unlock: the Admin's phone gets the push, with no name on the lock screen.

Before `master`, in this order:

- [x] O1. T1 to T3 passed (2026-12-15) (or sign-in tried by hand: PC and phone, both listed, sign one out).
- [x] O2. **Done 2026-12-15** (owner approved). Apply migrations 0006 and 0007 to **production** (`pnpm db:migrate` against it, docs/09-SETUP.md; Vercel's build does not migrate). Without 0007 nobody can sign in. Both only add, so the old app keeps working.
- [ ] O3. `VAPID_PUBLIC_KEY` and `VAPID_PRIVATE_KEY` on Vercel production, or push stays off there.
- [ ] O4. Tell the household everyone signs in once more; the Admin knows their password.
- [x] O5. `master` pushed 2026-12-15 (v0.1.16, owner asked). Still to do: sign in on production and see that Security shows city and country.

Known, development only: a push subscription made before 0007 has no session, so logging out keeps it; turning push off and on fixes it.

## Chat beta (C4, C5), added 2026-12-15

- [ ] T13. `CHAT_ENCRYPTION_KEY` on Vercel production (`openssl rand -base64 32`), or the chat page errors there (only Developers see it). Migration 0008 is already on production.
- [ ] T14. `/chat` as a Developer on phone and desktop: send "kopi 25rb cash", "saldo", "sisa budget", "todo: beli galon"; tap an option when it asks for an account; Undo a save (the transaction disappears); log in as a Member: no menu item, and `/chat` goes to Home. Not looked at in a browser yet.
- [ ] T15. Look in `chat_messages` on development: `payload` must read `v1.` and base64, never the text.
- [ ] T17. Chat feedback (2026-12-15, development): migration 0009 is on development and, since 2026-12-15 (owner asked), on production too. By eye: send "kopi 25rb cash", change the Category chip, then open `/chat/review` and see Corrected go up; send nonsense, see it listed under "Not understood lately" and add it as a keyword; pick a day from the calendar and press Back to latest.
- [ ] T16. On a phone: the notification pop-up shows once; Allow turns push on; three transactions entered in a row by one login give the other login one notice, not three. Sen are small and raised on Accounts, Budget, Debts, Recurring and Home.

## Full check on the home PC, 2026-12-15 (owner asked: sync, perf, every test)

Branch `claude` fast-forwarded to `159ba82`; development database (not production: `.env.local` and `.env.production` name different projects), migrations up to date. The PC (6 GB) did not restart.

- Passed: `tsc`, `pnpm lint`, `pnpm test` (627), T0, `pnpm build`, and the browser specs `accounts`, `date-range`, `reconcile`, `notifications`, `home-entry`, `sessions` on desktop and phone (full run with `E2E_WRITE=1`: 9 passed, 6 skipped, 1 failed, the failure being `crud`; `sessions` then passed on its own, 2 of 2).
- **Open: `e2e/crud.spec.ts` fails.** The edit step expects the saved row to be dimmed and `inert` while the save runs (`tr[inert]`, `aria-busy`, line 95); it never is, on a production build and on the dev server. The code path (`saveInBackground`, `list.pending`) reads right and was not changed since 0.1.16, so it may be the spec or a real regression in what the row shows while saving. Not found yet. After a failed run the delete step can also time out ("element was detached" on the row menu); no `e2e-crud-` row is left in `data_transaction` (checked).
- `pnpm perf` numbers are in docs/17-PERFORMANCE.md §4. `/chat` LCP is 7 s.
- Still not run, needs a phone or a person: T8a to T8d, T10 to T12, T13 to T16 (browser by eye, lunch job, two logins, push on Android).

## Assistant improvements, added 2026-12-16 (on `claude`, not on `master`)

Passed: type check, ESLint on the changed folders, targeted Vitest (assistant, chat, telegram, mcp, api, transactions, debts, recurring). Ask the owner before the rest.

- [ ] T18. Full `pnpm test`, `pnpm lint`, `pnpm build`.
- [ ] T19. `E2E_WRITE=1 pnpm test:e2e e2e/crud.spec.ts` (development data): descriptions are now capitalised on save, and this spec was already failing on 2026-12-15.
- [ ] T20. `/chat` by eye on development: "tf ke <own account> dari <own account> 10rb" then Undo; "pemakaian cc"; "lihat transportasi ada apa aja"; "saldo" then "yang cash?".
- [ ] T21. After the production deploy, send one message the dictionary cannot read with a model picked, then look at `app_logs` context `chat.model`.
- [ ] T22. Speed, ask before `pnpm perf`: a chat entry without a category or account, and "recent entries", read the whole transaction table. Time them on development (`/chat` LCP was already 7 s).
- [ ] T23. `/chat` by eye: "halo"; "pengeluaran bulan lalu" then "kalo minggu ini?"; "kopi 25rb cash" then "salah, harusnya 30rb" then Undo; "topup 50rb" then "lihat transportasi ada apa aja"; "kpoi 25rb csh" (guesses offered first); "bensin 50".
- [ ] T24. As Developer, `/chat/review`: the chatroom list, and Export on another member's room (numbers all 9). As Admin, `/api/chat/export?member=<id>` answers 403.
- [ ] T25. Before merging to `master`: production has `GEMINI_API_KEY`, so Prime has a free model before the gateway (every gateway call so far failed).
- [ ] T26. Speed, with T22: a question about a day, a week or a year sums the whole transaction table.
