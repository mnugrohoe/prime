# 6. AGENTS: rules for AI coding assistants

**Status:** In force.
**Last updated:** 2026-12-18
**Related:** [1 PRD](01-PRD.md) · [3 ARCHITECTURE](03-ARCHITECTURE.md) · [4 DATABASE](04-DATABASE.md) · [15 DEBUGGING](15-DEBUGGING.md)

The repo root `AGENTS.md` is rewritten by `next dev` between its marker lines; the project rules live here and the root file points to this one (Q68 in [1 PRD](01-PRD.md)). Where two documents disagree, this file and the owner's latest word win; fix the other document in the same change.

---

## 1. Start of a session
1. Read [HANDOVER](HANDOVER.md): checks an earlier session left open. Run none of its heavy checks without asking the owner.
2. This repo's Next.js differs from older knowledge: read the matching guide in `node_modules/next/dist/docs/` first and follow its deprecation notices.
3. Read what the task touches (map below). A reference such as (Q30) is explained in [16 Q&A LOG](16-QA-LOG.md). If a decision is missing or an open question (❓) blocks the work, **ask the owner; do not guess.**
4. Planning and Q&A requests change no code. Start coding when the owner asks.

| For | Read |
|---|---|
| What is next, the release plan | [8 IMPLEMENTATION](08-IMPLEMENTATION.md) §1 |
| What the product must do, decisions and the change log | [1 PRD](01-PRD.md) |
| Structure, cache, sync, features | [3 ARCHITECTURE](03-ARCHITECTURE.md), [4 DATABASE](04-DATABASE.md) |
| How a screen looks: colour, type, layout, components, the owner's style choices | root [`DESIGN.md`](../DESIGN.md) (and the Figma draft in `design/figma-draft/`, §0 there) |
| How a screen behaves: the UX laws and rules, screen flows | [2 DESIGN](02-DESIGN.md) |
| The chat's model, Prime-a.b, the review log | [7 AI FALLBACK](07-AI-FALLBACK.md) |
| Another AI app reading Prime (Prime as an MCP server) · a dev tool reading Prime's repo | [21 MCP DOOR](21-MCP-DOOR.md) · [12 MCP CONNECTION](12-MCP-CONNECTION.md) |
| Login, roles, keys | [11 AUTH & SECURITY](11-AUTH-SECURITY.md) |
| Tests · speed · debugging | [14](14-TESTING-QA.md) · [17](17-PERFORMANCE.md) · [15](15-DEBUGGING.md) |

## 2. Code structure
- One feature per business entity under `features/`: flat files with a layer suffix (`*.model.ts`, `*.rules.ts`, `*.queries.ts`, `*.actions.ts`), screens and components named after the feature.
- `app/**/page.tsx` is one import and one render of the feature screen. Metadata, loading and logic live in the feature; the files Next.js requires in `app/` (`loading.tsx`, `error.tsx`, `layout.tsx`, `route.ts`) are thin wrappers.
- A view calls controllers; a controller calls models and `lib/`; a model never imports a view or controller. A feature uses another feature only through its `index.ts`.
- Business rules are pure functions in `*.rules.ts`. One shared zod schema per entity for types, form and action.
- Every feature has a `manifest.ts` ([3 ARCHITECTURE](03-ARCHITECTURE.md) §2). A change that makes a feature import another adds it to `depends` in the same change; the manifest test fails otherwise.
- Reads use TanStack Query with server prefetch and hydrate; lists use TanStack Table.
- A spreadsheet read a page shows is a `'use cache: remote'` function that starts with `sheetsCacheEntry()` and wraps its body in `loggedRead` (`lib/sheets-cache.ts`), exported as `cache(() => readX())` (an arrow, never `cache(readX)`). Never cache raw rows or a read a write checks. Every action that writes to the spreadsheets calls `sheetsChanged()`.
- Every element returned from a loop has a stable `key`, fragments included: `<Fragment key={...}>`, never `<>` (owner 2026-12-04; lint enforces it). Use an id, not the index, when the order can change.

## 3. Data safety (never break)
- **Supabase first (owner 2026-12-06).** The household data lives in the `data_<tab>` tables and the spreadsheets are kept in step ([3 ARCHITECTURE](03-ARCHITECTURE.md) §5). Read and write through the models only; never write a `data_*` table or a spreadsheet tab directly, or the sync loses the change. A script that changes data goes through the models, then runs the sync.
- Never write or overwrite a formula column.
- Every row has a permanent `app_id` (UUID v7); every link stores `app_id`, never a row number, a name or the `readable_id`. Set `updated_at` on every write. Before updating or deleting, re-read the row and check its `app_id` at that position.
- `amount` is always positive; the sign comes from the type. Dates are calendar dates at 00:00 UTC; "today" uses the user's timezone. IDR values use the current exchange rate (Q30).
- **Hard delete only after a confirmation.** A row with `source_type` is edited through its fuel or maintenance log.

## 4. Security
- Passwords and credentials never go into the spreadsheet (the family can open it). Secrets live only in server environment variables (Supabase service key, Gmail App Password, AI keys, VAPID private key, cron secret, `AUTH_SECRET`), never with a `NEXT_PUBLIC_` prefix.
- Every action checks the session; admin actions check the role.
- Never log passwords, tokens or full keys; never show raw storage errors to users.
- **Never point a tool, script or review at the real household spreadsheet or the production Supabase project** unless the owner asks for that run (a read-only review such as `scripts/chat-read.mjs` is the example). No tool, MCP server or other door that can write is opened without the owner's word.

