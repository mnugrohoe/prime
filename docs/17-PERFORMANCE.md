# 17. PERFORMANCE

How fast Prime must feel, how to measure it, and the 35-point checklist every change is held to (owner, 2026-12-06: "Aku nggak mau aplikasiku terasa lemot dan ditinggal pengguna"; "save this audit as coding direction").

## 1. Targets

Mobile, at the 75th percentile (web.dev/articles/vitals):

| Metric | Target | Lab stand-in |
|---|---|---|
| LCP, the main content on screen | ≤ 2.5 s | Lighthouse LCP |
| INP, the answer to a tap | ≤ 200 ms | TBT (Lighthouse cannot measure INP) |
| CLS, nothing jumps | ≤ 0.1 | Lighthouse CLS |

## 2. Rules for every change

1. **Measure when the owner asks.** `pnpm perf` runs only on the owner's request (owner, 2026-12-07; it ran before every `master` push from 2026-12-06), on the pages they name. A `master` push reminds the owner of the last measurement in §4 (date and numbers) instead of measuring. Compare against the commit before, built and measured on the same machine in the same sitting: older numbers from another day vary with the machine's load. A change made for speed alone is still measured before and after, and is not kept if no number moves.
2. **No new service** (Redis, queues, load balancers) unless a measurement shows the need. The shared cache is `use cache: remote` (Q100).
3. **The first screen comes from the server.** A list that windows its rows gives the server a first screen to draw (`initialRect` in `use-virtual-rows.ts`); data a page shows is prefetched and hydrated (docs/06-AGENTS.md §2).
4. **A plain save shows at once.** A new or edited plain entry goes into the list before the server answers (`saveInBackground` in `use-transaction-list.ts`), dimmed, `aria-busy` and `inert` until it is saved, so its checkbox, menu and tap do nothing. If the save fails, the list goes back and the form opens again with what was typed. Transfers and splits still wait for the server: their rows are worked out there.
5. **Every call to an outside service has a timeout.** Google Sheets: 25 s per request (`timeoutMs` in `lib/db.ts`, gsheet-orm 0.10.0); a timed-out request is not retried, since a write may have landed. Frankfurter: 10 s.
6. **Forms and other heavy parts that open on a tap load when needed** (`next/dynamic` with `ssr: false`), not with the first page.
7. **Fonts:** self-hosted through `next/font` with `display: swap`. Only the fonts on most pages are preloaded; JetBrains Mono is not.
8. **Real users:** Vercel Speed Insights (`<SpeedInsights />` in the root layout) reports LCP, INP and CLS at p75. Turn it on in the Vercel project (Speed Insights tab). Its script exists only on Vercel, so a local `pnpm start` logs one 404 for it.

## 3. How to measure

```
pnpm build && pnpm start -p 3005
pnpm perf http://localhost:3005 <file holding a dev prime_session token> /dashboard /transactions /accounts /settings/profile
pnpm perf https://primehome-app.vercel.app - /login
```

`pnpm perf` runs Lighthouse on mobile with real DevTools throttling (slow 4G, 4x slower CPU), twice per page; read the second run. Signed-in pages are measured on the production build served locally with development data; never forge a production session (docs/06-AGENTS.md §5). Lighthouse's default simulated throttling overstates pages that stream, so use the real throttling this script sets.

Server time without the browser: `curl -w "%{time_starttransfer} %{time_total}"` on a page with the session cookie. Production function start: `curl` the cron route, which answers 401 at once.

## 4. Measurements

Baseline v0.1.2 and v0.1.3 after the changes in §5. Local production build, development data, mobile, DevTools throttling.

