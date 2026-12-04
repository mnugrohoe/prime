# 7. README: Prime

**Status:** DRAFT. Foundation in progress: login, Supabase tables and the Sheets data layer work; screens come next ([17 V1 PLAN](17-V1-PLAN.md)).
**Last updated:** 2026-12-04

Prime is a shared household PWA that keeps monthly cash flow stable. It tracks spending against a budget and reminds the family of bills, maintenance and important dates before they become expensive surprises. One household, one login per member, English first with Indonesian.

## Stack
Next.js 16 (App Router), React 19, TypeScript, Tailwind 4, shadcn on base-ui, TanStack Query and Table, zod, credential login with a signed `jose` cookie, Google Sheets through `@mnugrohoe/gsheet-orm`, Supabase (users, reminders, mirror), Gmail SMTP, Web Push, Vercel Hobby with two daily cron schedules.

## Releases
Foundation, R1 (expense logging), R2 (recurring, debts, reminders), R3 (assets, maintenance, fuel), R4 (important dates, calendar, budget, reports), then Later (tests, calendar sync, chatbot). Details: [8 IMPLEMENTATION](08-IMPLEMENTATION.md).

## Commands
```
pnpm install
pnpm dev
pnpm build
pnpm lint
pnpm exec tsc --noEmit   # type check
pnpm db:migrate          # apply supabase/migrations (needs SUPABASE_DB_URL)
pnpm create-admin        # first Admin, once
pnpm exec intent list    # agent skills shipped by the dependencies
```

## Where to read
| Question | Document |
|---|---|
| What are we building and what is decided? | [1 PRD](01-PRD.md) |
| What do the screens look like? | [2 DESIGN](02-DESIGN.md) |
| How is the code organized? | [3 ARCHITECTURE](03-ARCHITECTURE.md) |
| What are the sheet columns and tables? | [4 DATABASE](04-DATABASE.md) |
| Which actions and routes exist? | [5 API](05-API.md) |
| How do I set up my machine and accounts? | [9 SETUP](09-SETUP.md) |
| How do I build a feature? | [10 FEATURE DEVELOPMENT](10-FEATURE-DEVELOPMENT.md) |
| Something broke | [15 DEBUGGING](15-DEBUGGING.md) |
| What does (Q30) or (Q P5 c) mean? | [16 Q&A LOG](16-QA-LOG.md) |

Rules for AI assistants: [6 AGENTS](06-AGENTS.md).
