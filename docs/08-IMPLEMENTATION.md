# 8. IMPLEMENTATION: plan, build steps and to-do list

**Status:** Every coding step up to R4 is built (2026-12-18, on `claude`), except R3.6's nearest gas station, which is not checked on a phone. What is left for v1 is the owner's: the checks R1.11, R2.11, C8, R3.9 and R4.9, the production spreadsheet steps, and the yearly rollover before 1 January ([9 SETUP](09-SETUP.md) §10). Estimates are rough and count 2-hour sessions.
**Last updated:** 2026-12-18
**Related:** [1 PRD](01-PRD.md) · [3 ARCHITECTURE](03-ARCHITECTURE.md) · [5 API](05-API.md) · [9 SETUP](09-SETUP.md) · [10 FEATURE DEVELOPMENT](10-FEATURE-DEVELOPMENT.md)

This is the single plan of record. Section 1 lists what to do next. Sections 3 to 8 cut each release into steps of about one session, each ending in one or a few small commits on `claude`.

- **Closes** names the acceptance criteria a step meets: "10: 3.1 #4" is criterion 4 of section 3.1 in [10 FEATURE DEVELOPMENT](10-FEATURE-DEVELOPMENT.md).
- **Who:** O = owner, C = coding assistant, O+C = together.
- **Step mark:** ✅ done, 🟡 started, no mark = not started.
- v1 is everything up to R4. The "Out of scope for v1" list in the [1 PRD](01-PRD.md) sets the boundary.
- The release order is Foundation, R1, R2 (reminders), to-do, R3, R4 (Q27, changed by Q105 and Q106). The owner has pulled some later work forward; the step tables show it.
- This file says where things stand. The history of each decision is in the [1 PRD](01-PRD.md) change log and in git.

---

## 1. Next up (to-do list, in order)
Update this list in the same commit that finishes or adds a step.

The Developer page **Project progress** (`/progress`, `features/progress`) reads this file on every visit: the numbered lists under **Owner** and **Coding**, every table with a `Step` column, and the bullets of section 9. Keep those shapes, or the page loses them.

**Owner**
1. Confirm that `pnpm sheets:setup --yes` ran on the production spreadsheets; this file has no record that it was done. The production database has every migration up to 0007 (applied 2026-12-15, owner approved) and `master` carries v0.1.16. Run `pnpm sheets:setup --yes` on the production spreadsheets for the new `todo` tab, and set `VAPID_*` and `CRON_SECRET` on Vercel. Vercel's build does not migrate ([9 SETUP](09-SETUP.md) §3).
2. Confirm that production has the readable links of Q101 (names in the link columns, ids last). The steps are in [9 SETUP](09-SETUP.md) §9; this file has no record that they ran on production.
3. Make one transfer between two currencies on the phone, for example to CIMB USD (R1.11, criterion 6).
4. Log real expenses for a week (R1.11). R1 is done after that.
5. Before 1 January 2027: roll the spreadsheets over to 2027 with the runbook in [9 SETUP](09-SETUP.md) §10 (R4.7).
6. The R4 check (R4.9) on the phone and the computer: Calendar (`/calendar`), Reports with each tab, the person filter and Export PDF, the Ctrl K palette (add actions, a search for a transaction, an asset and a vendor), and wealth on Home and Accounts after the next history rebuild (open debts now count). Then the R2, chatbot and R3 checks (R2.11, C8, R3.9); v1 is done when all pass.

**Coding**
0. R3 is being built in step order, then R4 (owner, 2026-12-16).
1. Mark R1 done once owner steps 3 and 4 pass, and fix whatever they find.
2. R2 reminders (Q103) are built, in the order of Q104: reminder rows (R2.4), inbox and Today block (R2.7), Web Push (R2.5), instant notice (R2.8), lunch job with the email copy (R2.6). Left: the R2 check (R2.11), which is the HANDOVER tests T9 to T12 on a phone.
3. The shared to-do list (R2.9, R2.10, Q105) is built; its check is in R2.11.
4. The chatbot (C1 to C7, section 6b), in the app and on Telegram, before R3 (Q112, owner 2026-12-15).
5. Close the gaps in the R4 pages built early: done 2026-12-18 (debt netting and the Reports → Wealth tab, R4.5).
7. R4 is built (2026-12-18): Calendar (R4.2), Reports (R4.4, R4.5), the report PDF (R4.6), the rollover runbook (R4.7) and the command palette (R4.8). Next: fix what the owner's checks find; the PDF has English labels for Korean, Japanese and Chinese readers until a CJK font is chosen.
6. User guide, one stage at a time, each checked by the owner before the next (section 12).

