# 9. SETUP: accounts, environment and first run

**Status:** The setup steps as used for the development and production projects.
**Last updated:** 2026-12-10
**Related:** [4 DATABASE](04-DATABASE.md) · [11 AUTH & SECURITY](11-AUTH-SECURITY.md) · [13 INTEGRATIONS](13-INTEGRATIONS.md)

---

## 1. Tools
- Node 22 or newer (the Google Sheets client needs it) and pnpm. Set the Node engine in `package.json` so Vercel uses Node 22.
- A Google account, a Supabase account, a Vercel account (Hobby), GitHub.

## 2. Google Sheets (owner)
1. In Google Cloud, create a project, enable the Google Sheets API, and create a **service account** with a key. Keep the key private.
2. Create the **new Prime spreadsheet file** (Q28). Create one tab per entity with the headers in [4 DATABASE](04-DATABASE.md), each a Sheets Table named like the tab. Date and number columns get no Table column type, only a cell format (`dd/MM/yyyy`, `Rp`); text, boolean and list columns get `TEXT`, `BOOLEAN` and `DROPDOWN`. Row 2 of each Table with formula columns holds the formulas of `lib/sheet-formulas.ts` and nothing else ([4 DATABASE](04-DATABASE.md) §2). The development copy was set up this way on 2026-12-04, with the clashing legacy Tables renamed `legacy_*`. For year spreadsheets repeat this in each one.
3. Share the file with the service account email as Editor, and with the family members who should open it.
4. After the first Admin signs in, open **Settings → Spreadsheets**, paste each spreadsheet link (the main one, and any year spreadsheets with their years) and save. Saving checks that the service account can open every one. The setting lives in Supabase (`app_settings.sheets`), not in the environment.

## 3. Supabase
1. Create a free project. In the dashboard, **Connect**, copy two connection strings and put the database password in place of `[YOUR-PASSWORD]`, brackets removed: the **Session pooler** (port 5432) as `SUPABASE_DB_URL` in `.env.local`, for the migrations, and the **Transaction pooler** (port 6543) as `DATABASE_URL`, for the app on Vercel. Do not use "Direct connection": it needs IPv6, which many home networks lack. On a computer the app uses `SUPABASE_DB_URL` when `DATABASE_URL` is not set.
2. Create the tables with `pnpm db:migrate` (Prisma: `prisma migrate deploy`, owner 2026-12-08). It applies `prisma/migrations/` in order and records them in `_prisma_migrations`, so it is safe to run again; `pnpm db:status` shows what is applied, `pnpm db:check` reads one count to test the connection. `0000_baseline` holds the 17 SQL migrations of the earlier runner unchanged (users and sessions, reminders, the `data_<tab>` tables and `sync_outbox`, API keys, the history tables, the database functions, row security on every table without policies and the server role grants). **A database that ran those with the old `pnpm db:migrate`** (the development and production projects as of 2026-12-08) marks the baseline applied once, then deploys: `pnpm exec prisma migrate resolve --applied 0000_baseline`, then `pnpm db:migrate`. Its old `schema_migrations` table stays as the record. A schema change: edit `prisma/schema.prisma`, write the SQL with `pnpm exec prisma migrate diff --from-config-datasource --to-schema prisma/schema.prisma --script` into a new `prisma/migrations/<NNNN_name>/migration.sql` (add `enable row level security` for a new table), run `pnpm db:migrate`, then `pnpm db:generate` (the client and `lib/prisma-fields.ts`). `prisma migrate dev` needs a shadow database, which Supabase does not give: do not use it.
   **Before deploying code that needs a new migration** (0002 `write_queue`, 2026-12-09), run `pnpm db:migrate` against that project first: Vercel's build does not migrate. The app still saves without `write_queue` (straight to the tables, no journal), so the order is safe either way, but replays and the Home notice need it.
3. Create the first Admin: `pnpm create-admin` asks for a username, display name, optional email and a hidden password, and stores only a bcrypt hash. It refuses to run when an Admin already exists. To give yourself the developer tools, run `pnpm set-role <username> DEVELOPER` and sign in again (`DEVELOPER` is above Admin, docs/11-AUTH-SECURITY.md §1).

