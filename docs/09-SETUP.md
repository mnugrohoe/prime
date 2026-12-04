# 9. SETUP: accounts, environment and first run

**Status:** DRAFT. Steps only, no code. The SQL and scripts are written when the owner says "start".
**Last updated:** 2026-12-04
**Related:** [4 DATABASE](04-DATABASE.md) · [11 AUTH & SECURITY](11-AUTH-SECURITY.md) · [13 INTEGRATIONS](13-INTEGRATIONS.md)

---

## 1. Tools
- Node 22 or newer (the Google Sheets client needs it) and pnpm. Set the Node engine in `package.json` so Vercel uses Node 22.
- A Google account, a Supabase account, a Vercel account (Hobby), GitHub.

## 2. Google Sheets (owner)
1. In Google Cloud, create a project, enable the Google Sheets API, and create a **service account** with a key. Keep the key private.
2. Create the **new Prime spreadsheet file** (Q28). Create one tab per entity with the headers in [4 DATABASE](04-DATABASE.md). Use the formula columns as visual aids only. Make each tab a Sheets Table where the document says so.
3. Share the file with the service account email as Editor, and with the family members who should open it.
4. Copy the spreadsheet id.

## 3. Supabase
1. Create a free project. Copy the project URL and the service role key. The service key is server-only.
2. Create the tables: open **SQL Editor → New query** in the Supabase dashboard, paste each file of `supabase/migrations/` in number order (start with `0001_foundation.sql`), read it, and click **Run**. Each file turns row security on without policies, so only the server can read the tables. The owner applies migrations; assistants write them.
3. Create the first Admin: `pnpm create-admin` asks for a username, display name, optional email and a hidden password, and stores only a bcrypt hash. It refuses to run when an Admin already exists.

## 4. Gmail sender (Q7, Q52)
1. Create a dedicated Gmail account for notifications.
2. Turn on 2-Step Verification, then create an App Password.
3. Keep the App Password in an environment variable. The sender address, name and toggles go into the Admin app settings later.

## 5. Web Push
Generate a VAPID key pair once. The private key stays in an environment variable. The public key is used by the browser.

## 6. Environment variables
Copy `.env.example` to `.env.local` and fill it in. `lib/env.ts` checks each group of variables the first time it is used and names the missing ones (never their values).

| Name | Where | Purpose |
|---|---|---|
| `AUTH_SECRET` | local, Vercel | Signs the session cookie |
| `SUPABASE_URL` | local, Vercel | Supabase project |
| `SUPABASE_SERVICE_ROLE_KEY` | local, Vercel | Server-only database access |
| `SHEET_ID` | local, Vercel | The new Prime spreadsheet |
| `GOOGLE_SERVICE_ACCOUNT_EMAIL` | local, Vercel | Sheets access |
| `GOOGLE_PRIVATE_KEY` | local, Vercel | Sheets access |
| `GMAIL_APP_PASSWORD` | local, Vercel | SMTP sender password |
| `VAPID_PRIVATE_KEY`, `VAPID_PUBLIC_KEY` | local, Vercel | Web Push |
| `CRON_SECRET` | Vercel | Protects the cron endpoints |
| AI provider keys | Vercel, later | Chatbot, only when it is built |

Never prefix a secret with `NEXT_PUBLIC_`.

## 7. Vercel
1. Import the GitHub repo, add the variables, set the Node version.
2. Add the two daily schedules: 17:00 UTC (midnight WIB) and 05:00 UTC (12:00 WIB). Check the current Hobby limits and whether Schedules replace Cron Jobs ([13 INTEGRATIONS](13-INTEGRATIONS.md)).

## 8. Development tools
Set up the MCP servers and the `.mcp.json` template from [12 MCP CONNECTION](12-MCP-CONNECTION.md). Keep a **copy** of the spreadsheet and a separate development Supabase project for development.

## 9. First run
1. Run the migration script once on a **copy** of your legacy sheets, check the result, then run it for real.
2. Create the first Admin user with the setup script, then add family members from the Members screen.
3. Open the app on a phone, install it, and allow notifications.
