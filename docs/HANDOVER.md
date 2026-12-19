# HANDOVER: what is still open

For a new Claude Code session (cloud or another computer). **State on 2026-12-18:** `master` is **v0.1.26**. Branch `claude` is ahead of it with **0.1.27** (`package.json` and `CHANGELOG.md` agree): the V1 wrap-up and redesign stages 1 to 4 (section R below), on a preview only, **not merged**; merge or deploy production only on the owner's word. Migrations 0010 to 0014 are applied on production. Read [6 AGENTS](06-AGENTS.md) first, then the area you work in.

Tick a box only when it ran and passed, with the result beside it. A box that needs a heavy command or the owner's PC is run only after asking (see [6 AGENTS](06-AGENTS.md) §5): the full e2e suite has crashed the PC, so one spec at a time and commit first; a dev server killed that way leaves a broken `.next/dev`, delete it.

## Prompt to paste

> Read `docs/HANDOVER.md` and `docs/06-AGENTS.md`, work on branch `claude`, and finish what is open in order. Tick a box only when it ran and passed, write the result beside it, fix what fails, commit. Do not push `master` and never touch the production database or the real household spreadsheet without the owner's word. Reply in simple Indonesian.

## Setup
1. `git fetch origin && git switch claude && git pull`
2. Node 22 or newer, then `pnpm install` (check `git diff package.json`: pnpm can rewrite `packageManager`; keep that out of commits).
3. Variables, **development project only**: copy `.env.local`, never commit or print it. The chat needs `CHAT_ENCRYPTION_KEY`; the model fallback `GEMINI_API_KEY` (and `AI_GATEWAY_API_KEY`); Telegram `TELEGRAM_BOT_TOKEN`, `TELEGRAM_WEBHOOK_SECRET`; the MCP OAuth `APP_URL` (optional locally).
4. `pnpm db:status` must reach the development database (project `wvpo…`) and show 0014 applied. A cloud sandbox may block the Postgres port.
5. Browser tests: `pnpm exec playwright install chrome`; the development project needs the login `dev`.

## R. Redesign on branch `claude` (2026-12-18, read [23 REDESIGN](23-REDESIGN.md) first)
The owner asked for every page to be looked at on a phone and a computer and rebuilt by the UX laws, antislop and plain copy, with layered surfaces and a thin card shadow. The audit and the plan are in [23 REDESIGN](23-REDESIGN.md); the raw audit notes were kept in the task's working notes, not in the repo.

Done and pushed (each commit has its tests, docs, a [1 PRD](01-PRD.md) §9 line and a CHANGELOG line under 0.1.27):
- Stage 1, foundations: surfaces 0 to 3 and `shadow-card` / `shadow-float` (§1).
- Stage 2: balances and Wealth as of today, later rows shown as Scheduled; wording fixes (§2).
- Stage 3, the shell: menu grouped by task, /more on a computer opens Settings, install guide on the third day (§3.1).
- Stage 4, money pages (§3.2): Budget, Recurring, Debts, Accounts (Wealth with its parts, list first, empty accounts folded), Reconcile wording, Home (no percent against a negative start, bars as shares of the money in accounts), Transactions (days after today start folded), add sheet (the amount as the hero). Last commit 15635f1; checks there: `tsc` clean, `eslint .` clean, `vitest` 1156 passed and 1 skipped (cloud sandbox).

Open, in order:
- [ ] R1. Look at stage 4 on the preview of branch `claude` (Vercel alias `prime-git-claude-…`, protected; ask the owner for access), phone and computer: Accounts, an account, Reconcile (type a statement balance, never press Post adjustment), Home, Transactions, the add sheet (open it, never save). Phone mode: Settings → Profile → Layout → Phone. Preview rules: signed in as the Developer account, read only; create, edit or delete nothing; do not press Sync now, Send test email, Save, Change password, Sign out or a theme change.
- [ ] R2 (built 2026-12-19, not yet looked at in a browser: To-do and Important dates in urgency sections, Vendors Call button; `tsc`, eslint and the changed tests pass; Calendar and Assets left, see [23 REDESIGN](23-REDESIGN.md) §3.3). Stage 5, Things and plan (to-dos, dates, calendar, assets, fuel, service), per [23 REDESIGN](23-REDESIGN.md) §2 and the stage table.
- [ ] R3 (2026-12-19, see [23 REDESIGN](23-REDESIGN.md) §3.4, phone screenshots taken for About, Reports, Theme and Data): done Notifications counts, About, the Reports month chart on a phone, Settings Data (sync first); Theme already fit. Left: the Chat look (the plan says no model chip on every bubble, but C1 and the owner asked for the "Prime-1.3 n%" label with its steps: ask the owner), Categories, Analytics accounts, Guide, the Reports Wealth trend on a phone, Calendar and Assets on the urgency rule. Stage 6: Reports, Notifications covering every source with one count (§2.4), Chat, Categories, Analytics accounts, Settings pages, Guide, About.
- [ ] R4. Owner questions in [23 REDESIGN](23-REDESIGN.md) §4: a tick per reconciled row needs a cleared column in the transactions sheet (not built); the number-tile proposal is in use unless the owner objects. Answered: sen stay on rupiah; the raised centre tab stays the Assistant (C1).
- [ ] R5. After R1 to R3, the full checks in section B, then the owner decides the merge to `master`.