## 4. Gmail sender (Q7, Q52)
Prime sends password resets, unlock requests and, later, alert emails through Gmail SMTP (`lib/email.ts`, nodemailer). The account signs in with an App Password, never its real password.

1. **Account.** Create a Gmail account only for Prime (for example a "notifications" address). A personal account works too, but its sent folder fills with Prime mail.
2. **2-Step Verification.** Signed in as that account, open https://myaccount.google.com/security and turn on 2-Step Verification (a phone number is enough). App Passwords do not exist without it.
3. **App Password.** Open https://myaccount.google.com/apppasswords, type the name `Prime` and press Create. Google shows a 16-letter code once: copy it without the spaces. If the page says the setting is not available, 2-Step Verification is off, or the account is a Workspace account whose admin blocks App Passwords, or it uses Advanced Protection.
4. **Environment.** Put the code in `.env.local` as `GMAIL_APP_PASSWORD=abcdefghijklmnop` and restart `pnpm dev`. For production, add the same variable in Vercel (Project → Settings → Environment Variables) and redeploy. Never paste it in a chat or commit it.
5. **Prime settings.** Signed in as an Admin or Developer: Settings → Email sender. Sender address = the Gmail address from step 1 (it must be the same account, Gmail rewrites any other From), sender name = `Prime`, turn on "Send email", Save.
6. **Test.** Signed in as a Developer: Settings → Developer tools → Test email, type any address, Send test email. If Gmail refuses, the reason shows under the button. Or give your own login an email in Settings → Alerts and use Settings → Members → your row → "Send reset email", or "Forgot password?" on the login page. The mail should arrive within a minute (check Spam the first time and mark it "Not spam"). Every send is stored in `notification_log` as SENT or FAILED with the reason; a send that Gmail rejects (wrong App Password, wrong address) also shows in Settings → Developer tools → Server errors.

Notes: Gmail allows about 500 emails a day, far above a household's needs. Changing the Gmail account's password revokes every App Password: make a new one and repeat step 4. Until steps 4 and 5 are done, every send is logged as FAILED and the forms still answer the same, so nothing breaks.

## 5. Web Push
Generate a VAPID key pair once. The private key stays in an environment variable. The public key is used by the browser.

```
pnpm exec web-push generate-vapid-keys
```
Put both in `.env.local` and on Vercel. Changing the pair later ends every device's subscription: each member turns push on again.

## 6. Environment variables
Copy `.env.example` to `.env.local` and fill it in. `lib/env.ts` checks each group of variables the first time it is used and names the missing ones (never their values).

The `.env.local` and `.env.example` files are split by comments into a SECRETS section (on Vercel, add each as a Sensitive variable) and a CONFIG section (plain variables), the way Vercel keeps them apart. Keep a new variable in the right section.

| Name | Where | Purpose |
|---|---|---|
| `AUTH_SECRET` | local, Vercel | Signs the session cookie |
| `DATABASE_URL` | Vercel (local optional) | The app's database connection through Prisma (`lib/prisma.ts`): the Transaction pooler, port 6543. Holds the database password |
| `SUPABASE_DB_URL` | local only | The Session pooler (port 5432) for `pnpm db:migrate` and the scripts; the app uses it on a computer when `DATABASE_URL` is not set. Never on Vercel |
| `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` | none | No longer read since Prisma (2026-12-08); `categories-restructure` only prints the project's first letters from `SUPABASE_URL`. Can be removed from Vercel once `DATABASE_URL` works |
| `GOOGLE_SERVICE_ACCOUNT_EMAIL` | local, Vercel | Sheets access |
| `GOOGLE_PRIVATE_KEY` | local, Vercel | Sheets access |
| `GMAIL_APP_PASSWORD` | local, Vercel | SMTP sender password |
| `VAPID_PRIVATE_KEY`, `VAPID_PUBLIC_KEY` | local, Vercel | Web Push |
| `CRON_SECRET` | Vercel | Protects the cron endpoints |
| `NEXT_PUBLIC_BRANDFETCH_CLIENT_ID` | local, Vercel, optional | Bank and wallet logos for any account, and the "Another bank or wallet" search (below) |
| `CHAT_ENCRYPTION_KEY` (32 random bytes in base64: `openssl rand -base64 32`) | local, Vercel | Seals chat messages before they are stored. Losing it makes old chats unreadable; never change it without a plan. Without it the chat page fails closed (docs/08 §6b) |
| AI provider keys: `ANTHROPIC_API_KEYS`, `OPENAI_API_KEYS`, `GEMINI_API_KEYS`, `QWEN_API_KEYS`, `DEEPSEEK_API_KEYS` (one or more keys each, split by commas) | local, Vercel, later | Chatbot, only when it is built (docs/08 §6b C2) |

