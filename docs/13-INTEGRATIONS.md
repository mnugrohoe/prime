# 13. INTEGRATIONS

**Status:** DRAFT. "Verified" means I read the provider's page on 2026-11-30. "Check" means verify before relying on it.
**Last updated:** 2026-12-10
**Related:** [3 ARCHITECTURE](03-ARCHITECTURE.md) · [5 API](05-API.md) · [9 SETUP](09-SETUP.md)

---

## 1. Summary
| Service | Used for | Release | Failure behavior |
|---|---|---|---|
| Google Sheets | The family's copy of the household data, kept in step | Foundation | A save does not wait for it; the change stays queued and is retried |
| Supabase | The household data (`data_<tab>`, Supabase first), users, reminders | Foundation | Login and pages fail clearly; the midnight job records a failed run |
| Vercel | Hosting and two daily schedules | Foundation | Failed run is shown in Settings |
| Gmail SMTP | Password reset, unlock, alerts | Foundation | Log, and retry on the next job; push still works |
| Web Push | Digest, alerts and instant notice | R2 | Remove expired subscriptions, email as the fallback |
| Exchange rates API | Daily IDR and USD rate | R1 | Keep the last stored rate, show the failure |
| OpenStreetMap | Nearest gas station | R3 | Manual text field |
| Google Calendar | Important dates | Later | Retry next run |
| AI providers | Chatbot, receipts | Later | Disable the provider that returns a quota error |
| Sentry | Error tracking | Later | None |

## 2. Google Sheets
- Access through a service account and `@mnugrohoe/gsheet-orm`. Check the current read quota (about 60 reads per minute per user was the earlier figure). Use the library's short cache and batching, and retry with backoff on 429 and 5xx.
- One request waits at most 25 s (`timeoutMs` in `lib/db.ts`). A timeout is not retried, because a write may still have landed ([17 PERFORMANCE](17-PERFORMANCE.md)).
- Formula columns are safe: gsheet-orm writes only the changed cells ([3 ARCHITECTURE](03-ARCHITECTURE.md) §6).
- Rows added through the API do not get Table formulas by themselves, so the models write them ([3 ARCHITECTURE](03-ARCHITECTURE.md) §6).

## 3. Supabase
- Free plan. Check the current policy for pausing idle projects. The midnight job counts as activity.
- The app connects through Prisma with a server-only connection string. Row security is on, with no policies.
- One `data_<tab>` table per spreadsheet tab holds the master copy ([3 ARCHITECTURE](03-ARCHITECTURE.md) §5).

## 4. Vercel Hobby (verified)
- Up to 100 cron jobs per project, each at most once a day, with timing precision of about ±59 minutes, in UTC.
- Cron Jobs are described as a legacy feature that is being moved to "Schedules". Check that Schedules work on Hobby before relying on timezones.
- Plan: 17:00 UTC (midnight WIB) and 05:00 UTC (12:00 WIB).
- Check function time limits for the sync step of the midnight job on the free plan (about 40 s for every tab of the dev copy, 1 725 transactions). If it gets close, split it by tab.

## 5. Gmail SMTP
- Needs a dedicated account with 2-Step Verification and an App Password kept in an environment variable. Sender address, name and toggles are Admin app settings.
- Check the daily sending limit of a normal Gmail account. Household use is a handful of emails a day.
- Email types: password reset, unlock request, recurring overdue more than 7 days, important date day-before, digest copy. Only for users with an email and `receive_email` on.

## 6. Web Push
- VAPID keys, a service worker, and a subscription per device in Supabase. Ask for permission after login, not on the first visit.
- Android works in the browser or the installed PWA. iPhone needs the app added to the Home Screen (iOS 16.4 or newer).
- A rejected or expired subscription is removed. Lock-screen text is short and generic, for example "A new transaction was added" (O3, Q75).
- Two kinds of push: the daily digest (lunch job) and the **instant notice** sent right after a transaction is saved, to other members with `instant_push` on (Q71). The instant notice does not use the cron schedules.

## 7. Exchange rates (Q67 approved)
- Provider: **Frankfurter** (verified): free, no API key, based on European Central Bank reference rates, updated once per working day, covers USD and IDR. A weekend date returns the last working day. **v2** (checked 2026-12-06; v1 is deprecated but stays): `GET https://api.frankfurter.dev/v2/rate/usd/idr` returns `{ date, base, quote, rate }`. The midnight job asks for every currency in the `exchange_rate` tab except IDR.
- Rules: the midnight job updates `IDR` (always 1) and `USD`. On any error, keep the old rate and its `updated_at`, and record the failure. No rate history table (Q60 a).

## 8. OpenStreetMap (Q55)
- Query fuel stations (`amenity=fuel`) near the device location through the Overpass API, from the server.
- Public Overpass servers are fair use. Cache results for a rounded location, and keep a manual field. Show the credit "© OpenStreetMap contributors". Check the current usage policy.
- No prices are shown (Drivvo's crowd-sourced price map is out of scope).

## 9. Report PDF (Q88)
- A lightweight JavaScript PDF library, for example `@react-pdf/renderer`, run in the `/api/reports/pdf` route. No headless browser, to stay inside Vercel Hobby bundle size and function time limits.
- Check its React 19 and Next.js 16 support before R4.6. The PDF has its own layout and does not copy the screen.
- **Built 2026-12-18 (R4.6):** `@react-pdf/renderer` 4.9.2 (peer range React 16.8 to 19; Next.js 16 lists it in its default `serverExternalPackages`, so it stays out of the server bundle). `GET /api/reports/pdf?month=&person=&tab=` checks the session and returns the selected tab as an A4 download (`features/reports/reports.pdf.tsx`, layout in `reports-document.tsx`): a title with the month and the person, then that tab's tiles and tables, page numbers in the footer. Its built-in Helvetica has no Korean, Japanese or Chinese letters, so readers in those languages get English labels; a bundled CJK font would add several MB and waits for the owner. `tab=all` (owner 2026-12-18) puts every tab in one file, each from a new page, named `prime-all-<month>.pdf`; the Export PDF button opens a menu with "Only this tab" and "All tabs".

## 9b. assistant-ui (installed 2026-12-18, not wired)
`@assistant-ui/react` 0.15.40 is a dependency (owner: "install assistant ui"). It is headless React primitives for a chat (thread, composer, messages, streaming) with a runtime you bring, and `makeAssistantToolUI` / `makeAssistantTool` to draw a tool call as a component (a balance, a saved entry, a delete question) instead of text. Nothing imports it yet: `/chat` is still the shadcn-based chat of DESIGN.md §5. To use it, write a runtime adapter over `handleMessage` (`features/chat/chat.service.ts`, which already returns structured `BotReply` objects: each kind maps to one tool UI), keep the rules of docs/07-AI-FALLBACK.md (the model reads, code decides, a delete asks first), and replace `chat-panel.tsx` page by page behind the same server actions. Check the library's own docs for the current runtime API before writing code; it moves quickly.

## 10. Later
- **Google Calendar sync:** decide between a service account writing into a calendar shared with it, or per-user sign-in, when the feature starts.
- **AI providers:** Gemini, GPT, Grok, Perplexity listed in the Admin settings, keys in environment variables. A provider that returns a quota or token error is switched off for the rest of the period. Receipts use vision-capable models and the image is kept only in memory. Check which providers have a free tier and which bill per use.
- **Sentry:** free tier plus the "last run" line in Settings.
