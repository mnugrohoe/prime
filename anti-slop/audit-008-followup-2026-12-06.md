# Antislop audit 008 follow-up (2026-12-06)

The owner asked to fix every item of [audit 008](audit-008-2026-12-06.md). Checked on the dev server with development data, signed in as the Developer login, desktop 1366 px and Android phone 360 × 780.

| # | Rule | Outcome | What changed | Evidence |
|---|---|---|---|---|
| 1 | R-06 | Fixed (written down) | More keeps its uppercase group headings. `DESIGN.md` now gives the reason: More is the phone's sidebar and shows the same groups, so it uses the same uppercase at normal spacing (§1 table, §4 heading roles, §9) | `features/more/more-screen.tsx` unchanged; the rule and the code now agree |
| 2 | R-06, R-31 | Fixed (written down) | `DESIGN.md` §4 names mono's two jobs: chart axis and value labels, and machine strings read character by character (ids, the service account email, log lines, file names and code on Project progress). Never body text, headings or amounts. The comment in `app/[locale]/layout.tsx` says the same | Every mono use found by the audit fits one of the two jobs |
| 3 | R-20, R-31 | Fixed | `DESIGN.md` §4 gains "Headings by role": page title, section or panel title (`font-heading text-base font-semibold` on both devices), group label, label above a big number, small label inside a tile, group heading on long reference pages, navigation group names. Changed to match: the accounts panel titles, the desktop "Transactions of this account" heading and Reconcile's entries heading (now the same on both devices); "This month" and "Last month" inside a panel are `text-xs font-medium` | Phone and desktop screenshots of an account page: "Balance over time", "Month by month", "Money in and out" and "Transactions of this account" now look the same |
| 4 | R-06 | Fixed | Wealth is 28 px, 32 px from `lg` (`account-panels.tsx`); §4 writes the panel case down: a second number in the same panel steps down to 20 px | Desktop screenshot of `/accounts` |
| 5 | R-25 | Fixed | Chart axis and value labels are 12 px (`components/chart-parts.tsx`). §4 makes 12 px the floor | Computed size of a chart tick: 12px. The phone charts show no labels colliding at 360 px |
| 6 | R-25 | Fixed | The filter count bubble is `text-xs` (`transaction-list.phone.tsx`) | No size under 12 px is left outside the floor |
| 7 | R-06 | Fixed | `--font-cjk` in `app/globals.css`: a system stack for each of ko, ja, zh-Hans and zh-Hant (Apple, Windows, then Noto), set through `:root:lang(...)` and added after Inter and Instrument Sans. Nothing is downloaded. Written in §4 | With `<html lang>` set to each language on a signed-in page, the computed body and `h1` fonts are Inter (or Instrument Sans) followed by that language's stack, for example ko: Apple SD Gothic Neo, Malgun Gothic, Noto Sans KR, Noto Sans CJK KR; English is unchanged (Inter, sans-serif). The lang was set in the page because the locale comes from the signed session, not the URL |
| 8 | R-31 | Fixed | The tooltip's default value is `font-medium tabular-nums` in Inter, not `font-mono` (`components/ui/chart.tsx`) | Code: that branch shows only when a chart passes no formatter, which no Prime chart does today |

The design system page (`/design/system`) shows the new specimens: the section title, the group label and the 32 px big number.

Checks: `pnpm exec tsc --noEmit`, `pnpm lint` and `pnpm test` (221 tests) pass. Lighthouse was not run; it runs before a `master` push.