Never prefix a secret with `NEXT_PUBLIC_`. The Brandfetch client id is not a secret: Brandfetch makes it for use in the browser.

### Brandfetch (optional, owner)
Account cards show logos for the common Indonesian banks and wallets from files in `public/logos`. Any other bank or wallet, and Bibit and Pluang, get their logo from Brandfetch by their website (DESIGN.md §9 "Account cards").
1. Sign up free at https://developers.brandfetch.com and copy the **client id** from the dashboard (Logo API; 1,000,000 logo and 500,000 search requests a month free).
2. Put it in `.env.local` as `NEXT_PUBLIC_BRANDFETCH_CLIENT_ID=...` and restart `pnpm dev`.
3. Add the same variable in Vercel and **redeploy**: a `NEXT_PUBLIC_` value is built into the page, so a running deployment does not see a new one.
Without it, the cards still show the local logos and a short name for the rest, and the account form takes a typed website without searching.

## 7. Vercel
Checked on 2026-12-06: `pnpm build` passes with the production environment, and the plan file reaches the `/progress` route.

1. **Import.** vercel.com → Add New → Project → import `mnugrohoe/prime` from GitHub. Framework: Next.js (found by itself). Leave the build and install commands empty: Vercel reads `pnpm-lock.yaml` and `packageManager`.
2. **Before the first deploy, Settings:**
   - Build and Deployment → Node.js version: 22.x or newer (`engines`).
   - Git → Production Branch: `master`. Code is pushed to `master` only when the owner asks ([6 AGENTS](06-AGENTS.md) §7), so a release is that push.
   - Functions → Region: comes from `vercel.json` (`hnd1`, Tokyo, next to the production Supabase in `ap-northeast-1`).
3. **Environment variables**, scope **Production only**: Settings → Environment Variables → paste the contents of `.env.vercel` (made from `.env.production`, git ignores it). It holds the variables of section 6 that Vercel needs, plus `ENABLE_EXPERIMENTAL_COREPACK=1` so Vercel uses the pnpm version in `packageManager`. `SUPABASE_DB_URL`, `SUPABASE_DB_PASS` and the spreadsheet ids stay off Vercel: the app reads the spreadsheets from Settings → Spreadsheets. Keep Preview without these variables, or turn preview deployments off: a preview of the `claude` branch must never write to the family's real data.
Production address: https://primehome-app.vercel.app (default Vercel domain, owner 2026-12-06).

4. **Which branches deploy** (`vercel.json` → `git.deploymentEnabled`, owner 2026-12-06): `master` deploys to production; `claude` and `figmake` never deploy, so the assistant's commits do not build. Any other branch builds a preview. For a real test later, make a `preview` branch and give the Preview environment its own variables pointing at the development Supabase and spreadsheets (the Production variables are not shared with previews).
5. **Deploy** (Deployments → Redeploy, or the push to `master`). Open the `*.vercel.app` address, sign in with one of the logins copied from development, and check Settings → Spreadsheets lists the 2025 and 2026 files.
6. **Schedules**, protected by `CRON_SECRET`: the midnight job at 17:00 UTC (midnight WIB) is in `vercel.json`; the lunch job at 05:00 UTC (12:00 WIB, R2.6) is there too, as a second cron (Hobby allows daily jobs, with about an hour of slack). Check the current Hobby limits and whether Schedules replace Cron Jobs ([13 INTEGRATIONS](13-INTEGRATIONS.md)).

## 8. Development tools
Set up the MCP servers and the `.mcp.json` template from [12 MCP CONNECTION](12-MCP-CONNECTION.md). Keep a **copy** of the spreadsheet (one copy per shard, or one open-ended shard such as `"years":[2026,null]`) and a separate development Supabase project for development.

