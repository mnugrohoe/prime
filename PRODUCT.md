# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users
One household: the owner, the owner's wife and their kid. They use it mostly on Android phones (3 to 4 devices), installed as a PWA, for quick daily entries; the owner also uses a computer. Everyone sees and edits all household data; there are no private entries. Roles: member, Admin (adds users) and Developer (developer tools). Confirmed by the owner (2026-12-05), from [docs/01-PRD.md](docs/01-PRD.md) §1.

## Product Purpose
Keep the family's monthly cash flow stable and prevent expensive surprises (missed bills, asset or vehicle breakdowns, forgotten important dates) from one shared place. Success is measured by expense logging, expense reporting and bills paid on time (PRD §2).

## Positioning
Built for this one family on the spreadsheet they already keep: the spreadsheet stays something the family can open and edit, and the app adds the structure, checks, reminders and reports a sheet cannot give.

## Operating Context
- Daily: record an expense, income or transfer on a phone in a few taps; check balances and this month's net.
- Monthly: compare spending with the budget and read the monthly report.
- Reminders for bills, maintenance and important dates come by push and email.
- Base currency IDR (`Rp 1.250.000`), some accounts in USD; dates `dd/MM/yyyy`.

## Capabilities and Constraints
- Next.js PWA; Supabase holds the household data, users and reminders; Google Sheets is kept in step with it (one Table per entity, one spreadsheet per year for transactions).
- Separate phone and desktop layouts chosen by device; tablets get the phone layout.
- UI in six languages: English (default), Indonesian, Korean, Japanese, Simplified and Traditional Chinese.
- Releases in a fixed order (Foundation, then R1 to R4); the plan and its status are in [docs/08-IMPLEMENTATION.md](docs/08-IMPLEMENTATION.md) and on the Developer page `/progress`.
- Nothing secret goes in the spreadsheet; family members can read it.

## Brand Commitments
- Name Prime; logo and mark in `public/img/` and `assets/brand/`.
- Calm, trustworthy and plain; never childish, cluttered or salesy. References: Monzo and Jenius.
- The visual system is recorded in [DESIGN.md](DESIGN.md), which stays the authority for every visual decision, including its §10 check (nothing to guess, errors before the server).

## Evidence on Hand
- The family's own data in the development spreadsheet (migrated 2025 and 2026 history).
- The owner's legacy sheet tabs as references: "Dashboard Monthly" (monthly report, R4.4) and "Account Summary" (wealth, R4.5), noted in the plan.
- The owner's Figma draft in `design/figma-draft/`, viewable at `/design/draft`.
- No public launch, so no testimonials, customers or marketing claims exist; none may be invented.

## Product Principles
- The numbers come first: every screen helps record or read money quickly.
- Nothing to guess: every field, button and computed number says what it is.
- Problems show before they cost money: errors before the server, reminders before the due date.
- One household, shared: no private data, everyone can fix anything.

## Accessibility & Inclusion
WCAG AA contrast in light and dark themes, 44 px touch targets on phones, full keyboard use on desktop, and reduced motion respected (DESIGN.md §3, §5, §8).