| Page | LCP before | LCP after | TBT before | TBT after | Loaded before | Loaded after |
|---|---|---|---|---|---|---|
| Dashboard | 2.3–2.6 s | 2.3–2.6 s | 275 ms | 196 ms | 603 KB | 549 KB |
| Transactions | **5.6 s** | **2.1–2.3 s** | 365 ms | 335–370 ms | 589 KB | 551 KB |
| Accounts | 2.2–2.4 s | 2.3 s | 245 ms | 185 ms | 598 KB | 555 KB |
| Profile | 2.2 s | 2.2–2.3 s | 170 ms | 178 ms | 595 KB | 542 KB |
| Login (live) | 1.8 s | | 50 ms | | 471 KB | |

Check before the master push of 2026-12-07 (ReUI components and filter chips, Supabase first), same method, the commit before (4066862) against the new one: Dashboard LCP 2.5–2.7 s → 2.3–2.6 s, TBT 206–316 → 285–296 ms, 583 → 645 KB; Transactions LCP 2.3–2.4 s, TBT 343–354 ms, 622 KB; Accounts LCP 2.5–3.5 s → 2.3–2.6 s, TBT 680–770 → 670–681 ms, 751 → 824 KB. No slower page; about 60–70 KB more per page (the filter chips and the pickers). Accounts' TBT has been about 700 ms since its charts (2026-12-06), not since this push; a lead for later.

Last measurement, 2026-12-07 (v0.1.4, import from Excel), cut short by the owner: Transactions only, the commit before (1d2bccf) against the new one, alternating on one busy machine: LCP 2.41–2.49 s → 2.45–2.72 s, TBT 505–548 → 580–633 ms, 622 → 624 KB. The import panel loads only when opened; the gap is within this machine's run-to-run spread, but it was not measured further.

CLS stays at 0.011 to 0.022 everywhere. A plain save: the row shows **0.1 s** after Save; the server answers after about **4 s** (Google Sheets).

Server: a page's HTML is done in about 0.3 s once warm. Production function start: about 1.3 s cold, 0.26 s warm, from Indonesia to `hnd1`.

Last measurement, 2026-12-15 (v0.1.17 plus the chat beta, owner asked, no comparison run): production build served locally on port 3005, development data, mobile, DevTools throttling, second run. Dashboard LCP 2.30 s, TBT 401 ms, 763 KB; Transactions LCP 2.31 s, TBT 367 ms, 697 KB; Accounts LCP 2.37 s, TBT 711 ms, 888 KB; Profile LCP 2.14 s, TBT 185 ms, 677 KB; **Chat LCP 6.98 s**, TBT 286 ms, 661 KB. CLS 0.011 everywhere. Against 2026-12-07 the pages are 60 to 130 KB heavier (Dashboard 645 → 763 KB, Accounts 824 → 888 KB) and the Dashboard's TBT is higher (285–296 → 401 ms); LCP holds at 2.1 to 2.4 s. `/chat` (Developers only) is the one page over the 2.5 s target; not yet looked into, a lead for later.

## 5. The 35 points

Status: ✅ done, ❌ not done, ➖ not needed here. Order of the open points is by impact.

### Feels fast
| # | Point | Status |
|---|---|---|
| 1 | Skeletons while data loads | ✅ `loading.tsx`, `components/states/page-skeletons.tsx`, Suspense per page |
| 2 | Update before the server answers, roll back on failure | ✅ plain entries (2026-12-06, row in 0.1 s instead of 4 s); transfers and splits wait for the server |
| 3 | No needless re-renders | ✅ React Compiler; state sits in the screen hook that uses it |
| 4 | Stream AI answers | ➖ no AI yet; stream it when R-steps add it |
| 5 | Debounce search (±300 ms) | ✅ 300 ms in `use-transaction-list.ts` |
| 6 | Window long lists | ✅ TanStack Virtual; since 2026-12-06 the server draws the first screen (Transactions LCP 5.6 → 2.2 s) |

### Images
| # | Point | Status |
|---|---|---|
| 7–10 | WebP/AVIF, sized, lazy below the fold, LCP image eager | ➖ the only image is the logo, through `next/image`; no page's LCP is an image |
| 11 | Static files from a CDN | ✅ Vercel |