### Testing on a phone
- Open `http://<this computer's Wi-Fi address>:3000` on a phone on the same Wi-Fi (the dev server prints it as "Network"). `next.config.ts` allows `192.168.*.*` in `allowedDevOrigins`; without it Next.js blocks its JavaScript for that address, so links work but nothing interactive does (menus, drawers, forms). For another address, such as a tunnel, set `DEV_ORIGINS` in `.env.local` (comma separated hostnames, no `https://`, no port) and restart `pnpm dev`.
- Chrome offers **Install** only on HTTPS (or `localhost`). Over `http://192.168.x.x` the install guide shows the browser-menu steps instead, and "Add to Home screen" makes a plain shortcut. Test the real install on the HTTPS deploy (F16) or through an HTTPS tunnel.

## 9. First run
1. Run the migration script once on a **copy** of your legacy sheets, check the result, then run it for real: `pnpm migrate-legacy` (dry run), then `pnpm migrate-legacy --apply`. Use `--source <spreadsheetId>` when the legacy file is not the target spreadsheet. The mapping is in [4 DATABASE](04-DATABASE.md) §7.
2. Make the links readable in Sheets (Q101), once per set of spreadsheets: `pnpm sheets:names` (a report; it stops when two categories, accounts, bills, debts or analytics accounts share a name), then `pnpm sheets:names --yes`, then `pnpm sheets:setup --yes` and `pnpm sheets:check`. To bring back the old report tabs, `pnpm sheets:reports <backup spreadsheet id>` (a report) and then with `--yes`: it copies "Account Summary", "Dashboard Monthly" and the hidden `chart_data` into the main spreadsheet and rewrites their formulas, pivot tables and charts for the new Tables. Run again, it replaces those three tabs.
3. Create the first Admin user with the setup script, then add family members from the Members screen.
4. Open the app on a phone, install it, and allow notifications.

## 10. Yearly rollover (R4.7, owner, every December)
Transactions are split by year, one spreadsheet per range (Settings → Spreadsheets, Q98). Do this before 1 January, so the first entry of the new year has a Table to go to. The example rolls 2026 over to 2027; nothing here touches Supabase.

1. **Check where the lists live.** Open Settings → Spreadsheets. If "Use the latest year spreadsheet" is on, the accounts, categories and other lists live in the year spreadsheet with an empty "to", which would become the new, empty file. Turn the switch off and paste the current file as the main spreadsheet, then save. Saving refuses with "The new main spreadsheet has no lists" (`NO_LISTS`) when the main spreadsheet would move to a file without them.
2. **Create next year's file.** In Google Drive make an empty spreadsheet, for example "Prime 2027". Share it with the service account email as Editor and with the family members who open the spreadsheets (§2 step 3).
3. **Close this year and add the next.** In Settings → Spreadsheets set "to" of the open range (2026, empty "to") to 2026, add a row with the new file, "from" 2027 and "to" empty, and save. Saving checks that the service account can open every file and that the ranges do not overlap and leave the open range last.
4. **Create the Tables.** On the computer with `.env.local` pointing at the same Supabase project: `pnpm sheets:setup` (a report of what it would create), then `pnpm sheets:setup --yes`. It creates the `transaction` Table in the new file and the copy of the lists that year spreadsheets read their dropdowns and id formulas from (`category`, `account`, `analytics_account`, `recurring`, `debt`, `exchange_rate`; [4 DATABASE](04-DATABASE.md) §1).
5. **Formats and the formula row.** `sheets:setup` sets neither: give the date column `dd/MM/yyyy` and the amount column `Rp`, and check that row 2 holds the formulas of `lib/sheet-formulas.ts` and nothing else (§2 step 2).
6. **Check.** `pnpm sheets:check` reports "All models match". Then add one entry dated 1 January of the new year in the app (or wait for the first real one) and look for it in the new file; the totals of the old year stay as they were, because every year's file is still read.

If 1 January passes first, nothing stops: while this year's range is open, entries of the new year go to this year's file. Close the range before the first of them if you can. Once it is closed, gsheet-orm reads a 2027 date only from the 2027 file, so a 2027 row left in the 2026 file would have to be moved by hand (not tried yet).