---

## 2. Blockers (none open)
The ten blockers were settled on 2026-12-04: B1 template cleanup (Q77), B2 `session_version` (Q78), B3 no IP rate limit, only the per-account lockout (Q83), B4 unlock request by email in Foundation and push in R2.5 (Q79), B5 mirror as R1.2 (Q80), B6 `messages/id.json` drafted by the assistant with English fallback (Q84), B7 optional `person` on `account` (Q85), B8 both `7,3,1` and `every:2x3` (Q86), B9 `important_date` model in R3.7 and screen in R4.1 (Q87), B10 a JavaScript PDF library, no headless browser (Q88). A new blocker gets a B number here and a Q number in [16 Q&A LOG](16-QA-LOG.md).

---

## 3. Foundation (about 16 sessions) ✅
Done when: every Foundation criterion in [10 FEATURE DEVELOPMENT](10-FEATURE-DEVELOPMENT.md) 3.1 passes on an installed Android PWA and on desktop.

Finished on 2026-12-06 and tagged `v0.1.0`. Live at https://primehome-app.vercel.app.

| Step | Who | What | Main files | Closes |
|---|---|---|---|---|
| F1 ✅ | O | Prime Tables in the development copy and in the 2025 and 2026 production spreadsheets, each shared with the service account ([9 SETUP](09-SETUP.md) §2) | | |
| F2 ✅ | O+C | Checked whether Sheets Tables fill formula columns for rows the API adds. They do only for rows appended empty ([3 ARCHITECTURE](03-ARCHITECTURE.md) §6) | | |
| F3 ✅ | C | Base libraries: gsheet-orm models with the Prime defaults, formula columns per module, env checked with zod, action result type, query provider | `lib/env.ts`, `lib/db.ts`, `lib/sheet-formulas.ts`, `lib/action-result.ts` | |
| F4 ✅ | O+C | Supabase tables, `pnpm db:migrate`, `pnpm create-admin`, first Admin | `prisma/migrations/*`, `scripts/create-admin.mts` | |
| F5 ✅ | C | Username and password login with a 30-day signed cookie, session checks, logout (Q78) | `features/auth/*`, `features/users/*`, `proxy.ts` | 10: 3.1 #1, #4, #7, #13 |
| F6 ✅ | C | Lockout after 5 wrong passwords and "Request unlock" ([11 AUTH & SECURITY](11-AUTH-SECURITY.md) §4) | `features/auth/*` | 10: 3.1 #2, #3 |
| F7 ✅ | C | Email through Gmail SMTP: password reset, unlock request, test email in Developer tools | `lib/email.ts`, `features/auth/reset-*` | 10: 3.1 #5 |
| F8 ✅ | C | Members screen for Admin and Developer: add, edit, lock, unlock, set password, end sessions, send reset email or login details | `features/users/*` | 10: 3.1 #6 |
| F9 ✅ | C | Settings: profile, alerts, security; for Admin spreadsheets (Q98), email sender, data download, job runs | `features/settings/*` | 10: 3.1 #10, #11, #12 |
| F10 ✅ | C | App shell: desktop sidebar and breadcrumb top bar, phone tab bar and More page, offline message. The bell joins the top bar in R2 and the palette button in R4.8 | `components/app-shell.tsx`, `components/tabbar/*`, `components/top-bar/*` | |
| F11 ✅ | C | PWA: manifest, PNG icons (`pnpm make-icons`), install guide | `app/manifest.ts`, `features/settings/install-guide.tsx` | 10: 3.1 #8 |
| F12 ✅ | C | Six languages (`en`, `id`, `ko`, `ja`, `zh-Hans`, `zh-Hant`) with English fallback. The owner has not yet reviewed the drafts | `messages/*.json`, `lib/i18n/*` | 10: 3.1 #9 |
| F13 ✅ | O+C | Legacy data migrated in development and production; balances of all 15 accounts matched ([4 DATABASE](04-DATABASE.md) §7). In the 2025 file the name lookup formulas show `#ERROR!`, because the lists live in the 2026 file; the app does not read them | `scripts/migrate-legacy.mts` | |
| F14 ✅ | O+C | Foundation check: automated across five screen setups ([14 TESTING & QA](14-TESTING-QA.md) §5), then installed on the owner's Android phone | | Done when |
| F15 ✅ | C | `pnpm sheets:check` (read only) and `pnpm sheets:setup --yes` (creates missing Tables and columns) | `scripts/sheets-check.mts`, `scripts/sheets-setup.mts` | |
| F16 ✅ | O+C | First deploy on Vercel, region `hnd1`, with its own secrets ([9 SETUP](09-SETUP.md) §7). Production keeps the development service account and Gmail App Password (owner, 2026-12-06) | `vercel.json` | |
| F17 ✅ | C | Loading skeletons, error and not-found states for every page and list | `components/states/*` | |
| F18 ✅ | C | Separate phone and desktop layouts picked on the server by device; tablets get the phone layout ([`DESIGN.md`](../DESIGN.md) §5) | `lib/device.ts`, `components/device/*` | |

