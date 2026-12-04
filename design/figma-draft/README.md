# Figma Make draft (reference only)

The owner's screen draft "Personal & Family Expense Tracker", exported from Figma Make on 2026-12-04 and copied here so both PCs have it. Online: https://www.figma.com/make/q6GJ9Rz0LcGgjsv6D2zWC4/Personal---Family-Expense-Tracker

- **Use it for:** desktop page composition, which blocks a screen has and in what order, the sidebar grouping, card and table patterns. How to read it, and what not to copy, is in the root [`DESIGN.md`](../../DESIGN.md) §0.
- **Never copy:** its colors, fonts, shadows, glass, emoji or inline styles. Prime uses the tokens in `app/globals.css` and the components in `components/ui/`.
- **Not part of the app:** it is a Vite prototype with mock data (`src/data/mockData.ts`, USD amounts). It is excluded from the type check (`tsconfig.json`) and lint (`eslint.config.mjs`) and is never imported. Its own `AGENTS.md`, `CLAUDE.md`, `.figma/` tooling and lockfile were left out on purpose.
- `src/imports/requirement.md` is an earlier requirements note (Indonesian). The decisions in `docs/01-PRD.md` and `docs/16-QA-LOG.md` replace it where they differ.
