# Figma Make draft (reference only)

The owner's screen draft "Personal & Family Expense Tracker", exported from Figma Make on 2026-12-04 and copied here so both PCs have it. Online: https://www.figma.com/make/q6GJ9Rz0LcGgjsv6D2zWC4/Personal---Family-Expense-Tracker

- **View it:** sign in and open `/design/draft` (sidebar group "Experimental"). "Back to Prime" at the top returns to the dashboard.
- **Use it for:** desktop page composition, which blocks a screen has and in what order, the sidebar grouping, card and table patterns. How to read it, and what not to copy, is in the root [`DESIGN.md`](../../DESIGN.md) §0.
- **Never copy:** its colors, fonts, shadows, glass, emoji or inline styles into Prime screens. Prime uses the tokens in `app/globals.css` and the components in `components/ui/`.
- **How it runs:** the Vite prototype was converted to run in Next.js with small changes only:
  - `src/App.tsx` is a client component, imported by `features/design-draft/`. Dark mode uses Prime's theme (next-themes).
  - `src/draft.css` scopes every style to `.figma-draft` and maps the draft's color names onto Prime's tokens, so the draft shows in Teal Ocean, light and dark. Accent colors Prime has no token for (blue, purple, orange) are kept so its pages still read.
  - The logo is `public/img/prime-logo.avif`.
- **Checks:** type checked with the app; not linted (`eslint.config.mjs` ignores `design/**`), since it is reference code with mock data (`src/data/mockData.ts`, USD amounts).
- `src/imports/requirement.md` is an earlier requirements note (Indonesian). The decisions in `docs/01-PRD.md` and `docs/16-QA-LOG.md` replace it where they differ.