---

## 4. R1: expense logging (about 13 sessions) 🟡
Done when: every R1 criterion in [10 FEATURE DEVELOPMENT](10-FEATURE-DEVELOPMENT.md) 3.2 passes and the owner logs real expenses for a week.

| Step | What | Main files | Closes |
|---|---|---|---|
| R1.1 ✅ | Pure helpers: transaction types and sign rule, calendar dates, "today" in the user's timezone, IDR conversion, the form calculator | `lib/money.ts`, `lib/dates.ts`, `lib/domain.ts` | |
| R1.2 ✅ | Midnight job: exchange rates from Frankfurter, then the copy of the data. Since Supabase first, the copy step is the sync with the spreadsheets ([3 ARCHITECTURE](03-ARCHITECTURE.md) §5) | `app/api/cron/midnight/route.ts`, `features/jobs/*` | 10: 3.2 #14 |
| R1.3 ✅ | Categories with keywords and "most used", analytics accounts | `features/categories/*`, `features/analytics-accounts/*` | 10: 3.2 #3 |
| R1.4 ✅ | Accounts: balances summed from the rows, IDR value, list by type, account page, opening balance | `features/accounts/*` | 10: 3.2 #8, #20 |
| R1.5 ✅ | Transaction list: filters, date range, grouping, endless scroll with windowed rows | `features/transactions/*` | 10: 3.2 #11, #13 |
| R1.6 ✅ | Transaction form in a sheet: Expense, Income, Transfer, Office; calculator; category suggestion; edit and delete | `features/transactions/*` | 10: 3.2 #1, #2, #4, #12, #16, #17, #19 |
| R1.7 ✅ | Transfers (also several accounts and fees) and splits under one `group_id`; link and unlink existing rows | `features/transactions/*` | 10: 3.2 #5, #6, #7 |
| R1.8 ✅ | Opening balance row and Reconcile with Adjustment rows | `features/accounts/reconcile-*` | 10: 3.2 #9, #10 |
| R1.9 ✅ | Dashboard: month totals, balances, recent entries, then the card grid with cash flow, budgets and Needs attention | `features/dashboard/*` | 10: 3.2 #15 |
| R1.10 ✅ | Google Sheets read budget: pages make no Sheets request, and a quota error answers `SHEETS_BUSY` ([3 ARCHITECTURE](03-ARCHITECTURE.md) §5) | `lib/sheets-usage.ts` | |
| R1.11 🟡 | R1 check: 19 of 20 criteria pass ([14 TESTING & QA](14-TESTING-QA.md) §6). Left for the owner: a transfer between two currencies (#6) and a week of real expenses | | 10: 3.2 #18 |

---

## 5. R2: recurring, debts, reminders (about 11 sessions) 🟡
Done when: criteria 1 to 12 in [10 FEATURE DEVELOPMENT](10-FEATURE-DEVELOPMENT.md) 3.3 pass. The steps are listed in build order (Q104).

| Step | What | Main files | Closes |
|---|---|---|---|
| R2.1 ✅ | Recurring model and period rules: types, interval, last day of month, `end_date`, which period a payment pays, `SKIPPED` | `features/recurring/recurring.rules.ts` | 10: 3.3 #1, #2 |
| R2.2 ✅ | Recurring list, bill history, add, edit, delete, "Pay bill" prefill. Later added: auto pay | `features/recurring/*` | 10: 3.3 #3 |
| R2.3 ✅ | Debts: Borrowed and Lent, progress from the linked entries (Q66), Record repayment and Record more | `features/debts/*` | 10: 3.3 #4 |
| R2.4 ✅ | Reminder rows in Supabase, schedules `7,3,1` and `every:2x3` (Q86), a midnight job step that is safe to run twice, shared "done" and per-user "read". First sources: recurring bills and credit card due dates (Q109); auto pay bills are skipped (Q110); an empty schedule means 3 days before, 1 day before and the due day (Q111); recording the payment marks the reminder done. Card due dates need a new `source_type` (`CARD_DUE`, migration 0006). A card is paid once the money paid in since its statement day covers what was owed then; `every:2x3` reminds 4, 2 and 0 days before (owner, 2026-12-15). The form picker for the schedule (Q86) is not built yet | `features/reminders/*` | 10: 3.3 #5, #6 |
| R2.7 🟡 | Inbox (Overdue, Today, This week), "see all", Today block on the dashboard: built 2026-12-15 on the live list joined to the reminder rows ([2 DESIGN](02-DESIGN.md) §3.11). Full checks and a look in the browser are still to do ([HANDOVER](HANDOVER.md)) | `features/reminders/*`, `features/notifications/*` | 10: 3.3 #10 |
| R2.5 🟡 | Web Push: VAPID, service worker, subscribing per device (server actions), removal of expired subscriptions, a test push, unlock request push to the Admin (Q79). Built 2026-12-15; not yet tried on a phone ([HANDOVER](HANDOVER.md)) | `lib/push.ts`, `public/sw.js`, `features/reminders/push*` | 10: 3.3 #11, #12 |
| R2.8 🟡 | Instant notice after a transaction save, generic text, logged (Q71). Built 2026-12-15: sent after the response to the other members with `instant_push` on, one notice for a bulk save or an import; edits send none. Not yet tried on a phone ([HANDOVER](HANDOVER.md)) | `features/transactions/transaction.actions.ts` | 10: 3.3 #9 |
| R2.6 🟡 | Built 2026-12-15 (`/api/cron/lunch`, 05:00 UTC in `vercel.json`, safe to run twice by a 20-hour check in the notification log; the push says only the counts). Not yet run ([HANDOVER](HANDOVER.md)). Lunch job: one digest per user by push and email, and the other email types. Run `syncReminders()` first, so a bill paid that morning is not sent. Send only what the live list shows: an unpaid card's row stays `PENDING` after its due date | `app/api/cron/lunch/route.ts`, `features/reminders/*` | 10: 3.3 #7, #8 |
| R2.11 | R2 check: the HANDOVER tests T9 to T12 on a phone (push, instant notice, lunch job, to-do) and the browser look at Notifications and Home | | Done when |

## 6. After the reminders: to-do (about 3 sessions) 🟡
Done when: criteria 13 and 14 in [10 FEATURE DEVELOPMENT](10-FEATURE-DEVELOPMENT.md) 3.3 pass (Q105).

| Step | What | Main files | Closes |
|---|---|---|---|
| R2.9 🟡 | To-do (Q81): model, rules, list with All, Mine, Open, Done, quick-add, edit, delete, copy to the spreadsheet. Built 2026-12-15; the `todo` tab is created on first use, so run `pnpm sheets:setup` on the spreadsheets before the first save on production | `features/todos/*` | 10: 3.3 #13 |
| R2.10 🟡 | To-do push to the assignee's logins with `todo_push` on (Q82), after the response. Built 2026-12-15 | `features/todos/*` | 10: 3.3 #14 |

---

## 6b. Chatbot, before R3 (about 10 sessions) 🟡
Owner request 2026-12-15 (Q112, Q113), answers Q114 to Q116 the same day: one assistant core, two doors (the app and Telegram); several model providers with a switch and an automatic fallback; saves at once with Undo only when nothing is ambiguous; every member has a separate history with each bot, and members can chat with each other and in groups with a bot. Q117 to Q119 settled the same day: messages between members in real time, one assistant whose model is picked per chat, and the data compiled and summarized before it goes to a provider. Nothing below is built.
**Libraries, not from scratch** (checked 2026-12-15, check the versions again when starting): the Vercel AI SDK (`ai` with its provider packages and `createProviderRegistry`, tool calling and streaming; the fallback to the next provider is our own loop, because the gateway's fallbacks need Vercel's AI Gateway), grammY for Telegram (its Vercel hosting guide covers the webhook), Supabase Realtime for messages between members (Q117). Add a package only when its step starts, and read the Next.js 16 notes in `node_modules/next/dist/docs/` first.
Done when: a member can add a transaction, ask a balance, a budget or the bills due in plain Indonesian or English, in the app and on Telegram; a clear message is saved with Undo, an unclear one is asked about first; a failing provider is skipped without the member noticing; two members can chat, and a group can have a bot in it.

| Step | What | Main files | Closes |
|---|---|---|---|
| C1 🟡 | Built 2026-12-15 (unit tests only; no model or screen uses it yet). Core `features/assistant`: the tools it may call (read: balances, spending, budget left, bills due, to-dos; write: add a transaction, add a to-do) on top of the existing queries and actions, always as the signed-in member. Each tool returns a compact summary (totals and the few rows asked for, not the raw lists), so the input to a model stays small (Q119) | `features/assistant/*` | Q112 |
| C2 🟡 | Gemini fallback built 2026-12-15 (Q125, development): `assistant.model.ts` (provider-neutral, JSON schema, names matched by code), `assistant.gemini.ts`, the `assistant_fallbacks` table and the review section; `toolCatalog()` is the read-only tool list a function-calling or MCP door shares. Not built: Claude tiers, the advisor tier, an MCP endpoint. Original plan: Providers, in tiers (Q120): the dictionary reads a message first and a model is called only when it cannot settle it; the cheaper model (Sonnet class) answers, and a stronger one (Opus class) is asked only for a complex question, as an advisor, with a daily cap. Keys (Q121): server environment variables only, never the database or the spreadsheet, one variable per provider holding one or more keys split by commas (`ANTHROPIC_API_KEYS`, `OPENAI_API_KEYS`, `GEMINI_API_KEYS`, `QWEN_API_KEYS`, `DEEPSEEK_API_KEYS`); on a limit or an empty balance the next key of that provider is tried, then the next provider; only the last four characters and a use count are logged. Same output from every model (Q121): the reply is always a structured object checked against one zod schema (the AI SDK's object or tool output), one shared system prompt, low temperature, and the code, not the model, decides and matches names to real accounts and categories again before any save; a fixed set of test messages is run against each provider before it is switched on. Registry of a registry of Claude, OpenAI, Gemini and others, each with its own key and an on/off switch in Settings; an ordered list, a member's pick for a chat, and an automatic switch to the next on an error or a limit; a size limit per message and a daily limit per member; the history sent with a question is trimmed or summarized, and the tokens used are logged per provider | `features/assistant/*` | Q114 |
| C3 🟡 | Dictionary reader built 2026-12-15 (`assistant.reader.ts`, tests only: amount, date, account, category, `decide`, `brief`, `routeMessage`). Since then (2026-12-15): glued and compound amounts, month and weekday dates, a typed answer to the pending question (`answerAsk`), several questions per message (`routeAll`) and several items per message (`splitItems`, one save, one Undo), all in the dictionary with no model. Still to do: the model call for the gaps, the Undo, and teaching the dictionary from a confirmed correction, all when chat exists. The dictionary reader (Q120: category keywords and learned words, account names, amount and date words, in Indonesian and English; it returns what it understood and what is missing) which learns from the member's confirmed corrections (a fixed category or account feeds `relearnKeywords`), and the save rule (Q115): the model returns what it understood and how sure it is; clear and complete (amount, account, category and date all known, one reading only) saves at once with Undo; anything else asks one short question first. A rule in code checks it, not the model's own word | `features/assistant/*` | Q115 |
| C4 🟡 | Started 2026-12-15 (migration 0008, on development and production): one conversation per member with the bot, messages sealed with AES-256-GCM (`CHAT_ENCRYPTION_KEY`, Q122). Members and groups still to do. Chats: conversations (a member with a bot, two members, a group), who is in them, messages; a member sees only their own conversations; migration `0008` on development first | `prisma/migrations/*`, `features/chat/*` | Q116 |
| C5 🟡 | Beta, Developers only (nav, page and every action check the role; Q122): `/chat`, one bot conversation, answers from the dictionary and the C1 tools, tap-an-option for an account or category, Undo of a save; no model yet, so an unreadable message gets a plain "cannot read that yet". Timing and guidance (2026-12-15): each message shows its time, a separator per day opens a calendar with a dot on days that have chat (jump to that day, "Back to latest" returns), and an empty chat or an unreadable message offers example questions to tap. Rich replies (2026-12-15): the layout copies Claude's chat on shadcn's chat parts (`message-scroller`, `message`, `bubble`, `code-block`); data answers are real tables; a `text` reply is read as Markdown (`chat.markdown.ts`: headings, lists, quotes, tables, links, code with Shiki colours) and drawn with React, never as HTML, ready for the model door (C2). Not looked at in a browser ([HANDOVER](HANDOVER.md)). The in-app door: the chat list and a conversation on both device layouts, a button on every page, messages between members arriving at once through Supabase Realtime (Q117) | `features/chat/*`, `app/[locale]/(app)/chat` | Q113, Q116 |
| C6 🟡 | The Telegram door: a webhook route checked by Telegram's secret token, a chat linked to a member by a one-time code from Settings, a reply per message, the same history as the app | `app/api/telegram/route.ts` | Q113 |
| C7 | Settings and safety: provider keys and the bot token as server values (never logged or sent to the browser), what may leave Prime (Q119), a switch to turn the bots off, a log of what a bot did and Undo of a bot's save | `features/settings/*` | Q119 |
| C7b 🟡 | Built 2026-12-15 (Q124), development only: migration 0009 `chat_events`, the events written with each reply, the chips under a saved reply that fix its category or account, and `/chat/review` (counts, saves edited or deleted later, the phrases the bot could not read with a one-tap "Add as keyword"). Masked export built 2026-12-16 as the Developer's chatroom list (Q123, changed that day: other members' chats are exported with numbers masked). Still open: the provider tier. Original plan: Review the chat without reading it (Q123, owner 2026-12-15). (1) `chat_events`: one row per bot reply with no text and no amounts: its kind (`answer`, `saved`, `ask`, `unknown`, `error`), the tool or the missing field (`account`, `category`, `amount`, `date`), the provider tier once C2 exists, and the time; written in the same request as the message; a page for Developers in Settings shows the counts (for example the share of `unknown`). (2) "Export for review", Developers only: opens the Developer's own chat on the server and downloads it with account names and rupiah amounts masked, to read with Claude when improving the dictionary. Nothing of another member's chat is ever exported. The key stays server side; production chats are opened only when the owner asks for it in that conversation | `features/chat/*`, `features/settings/*`, `prisma/migrations/*` (0009) | Q123 |
| C8 | Chatbot check, then R3 | | Done when |

---

## 7. R3: assets, maintenance, fuel (about 12 sessions) 🟡
| Step | What | Closes |
|---|---|---|
| R3.1 ✅ | Vendors (a section of Settings, Q96), assets with status and purchase link | 10: 3.4 #1 |
| R3.2 ✅ | Maintenance rules: months, KM or both; the earlier one wins; next due counts from the last real service | 10: 3.4 #2 |
| R3.3 ✅ | Maintenance log with its linked expense: edit and delete carry over, and the transaction list opens the log form | 10: 3.4 #3, #4 |
| R3.4 ✅ | Tasks screen (due and watched items) and reminders | 10: 3.4 #10 |
| R3.5 ✅ | Fuel types and fuel log: odometer check, cost and liters computed from each other, price update, automatic expense, KM per liter between full tanks | 10: 3.4 #5, #6, #7 |
| R3.6 🟡 | Nearest gas station from OpenStreetMap, with a cache and a manual field | 10: 3.4 #8 |
| R3.7 ✅ | `important_date` model and rules (Q87), vehicle presets as important-date rows | 10: 3.4 #9 |
| R3.8 ✅ | Vehicle detail: timeline, cost this month, cost per km | 10: 3.4 #11 |
| R3.9 | R3 check | |

Added 2026-12-17 from the Drivvo reference (22 §8), no schema change: refuelling routine and next fill-up estimate from typical values, last full tank against the ones before, unusual figures marked and left out, and an odometer check in both directions. Not taken: Drivvo's expense, income, route, reading and checklist records, which need new tables and the owner's choice.

## 8. R4: dates, calendar, budget, reports (about 12 sessions) 🟡
| Step | What | Closes |
|---|---|---|
| R4.1 ✅ | Important dates screen, recipients, reminders | 10: 3.5 #1 |
| R4.2 ✅ | Calendar month view with day details (in, out, net). Built 2026-12-18: `/calendar?month=yyyy-MM` (`features/calendar`): bills by due day (paid, overdue, to pay), important dates, the next service of each rule in use, and the picked day's list with its in, out and net, plus the month's | 10: 3.5 #2 |
| R4.3 ✅ | Budgets: month view, budget lines, and the overlap rule (the later start wins, Q62, Q108) | 10: 3.5 #3 |
| R4.4 ✅ | Reports: cash flow, categories against budget, accounts, analytics accounts, month comparison, person filter. Reference: the legacy "Dashboard Monthly" tab (month picker, four total tiles, cash flow line, a chart and table each for income, savings and expense, bars per account). Prime's chart rules apply ([`DESIGN.md`](../DESIGN.md) §3). Built 2026-12-18: `/reports?month=yyyy-MM&person=…&tab=…` (`features/reports`): tabs Cash flow (tiles, 12 months chart and table), Categories (top-level groups against the month's budget and the month before), Accounts, Events (analytics accounts: this month and 12 months against their budget) and Wealth; person filter on everything but wealth | 10: 3.5 #4, #7 |
| R4.5 ✅ | Wealth and its history. Done: wealth by day on Accounts and each account's balance by day ([2 DESIGN](02-DESIGN.md) §3.8); debt netting (Q65, 2026-12-18: `openDebtNet` live, `debtNetByDay` in the stored history); the Reports → Wealth tab (2026-12-18): wealth at the month's end, each account's part as a sorted bar list with open debts as their own line (the legacy donut), and the 12 month ends with their change, all at today's rates (Q30). Reference: the legacy "Account Summary" tab | 10: 3.5 #5 |
| R4.6 ✅ | PDF of the selected report, made on the server with a JavaScript library; check React 19 and Next.js 16 support first (Q88). Built 2026-12-18: `@react-pdf/renderer` 4.9.2 at `/api/reports/pdf`, the Export PDF menu on Reports, one tab or all tabs ([13 INTEGRATIONS](13-INTEGRATIONS.md) §9) | 10: 3.5 #6 |
| R4.7 ✅ | Yearly rollover: before 1 January, create next year's spreadsheet with `pnpm sheets:setup`, add it in Settings → Spreadsheets and close the current year range. Write it as a runbook in [9 SETUP](09-SETUP.md). Written 2026-12-18 as [9 SETUP](09-SETUP.md) §10; running it each December is the owner's (Owner list) | |
| R4.8 ✅ | Command palette (Ctrl+K and a top bar button): go to every page, run "add" actions, search transactions, assets and vendors (Q92, Q93). Built 2026-12-18: the top bar's Ctrl K dialog lists Add expense, Add income and Add transfer (each opens the entry form on Transactions), then the pages, then from two letters up to five transactions (from 1 January last year), assets and vendors each from `/api/search` (`features/search`) | |
| R4.9 | R4 check, v1 done | |

