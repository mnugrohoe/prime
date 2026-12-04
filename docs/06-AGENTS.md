# 6. AGENTS: rules for AI coding assistants

**Status:** DRAFT. Applies once coding starts.
**Last updated:** 2026-12-04
**Related:** [1 PRD](01-PRD.md) · [3 ARCHITECTURE](03-ARCHITECTURE.md) · [4 DATABASE](04-DATABASE.md) · [15 DEBUGGING](15-DEBUGGING.md)

The repo root `AGENTS.md` is rewritten by `next dev` between its marker lines. Project rules live here, and the root file gets one pointer line outside the marked block (see Q68 in [1 PRD](01-PRD.md)).

---

## 1. Before you write anything
1. This repo uses a Next.js version that differs from older knowledge. Read the relevant guide in `node_modules/next/dist/docs/` first and follow its deprecation notices.
2. Read [1 PRD](01-PRD.md), [3 ARCHITECTURE](03-ARCHITECTURE.md) and [4 DATABASE](04-DATABASE.md). A reference such as (Q30) is explained in [16 Q&A LOG](16-QA-LOG.md). If a decision is missing or an open question (❓) blocks the work, **ask the owner. Do not guess.**
3. Do not start coding until the owner says "start".

## 2. Architecture rules
- One feature per business entity under `features/`. Flat files with a layer suffix: `*.model.ts`, `*.rules.ts`, `*.queries.ts`, `*.actions.ts`, and screens and components named after the feature.
- `app/**/page.tsx` is one import and one render of the feature screen. Metadata, loading state and logic live in the feature. Files Next.js requires in `app/` (`loading.tsx`, `error.tsx`, `layout.tsx`, `route.ts`) are thin wrappers.
- A view calls controllers. A controller calls models and `lib/`. A model never imports view or controller. A feature uses another feature only through its `index.ts`.
- Business rules are pure functions in `*.rules.ts`.
- One shared zod schema per entity for types, form and action.
- Reads use TanStack Query with server prefetch and hydrate. Lists use TanStack Table.

## 3. Data safety rules (never break)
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

## 6. Working rules
- Automated tests are deferred (Q38). Keep rules pure so tests are easy to add later. Do not add test infrastructure unless asked.
- UI text goes through the i18n messages from the start (English first).
- One toast system. Remove the unused `sonner` leftovers instead of mounting a second one.
- Keep changes small and in the feature that owns them. Do not reorganize folders or rename files without asking.
- Update the docs in the same change when a decision changes, and add a line to the change log in [1 PRD](01-PRD.md).
