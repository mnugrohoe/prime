# HANDOVER: what is still open

For a new Claude Code session (cloud or another computer). State on 2026-12-16: `master` is **v0.1.18** (`061c31e`, pushed 2026-12-16 and deployed, Ready) and migrations 0010 to 0013 are applied on production. Branch `claude` has newer work than that, including the composer as filled round buttons, the 8px grid and the 64px tab bar. Read `docs/06-AGENTS.md` first, and `docs/21-MCP-DOOR.md` for the MCP door.

## Added 2026-12-17 (v0.1.23): heavy checks not run

The owner asked for master v0.1.23 on 2026-12-17; only targeted tests, the type check and lint of the changed folders ran on the owner's PC. Ask before running these there.

- [ ] H1. Full `pnpm test` and full `pnpm lint` (the last full run, before a manifest fix, was 926 passed and 2 failed, both then fixed).
- [ ] H2. `pnpm build` locally (Vercel builds it on push).
- [ ] H3. `e2e/r3-write.spec.ts` (fuel types tab, the "open the log" button) and `e2e/assets.spec.ts` (`/vendors`): edited, never run. One spec at a time.
- [ ] H4. By eye, phone and desktop: Home's overview and activity, the menu search (Ctrl+K and on top of Menu), the fuel badge on a 25th fill, the transaction filters.
- [ ] H5. `pnpm perf` on Home: it now also loads debts, to-dos and the change log. Only if the owner asks.

## Added 2026-12-17 (0.1.24, unreleased): audit lots, needs the owner's PC or word

Branch `claude` holds the audit patches (security lots 1 to 4, A1 to A6, S4, Cloudflare lots C1 to C6, `be53715` to `38014b4`). In the cloud sandbox: full `pnpm test` (1020 passed), `pnpm exec tsc --noEmit` and full `pnpm lint` passed; the parts that touch the database were tried on a throwaway local Postgres, never on development or production. No migration, no new package and no new variable (`APP_URL` now also sets email links). Ask before running these on the owner's PC.

- [x] H6. `pnpm build`: passed in the cloud sandbox on 2026-12-17 (local Postgres with `data_master` supabase and empty data, 304 pages).
- [ ] H7. By eye on development, the transaction form after A6 (its rules moved to `transaction-form.draft.ts`): add a plain entry, edit one, Duplicate, a split, a transfer with a fee, edit a whole transfer and a whole split, Pay bill. Errors must show next to the same fields as before.
- [ ] H8. By eye on development: Settings → Security, five wrong current passwords lock the login 15 minutes and say so; Alerts asks the current password to change the email; Members, an Admin cannot pick Developer as a role and cannot edit, lock or unlock a Developer.
- [ ] H9. `e2e/crud.spec.ts` and the auth specs on development, one at a time (A6 and the lock changes touch them).
- [ ] H10. Merge `claude` into `master`: the owner's call. After the production deploy, connected AI apps (Claude, ChatGPT) and API keys made before a password change or "Sign out everywhere" stop working by design: reconnect them.
- [ ] H11. Check that email links (reset, unlock, login details) open the production address. If they do not, set `APP_URL` on Vercel production.
- [ ] D1. Decide: retire the Sheets-first start mode (`data_master = 'sheets'` before the first import, `lib/data-store.ts`). Then audit A7 can drop `dateHint` from `updateTransaction` and `deleteTransaction` and move `sheetsChanged()` behind the model.
- [ ] D2. Decide: signing out one device still leaves the API keys made from it (by design, docs/11 §6). Tying keys to the session that made them needs a migration.

## Added 2026-12-18 (0.1.25, unreleased): Impeccable audit lots U1 to U5

Branch `claude` holds the fixes from the Impeccable audit of 2026-12-17 (`/mnt/project-files/prime-impeccable-audit/laporan-audit-impeccable-prime-2026-12-17.md`, in Indonesian), on the owner's word "fix per lot context dan update doc": U1 `6a0e78a` (solid menus, red Delete, translated close buttons), U2 `5ce13b2` (44 px touch targets under a finger, Home's quick questions translated), U3 `99dbbaf` (`--field` edge token at 3:1, off switch, focus rings), U4 `f093638` (one short-number rule for charts, name error, unlock text), U5 `7da349e` (room above the tab bar, no toast over Layout, time zone search, small polish). In the cloud sandbox each lot passed `tsc --noEmit`, ESLint on the changed files and the full Vitest run (1023 passed after U5). Nothing ran against development or production, and nothing was looked at on a screen. No migration, no new package, no new variable.