---

## 9. Later (after v1)
- More automated tests ([14 TESTING & QA](14-TESTING-QA.md), Q99): controllers with the in-memory Sheets driver, then a Supabase fake.
- **App lock** (moved here by Q106): passkey or fingerprint registration and check (WebAuthn, the Supabase table already exists), a lock screen on app open with the password as fallback, and a switch in Settings.
- Google Calendar sync, chatbot with receipt reading, property extras, Sentry.
- **Card generator** (owner note, 2026-12-10): the user places the text, background and logo on a card. It needs file storage for backgrounds and logos, which the [1 PRD](01-PRD.md) lists as out of scope, so that line must change first. Not designed yet.
- **Bulk read for the sync** (owner, 2026-12-07: "keep it, not implement until needed"): a gsheet-orm `readMany` would read every Table of a spreadsheet in one request. Build it when the reads grow: more year spreadsheets, a more frequent sync, or `sheets.quota` in the server log.

## 10. Also built, outside the release steps
Requested by the owner after Foundation; details in the [1 PRD](01-PRD.md) change log.

- Supabase first, the spreadsheets kept in step, with a write journal ([3 ARCHITECTURE](03-ARCHITECTURE.md) §5). Prisma for the database ([4 DATABASE](04-DATABASE.md) §8).
- REST API with per-user keys ([18 REST API](18-REST-API.md)).
- Category groups, icons and learned keywords ([19 CATEGORIES](19-CATEGORIES.md)).
- Import from Excel on Transactions.
- Notifications page, queue monitor and change history for Developers, About page with the changelog.
- Session manager: signed-in devices with where they come from, sign-out per device (2026-12-15).