## A. Production and the owner's accounts (owner only)
- [ ] O3. `VAPID_PUBLIC_KEY` and `VAPID_PRIVATE_KEY` on Vercel production, or push stays off there.
- [ ] O4. Tell the household everyone signs in once more (sessions and API keys made before a password change stop working by design; connected AI apps must reconnect). Sign in on production and check that Security shows city and country.
- [ ] O7. Telegram: `TELEGRAM_BOT_TOKEN` is refused by Telegram (`getMe` Unauthorized). Get a new one from BotFather (`/mybots`, API Token), put it in `.env.local` and `.env.production`, run `pnpm telegram info`, push it to Vercel (value on stdin, never printed). `pnpm telegram poll` for a local test; `pnpm telegram set <https url>` only with the owner's word.
- [ ] O8. **AI Gateway:** chat calls answer 403 `customer_verification_required` until a card is added on the Vercel account, so the automatic gateway fallback does nothing. Gemini direct works but `gemini-flash-latest` and `gemini-flash-lite-latest` often answer 503 or time out (2026-12-15 and 2026-12-18); `gemini-3.1-flash-lite` answered in about 2 s. Production also hit the daily cap (50) three times on 2026-12-18.
- [ ] O9. MCP from the internet (`https://primehome-app.vercel.app/api/mcp`): try claude.ai (custom connector) and ChatGPT; both need OAuth with a self-registered client, built and tested only against localhost. Set `APP_URL` on Vercel if the issuer in `/.well-known/oauth-authorization-server` is not the address people use. Whether the Gemini app accepts a custom MCP server is unknown.
- [ ] H11. Email links (reset, unlock, login details) must open the production address; if not, set `APP_URL` on Vercel production.
- [ ] D1. Decide: retire the Sheets-first start mode (`data_master = 'sheets'` before the first import, `lib/data-store.ts`). Then audit A7 can drop `dateHint` from `updateTransaction` and `deleteTransaction` and move `sheetsChanged()` behind the model.
- [ ] D2. Decide: signing out one device still leaves the API keys made from it (by design, [11](11-AUTH-SECURITY.md) §6). Tying keys to the session needs a migration.
- [ ] D4. Decide: delete `/chat/legacy` (the old chat panel) once the assistant-ui chat is accepted.

## B. Heavy checks not run (ask first)
- [x] H1. Full `pnpm test` and `pnpm lint` on the owner's PC: passed 2026-12-19 on branch `claude` after the stage 5 and 6 work (131 files and 1165 tests passed, 1 skipped; `eslint` clean; `tsc` clean). Earlier note (last full runs in the cloud sandbox: 1156 passed, 1 skipped, and `eslint .` clean on branch `claude` at 15635f1, 2026-12-18).
- [x] H2. `pnpm build` locally: passed 2026-12-19 on branch `claude` (the route table printed, exit 0).
- [x] T27 / T28 / H3, the whole e2e set, run one spec at a time against development on 2026-12-19: `notifications`, `home-entry`, `chat` (all 7 on desktop, including the three that send and undo, run with `E2E_WRITE=1`), `crud`, `r3-write`, `assets` (10 of 10), `sessions` (desktop and phone, `E2E_WRITE=1`), `accounts`, `reconcile` and `date-range` all pass. Every failure on the way was a stale spec, not the app: the notification tab name now starts with the count; the form button is "Save entry" and the fill-up button sits on the Fill-ups tab; the chat thread (assistant-ui) has no `data-slot="message-content"`, so its messages now carry `data-chat-message` and each stateful chat test waits for its own reply; the phone Accounts list is rows, not cards. Real fix in the app: the phone chat page scrolled 16 px. The sessions spec now cleans up its two temporary logins on a fresh connection (the first one is dropped while the test runs). Not run: `pnpm perf`, and the by-eye section C.
- [ ] H3 (r3-write, assets and crud done 2026-12-19, see T27). `e2e/r3-write.spec.ts` (fuel types tab, the "open the log" button; with `E2E_WRITE=1 … --project=desktop`, development only; its delete step changed with the fuel rows), `e2e/assets.spec.ts` (`/vendors`), `e2e/crud.spec.ts` (T28: the edit step expects the saved row to be dimmed and `inert` while it saves, line 95, and it never is; passed once on 2026-12-16, code unchanged since 0.1.16), the auth specs, `e2e/chat.spec.ts` and `e2e/home-entry.spec.ts` (T27: the tab bar has five tabs, `/chat` is not under Profile, **Members see the Assistant**; selectors may need to follow). One spec at a time.
- [ ] H5. `pnpm perf` on Home and `/chat` (only if the owner asks). Numbers: [17 PERFORMANCE](17-PERFORMANCE.md) §4; `/chat` LCP was 7 s on 2026-12-15. A chat entry without a category, "recent entries", and a question about a day, week or year read the whole transaction table: time them (T22, T26).

