# 11. AUTHENTICATION & SECURITY

**Status:** Built, except the app lock (later, Q106).
**Last updated:** 2026-12-17
**Related:** [1 PRD](01-PRD.md) · [4 DATABASE](04-DATABASE.md) · [5 API](05-API.md) · [13 INTEGRATIONS](13-INTEGRATIONS.md)

---

## 1. Accounts and roles ✅
- Logins: `admin` (a separate technical login, not a person, not in the Person list), plus family logins that map to `Suami`, `Istri` and `Kids` (Q41, Q42). `Bersama` is chosen by hand on a form.
- Role is a column on the user: `DEVELOPER`, `ADMIN` or `MEMBER` (`lib/roles.ts`, owner request 2026-12-05).
  - Developer: whoever builds and runs Prime. Everything an Admin can do, plus the design draft and Settings → Developer (debug mode, the server error log, job runs).
  - Admin: manages the household (spreadsheets, email sender, data export, members) in a clean view without developer tools.
  - Member: records and reads the household data, including categories and analytics accounts.
- Pages and actions check access on the server with `requireAccess`, `requireAdmin` (Admin or Developer) or `requireDeveloper`; the sidebar hides what the role cannot open. Only an Admin or Developer adds users, locks or unlocks them, and changes roles, in Settings → Members (F8); neither gives a role above their own, so only a Developer makes a Developer (owner 2026-12-17, Cloudflare audit F-b1cd0a7c12; until then either could give any role). A login above your own role (a Developer, for an Admin) cannot be edited, locked, unlocked or given a new password by you (unlocking since Cloudflare audit lot C3); you can still sign it out and email it a reset link to its own address (audit S3, 2026-12-17). Nobody changes their own role or locks themselves, and the household always keeps an unlocked Admin or Developer. A changed role, a lock and a new password end that user's sessions. `pnpm set-role <username> <ROLE>` does the same from the command line.
- Every member sees and edits all household data (no private entries).

## 2. Where credentials live ✅
- Supabase only (Q5, Q33): username, password hash, email, role, lock counter, reset tokens, push subscriptions. **Nothing secret is stored in the spreadsheet**, because family members can open it.
- Passwords are hashed with a slow hash (bcrypt) and never logged.

## 3. Login and session ✅
- Username and password. A signed cookie holds a 30-day session with the user id, role, person, timezone, locale and `session_version`, never a password (Q P4 a, Q78).
- **Session manager** (owner, 2026-12-15, migration 0007): each sign-in writes a row in `sessions` and the cookie names it (`sid`). Every session check reads the row, so a revoked, expired or missing one ends that device; a cookie without `sid` is refused, so everyone signed in once more at this release. Security lists your own devices (browser and system, city and country, IP, last active, signed in) with a sign-out per device; an Admin sees and signs out each member's in Members. The place comes from the host's request headers only (Vercel), never an outside lookup, so it is unknown on a computer. "Last active" is written at most every 15 minutes. Logging out, or signing a device out, also drops its push subscription. The midnight job deletes expired rows and, after 30 days, revoked ones.
- No session means a redirect to login. A session on `/login` redirects to the dashboard.
- Log out is a form that runs the `logout` server action. `/api/auth/signout` is only where a page sends a dead session to clear its cookie (pages cannot delete cookies): it clears a cookie that no longer names a live session, and a signed-in member who opens it, as a link or an image on another site would, is sent to Home and stays signed in (Cloudflare audit, 2026-12-17).
- "Forgot password?" and "Request unlock" look the login up and send the email after the answer is sent (`after()`), so the time to answer does not tell whether the login exists (Cloudflare audit, 2026-12-17).
- Passkey or fingerprint app lock comes later (Q8 b, Q106).
- Built in F5: HttpOnly, SameSite Lax cookie (Secure in production), 30-day expiry, bcrypt cost 12 (`bcryptjs`). The login answer is the same for an unknown user, a malformed username and a wrong password, and an unknown username is checked against a placeholder hash so the timing does not tell them apart. A locked account gets the locked message. After login the user returns to the page they asked for (`?next=`, local paths only; a backslash or a control character such as a tab or line break sends them to the dashboard, because a browser drops those and "/\t/evil" would turn into "//evil", audit S5).
- **Username or email** (owner, 2026-12-06): the sign-in field takes either; an `@` means an email, matched without case (emails are unique by `lower(email)`). The answer stays the same for every miss. "Request unlock" and "Forgot password?" take either too.

