# 6. AGENTS: rules for AI coding assistants

**Status:** In force.
**Last updated:** 2026-12-10
**Related:** [1 PRD](01-PRD.md) · [3 ARCHITECTURE](03-ARCHITECTURE.md) · [4 DATABASE](04-DATABASE.md) · [15 DEBUGGING](15-DEBUGGING.md)

The repo root `AGENTS.md` is rewritten by `next dev` between its marker lines. Project rules live here, and the root file gets one pointer line outside the marked block (see Q68 in [1 PRD](01-PRD.md)).

---

## 1. Before you write anything
0. Read [HANDOVER](HANDOVER.md): checks an earlier session left open, to run only after asking the owner.
1. This repo uses a Next.js version that differs from older knowledge. Read the relevant guide in `node_modules/next/dist/docs/` first and follow its deprecation notices.
2. Read [8 IMPLEMENTATION](08-IMPLEMENTATION.md) §1 for what is next, then [1 PRD](01-PRD.md), [3 ARCHITECTURE](03-ARCHITECTURE.md), [4 DATABASE](04-DATABASE.md) and the root [`DESIGN.md`](../DESIGN.md) before any UI work, then the screen's page in the Figma draft (`design/figma-draft/`, [`DESIGN.md`](../DESIGN.md) §0). A reference such as (Q30) is explained in [16 Q&A LOG](16-QA-LOG.md). If a decision is missing or an open question (❓) blocks the work, **ask the owner. Do not guess.**
3. For planning and Q&A requests, change no code. Start coding when the owner asks for it.

## 2. Architecture rules
- One feature per business entity under `features/`. Flat files with a layer suffix: `*.model.ts`, `*.rules.ts`, `*.queries.ts`, `*.actions.ts`, and screens and components named after the feature.
- `app/**/page.tsx` is one import and one render of the feature screen. Metadata, loading state and logic live in the feature. Files Next.js requires in `app/` (`loading.tsx`, `error.tsx`, `layout.tsx`, `route.ts`) are thin wrappers.
- A view calls controllers. A controller calls models and `lib/`. A model never imports view or controller. A feature uses another feature only through its `index.ts`.
- Business rules are pure functions in `*.rules.ts`.
- Every feature folder has a `manifest.ts` ([3 ARCHITECTURE](03-ARCHITECTURE.md) §2, Feature manifests; owner 2026-12-08). A change that makes a feature import another one adds it to `depends` in the same change; the manifest test fails otherwise. Manifests are pure data, the one file of a feature that `features/manifests.ts` may import besides its doors.
- Phone and desktop are separate layouts picked on the server by device (`getDevice()` in `lib/device.ts`, DESIGN.md §5), never by window width. A new screen whose UX differs gets `<page>.phone.tsx` and `<page>.desktop.tsx` sharing one loader (`<page>.data.ts`) or one client hook, and the screen renders only the one for the device. Tablets get the phone layout. In client code use `useDevice()` from `components/device`, not `useIsMobile` or a `md:hidden` switch; forms use `FormSheetContent`.
- One shared zod schema per entity for types, form and action.
- Reads use TanStack Query with server prefetch and hydrate. Lists use TanStack Table.
- A spreadsheet read a page shows is a `'use cache: remote'` function that starts with `sheetsCacheEntry()` and wraps its body in `loggedRead` (`lib/sheets-cache.ts`); wrap it in React `cache(() => readX())`, an arrow, never `cache(readX)`. Never cache raw rows or a read a write checks. Every server action that writes to the spreadsheets calls `sheetsChanged()` (docs/03-ARCHITECTURE.md, Cache).
- Every element returned from a loop (`map`, `flatMap`, `Array.from`) has a stable `key`, with no exception for fragments: write `<Fragment key={...}>`, never `<>` inside a loop (owner rule, 2026-12-04). Lint enforces it (`react/jsx-key` with `checkFragmentShorthand` in `eslint.config.mjs`). Use an id, not the index, when the list can change order.