## 11. Rules that apply to every step
- Work on `claude` in small commits and push it without asking. Push `master` only when the owner asks ([6 AGENTS](06-AGENTS.md) §7).
- Read the matching Next.js guide in `node_modules/next/dist/docs/` before using a Next.js API.
- App code never writes a formula column by hand; formulas come only from `lib/sheet-formulas.ts`. Every link is stored or derived as an `app_id` (UUID v7).
- No secrets in the repository or in `NEXT_PUBLIC_` variables.
- UI work follows the root [`DESIGN.md`](../DESIGN.md) and passes its §10 check. Desktop layouts start from the Figma draft (`design/figma-draft/`, [`DESIGN.md`](../DESIGN.md) §0) with Prime's colors and fonts.
- A new or changed pure rule gets a test; `pnpm test` passes before every commit (Q99).
- A changed decision updates its document in the same commit, with a line in the [1 PRD](01-PRD.md) change log. A finished step updates this file.

## 12. User guide
Done when: every topic below is in the guide in all six languages and the owner has read it on the phone. One stage at a time; the next starts when the owner has checked the last (owner, 2026-12-14). Where it lives and how it is written: [2 DESIGN](02-DESIGN.md) §3.4.

| Step | What | Main files | Closes |
|---|---|---|---|
| G1 ✅ | The guide page (Settings → Guide, also in the account menu) with three topics: a monthly credit card purchase, money borrowed or lent, an analytics account | `features/guide/*` | |
| G2 | "How to" links to a topic from the empty states and info tips of Debts and Analytics accounts | `features/debts/*`, `features/analytics-accounts/*` | |
| G3 | The other topics: transfers and splits, reconcile, budget, recurring bills and auto pay, date ranges, each with its link | `features/guide/*` | |