- [ ] H12. By eye, light and dark: menus and pick lists are solid white with readable text; Delete in a ⋮ menu is red; fields, date fields and an off switch have a visible edge; a focused checkbox and the chat box show the teal outline.
- [ ] H13. By eye on a phone (or touch emulation): buttons, fields and menu rows are 44 px; nothing in a dense row (bill rows, transfer and split rows, the password eye, a filter chip's ×) overflows or overlaps; the last row of a page and a toast clear the raised Assistant button.
- [ ] H14. By eye: the chart labels on Accounts and the Transactions calendar read `17 M` / `3,8 jt` like the cards; Settings → Profile time zone opens with a search box and still saves; Layout changes without a toast.
- [ ] H15. L1 from the audit: on a computer in a window under 768 px the sidebar should start as icons. `components/ui/sidebar.test.tsx` now proves the provider does this, but the audit saw it open on production at 500 px. Check on a real narrow window; if it is still open, look at what sets the sidebar's `open` before hydration.
- [ ] H16. Chat answers, on branch `claude` after the audit lots: ask the assistant for something with more than five rows (e.g. "pengeluaran bulan ini", "transaksi terakhir"); the table shows five rows and "Show N more", which opens the rest and closes again with "Show fewer". An answer stored before this change still ends in plain "and N more". Telegram still shows five rows and the count.
- [ ] H17. Owner's answers to the audit re-check, on branch `claude` (`0a94c2b`, `ce8b72e`, `0a39b02`, `add5884`, `0fc4ccd`, `0806ec2`), by eye on a phone and a computer: Home shows the numbers, then Needs attention, then the assistant line, and an Admin with a sync problem sees one red line that opens Notifications; Home and Accounts both say Wealth; a budget at 103 % is a light-red full bar and one at 436 % a deep red one, each with a thin mark where the budget ended (Budget page, Home's spending sheet and Home's budget total); dates in lists read `25 Des 2026` in Indonesian and the Profile hint says so, while date fields still take `dd/MM/yyyy`; Telegram answers write dates the same way; sen read `Rp 117.276,24` with `,24` smaller and lighter on the line.
- [ ] H18. Notifications by eye: sections Overdue, Today, This week, Budgets with counts; plain rows, red only on the icon and line of what is late or over; budgets furthest over first with the percent pill; an Admin's sync problem is the only red box; Pay and Done still work and the name still opens its page; the skeleton has the same shape. Home's Needs attention still uses its notices: say if it should follow.
- [ ] D3. Not done, larger: checks in the browser before a form is sent (#9), the two first-run prompts (#18), the first account filled in the form while the category is empty (#19), the status bar color following the OS theme (#21).

## Prompt to paste

> Read `docs/HANDOVER.md` and `docs/06-AGENTS.md`, work on branch `claude`, and finish what is open in order. Tick a box only when it ran and passed, write the result beside it, fix what fails, commit. Do not push `master` and never touch the production database or the real household spreadsheet without the owner's word. Reply in simple Indonesian.

## Setup

1. `git fetch origin && git switch claude && git pull`
2. Node 22 or newer, then `pnpm install` (check `git diff package.json`: pnpm can rewrite `packageManager`; keep that out of commits).
3. Variables, **development project only, never production**: copy `.env.local`, never commit or print it. The chat needs `CHAT_ENCRYPTION_KEY`; the model fallback `GEMINI_API_KEY` (and `AI_GATEWAY_API_KEY`); Telegram `TELEGRAM_BOT_TOKEN`, `TELEGRAM_WEBHOOK_SECRET`; the MCP OAuth `APP_URL` (optional locally: it falls back to `http://localhost:3000`).
4. `pnpm db:status` must reach the development database (project `wvpo…`) and show 0013 applied. A cloud sandbox may block the Postgres port.
5. For the browser tests: `pnpm exec playwright install chrome`. The development project needs the login `dev`.

**On the owner's PC** (6 to 8 GB): it restarted by itself on 2026-12-15 during heavy runs. Commit before any heavy command. A dev server killed this way leaves a broken cache: delete `.next/dev`.

## Open: production, owner only

- [ ] O3. `VAPID_PUBLIC_KEY` and `VAPID_PRIVATE_KEY` on Vercel production, or push stays off there.
- [ ] O4. Tell the household everyone signs in once more; the Admin knows their password. Sign in on production and check that Security shows city and country.
- [ ] O6. Production now runs 0.1.18 and the chat is open to every member as a beta. The owner said "don't push" after the push had gone; decide to keep it or roll back (Vercel: promote the previous deployment). Migrations 0010 to 0013 only add, so a rollback needs no database change.
- [ ] O7. Telegram: `TELEGRAM_BOT_TOKEN` is refused by Telegram (`getMe` Unauthorized; the token's shape is right, so it was revoked or copied from another bot). Get a new one from BotFather (`/mybots`, API Token), put it in `.env.local` and `.env.production`, run `pnpm telegram info`, push it to Vercel (value on stdin, never printed). Then `pnpm telegram poll` for a local test; `pnpm telegram set <https url>` only with the owner's word.
- [ ] O8. AI Gateway: chat calls answer 403 `customer_verification_required` until a card is added on the Vercel account. The key was rotated after it appeared in a transcript; the new one is in `.env.local`, `.env.production` and Vercel. Until a card is added, the automatic Gateway fallback does nothing. Gemini direct works but `gemini-flash-latest` and `gemini-flash-lite-latest` were slow or answered 503 on 2026-12-15; `gemini-3.1-flash-lite` answered in about 2 s.
- [ ] O9. MCP from the internet: `https://primehome-app.vercel.app/api/mcp` is now public. Try claude.ai (custom connector) and ChatGPT; both need OAuth with a self-registered client, which is built and tested only against localhost. Set `APP_URL` on Vercel if the issuer shown in `/.well-known/oauth-authorization-server` is not the address people use. Whether the Gemini app accepts a custom MCP server is unknown.

## Open: tests

- [ ] T27. `pnpm test:e2e e2e/chat.spec.ts` (desktop and phone) and `e2e/home-entry.spec.ts` on the phone layout: the tab bar now has five tabs (Home, Transactions, Assistant raised in the middle, Accounts, Profile), `/chat` is no longer under Profile, the composer has its field on top and its controls below, and **Members now see the Assistant** (the old check "a Member has no menu item" is wrong). Selectors in the specs may need to follow. Not run since the UI change.
- [ ] T28. Passed once on 2026-12-16 (desktop, `E2E_WRITE=1`); not repeated, so it may be intermittent. `e2e/crud.spec.ts` fails: the edit step expects the saved row to be dimmed and `inert` while it saves (`tr[inert]`, `aria-busy`, line 95); it never is. Code unchanged since 0.1.16, so it may be the spec or a real regression. After a failed run the delete step can time out ("element was detached").
- [ ] T29. By eye, `/chat` on a phone and desktop, as a Developer, an Admin and a Member: the field above, the plus, the model pill, dictation and send below (filled round buttons); the model picker lists Gemini Flash and Flash-Lite with "Show all models"; a sent message shows at once with the progress label; a question the dictionary cannot place is answered by the picked model with a table; export (Admin and Developer only) gives a Markdown file; the Telegram button and Review show for Developers only; About shows the beta note.
- [ ] T30. By eye, the OAuth consent page (`/oauth/authorize` from a registered client) and Settings → API keys → Connected apps (Disconnect cuts a token at once).
- [ ] T31. Add `/design/system` specimens for the new parts (tab bar with the raised Assistant, composer, consent card); the Specimen for TabBar already takes the Assistant label.

## Open: by eye or by hand (from before)

- [ ] T8a. Settings → Security: the current browser is marked "This device"; sign another out, its next click lands on login.
- [ ] T8b. Members: an Admin sees each member's devices and can sign one out.
- [ ] T8c. With a bill due within 3 days (run `/api/cron/midnight` with `CRON_SECRET`): Home's Needs attention, Notifications, Done.
- [ ] T8d. The `DESIGN.md` §10 check on Home, Notifications and Security.
- [ ] T9. Push on an Android phone (Settings → Alerts, Developer → Send test push); a locked login's unlock request pushes the Admin.
- [ ] T10. R2.6 lunch job: `curl -H "Authorization: Bearer $CRON_SECRET" http://localhost:3000/api/cron/lunch` with a bill due within 3 days; the second run sends nothing.
- [ ] T11. R2.8: two logins; one adds a transaction, the other gets a notice, the first none.
- [ ] T12. R2.9, R2.10: `/todo` quick-add, tick, edit, delete; the assignee's phone gets the push. The `todo` tab must exist in the dev spreadsheet (`pnpm sheets:setup`).
- [ ] T15. Look in `chat_messages` on development: `payload` must read `v1.` and base64, never the text.
- [ ] T16. On a phone: the notification pop-up shows once; three transactions in a row by one login give the other login one notice.
- [ ] T17. `/chat/review` (Developer): send "kopi 25rb cash", change the Category chip, see Corrected go up; send nonsense, add it as a keyword; the new "Why the model was asked" table shows the model's `gap` note.

## Known, not planned yet

- Telegram Login (OIDC) to bind a Telegram user (Q126): needs a public domain registered with BotFather; fills the same `telegram_links` row.
- "Add as keyword" from a phrase the model resolved (stored data has no single word).
- Client ID Metadata Documents for the MCP OAuth (the newest spec prefers them; dynamic registration is kept), a scope per resource, a per-grant rate limit in the database (an OAuth grant is counted in memory per instance).
- `pnpm perf` numbers are in docs/17-PERFORMANCE.md §4; `/chat` LCP was 7 s on 2026-12-15 and was not measured again.
- Known, development only: a push subscription made before migration 0007 has no session, so logging out keeps it; turning push off and on fixes it.

## Assistant improvements, added 2026-12-16 (on `master` as v0.1.19)

Passed: type check, ESLint on the changed folders, targeted Vitest (assistant, chat, telegram, mcp, api, transactions, debts, recurring). Ask the owner before the rest.

- [ ] T18. Full `pnpm test`, `pnpm lint`, `pnpm build`.
- [ ] T19. `E2E_WRITE=1 pnpm test:e2e e2e/crud.spec.ts` (development data): descriptions are now capitalised on save, and this spec was already failing on 2026-12-15.
- [ ] T20. `/chat` by eye on development: "tf ke <own account> dari <own account> 10rb" then Undo; "pemakaian cc"; "lihat transportasi ada apa aja"; "saldo" then "yang cash?".
- [ ] T21. After the production deploy, send one message the dictionary cannot read with a model picked, then look at `app_logs` context `chat.model`.
- [ ] T22. Speed, ask before `pnpm perf`: a chat entry without a category or account, and "recent entries", read the whole transaction table. Time them on development (`/chat` LCP was already 7 s).
- [ ] T23. `/chat` by eye: "halo"; "pengeluaran bulan lalu" then "kalo minggu ini?"; "kopi 25rb cash" then "salah, harusnya 30rb" then Undo; "topup 50rb" then "lihat transportasi ada apa aja"; "kpoi 25rb csh" (guesses offered first); "bensin 50".
- [ ] T24. As Developer, `/chat/review`: the chatroom list, and Export on another member's room (numbers all 9). As Admin, `/api/chat/export?member=<id>` answers 403.
- [x] T25. Production has `GEMINI_API_KEY` and `AI_GATEWAY_API_KEY` (names checked in Vercel, 2026-12-16).
- [ ] T26. Speed, with T22: a question about a day, a week or a year sums the whole transaction table.

## R3 onwards, added 2026-12-16

- [x] O10. Done 2026-12-16, asked by the owner in the chat: `sheets.mts setup --yes` with `.env.production` created the `asset`, `vendor`, `maintenance_rule`, `maintenance_log`, `fuel_type`, `fuel_log`, `important_date` and `todo` tabs. No existing tab changed.
- [x] T32. Done 2026-12-16, asked by the owner in the chat: migration `0014_function_grants` applied to development and production. The app connects as the functions' owner, so it keeps access.
- Development holds test rows named `e2e-r3-*` (one inactive vendor, one disposed asset) and `e2e-m-*` (a disposed appliance with one rule) from the save checks, and `e2e-f-*` (vehicles, fuel types, fill-ups with their Rp 50.000 expenses) from the fuel checks.
- [ ] T33. The OpenStreetMap lookup has not had a live answer yet (the public service returned 502 and then timed out on 2026-12-16). Fuel on a phone: add a fill-up with location allowed (a station is suggested) and with it refused; open its expense from Transactions (the fill-up opens); change the cost (the expense follows); delete it (the expense goes).
- [ ] T34. The browser test `e2e/r3-write.spec.ts` covers the vehicle page, a reminder date and deleting it (passed 2026-12-16). Still to check by hand: adding an important date on its screen, and that a member you did not choose does not see it.

## Fuel view and household API, added 2026-12-17 (ask the owner before running)

- [ ] `pnpm build`, then `E2E_WRITE=1 pnpm test:e2e e2e/r3-write.spec.ts --project=desktop` (development only). Its delete step changed with the new rows; not run.
- [ ] By eye, phone and desktop, light and dark: `/fuel` with two vehicles (picker, month bands, the line, a row opening, Delete), and a new fill-up (filled from the last one, the location button, the switch) at 360 px. Not looked at in a browser.
- [ ] With a development API key: `GET /api/v1/fuel-logs`, `POST /api/v1/fuel-logs` with only `totalCost` (litres worked out), `PATCH /api/v1/reminders/{id}` `{"read": true}`, `GET /api/v1/openapi.json`. Unit tests only so far.
- [ ] By eye at 360 px and on a computer: `/fuel` with four or more full tanks (routine card, "Since the last full tank", an unusual fill marked), and an odometer that clashes (the error names the entry).