## 3. Data safety rules (never break)
- **Supabase first (owner, 2026-12-06).** The household data lives in the `data_<tab>` tables; the spreadsheets are kept in step (docs/03-ARCHITECTURE.md §5). Features read and write through their models only: never write a `data_*` table or a spreadsheet tab directly, or the sync loses track of the change. A script that changes data goes through the models too, then runs the sync.
- **Never write or overwrite a formula column.** The app computes derived values itself and leaves formula columns untouched.
- Every row has a permanent `app_id` (UUID v7). Every link, including account and category, stores `app_id`, never a row number, a name or the transaction `readable_id`.
- Set `updated_at` on every write.
- Before updating or deleting a row, re-read it and check its `app_id` at that position.
- `amount` is always positive. The sign comes from the transaction type.
- Hard delete only after a confirmation. A row with `source_type` is edited through its fuel or maintenance log.
- Dates are calendar dates stored at 00:00 UTC. "Today" uses the user's timezone.
- IDR values use the current exchange rate (Q30).

## 4. Security rules
- Passwords and credentials never go into the spreadsheet. The family can open it.
- Secrets live only in server environment variables: Supabase service key, Gmail App Password, AI keys, VAPID private key, cron secret, `AUTH_SECRET`. Never use a `NEXT_PUBLIC_` prefix for them.
- Every action checks the session. Admin actions check the role.
- Never log passwords, tokens or full keys. Never show raw storage errors to users.

## 5. Tools
- Use the MCP servers and guardrails in [12 MCP CONNECTION](12-MCP-CONNECTION.md). Look up current library and framework docs (for example through Context7) before using an API you are not sure about.
- Never point a tool at the real household spreadsheet or the production Supabase project.
- Running `shadcn add` again on button, input or select brings back `rounded-4xl` and drops `cursor-pointer`. After any re-generation, check radius (`rounded-lg`) and cursor against [`DESIGN.md`](../DESIGN.md) §9.

