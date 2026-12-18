# Prime

**Status:** Live for the family since 2026-12-06. What is done and what is next: [8 IMPLEMENTATION](docs/08-IMPLEMENTATION.md) §1.
**Last updated:** 2026-12-18

Prime (Personal Resource & Inventory Management) is a shared household PWA that keeps monthly cash flow stable. It tracks spending against a budget and reminds the family of bills, maintenance and important dates before they become expensive surprises. One household, one login per member, English first, with Indonesian, Korean, Japanese and Chinese (Simplified and Traditional).

## Stack
Next.js 16 (App Router), React 19, TypeScript, Tailwind 4, shadcn on base-ui, TanStack Query and Table, zod, credential login with a signed `jose` cookie, Google Sheets through `@mnugrohoe/gsheet-orm`, Supabase (the household data first, kept in step with the spreadsheets; users, reminders), Gmail SMTP, Web Push, Vercel Hobby with two daily cron schedules.

## Releases
Foundation, R1 (expense logging), R2 (recurring, debts, reminders), the shared to-do list, R3 (assets, maintenance, fuel), R4 (important dates, calendar, budget, reports), then Later (more tests, calendar sync, chatbot). Plan, build steps and the to-do list: [8 IMPLEMENTATION](docs/08-IMPLEMENTATION.md).

## Commands
```
pnpm install
pnpm dev
pnpm build
pnpm lint
pnpm exec tsc --noEmit   # type check
pnpm db:migrate          # apply prisma/migrations (needs SUPABASE_DB_URL)
pnpm db:generate         # after a schema change: Prisma client and lib/prisma-fields.ts
pnpm create-admin        # first Admin, once
pnpm exec intent list    # agent skills shipped by the dependencies
```

## Where to read
| Question | Document |
|---|---|
| What is next? | [8 IMPLEMENTATION](docs/08-IMPLEMENTATION.md) §1 |
| What are we building and what is decided? | [1 PRD](docs/01-PRD.md) |
| What do the screens look like? | [2 DESIGN](docs/02-DESIGN.md) |
| How is the code organized? | [3 ARCHITECTURE](docs/03-ARCHITECTURE.md) |
| What are the sheet columns and tables? | [4 DATABASE](docs/04-DATABASE.md) |
| Which actions and routes exist? | [5 API](docs/05-API.md) |
| Which category does an expense go in? | [19 CATEGORIES](docs/19-CATEGORIES.md) |
| How do scripts and other apps use Prime? | [18 REST API](docs/18-REST-API.md), agent skill [skills/prime-api](skills/prime-api/SKILL.md) |
| How do I set up my machine and accounts? | [9 SETUP](docs/09-SETUP.md) |
| How do I build a feature? | [10 FEATURE DEVELOPMENT](docs/10-FEATURE-DEVELOPMENT.md) |
| Something broke | [15 DEBUGGING](docs/15-DEBUGGING.md) |
| What does (Q30) or (Q P5 c) mean? | [16 Q&A LOG](docs/16-QA-LOG.md) |

Rules for AI assistants: [6 AGENTS](docs/06-AGENTS.md).

## Credits
- Bank and e-wallet logos: [idn-finlogos](https://github.com/hafidznoor/idn-finlogos) by Hafidz Noor Fauzi, artwork under [CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/). Used unchanged, non-commercially. The marks belong to their owners.
- Logos of other banks and wallets: [Brandfetch](https://brandfetch.com), loaded from its CDN, never stored.
- Card network marks: [Simple Icons](https://simpleicons.org), CC0-1.0.