## C. By eye (UI), by area
**Chat and assistant** (2026-12-18 work, nothing was looked at in a browser)
- [ ] C1. `/chat` on phone and desktop, as Developer, Admin and Member: the welcome with four suggestion cards, the model in the header, bubbles in assistant-ui style; a bot reply is a card (balances, spending, entries) with one line under it ("How it was read" or "Tools n", 2026-12-19) that opens a sheet of the steps and what was read, a copy button and an "Ask AI instead" link; income entries in "latest entries" show `+` in the income colour; a long written answer opens folded with "Read the full answer"; a sent message shows at once with the progress label; export (Admin and Developer only) gives a Markdown file (the export once failed, cause unknown; the log context is `chat.export`).
- [ ] C1b. Links from the chat (2026-12-19, `e2e/chat-links.spec.ts` passes on development): "pay Parkee", "bayar cicilan BTN 3jt", "semen 200rb #renovasi", "link ke …", "unlink", in the app and in Telegram. Owner decisions: should a past entry with the same words still save without asking (right 15 of 21 on production), and are two labels on one entry wanted (a new table).
- [ ] C2. Try these: "tf ke <own account> dari <own account> 10rb" then Undo; "pemakaian cc"; "saldo" then "yang cash?"; "pengeluaran bulan lalu" then "kalo minggu ini?"; "kopi 25rb cash" then "salah, harusnya 30rb" then Undo; "kpoi 25rb csh" (guesses first); "bandingkan pengeluaran bulan ini dan bulan lalu"; "arus kas 6 bulan"; "transaksi di atas 200rb".
- [ ] C3. **After the production deploy:** send one message the dictionary cannot read with a model picked, then check `app_logs` (context `chat.fallback`): the `assistant_fallbacks_reason_check` warnings must stop (the reservation is marked by model now), and `chat.model` shows why a call failed.
- [ ] C4. As Developer, `/chat/review`: the chatroom list, Open on another member's room (read only, no composer, numbers masked) and Export (numbers all 9); send "kopi 25rb cash", change the Category chip, see Corrected go up; send nonsense, add it as a keyword. As Admin, `/api/chat/export?member=<id>` answers 403.
- [ ] C5. MCP door: `compare_spending`, `get_cashflow` and the new `recent_transactions` filters appear in `tools/list` and answer for a development key.
- [ ] C6. The sync (`/api/cron` or Settings → Sync) reads eight tabs per request now (`readMany`): run it on development and read `app_logs` for `sheets.sync` and `sheets.quota`.