## 6. Working rules
- Tests ([14 TESTING](14-TESTING-QA.md), Q99; the Next.js testing guide's setup, owner 2026-12-06): Vitest next to the file it tests, `*.test.ts` for pure rules (`money.ts` → `money.test.ts`) and `*.test.tsx` for client components with React Testing Library. A new or changed pure rule gets a test in the same change; so does a new shared component's behaviour. Layout, phone drawers and whole screens go to Playwright in `e2e/` (`pnpm test:e2e`), which reads and never saves, except the opt-in `e2e/crud.spec.ts` (`E2E_WRITE=1`, development data only, owner 2026-12-10): run it when a change touches the entry form, the list's save or the transaction actions. Run `pnpm test`, `pnpm exec tsc --noEmit` and `pnpm lint` before every commit; `pnpm test:e2e` when a change touches layout or a screen's flow. Keep rules pure so they stay cheap to test.
- UI text goes through the i18n messages from the start (English first). A new key goes into `messages/en.json` and, in the same change, into `id`, `ko`, `ja`, `zh-Hans` and `zh-Hant`; keep every `{placeholder}`. Check: each translation has every key of `en.json` except `designSystem`, and no key `en.json` lacks.
- One toast system. Remove the unused `sonner` leftovers instead of mounting a second one.
- Keep changes small and in the feature that owns them. Do not reorganize folders or rename files without asking.
- Speed ([17 PERFORMANCE](17-PERFORMANCE.md), owner 2026-12-06): run `pnpm perf` only when the owner asks for it (owner, 2026-12-07: "perf test now not before pushing but manual as i want"), never on your own, not even before a `master` push. When pushing to `master`, remind the owner of the last measurement: its date and numbers from the last entry in §4 of that doc. Hold new code to the rules in §2 of that doc: the first screen from the server, plain saves shown at once, a timeout on every outside call, heavy parts loaded on open, no new service without a measurement.
- Update the docs in the same change when a decision changes, and add a line to the change log in [1 PRD](01-PRD.md).
- A style or behavior the owner prefers (for example underlined tabs, centered empty states, the amount keypad) is written in the root [`DESIGN.md`](../DESIGN.md) in the same change, with the date, so later work follows it.
- A form that saves, toasts and closes uses `hooks/use-save-action.ts`; do not copy that block into a screen. A form that does more after a save keeps its own.
- A new shared component (in `components/` or `components/ui/`), or a new variant of one, gets its specimen on the design system page (`features/design-system/*`, `/design/system`) in the same change. The page is the reference: change a component there first, then in the screens.

### 6.1 AI rules (the chat's model fallback, Q125)

A model reads, code decides. Read `docs/07-AI-FALLBACK.md` (also kept as the local skill `assistant-fallback`) before changing it. In short: Prime (the default) reads with the dictionary and asks a model only for the rest; only the message, the member's last six lines (Q129) and the names of accounts and categories are sent; the answer is validated JSON and its names are matched by code; it never overrides the dictionary and never saves by itself (the category is asked, its guess first); no write tools (the model may also answer a question in its own words from the read tools, docs/07-AI-FALLBACK.md); every call is recorded in `assistant_fallbacks` with the reason and no text, so the dictionary can be taught that reason and the model called less. The key lives only in server env vars. No tool, MCP server or other door that can write is opened without the owner's word. (One was opened on 2026-12-18: the chat deletes an entry this conversation saved after a confirmation, docs/07-AI-FALLBACK.md rule 5.)

## 7. Git and the gsheet-orm dependency (set by the owner, 2026-12-04)
- **Prime:** work, commit and push only on the `claude` branch, without asking. **Never merge or push to `master` unless the owner asks in that conversation**; each request covers that one push only (2026-12-04).
- **gsheet-orm** (`c:\xampp\htdocs\gsheet-orm` on the office PC, `c:\App\gsheet-orm` on the home PC, its own `AGENTS.md`): commit on its `claude` branch, build and commit `dist/` with the source, then fast-forward its `main` and push both, without asking. Library changes stay general, never Prime-specific.
- **After every gsheet-orm push**, update Prime right away: the dependency is pinned to one gsheet-orm commit (`github:mnugrohoe/gsheet-orm#<commit>`, since F16), so change the pin in `package.json` to the new commit, run `pnpm install`, the type check, lint and `pnpm test`, and commit `package.json` and the lockfile on Prime's `claude` branch.
- **Version** (owner question 2026-12-06): `version` in `package.json` stays 0.x until v1 (R4). A finished release raises the middle number (Foundation 0.1.0, R1 0.2.0, R2 0.3.0, R3 0.4.0, R4 1.0.0); a `master` push between releases raises the last (0.1.1, 0.1.2): every fix or small feature that reaches production gets its own patch number. Bump it on `claude` as soon as the first change after a release lands, so `master` always carries a number it has not carried before, and tag the commit `v<version>` when it goes to `master`. **Before every `master` push (owner, 2026-12-08)**, the version gets its entry at the top of the root `CHANGELOG.md` (`## <version> · <date>`, then Added, Changed, Fixed in plain words for the household); the About page in Settings shows it, and a test fails when its first version differs from `package.json`. **Check before every commit (owner, 2026-12-06: "don't forget to update versioning"):** if `package.json` still carries the version of the latest `v*` tag (`git describe --tags --abbrev=0 origin/master`), this commit raises it, in the same commit. Never leave new work on `claude` under a released number.
- This machine's Git fails on HTTPS with "unable to get local issuer certificate". Use `git -c http.sslBackend=schannel ...`; for pnpm, set `GIT_CONFIG_COUNT=1 GIT_CONFIG_KEY_0=http.sslBackend GIT_CONFIG_VALUE_0=schannel` on the command.