## 4. Lockout and unlock ✅ (numbers 🟡)
- After 5 failed logins in a row (🟡 default) the account is locked for 15 minutes, then opens by itself (owner 2026-12-17, audit S4: before, it stayed locked until an Admin unlocked it, so anyone who knew a username could keep that member out). A successful login resets the counter. A lock an Admin sets in Members does not end by itself: it sets the counter back to 0, and only a lock at the limit expires (`lockedNow` in `features/auth/auth.rules.ts`).
- A locked user opens "Request unlock". Admin gets an email (Foundation) and, from R2, a push too (Q79), and unlocks the account in the Members screen.
- Built in F6:
  - The count is kept in the database. Each attempt is counted before its password is checked (`reserveLoginAttempt` in `features/users/user.model.ts`): one statement adds one on an open login only and sets `locked_at` at the fifth, so attempts sent at the same moment cannot all read the old count and get more than 5 guesses (Cloudflare audit, 2026-12-17; before, the count went up only after a wrong password, through `record_login_failure` of migration 0005, which is no longer called). A correct password resets the count to 0 and lifts the lock that its own count set.
  - A locked account answers `LOCKED` even to the right password, so the person sees why and can wait or ask for an unlock. The first sign-in after the 15 minutes clears the old lock and count (`clearExpiredLock`), so the next 5 wrong passwords lock it again.
  - A lock from wrong passwords only holds back password sign-in. Anyone who knows a username can cause it, so it no longer ends the member's open sessions, API keys, connected AI apps, Telegram chat or notices (Cloudflare audit, 2026-12-17). Only an Admin's lock does (`adminLocked` in `features/auth/auth.rules.ts`; the notice queries use `withoutAdminLock` in `lib/notice-filter.ts`).
  - A reset link or a new password from an Admin lifts a lock from wrong passwords and starts the count again, and leaves an Admin's lock as it is (before, it turned a lock that ends by itself into one that never did).
  - Sign-in by email checks that the stored email is the one typed, whatever the case: the database match is an ILIKE, where `%` and `_` match anything (`sameEmail`). "Forgot password?" does the same.
  - "Request unlock" appears under the login form after a `LOCKED` answer. It answers "Request sent" for every name, locked or not, so it cannot be used to probe accounts. Only a locked account gets a row in `unlock_requests`, and only one open row per account.
  - The request is emailed to every unlocked Admin and Developer with an email address (F7), and open requests show in the Members screen (F8). The email and push go out once per open request: asking again while one is open stores nothing and sends nothing, so the form cannot flood the Admins (audit S4, 2026-12-17).
- Admin is a normal account with the same rules and the same recovery flow (Q6).

