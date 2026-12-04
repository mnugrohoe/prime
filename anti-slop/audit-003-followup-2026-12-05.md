# Antislop audit 003: follow-up (2026-12-05)

Approved: 1 to 13 (11 and 12 as option a: keep the tokens, write the rule), plus 14 (Tailwind v4 canonical classes in the layout) and 15 (the dev spreadsheet's leftover tabs, outside this audit).

| # | Rule | Done |
|---|---|---|
| 1 | R-03 | Phone contents chips are `min-h-11` (44 px), `text-sm`, `px-4`. |
| 2 | R-26 | Button specimens, the dropdown items, the tooltip button, the card's Edit, "Add transaction" and "Try again" show the toast "Sample: this does nothing here" (`sampleAction` in `design-system-showcase.tsx`). The error specimen no longer has `role="alert"`, so it is not announced on page load. |
| 3 | R-38 | The page description ends with "All amounts, names and figures on this page are sample data." |
| 4 | R-39 | The budget meter has `aria-valuetext`, for example "Rp 2.480.000 of Rp 3.000.000, 83%". |
| 5 | R-35 / R-34 | Not possible here (no browser). Recorded as part of F14 in `docs/08-IMPLEMENTATION.md`: both themes at 360 px and on desktop, every specimen control, chart labels and tooltips. |
| 6 | R-06 | "On this page" is sentence case. |
| 7 | R-01 | The balance area uses a flat fill (`fillOpacity` 0.12); the gradient is gone. Reason in `DESIGN.md` §3. |
| 8 | Project rule | Every visible word on the page comes from `messages/en.json` (`designSystem.demo`, `themeNote`, `sampleAction`) or the app's own messages (`nav.items`, `transactionTypes`, `people`). Component and file names, class names and proper nouns in the sample data (Mandiri, Indomaret) stay as written. `en.json` is the only locale file so far (F12). |
| 9 | R-39 | The toggles are named by what they do: "Show cleared only" (icon, `aria-label`) and "Show future" (visible text); `aria-pressed` carries the state. |
| 10 | R-29 / R-31 | New specimen "Lines and focus" with `border`, `input` and the `ring` focus ring, and a note above the swatches: switch the theme to see the dark values. |
| 11 | dataviz | `DESIGN.md` §3: at most two colored series per chart, `chart-1` teal and `chart-2` amber. Tokens unchanged. |
| 12 | dataviz | `DESIGN.md` §3: income against expense in a chart uses `chart-1` and `chart-2`, never income green beside expense rose. |
| 13 | dataviz | Value labels on top of every bar of the income and expense chart, in the text color. |
| 14 | Tailwind v4 | `components/app-shell.tsx`: `max-w-300` (was `max-w-[1200px]`), formatting kept. `components/sidebar/navigation.tsx`: `before:w-0.75` (was `w-[3px]`). `text-[28px]` and `text-[32px]` stay: v4 has no scale step at those sizes. |

Also: `DESIGN.md` §9 describes the design system page and asks for a specimen with every new shared component.

Checks: `tsc --noEmit` clean, eslint clean on the changed files, `pnpm build` passes. Served as the `dev` user: `/design/system` returns 200 with no server errors; the HTML holds the sample notice, 27 chips with `min-h-11`, three `aria-valuetext`, the new toggle names, "Lines and focus", the theme note and no gradient. Not clicked in a browser (item 5).
