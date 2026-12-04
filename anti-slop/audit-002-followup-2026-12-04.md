# Antislop audit 002: follow-up (2026-12-04)

Approved: 1 to 9, 11 to 14, 16 to 20. Left for their planned steps: 10 (F14 check), 15 (F12 copy), 21 (chart font).

| # | Rule | Done |
|---|---|---|
| 1 | R-03 | Phone header above every `(app)` page (`components/app-shell.tsx`, below 768 px only): a 44 px menu toggle and the mark, linking to the dashboard. Sidebar rows are 44 px in the phone sheet (`max-md:h-11`), user menu items 44 px on a phone. The tab bar stays in F10. |
| 2 | R-39 / R-26 | `app-sidebar-header.tsx` no longer nests buttons: logo link and `SidebarTrigger` sit side by side (stacked when collapsed). `SidebarTrigger` takes a `label` prop; the text is `nav.toggleSidebar` in `messages/en.json`. |
| 3 | R-25 | Active nav item is solid `sidebar-primary` with its foreground: 6.0:1 light, 8.0:1 dark (was 4.3:1). Set in the `SidebarMenuButton` variants through `isActive`, with `aria-current="page"`. Also fixed while checking: the default button hover went from `primary/80` (3.9:1 with white text) to `primary/90` (4.9:1). |
| 4 | R-25 | `getColorByString` builds the gradient from three oklch stops at lightness 0.52 to 0.44 with white initials: at least 5.0:1 for every hue (was 2.3:1 at worst). |
| 5 | R-39 | `prefers-reduced-motion: reduce` rule in `app/globals.css` cuts every animation and transition. |
| 6 | R-39 | Base-layer cursor rule in `app/globals.css` for every enabled control role, `not-allowed` for disabled. `cursor-default` removed from dropdown and select items; the per-item `cursor-pointer` in `nav-user.tsx` removed. |
| 7 | R-39 | `app/global-not-found.tsx` wraps its content in `<main>` and uses the heading font. |
| 8 | R-27 | `app/[locale]/(app)/loading.tsx`, `error.tsx` (Next 16 `retry`) and `not-found.tsx`, rendering `components/states/` (skeleton with `role="status"`; icon, sentence, Try again and Go to the dashboard). Texts in `messages.states`, handed to the client error boundary by `StatesProvider` in the shell. |
| 9 | R-38 | Dashboard and Settings say they are placeholders: "Coming soon: this month's net, your account balances and your latest spending, once expense logging is added." and "Coming soon: your profile, language and alerts. The Admin will manage members here too." |
| 11 | R-37 | Owner kept the gradient avatar. `DESIGN.md` §3 "People" records why and its rules. |
| 12 | R-06 | Uppercase group labels kept, reason in `DESIGN.md` §9 and a comment in `navigation.tsx`; normal letter spacing. |
| 13 | Part 1 | Left stripe and the dead `bg-sidebar-active` / `text-sidebar-active-foreground` classes removed from `navigation.tsx`. |
| 14 | R-39 | Login skeleton and sidebar user skeleton use `role="status"` with their label (the user skeleton inside its `li`). |
| 16 | R-04 | `DESIGN.md` §6 gives the reason for Lucide. |
| 17 | R-31 | `DESIGN.md` §4 gives the reason for each font. |
| 18 | Lock | Dashboard, Settings, login, page states and the 404 page use `font-heading text-xl font-semibold` (20 px). |
| 19 | R-39 / DS26 | Horizontal logo (moved to `public/img/prime-logo-horizontal.avif`) in the open sidebar and on login, the mark in the phone header and the collapsed sidebar. The visible "Prime" text and tagline in the sidebar are gone, so the logo `alt` is the only "Prime" read out. The login heading is now "Sign in". |
| 20 | R-29 | `expense` moved to rose hue 355 and `destructive` to red hue 30 (were 15 and 20), both themes, all still at least 5:1. |

`DESIGN.md` §3, §4, §6, §8 and §9 updated, including a longer shadcn guardrail (dropdown, select and sidebar edits).

Checks: `tsc --noEmit` clean, eslint clean except the known `hooks/use-mobile.ts` error (F10), `pnpm build` passes. The built app serves `/login` with the horizontal logo, the "Sign in" `h1` and the `role="status"` skeleton, and redirects `/dashboard` to login without a session. The signed-in shell (phone header, sidebar, page states) was not opened in a browser: no Admin exists yet (`pnpm create-admin`). That click-through is item 10, with F14.