## 5. UI, text and tests
- Phone and desktop are separate layouts chosen on the server by `getDevice()` (`lib/device.ts`, DESIGN.md §5), never by window width. A screen whose UX differs gets `<page>.phone.tsx` and `<page>.desktop.tsx` sharing one loader or hook; tablets get the phone layout. In client code use `useDevice()`, not `useIsMobile` or `md:hidden`; forms use `FormSheetContent`.
- A style or behaviour the owner prefers goes into `DESIGN.md` in the same change, with the date. A new UX rule is checked against the existing ones first ([2 DESIGN](02-DESIGN.md) §1.6); on a conflict, ask, compare strengths and weaknesses, and recommend keeping or changing.
- A new shared component or variant gets its specimen on `/design/system` (`features/design-system/*`) in the same change; change a component there first. Re-running `shadcn add` on button, input or select brings back `rounded-4xl` and drops `cursor-pointer`: check `rounded-lg` and the cursor against DESIGN.md §9.
- A form that saves, toasts and closes uses `hooks/use-save-action.ts`. One toast system; remove leftover `sonner`.
- **UI text goes through i18n from the start.** A new key goes into `messages/en.json` and, in the same change, into `id`, `ko`, `ja`, `zh-Hans` and `zh-Hant`, keeping every `{placeholder}`.
- **Tests** ([14 TESTING](14-TESTING-QA.md)): Vitest beside the file (`*.test.ts` for pure rules, `*.test.tsx` for client components); a new or changed pure rule gets its test in the same change. Layout and whole screens go to Playwright in `e2e/`, which reads and never saves, except the opt-in `e2e/crud.spec.ts` (`E2E_WRITE=1`, development data only).
- **Checks on the owner's PC.** Before a commit run the tests of the folders you changed, `pnpm exec tsc --noEmit` and lint of those folders. `tsc` takes about 100 seconds: run it in the background. The full `pnpm test`, `pnpm lint`, `pnpm build` and any e2e go in [HANDOVER](HANDOVER.md) and run only when the owner agrees: the full e2e suite has crashed the PC, so one spec at a time.
- **Speed** ([17 PERFORMANCE](17-PERFORMANCE.md)): run `pnpm perf` only when the owner asks, never on your own and not before a `master` push. Hold new code to §2 of that doc (first screen from the server, plain saves shown at once, a timeout on every outside call, heavy parts loaded on open, no new service without a measurement).
- Keep changes small and in the feature that owns them; do not reorganize folders or rename files without asking. Update the docs in the same change when a decision changes, with a line in the change log of [1 PRD](01-PRD.md).

## 6. The chat's model (Q125)
A model reads, code decides. Read [7 AI FALLBACK](07-AI-FALLBACK.md) before changing it. In short:
- Prime (the default) reads with the dictionary and the typing pattern, and asks a model only for what it cannot read or is under 80% sure of.
- Only the message, the member's last six lines (Q129) and the names of accounts and categories are sent. The answer is validated JSON and its names are matched by code; it never overrides the dictionary and never saves by itself. The model does no arithmetic: the read tools compute.
- No write tools for the model. (One write door was opened on 2026-12-18: the chat deletes an entry this conversation saved, after a confirmation.)
- Every call is recorded in `assistant_fallbacks` with the reason and no text. Keys live only in server env vars.
- New read tools go into `assistantTools` once; the model, the in-app chat and the MCP door all read that list ([21 MCP DOOR](21-MCP-DOOR.md)).

## 7. Git, releases and gsheet-orm
- **Prime:** work, commit and push on the `claude` branch without asking. Pool minor patches into one commit at a checkpoint. Stage explicit paths, never `git add -A` (the owner adds files in parallel).
- **`master`:** never merge or push unless the owner asks in that conversation; each request covers that one push. When pushing, remind the owner of the last measurement in [17 PERFORMANCE](17-PERFORMANCE.md) §4 (date and numbers).
- **Version:** `package.json` stays 0.x until v1. A finished release raises the middle number, a `master` push between releases the last. Bump it on `claude` with the first change after a release, so `master` never carries a number twice. Before a `master` push, the version gets its entry at the top of `CHANGELOG.md` (`## <version> · <date>`, then Added, Changed, Fixed in plain words for the household; a test fails if its first version differs from `package.json`), and the pushed commit is tagged `v<version>`.
- **gsheet-orm** (`c:\xampp\htdocs\gsheet-orm` on the office PC, `c:\App\gsheet-orm` on the home PC; its own `AGENTS.md`): commit on its `claude` branch, build and commit `dist/` with the source, fast-forward `main`, push both, without asking. Changes stay general, never Prime-specific.
- **After every gsheet-orm push**, update Prime at once: change the pin in `package.json` (`github:mnugrohoe/gsheet-orm#<commit>`), run `pnpm install`, the type check, lint and tests, and commit `package.json` and the lockfile on `claude`.
- This PC's Git fails on HTTPS with "unable to get local issuer certificate": use `git -c http.sslBackend=schannel ...`; for pnpm set `GIT_CONFIG_COUNT=1 GIT_CONFIG_KEY_0=http.sslBackend GIT_CONFIG_VALUE_0=schannel`.
- A manual deploy is `vercel deploy` from the working tree (a preview); `.vercelignore` keeps `.env*` out of it.

## 8. Tools
Use the dev-tool MCP servers and guardrails in [12 MCP CONNECTION](12-MCP-CONNECTION.md), and look up current library docs (for example through Context7) before using an API you are not sure about.