## 5. Password reset ✅
- Email-based (Q6 a). The link is single use and valid for 60 minutes (🟡 default). A new password needs at least 8 characters (🟡 default).
- Members without an email use the Admin reset ("send reset" or set a new password).
- The reset screen never says whether an email exists.
- "Forgot password?" sends at most 3 links to one login an hour, at least 2 minutes apart (audit S4, 2026-12-17); a request past that answers "sent" as usual and sends nothing. The Admin's "Send reset email" is not limited.
- The address itself is the way back into the account, so changing or removing it in Alerts asks for the current password (audit S7, 2026-12-17). Turning the email switch on or off does not.
- **Reset screens** (owner, 2026-12-06): the reset page checks the link as it opens and names the login (name and `@username`) above the fields; a used or expired link says so at once, with "Ask for a new link". After saving, the page itself says "Password changed" for that `@username` and offers Sign in, which opens the login with the username filled in. Each result is the card's title.
- **Login details email** (owner, 2026-12-06): adding a member with an email sends the sign-in address, the username and the starting password, and asks them to change it in Sign-in and security. The Admin's "Send login details" (Members, after a confirmation) makes a new 12-character temporary password from letters and digits that cannot be misread, emails it with the username, and only after the email went out saves it and ends the member's sessions; a failed email changes nothing. Logged as kind `WELCOME`. The password travels in plain text by email, at the owner's request; the email asks the member to change it and delete the email.
- Links in emails (reset, login details, unlock requests) use the app's configured address: `APP_URL`, else Vercel's production address, else `http://localhost:3000` in development (`lib/app-url.ts`). Never the request's Host or X-Forwarded-Host, which a visitor can forge to send the reset link to another site (audit S2, 2026-12-17). Without either in production, no email link is sent.
- Built (F7, 2026-12-05): the link carries 32 random bytes; only their SHA-256 is stored in `password_reset_tokens`. A new link cancels older unused ones. Using a link marks it used in the same update that checks it (`used_at is null`), so two submits cannot both win; the new password then raises `session_version`. The email helpers live in a server-only module, never in a `"use server"` file, so a browser cannot call them with an address of its choosing.

## 6. Lost or stolen phone ✅ (Q78)
A signed cookie cannot be cancelled until it expires, so each user has a `session_version` (integer, default 1) in Supabase, and the session token carries the value it was issued with. Every session check compares the two (one small read, cached for the request). If the user's value is higher, the session is ended and the user goes to login.

The version is raised by a password reset (self or Admin), an Admin lock, and the Admin action "End sessions" on a member (for a lost phone).

The same moments also revoke the login's API keys and its connected AI apps (OAuth grants), and so does "Sign out other devices" (audit S1, 2026-12-17): a key or app made from a stolen session must not outlive it. The member makes new keys and reconnects their apps afterwards.

`revokeAppAccess` (`lib/sessions.ts`) also ends OAuth codes not yet swapped for tokens, the linked Telegram chat and its unused link codes, and every reset link not yet used (Cloudflare audit lot C2, 2026-12-17). The member links Telegram again afterwards. It holds the member's app-access lock (a Postgres advisory lock for the transaction), and so does every write that hands out a way in: an API key, an OAuth code, the swap of a code or refresh token for tokens, Disconnect, a Telegram link code and its use. A key, code or link code is made only while the session that asks is still live, checked under the lock, so a request that was already running when the member signed out everywhere makes nothing. A refresh token or code brought twice, at once or later, revokes its whole grant. A push subscription whose session ended gets no notice, even one saved by a request that was running at the revoke. A changed email address (Settings or Members) cancels the reset links sent to the old one.

Signing out one device from the list ends that device and its push subscription only; keys and apps made from it go on until "Sign out other devices", a new password or an Admin's "End sessions" (keys are not tied to the session that made them).

## 7. Secrets and exposure
- Server-only variables: the database connection strings, Gmail App Password, AI keys, VAPID private key, `CRON_SECRET`, `AUTH_SECRET`.
- Supabase tables have row security on with no policies, so only the server can read them.
- Cron and export routes are protected (secret header, Admin role).
- Family members who open the spreadsheet can read and edit domain data. That is accepted (L3). The app must still never trust sheet data blindly: values are validated when read.
- Gmail SMTP sends from a dedicated account. Do not use a personal inbox.
- Every page answers `Content-Security-Policy: frame-ancestors 'self'` and `X-Frame-Options: SAMEORIGIN` (no other site may show Prime in a frame and trick a tap), `X-Content-Type-Options: nosniff` and `Referrer-Policy: strict-origin-when-cross-origin` (`next.config.ts`, audit S8, 2026-12-17). A full script policy is not set yet.
- An imported xlsx is a zip the member made, so its declared sizes are not trusted: `features/transactions/transaction-import.zip.ts` unpacks it counting the bytes that really come out (20 MB at most), keeps only the sheets, shared text, styles and workbook, drops named ranges, and packs that again for ExcelJS, which reads it without merges, validations, column ranges and the like and stops past 2,000 rows or 50 cells in a row of a sheet (Cloudflare audit lot C4, 2026-12-17). A small file can no longer unpack or grow into gigabytes in memory.
- The chat's model pick is checked on the server: only a model the picker offers (Gemini, or a text model of Google, Anthropic or OpenAI through the AI Gateway) is used, so a direct call cannot run another paid model (audit S9, 2026-12-17).

