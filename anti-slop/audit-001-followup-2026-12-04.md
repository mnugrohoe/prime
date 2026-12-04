# Antislop audit 001: follow-up (2026-12-04)

Approved: 1, 2, 3, 4, 5, 7, 15. Left for their planned steps: 6, 8, 9, 10, 11, 12, 13, 14.

| # | Rule | Done |
|---|---|---|
| 1 | R-37 | `docs/02-DESIGN.md` section 0: Design Read, dials ENERGY 1 / RHYTHM 1 / MOTION 1, type, color, radius, spacing, icons, navigation, and 8 Design Read criteria for every new screen. |
| 2 | R-24 / R-26 | `navigation-items.tsx`: each item has a `built` flag; only built items (and groups with at least one) render. The sidebar now shows Dashboard only. |
| 3 | R-06 / R-31 | Removed `html { font-mono }` from `globals.css`; `<body>` uses `font-sans` (Inter). |
| 4 | R-40 | Root layout loads Instrument Sans (headings), Inter (body) and JetBrains Mono (chart values in `components/ui/chart.tsx`). Geist and Geist Mono removed. |
| 5 | R-11 | Button, input and select trigger: `rounded-4xl` to `rounded-lg` (the `--radius` the sidebar items use). Login skeleton button matches. Badges, toggles and tabs keep their shape (round by nature, see section 0). |
| 7 | R-39 | Login page title is a real `<h1>` (was the `div` from `CardTitle`). Checked in the built HTML. |
| 15 | antislop-code | Comment blocks shortened to one or two lines in 17 files (`proxy.ts`, `app-shell.tsx`, `lib/*`, `features/auth/*`, `features/users/user.model.ts`, signout route, both scripts, four migrations). The diff has no non-comment lines in those files. Migration edits are safe: `db:migrate` tracks files by name. |

Checks: `tsc --noEmit` clean, eslint clean on the changed folders, `pnpm build` passes.

Note: re-adding `button`, `input` or `select` with `shadcn add` would bring back `rounded-4xl`; check the radius after any re-add.