**Screens and design** (audit lots U1 to U5 and the owner's re-check, nothing run against a browser)
- [ ] H12. Light and dark: menus and pick lists solid white with readable text; Delete in a ⋮ menu red; fields, date fields and an off switch have a visible edge; a focused checkbox and the chat box show the teal outline.
- [ ] H13. On a phone: buttons, fields and menu rows are 44 px; nothing in a dense row overflows or overlaps; the last row of a page and a toast clear the raised Assistant button.
- [ ] H14. Chart labels on Accounts and the Transactions calendar read `17 M` / `3,8 jt`; Settings → Profile time zone opens with a search box; Layout changes without a toast.
- [ ] H15. A computer window under 768 px should start with the sidebar as icons (the audit saw it open at 500 px on production although `components/ui/sidebar.test.tsx` passes): if still open, look at what sets `open` before hydration.
- [ ] H16. An answer with more than five rows shows five and "Show N more" that opens and closes; Telegram still shows five and the count.
- [ ] H17. Home shows the numbers, then Needs attention, then the assistant line (an Admin with a sync problem sees one red line opening Notifications); Home and Accounts both say Wealth; a budget at 103 % is a light-red full bar and at 436 % a deep red one with a mark where the budget ended; dates read `25 Des 2026` (date fields still `dd/MM/yyyy`); sen read `Rp 117.276,24` with `,24` smaller on the line.
- [ ] H18. Notifications: sections Overdue, Today, This week, Budgets with counts; red only on what is late or over; Pay and Done work and the name opens its page. Home's Needs attention still uses its own notices: say if it should follow.
- [ ] H4 / T8d. The [`DESIGN.md`](../DESIGN.md) §10 check on Home, Notifications and Security; the menu search (Ctrl+K from the top bar and on top of Menu), the fuel badge on a 25th fill, the transaction filters.
- [ ] H7. The transaction form after A6 (rules in `transaction-form.draft.ts`): add a plain entry, edit one, Duplicate, a split, a transfer with a fee, edit a whole transfer and a whole split, Pay bill; errors next to the same fields as before.
- [ ] H8. Settings → Security: five wrong current passwords lock the login 15 minutes and say so; Alerts asks the current password to change the email; Members: an Admin cannot pick Developer and cannot edit, lock or unlock a Developer. T8a/T8b: the current browser is marked "This device", an Admin signs another out.
- [ ] T30. The OAuth consent page (`/oauth/authorize` from a registered client) and Settings → API keys → Connected apps (Disconnect cuts a token at once).
- [ ] T31. Add `/design/system` specimens for the tab bar with the raised Assistant, the chat composer and the consent card.

**Alerts, jobs, push**
- [ ] T9. Push on an Android phone (Settings → Alerts, Developer → Send test push); a locked login's unlock request pushes the Admin.
- [ ] T8c / T10. With a bill due within 3 days: `/api/cron/midnight` and `/api/cron/lunch` with `CRON_SECRET` (`curl -H "Authorization: Bearer $CRON_SECRET" …`); Home's Needs attention, Notifications, Done; the second lunch run sends nothing.
- [ ] T11 / T16. Two logins: one adds a transaction, the other gets a notice (once for three in a row), the first none; the notification pop-up shows once.
- [ ] T12. `/todo` quick-add, tick, edit, delete; the assignee's phone gets the push (the `todo` tab must exist in the development spreadsheet: `pnpm sheets:setup`).
- [ ] T15. `chat_messages` on development: `payload` reads `v1.` and base64, never the text.

**Assets, fuel, dates**
- [ ] T33. The OpenStreetMap lookup has not had a live answer (the public service returned 502 and timed out on 2026-12-16). A fill-up on a phone with location allowed (a station is suggested) and refused; open its expense from Transactions (the fill-up opens); change the cost (the expense follows); delete it (the expense goes).
- [ ] T34. Adding an important date on its screen; a member you did not choose does not see it. `/fuel` with two vehicles (picker, month bands, the line, a row opening, Delete) and a new fill-up at 360 px; with four or more full tanks (routine card, "Since the last full tank", an unusual fill marked) and an odometer that clashes (the error names the entry).
- [ ] API. With a development key: `GET` and `POST /api/v1/fuel-logs` with only `totalCost` (litres worked out), `PATCH /api/v1/reminders/{id}` `{"read": true}`, `GET /api/v1/openapi.json`. Unit tests only so far.

## D. Known, not planned yet
- Telegram Login (OIDC) to bind a Telegram user (Q126): needs a public domain registered with BotFather; fills the same `telegram_links` row.
- "Add as keyword" from a phrase the model resolved (stored data has no single word).
- Client ID Metadata Documents for the MCP OAuth (dynamic registration is kept), a scope per resource, a per-grant rate limit in the database (an OAuth grant is counted in memory per instance).
- Larger audit items not done (D3): checks in the browser before a form is sent (#9), the two first-run prompts (#18), the first account filled while the category is empty (#19), the status bar colour following the OS theme (#21).
- Assistant: a classifier for accounts, a native confirmation card for deletes, streaming answers, a cross-model write batch in gsheet-orm (`db.batch`), a bulk-update API beyond `saveMany`.
- A push subscription made before migration 0007 has no session, so logging out keeps it; turning push off and on fixes it (development only).
- Development holds test rows named `e2e-r3-*`, `e2e-m-*` and `e2e-f-*` from the save and fuel checks.