### JavaScript and static files
| # | Point | Status |
|---|---|---|
| 12 | Render on the server or at build | ✅ Cache Components with partial prerendering |
| 13 | Split JavaScript per page | ✅ per route by Next.js; the transaction and account forms load on their own since 2026-12-06 (≈45 KB less per page) |
| 14 | Long cache on hashed files | ✅ Next.js `/_next/static` is immutable |
| 15 | Third-party scripts after the page | ➖ none (Speed Insights is first-party and loads after the page) |
| 16 | Self-hosted fonts, few weights, swap | ✅ `next/font`; JetBrains Mono no longer preloaded |
| 17 | No unused dependencies, check bundle size | ✅ checked with Lighthouse (unused JS 132 KB, mostly the forms, now split). The 14 KB "legacy JavaScript" is Next.js's own polyfills and cannot be removed |
| 18 | Brotli or gzip | ✅ Vercel |

### API and server
| # | Point | Status |
|---|---|---|
| 19 | No duplicate calls | ✅ TanStack Query and React `cache` |
| 20 | Paginate | ✅ cursor pages in `fetchTransactions` |
| 21 | Load balancing | ➖ Vercel scales functions |
| 22 | Independent requests in parallel | ✅ `Promise.all` (36 places) |
| 23 | Timeouts and fallbacks on outside APIs | ✅ Sheets 25 s (2026-12-06), Frankfurter 10 s; a failed save rolls back with a message |
| 24 | Slow work in the background | ✅ `after()` for the list copy; the midnight job for rates and backup. Email is awaited on purpose: the screen says whether it was sent |
| 25 | Server near the users | ➖ Tokyo (`hnd1`), next to Supabase `ap-northeast-1`; Singapore would save ~70 ms a round trip but means moving the database |

### Database
| # | Point | Status |
|---|---|---|
| 26 | No N+1 | ✅ bulk writes, one call per year spreadsheet |
| 27 | Indexes on WHERE, JOIN, ORDER BY | ✅ the Supabase tables are small and indexed where queried (migrations); add one with any new query on a large table |
| 28 | Only the columns needed | ✅ no `select *` |
| 29 | Connection pooling | ✅ Supabase pooler |
| 30 | Cache hot data | ✅ `use cache: remote` (Q100), cleared by every write |
| 31 | App next to the database | ✅ both in Tokyo |

### Keep measuring
| # | Point | Status |
|---|---|---|
| 32 | OpenTelemetry traces | ➖ too much for a household app; `loggedRead` and the Vercel logs show slow reads |
| 33 | Real-user monitoring at p75 | ✅ Speed Insights (2026-12-06); the owner turns it on in Vercel |
| 34 | PageSpeed: LCP ≤ 2.5 s | ✅ every measured page, §4 |
| 35 | Cheap phone, slow network | ✅ `pnpm perf` throttles network and CPU |

## 6. Tried and not kept

- **Inline CSS** (`experimental.inlineCss`), 2026-12-06: LCP fell to 1.3–1.8 s in the lab, but the stylesheet then sits in every page three times (a `<style>` tag and twice in the React payload): about 60 KB more per page load, compressed, no browser cache for it, and TBT up by about 100 ms on Dashboard. Prime is opened daily from the home screen, where the separate stylesheet is already cached, so the lab's empty-cache gain would not reach the family.
- **Keeping functions warm:** a cold start costs about 1 s on Vercel. Not worth a job that pings every few minutes (and Vercel Hobby crons run once a day).

## 7. What to look at next

- **Saves take about 4 s** on Google Sheets. Plain entries hide it now; transfers and splits do not. If Speed Insights shows slow INP on those forms, show them at once too.
- **TBT on Transactions (~350 ms)** is above the INP target's spirit; the list's first render is the cost. Watch the real INP from Speed Insights before changing it.