## 8. Rate limiting (Q83)
- No IP-wide rate limit for now. The lockout after 5 failures per account is the only limit. Revisit if logs show guessing across accounts.
- The REST API has its own limit: 120 requests a minute per key (§9).
- "Forgot password?" sends at most 3 links an hour per login (§5), an unlock request emails the Admins once while it is open (§4), and the MCP door takes at most 10 client registrations an hour from one address, counted per server instance (audit S4, S6, 2026-12-17).
- Cloudflare audit lot C5 (2026-12-17) made the limits hold under requests sent at once and added a few more:
  - The reset-link limit is counted and the new link made in one step under the member's lock (`createResetTokenWithin`), so a burst of requests cannot all pass it.
  - The current password in Settings (a new password, a new reset email) counts like a sign-in: 5 wrong ones lock the login for 15 minutes (`checkOwnPassword`). That lock stops sign-ins and these checks but does not end the session.
  - The assistant's daily model cap (`ASSISTANT_MODEL_DAILY_CAP`) takes a slot before each model call, under a lock, as an `assistant_fallbacks` row with reason `reserved`; the call's own row replaces it afterwards. A count that cannot be read means no model call.
  - MCP client registration is keyed on the address the platform sets (`x-vercel-forwarded-for`, then `x-real-ip`; the caller's own `x-forwarded-for` only last), with at most 60 registrations an hour from every address together. Counters are dropped oldest first, never all at once (`lib/rate-window.ts`). When 500 clients exist, clients that never got a code and are over 10 minutes old are dropped before a new one is refused.
  - Telegram `/start` codes: after 5 wrong codes from one chat, or 100 from every chat, in 10 minutes, no code is tried. Wrong codes are counted as `telegram.badcode` warnings in the server log (the chat id only as a hash), so the count holds across server instances.
  - The gas-station lookup takes 10 lookups a minute per member, and pauses for everyone for 5 minutes after Overpass answers "too many requests"; counted in memory per server instance.

## 9. API keys (2026-12-07) ✅
Details in [18 REST API](18-REST-API.md) §2 and §3.
- **Who makes keys:** every user, for themselves, in Settings → API keys. A key signs in to the REST API only, as its maker, like a password the API alone accepts. The role is the maker's or lower, and the access is read only or read and write. The expiry is chosen when the key is made: 5 minutes to 10 years, or never.
- **Role on each request:** the lower of the key's role and the maker's current role. A locked or deleted maker's keys stop working.
- **Storage:** only the SHA-256 and the first 12 characters are stored. The key is shown once, and 40 random base62 characters give about 238 bits. The hash lookup is a single unique-index read, so no timing comparison is involved.
- **Answers:** one 401 for a missing, wrong, revoked or expired key, so an answer never tells which. A read-only key gets 403 on writes.
- **Limits:** 120 requests a minute per key (429 with Retry-After), bodies of at most 1 MB, and JSON only.
- **Browser use:** no CORS, so pages on other sites cannot call the API from a browser. Every answer is `no-store` and `nosniff`.
- **Revoking:** your own keys; Admins and Developers can also revoke any key at or below their role. It takes effect at once. A new password, "Sign out other devices", "End sessions" and a lock revoke all of the member's keys at once (§6).
- **Audit:** every write (method, path, status, item count) is kept for 90 days in `api_requests`. Making and revoking keys is in the server log.
