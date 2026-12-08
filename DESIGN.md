# Prime design direction

**Status:** Agreed 2026-12-04 (answers DS1 to DS34 in [16 Q&A LOG](docs/16-QA-LOG.md) round 10).
**Related:** [Figma draft](design/figma-draft/README.md) (desktop layouts, §0) · [2 DESIGN](docs/02-DESIGN.md) (screens and flows) · [6 AGENTS](docs/06-AGENTS.md) · `app/globals.css` (the tokens)

This file is the design direction for every screen: identity, mood, palette, type, dials and the rules a screen is checked against. Desktop layouts come from the owner's Figma draft (§0), screen flows and phone layouts from [2 DESIGN](docs/02-DESIGN.md).

---

## 0. Visual reference: the Figma draft
The owner's screen draft is the visual reference for page layouts: [Figma Make](https://www.figma.com/make/q6GJ9Rz0LcGgjsv6D2zWC4/Personal---Family-Expense-Tracker), exported to [`design/figma-draft/`](design/figma-draft/README.md) (2026-12-04). It runs inside Prime at `/design/draft` (sidebar group "Experimental", signed in), with Prime's tokens and theme. Before building a screen, open its page in the draft.

**What wins where.**
1. This file and `app/globals.css`: every token, font, size, radius, motion and rule. The draft's own colors and styles are never copied.
2. The draft: desktop composition, the blocks on each screen and their order, card and table patterns, sidebar grouping.
3. [2 DESIGN](docs/02-DESIGN.md) §3: phone layouts and flows. The draft is desktop only; on a phone every screen follows §5 below.
4. A decision in [16 Q&A LOG](docs/16-QA-LOG.md) beats the draft. A conflict nobody decided yet is asked, not guessed.

**Draft pages and the Prime screens they shape.**

| Draft page (`src/pages/`) | Prime screen | Release |
|---|---|---|
| `Dashboard` | Dashboard ([2 DESIGN](docs/02-DESIGN.md) §3.5) | R1, Today block R2 |
| `Transactions` ("Expenses") | Transactions list and form (§3.6, §3.7) | R1 |
| `Accounts` | Accounts, balance, reconcile (§3.8) | R1 |
| `Categories` | Categories (§3.9) | R1 |
| `Recurring`, `Debt` | Bills: recurring and debts (§3.10) | R2 |
| `HomeTasks` | To-do (§3.12b, Q81) | R2 |
| `Assets`, `Maintenance`, `Vendors` | Assets and Tasks, vehicle detail (§3.13, §3.14) | R3 |
| `Calendar` ("Important Dates") | Important dates and calendar (§3.15) | R4 |
| `Budget` | Budget (§3.16) | R4 |
| `Analytics`, `Reports` | Reports (§3.17) | R4 |
| `Planning` (goals) | Goals as savings accounts with a target, inside Accounts (§2 benchmarks) | R1 |
| `Settings` | Settings (§3.4) | Foundation |

**Taken from the draft.**
- A page header with the title, one line under it, and the page's actions on the right.
- Cards with a small header (title, period) holding a list, table or chart, in two-column grids on desktop (2:1 or 1:1).
- The dashboard's row of small stat cards (overdue maintenance, upcoming services, budget, spent) under the one large net number (§2): equal, neutral cards with a number and a label. Status color only where the number is overdue (§3 "Status").
- Sidebar groups Overview, Finance, Assets, Home, Reports, with Settings last. Categories and Vendors are not sidebar items; they sit inside Settings (Q96).
- A slim desktop top bar: the page title, the command palette button and the bell (Q94). Theme and account stay in the sidebar user menu. Built (2026-12-05) as a sticky 48 px bar with where you are as a breadcrumb (Accounts › BCA, Settings › Categories; `components/top-bar`); the bell (R2) and the palette button (R4.8) join on its right when they ship. On an account's page the crumb replaces the back link. Anything else that sticks to the top sits below it with `top-(--top-bar)`.
- The command palette (Ctrl+K), from R4: go to pages, start an "add" on its own screen, search records (Q92, Q93).
- Lists with a leading icon, a title and a muted second line, the amount or date on the right.

**Not taken from the draft, and why.**

| In the draft | In Prime | Reason |
|---|---|---|
| Its own palette (teal `#1b9e98` plus blue, indigo, purple, pink, orange, amber, red) and a color per module | The Teal Ocean tokens; modules are not color-coded | DS9, the 60/30/10 rule, antislop R-29 |
| Emoji as icons (💸 📦 🔧) | Lucide icons | DS32, §6 |
| Glass panels, large shadows, fade-up and slide animations | Flat cards, the library's own transitions | MOTION 1, antislop R-10 and R-19 |
| A global "Quick Add" button and dialog | Adding happens inside the related screen | Q I2 |
| Uppercase labels with wide letter spacing on fields and table headers | Sentence case; only the navigation group names are uppercase (the sidebar, and More, the phone's sidebar), at normal spacing | §9, antislop R-06 |
| Six colored KPI cards with sparklines and trend arrows | One large net number and quiet stat cards; a trend only from real data | DS8, antislop R-14 and R-17 |
| Amounts in USD (`$12,500`), a currency switch in the top bar | `Rp 1.250.000`; account currency per account (Q30) | §7, Q94 |
| A month picker in the top bar for every screen | Each screen has its own period picker in its filter row | Q95 |
| "Expenses", "Home Tasks", "All Assets" | "Transactions", "To-do", "Assets" | Names decided in Q81, Q82 and the PRD |

## 1. Identity
**What Prime is:** a calm co-pilot for the family's money and home. (DS2)

**Personality:** calm, trustworthy, plain. (DS3)

**Never:** childish, cluttered, salesy. No confetti, no badges for streaks, no upsell tone, no crowded screens. (DS4)

**References:** Monzo and Jenius: friendly consumer banking where the balance is the hero and each row is easy to read. The Seruma and Drivvo benchmarks in [2 DESIGN](docs/02-DESIGN.md) §2 cover interaction only. (DS5)

**Mood:** clean paper, a soft teal mist, plenty of space. Color follows the 60/30/10 rule (section 3). (DS6)

## 2. Design Read and dials
Reading this as: a household money and home app for two adults and their kids, used mostly on a phone for quick daily entries, in a calm consumer-banking style on the Teal Ocean palette, dial ENERGY 1 / RHYTHM 1 / MOTION 1.

Dial: ENERGY 1 / RHYTHM 1 / MOTION 1 (DS7)

| Dial | Setting | Why |
|---|---|---|
| ENERGY 1 | Quiet. Color comes from data and status, not decoration | The app is opened several times a day to record or check money; it must not compete with the numbers |
| RHYTHM 1 | Uniform. Every list screen has the same header, filter row and list | Family members learn one layout and use it everywhere; uniform is a choice, not a leftover |
| MOTION 1 | Hover, press and focus feedback, the library's own sheet, dialog and toast transitions, and the one-second row highlight after a save | Motion only confirms an action. No scroll reveal, parallax or entrance animation |

**The one bold element:** the Dashboard shows this month's net as one large number (section 4). Everything around it stays quiet. (DS8)

**Home** (owner preference 2026-12-05: "like a banking app"): a greeting, then this month's net on a `secondary` panel with money in and money out under it, a row of four shortcuts (icon tile over a label) on a phone: Add expense and Transfer open the Transactions page with that form open (`/transactions?add=EXPENSE`, `?add=TRANSFER`; audit 004 #6), then Transactions and Accounts, the accounts as cards that scroll sideways on a phone (a list from desktop width) with the total, and the latest entries as rows with the person's avatar; a tap opens that entry's form on Transactions (`?open=<app_id>`, audit 004 #8). Each section has a "See all" link to its page.

## 3. Color
**Source.** The Teal Ocean palette: `#062c30` `#0b6b6e` `#0fa3a8` `#2ed4c7` `#82ece4` `#d9faf6`. The tokens in `app/globals.css` are built from it in oklch; neutrals are a cool gray with a slight teal tint. (DS9, DS10)

**60/30/10.**
- 60 %: `background` and `card`, near-white paper (light) or deep teal-gray (dark).
- 30 %: the tinted neutrals: `secondary`, `muted`, `accent`, `sidebar`, `border`.
- 10 %: `primary` and the data colors (`income`, `expense`, charts). If a screen looks more than one tenth teal, something is decorating.

**Tokens.** Only these, in both themes; no raw hex or oklch in components. Each token has one use, and text on it uses its `-foreground` pair:

| Token | Light | Dark | Use |
|---|---|---|---|
| `background` | paper `0.985 0.004 196` | `0.165 0.015 210` | The page behind everything |
| `card` | white | `0.205 0.018 210` | Cards, table containers and list rows on the page |
| `popover` | = card | = card | Menus, select lists, tooltips and other floating layers |
| `primary` | `#0b6b6e` | `#2ed4c7` (text `#062c30`) | The one main action on a screen, and the active navigation item's left stripe (through `sidebar-primary`). Nothing else. Hover is `primary/90`; lighter would drop white text below 4.5:1 |
| `secondary` | light teal tint | dark teal tint | Other buttons next to the main action |
| `muted` / `muted-foreground` | | | Quiet surfaces (table header, empty state) and secondary text: hints, dates, captions, transfer amounts |
| `accent` | | | Hover and keyboard focus on menu items and list rows |
| `destructive` | red, hue 30 | red, hue 30 | Deleting, errors and overdue items only |
| `income` | green | green | Income amounts only |
| `expense` | rose, hue 355 | rose, hue 355 | Expense amounts only; never for errors. Kept 35° of hue away from `destructive` so an overdue expense row shows two different colors |
| `highlight` | `#d9faf6` | dark teal | The row just saved, for about one second |
| `border`, `input`, `ring` | | | Dividers, control outlines, focus ring (`#0fa3a8` family) |
| `sidebar-*` | | | The sidebar and the phone tab bar only |
| `sidebar-active`, `sidebar-active-foreground` | light teal fill, teal text (5.97:1) | deep teal fill, `#2ed4c7` text (7.11:1) | The active navigation item only |
| `chart-1` to `chart-5` | teal, amber, blue, green, rose at lightness 0.58 (teal 0.60) | the same hues at 0.69 | Chart series only, in that order. Built from `--chart-hue` (the brand's 198.3) and `--chart-step` (72°, 360° / 5) |

Every text pair meets WCAG AA (4.5:1) and the ring and chart colors meet 3:1 against their surface, in both themes (checked 2026-12-04).

**Money.** (DS11, DS12)
- Income: `+Rp 500.000` in `text-income`.
- Expense: `-Rp 120.000` in `text-expense`.
- Transfers: no color, `text-muted-foreground`, with the sign of the side shown.
- The sign is always there, so the meaning never depends on color alone.
- **Sen and cents** (owner, 2026-12-08, after Livin): amounts keep two decimals, as bank statements do. `components/money.tsx` draws them small and raised (`Rp 117.276²⁴`, `<sup>` at 0.65em, the decimal sign kept for screen readers). IDR with no sen shows none (`Rp 26.000`, not `Rp 26.000,00`); USD always shows its cents. Amounts written inside text use `formatMoney` and read `Rp 117.276,24`.

**Status.** Only overdue is colored: `destructive` text or badge. Due soon, paid and done use neutral badges (`secondary` or `outline`). (DS13)

**People.** Avatars keep the color made from the name (DS14), drawn as a soft three-stop gradient (`getColorByString` in `lib/utils/color.ts`). Kept on purpose (audit 002 #11): it is the one place where each family member gets a color of their own, and the gradient makes the small circle read as a person rather than a status dot. Rules: avatars only; oklch stops at lightness 0.52 to 0.44 with white initials, at least 5:1 for every hue.

**Charts.** (DS15) Five series colors made from the brand hue by turning it 360° / 5 = 72° each time (owner, 2026-12-07): teal 198°, then amber +216°, blue +72°, green +288°, rose +144°. All five share one lightness and chroma per theme, so they read as one family in the theme's key, and changing `--chart-hue` moves the whole set with the brand. The order keeps each neighbor apart for color-blind readers: the dataviz palette validator passes all its checks in both themes (worst neighbor pair 12.9 for deuteranopia, target 8; checked 2026-12-07). Teal and rose, three slots apart, look the same under deuteranopia (1.1), so a chart with four or five series has a legend and direct labels and never relies on color alone.
- **60/30/10 inside a chart (owner, 2026-12-07; this is the main rule).** The chart's ink follows the screen's split: `chart-1` teal carries the main series and most of the colored marks (about 60 %), `chart-2` amber the one series it is compared with (about 30 %), and `chart-3` to `chart-5` are small accents that share the last 10 %. A chart where blue, green or rose fills more space than teal has its series in the wrong slots. Use as few colors as the data needs: one series is teal alone, two are teal and amber, and the rest fold into "Other" (`muted-foreground`) before a fifth color is used. Color follows the series, not its rank: a filter that hides a series does not repaint the others.
- Rules from antislop audit 003 (owner decision 2026-12-05), still in force:
- **Income against expense in a chart uses `chart-1` and `chart-2`, never `income` green beside `expense` rose.** The two money colors are only 5.8 apart for deuteranopia (the floor is 6). They stay for amounts, where the + or − sign carries the meaning too.
- Two-series charts have a legend and value labels on the marks; every chart has a table view.
- **The table view opens in a sheet** (owner, 2026-12-08; `components/chart-table.tsx`): a quiet "Show as a table" button under the chart opens the numbers from the bottom on a phone and from the right on a computer, titled with the chart's name, so the card never grows. A chart that can be drawn again is shown above its table in the sheet (the accounts' line and the month bars, which Home, Budget and Transactions use too).
- **Grouped bars by month** (owner 2026-12-07, `FlowChart`): the two bars of a month have a fixed width (14 px) and sit 2 px apart, so a month reads as one group at any width; the chart shows as many of the latest months as its width holds (48 px a month, at least three) and the table keeps them all. Each value stands upright just above its bar, so close amounts never run into each other; with a value on every bar there is no y axis. Name the series in finance terms: **Income** and **Expenses** when transfers are left out (Home), **Inflow** and **Outflow** when they are counted (an account).
- Area charts use a flat fill (`fillOpacity` about 0.12), not a gradient: the line carries the reading, the fill only ties it to the axis.

**Themes.** The theme follows the device (`defaultTheme="system"`). Dark is not an afterthought: every screen is checked in both themes. (DS16, DS17)

## 4. Typography
Three fonts, each with one job and a reason. Nothing else is loaded. (DS18)
- Instrument Sans (`font-heading`): page titles, card titles and the big numbers. Its slightly narrow, rounded shapes give titles a friendly but grown-up voice (calm, not childish), and it stays compact at 28 to 32 px on a phone.
- Inter (`font-sans`): all body text, labels, buttons and tables. Chosen for plain reading, not character: it was drawn for screens at small sizes (14 px body), has tabular figures for amounts and covers Indonesian. Every amount uses `tabular-nums` so columns line up. (DS19)
- JetBrains Mono (`font-mono`), for two jobs where even character widths help (antislop audit 008, 2026-12-06): chart axis and value labels (`components/chart-parts.tsx`), where the digits line up; and machine strings a person reads character by character or copies: ids (`app_id` in debug mode), the service account email, server log lines, file names and code on Project progress. Never for body text, headings or amounts (the chart tooltip's value is Inter too). Loaded without preload: few pages show it.
- Korean, Japanese and Chinese: the brand fonts carry Latin only, so those characters take each language's own system face, named in `--font-cjk` (`app/globals.css`): Apple SD Gothic Neo, Malgun Gothic or Noto Sans KR; Hiragino Sans, Yu Gothic UI or Noto Sans JP; PingFang, Microsoft YaHei or JhengHei, or Noto Sans SC or TC. Latin letters and numbers in the same line stay in Inter or Instrument Sans, so amounts look the same in every language. Nothing is downloaded for them. `<html lang>` follows the locale, which also picks the right Han glyph shapes. (audit 008 #7)

**Sizes on a phone.** (DS20, DS21)
- Body: 14 px (`text-sm`). Hints and secondary lines: 12 px (`text-xs`). **12 px is the floor**: nothing smaller, chart labels and count bubbles included (audit 008 #5, #6).
- Page title: 20 px (`text-xl`).
- Big numbers (Home's net, an account's balance on its page, Wealth): 28 px, and 32 px on a wide screen (`text-[28px] lg:text-[32px]`; an account's page header uses 32 px directly), semibold, Instrument Sans. Inside a panel the same rule applies; a second number in the same panel (Total in IDR beside Wealth) steps down to 20 px (`text-xl`) so one number leads. (audit 008 #4)
- Desktop may go one step up for titles. Body stays 14 px.

**Headings by role** (audit 008 #3, 2026-12-06). The level (`h2`, `h3`) follows the outline; the look follows the role:
- Page title (`h1`): `font-heading text-xl font-semibold`, every page.
- Page section, tile or panel title: `font-heading text-base font-semibold`, on both devices (Home's tiles, the accounts panels, "Transactions of this account", Reconcile's entries).
- Group label over part of a list or a block inside a settings panel (account types, category types, Inactive, Server logs): `text-sm font-medium`.
- Label above a big number (Home's net, the phone accounts total): `text-sm`, regular.
- Small label over a few figures inside a tile ("This month", "Last month"): `text-xs font-medium text-muted-foreground`.
- Group heading on a long reference page (Project progress, the design system): `font-heading text-lg font-semibold`, one step above sections because those pages run many screens long.
- Navigation group names, in the sidebar and on More (the phone's sidebar): `text-xs` uppercase at normal spacing (§9).

## 5. Layout and density
- **Phone UX and desktop UX are separate screens, picked by device** (owner decision 2026-12-05). The server reads the device and sends one layout, never both, and never chooses by window width:
  - `lib/device.ts` `getDevice()` returns `phone` or `desktop`: first the choice pinned in Settings → Profile → "Layout on this device" (cookie `prime_device`), then `Sec-CH-UA-Mobile: ?1`, then the user agent (`Mobi`, `Android`, `iPhone`, `iPad`, `Tablet` and the like). **Tablets get the phone UX.** iPadOS Safari reports a Mac, so an iPad gets the desktop UX until it is pinned to Phone.
  - **Phone frame:** no header (audit 004 #4, owner 2026-12-05: each page starts with its own title; only the notch inset is kept on top), the tab bar at the bottom with More as a page (`features/more`: your profile card, Your account and Household as a list, the pages as icon tiles by category, dark mode and Log out; settings pages link back to it), no sidebar, forms and filters as sheets from the bottom (`FormSheetContent` in `components/device/`), toasts above the tab bar. Page padding `p-4`, one column.
  - **Desktop frame:** the sidebar, forms as sheets from the right, page padding `p-6`. A narrow desktop window keeps the desktop UX; inside it, `sm:`, `md:` and `lg:` still adjust columns.
  - **Per page:** a page whose UX differs has `<page>.phone.tsx` and `<page>.desktop.tsx` that share one data loader (`<page>.data.ts`) or, for client lists, one hook (`use-transaction-list.ts`). Today: Home (owner 2026-12-07, the draft's card grid: desktop is one 12-column grid with no shortcuts, row by row the month's net with its running line (4) beside the cash flow, as many months as the card is wide (8), four stat tiles (3 each), Needs attention (4) beside spending by category (8), the accounts (4) beside the latest entries (8); a list card keeps its header and scrolls inside when it overflows, below `lg` the cards stack and the stat tiles go two by two. Phone: the net, shortcuts, the stat tiles (Net worth and Card debt full width, because a balance with sen does not fit half a phone; Bills and Budget side by side), then Needs attention, the card strip, spending and the latest entries, each a card with its title and See all inside, like the computer's cards stacked (owner 2026-12-08, audit 009); no cash flow chart, the heaviest part of a page), Accounts (phone: the total in a panel; an account's page opens with its card), Transactions (phone: search, Filters and Add in one row, filters in a bottom sheet, two-line rows with a ⋮ menu; desktop: the table below). Settings and the forms are one screen for both.
  - Client parts that differ by device read `useDevice()`, never a media query.
- **Density:** comfortable on a phone, compact on desktop. The density toggle on lists overrides it per user. (DS22) The toggle is an icon-only toggle group (`Rows3Icon` comfortable, `Rows4Icon` compact), each with an `aria-label` and a tooltip (owner preference 2026-12-05).
- **Transaction table, desktop** (owner preference 2026-12-05, replaces the DS23 phone row; the phone has its own list, see above): columns in this order: a checkbox to pick rows, the person as an avatar (the name beside it from desktop width), the category, the description, the account, the signed amount, and a ⋯ menu. Below desktop width (`lg`) the description and account sit under the category in the same cell, on a second line in `muted-foreground`. Rows are grouped under header rows by **Date** (default: `Today`, `Yesterday`, `Mon, 1 Dec`), **Person** or **Account**, chosen with a joined toggle group above the table and remembered on the device. The grouped field leaves the columns; when the grouping is not by date, a Date column (`dd/MM/yyyy`) comes first after the checkbox. A transfer is filed under the account the money left. A tap on the row opens its details; the ⋯ menu has Details, Duplicate (plain rows) and Delete (owner 2026-12-05: "Details", not "Open details"). A transfer or split opens as one form, from its row, a leg or Details in its menu (see §3.7 of docs/02-DESIGN); a group of another shape, or one made by a log, only shows or hides its legs. Group by and Row density each have a visible label before the toggle group (owner 2026-12-05), tied to it with `aria-labelledby`. Picking rows shows a bar with the count, Link as one entry (when the rows make one transfer or split, owner 2026-12-05), Delete selected and Clear selection. A group's ⋯ menu also has Unlink entries. A transfer or split is picked and deleted as a whole.
- **Transactions page, desktop** (owner 2026-12-05): the page is exactly the window under the top bar (`h-[calc(100svh-var(--top-bar))]`, a flex column). The title, toolbar, filters and selection bar keep their height (`shrink-0`); the table card takes the rest (`flex-1 min-h-0`) and is the only scroll area, both ways, with the column headings stuck to its top and Load more at the end of the scroll. On an account's page the same list stays in the page's flow (the `fill` prop is off).
- **Long lists are windowed** (owner 2026-12-05): the transaction lists draw only the rows near the screen (`features/transactions/use-virtual-rows.ts`, TanStack Virtual) and load the next page by themselves near the end. Every day header, row and open leg is measured, so rows can differ in height; the computer table is `table-fixed` so columns keep their width while rows come and go. Ctrl+F finds only the drawn rows; the search box searches everything.
- **Desktop width:** content centered, at most 1440 px (`max-w-360 mx-auto`; owner 2026-12-06, was 1200 px). (DS24)
- **Scrollbars:** thin and near invisible everywhere (owner preference 2026-12-05): a 6 px thumb in `foreground` at 12 %, 28 % on hover, no track. Set once in the base layer of `app/globals.css`; components never style their own scrollbar.
- **Lists:** flat rows with dividers inside one card per section, never one card per item. (DS25)
- **Spacing:** the Tailwind 4 px scale only.
  - Page padding: `p-4` in the phone frame. In the desktop frame `px-6 pt-4 pb-8` (owner asked 2026-12-05 whether the page spacing was too big): the top bar already sits above, so the title starts 16 px under it, and the page ends with room to scroll past the last row.
  - `gap-2` inside a group, `gap-4` between form fields, `gap-6` between sections.
  - Not one gap everywhere (antislop "Uniform Spacing"): tiles in a grid sit `gap-4` apart, closer than sections, and a title sits `gap-4` above the list it belongs to (Transactions). A page title has no subtitle that repeats the title or a field label.
  - Touch targets at least 44 px on a phone.
  - **One header on list pages** (audit 009, 2026-12-08): the title and its description, then Add and the view switch in one row (on a phone under the description, Add left and the switch right; on a computer both at the top right). Never a row holding only the switch.
  - Explanatory paragraphs (page descriptions, hints over a list) stop at `max-w-prose` (65 characters), however wide the page.
  - A headline that pairs two amounts (spent of budget) shows the first at the big size and the second in 14 px muted text, in the language's own word order.
- **Radius:** one scale from `--radius` (0.45rem).
  - Controls (button, input, select trigger, sidebar items): `rounded-lg`.
  - Containers (card, popover, dialog, sheet): `rounded-xl` or `rounded-2xl`, as the components ship.
  - Fully round only for things that are round by nature: avatars, badges, switches, toggles.

## 6. Brand assets, icons and images
- **Logo:**
  - The horizontal logo (`public/img/prime-logo-horizontal.avif`, mark and wordmark) goes in the open sidebar and on the login page. It is a link to the dashboard, and its `alt` is the only "Prime" a screen reader hears there.
  - The mark alone (`public/img/prime-logo.avif`) goes in the sidebar collapsed to icons and the app icon. The phone has no header since 2026-12-05 (audit 004 #4); inside the app the mark shows on the desktop sidebar only. (DS26)
  - The slate wordmark is a raster logo and stays as it is in dark mode (about 3:1 on the dark sidebar); logotypes are outside the WCAG text rule.
- **App icon:** the white mark on a teal (`#0b6b6e`) background, as PNG (F11). (DS27) Made by `pnpm make-icons` into `public/icons/`: 192 and 512 px with the mark at 68 %, a maskable 512 px with it at 50 % (inside Android's safe zone), the 180 px Apple touch icon and a 32 px favicon.
- **Icons:** Lucide only, `size-4` inside controls. Why Lucide: its even 2 px line matches the plain, calm voice and sits quietly next to Inter at 14 px; one set means one visual weight across the app; it has the household and money glyphs Prime needs (wallet, receipt, car, wrench, calendar); and it ships with shadcn. Each icon must still name the thing it sits next to, never decorate.
  - An icon sits next to a text label. An icon-only button needs an accessible name and a tooltip.
  - Each category has one Lucide icon, picked from a fixed set in the category form. (DS29)
- **Empty states:** one Lucide icon and one sentence, plus the action that fills the list. No illustrations or photos. (DS28) Centered in the list container (owner preference 2026-12-05): icon 24 px muted, caption, action below. Always through `EmptyState` in `components/states/empty-state.tsx`. The page error and not-found states (`components/states/page-states.tsx`) and the global 404 are centered the same way, in the middle of the content area.

## 7. Voice
- **Plain and short, speaking to the user:** "You spent Rp 1.250.000 this week." No exclamation marks, no cheering. (DS30)
- **Pure English in the English UI:**
  - Bills, Borrowed, Lent, Vehicle registration.
  - The people are Husband, Wife, Shared and Kids. The stored values (`Suami`, `Istri`, `Bersama`, `Kids`) stay in the data.
  - Indonesian words belong in `messages/id.json` only. (DS31)
- **No emoji** anywhere in the app, emails or notifications. (DS32)
- **No em dashes** in app copy.
- **Formats:** money as `Rp 1.250.000`, dates as `dd/MM/yyyy`.
- **Errors:** say what happened and what to do next. Never show a raw storage error.

## 8. Motion and feedback
- **After a save:** a toast, and the new or changed row gets the `highlight` background for about one second, then fades. (DS33)
- **While a plain entry saves** (2026-12-06, [17 PERFORMANCE](docs/17-PERFORMANCE.md)): the form closes and the row is already in the list at 60 % opacity (`aria-busy`), not openable, until the server answers; then the toast and highlight above. A failed save takes the row out, shows the error as a toast and opens the form again with what was typed.
- **No vibration.** (DS34)
- **Reduced motion:** one rule in `app/globals.css` cuts every animation and transition to near zero under `prefers-reduced-motion: reduce` (sidebar, sheets, menus, tooltips, toasts); the highlight then shows without the fade.

## 9. Components
- **Design system page:** `/design/system` (Developers only, `features/design-system/*`) shows every component with its variants on the real tokens, grouped like this section, with sample data marked as such. Change a component there first, then in the screens; a new shared component gets a specimen in the same change.
- **Tabs:** underlined, never boxed (owner preference 2026-12-05): `TabsList` defaults to the `line` variant, a bottom border with a 2 px `primary` line under the active tab; inactive tabs are muted text. Tabs are 44 px tall on a phone and 36 px on desktop. A full-width list (the transaction form modes) shares the width equally. The same style replaces any segmented control.
- **Toggle group:** one joined segmented control (`spacing` 0 is the default in `components/ui/toggle-group.tsx`), `outline` variant, `rounded-lg` ends; never separate buttons side by side. Text items for choices (Group by), icon items with `aria-label` and a tooltip for compact switches (density).
- **Confirm dialog:** `components/ui/alert-dialog.tsx` asks before anything that cannot be undone (deleting from a list, a bulk delete). Title says what goes, the description says it cannot be undone, Cancel and a destructive action that names it. A confirmation inside a sheet that is already open (the transaction form) stays inline.
- **Checkbox** (owner preference 2026-12-05, from the design draft's task list): the line icon itself, 20 px, not a filled box. Unchecked `SquareIcon` in `muted-foreground` (3:1 on the page, so not the draft's border color), checked `SquareCheckBigIcon` in `primary`, part-picked `SquareMinusIcon` in `primary` (`indeterminate`, for the select-all box when some rows are picked). The hit area reaches past the icon.
- **Password fields:** `PasswordInput` (`components/password-input.tsx`, owner 2026-12-05) on every password field: an eye button inside the field (`InputGroup`) shows or hides it, named "Show password" with `aria-pressed`.
- **Quick-pick chips** (the suggested and often-used categories in the transaction form, owner 2026-12-05): small outline badges (`Badge` rendered as a button, 24 px, the badge pill), not buttons, so a quick pick does not read as an action. The tap area reaches 44 px tall; wrapped lines sit 12 px apart.
- **Account cards** (owner preference 2026-12-05, reference: payment cards with soft round shapes): `components/account-card.tsx` shows an account as a card in its bank's or wallet's own color, with two or three soft shapes (black at 10 to 14 %, white at 8 to 10 %) behind the text, the balance as the big number, the brand's short name top right and the card network's mark bottom right. This is an owner override of "modules are not color-coded" and the 60/30/10 rule, for accounts only: the color identifies the real bank, it is not decoration (R-37). Rules:
  - Colors live in `lib/account-brands.ts`, the brands' own colors, darkened where white text fell below 4.5:1 on the plain card or under the shapes (checked for every brand; Bank Jago's yellow takes dark text). Cash uses Prime's teal `#0b6b6e`, other unbranded accounts slate `#475569`.
  - **Bank and wallet logos** (owner requests 2026-12-06, `lib/account-logos.ts`, `components/brand-logo.tsx`): the logo has no background of its own (owner, 2026-12-06: no white plate, no glow). It sits in a fixed place top right, 80 × 40 px, so nothing moves while it loads and the balance keeps its room. Under that place the card draws one more shape, a light tint of the card's own hue (`logoBg` in `lib/card-color.ts`: lightness 0.95, 0.88 in dark mode, a trace of chroma), so a logo drawn for a light page reads on the card alone. The shape is soft like the card's other shapes (owner, 2026-12-06: no cut-out tab): a gently bulging left edge, then a flowing bottom that runs out to the card's right edge, off the card's top edge; one of three by the card's shape set (`logoShapes` in `lib/card-shapes.ts`). Each covers the whole place, stays 5 px or more from the balance and ends above the middle row where a progress percentage sits; `lib/card-shapes.test.ts` checks all three. The short name or type shown when no logo loads is drawn on it in `logoInk`, the same hue dark, 4.6:1 or more. A wordmark is 20 px tall, a square mark 28 px, at most 72 px wide. Sources, tried in order until one loads:
    1. A file in `public/logos` for the 17 common banks and wallets, from the `idn-finlogos` package (artwork CC BY-NC 4.0 by Hafidz Noor Fauzi; Prime is a family app, not sold, so the non-commercial license fits; credited in `README.md`). `pnpm copy-logos` (`scripts/copy-logos.mts`) copies them, adding the `xmlns`, `width` and `height` the package's built files lack (without `xmlns` a browser draws nothing), and writes their sizes to `lib/account-logos.json`; the output is committed. Works offline.
    2. Brandfetch's Logo API by the brand's website (`domain` in `lib/account-brands.ts`, or the one the owner picked): the wordmark, then the square icon. This is what makes any other bank or wallet work without code. Brandfetch requires its images to load straight from its CDN, so Prime never downloads, stores or proxies them; `fallback/404` makes a missing one fail so the next source is tried. Needs `NEXT_PUBLIC_BRANDFETCH_CLIENT_ID` (docs/09-SETUP.md); without it this step is skipped.
    3. The brand's short name, or the account type, in `font-heading`.
    Every logo is an `<img>`, never SVG pasted into the page, so ids inside one SVG never clash and no logo adds to the JavaScript.
  - **Any other bank or wallet** (owner request 2026-12-06, `features/accounts/brand-search.tsx`): the brand list ends with "Another bank or wallet…", which opens a search under it. Typing a name (2 letters or more, after a 350 ms pause) asks Brandfetch's Brand Search and lists up to six matches with icon, name and website; a typed website also offers "Use <website>". Only the picked website is saved in `logo`; a known brand's website is saved as the brand, so it keeps its color and local logo. Prime has no color for another bank, so its card is slate until the owner picks one under Own color, as the hint says. Without a client id, or when search fails, the hint asks for the website instead.
  - Card network marks (Visa, Mastercard, American Express, JCB, Diners Club, Discover) come from Simple Icons (CC0) in `lib/card-networks.ts`, in the card's text color.
  - The account's `logo` column holds the choice: empty (match a word in the name, such as BCA or Mandiri), `<brand>` or `<brand>/<network>`. The account form has "Card color" and, for banks and credit cards, "Card network".
  - **Own color** (owner preference 2026-12-05): the account form has "Own color" (a color picker, stored in the `color` column) with "Use the brand color" to clear it, and a live card preview. No card color is drawn raw, the owner's or a brand's: `lib/card-color.ts` keeps its hue in OKLCH, caps the chroma (0.17 light, 0.13 dark), and moves the lightness per theme (0.36 to 0.56 light, 0.30 to 0.46 dark) until the text reaches 4.6:1 at the weakest spot, under the darker and the lighter shapes too. A very light pick (lightness 0.74 or more: yellow, mint, white) stays light with deep teal text. The card draws the two versions through CSS variables (`--card-bg`, `--card-bg-dark`). Checked on every brand and on neon green, hot pink, pure yellow, white and black.
  - Text stays at full strength (no opacity); amounts keep their sign.
  - **Extras** (owner preference 2026-12-05, from the owner's sheet; `features/accounts/account-card-lines.ts`): an account in another currency shows its balance in IDR under the balance (or "No rate for …"). A savings account with a target and a credit card with a limit show a thin bar (`role="meter"`) in the card's own ink with a label and a percentage: savings name the goal from the first line of the remarks ("Renov Rumah", else "Target") and show how far the balance is; a card shows "Limit used". One decimal below 10 %. Other remarks stay on the account's page. The same card, with the same extras, shows on Accounts, an account's page and Home.
  - Accounts heads each type with its subtotal in IDR (Cash, Bank, Credit card, Savings), as the sheet's summary row did.
  - Accounts shows Cards or List with the view switch (§9 View modes): the table first on a computer, cards first on a phone. Home shows the cards in a sideways strip in the phone layout and the list in the desktop layout (§5).
- **Categories table** (owner preference 2026-12-05, `features/categories/categories-panel.tsx`): on a computer, Settings → Categories is a table (the page widens to 1024 px for it): Name with its Group, Fixed and Inactive badges and the note on a second line (children indented under their group in the type order; sorted otherwise, a child names its group), Type, Keywords (from 1280 px), Reports and Wealth as a check or a dash (the word for screen readers), Used (entries), and a ⋯ menu (Edit, Deactivate or Activate). Name, Type and Used sort from their headers; a search (name, note or keyword) and a type filter sit above it. On a phone the list grouped by type stays, each row with its entry count; the sheet has Deactivate. There is no Delete: A category is never deleted, only archived (made inactive): old entries, bills and budgets keep it, and new entries cannot pick it (owner, 2026-12-07). Fixed categories cannot be deactivated. The form adds Group and What it is for (2026-12-07). **Spending by category** on Home rolls up to groups: each bar is a group's total against its budget, with its categories and amounts as one quiet wrapping line under the bar.
- **Accounts as a dashboard** (owner preference 2026-12-06, `features/accounts/account-panels.tsx`): the accounts pages put framed panels (Home's tile frame: border, a header with title and one hint line, then the body) above the cards. Accounts: Wealth (large number, change since the range start, the line) beside "Where the money is" (2:1, stacked below lg). An account: balance over time beside month by month (2:1), then inflows and outflows across the width. Lines are straight between days, never smoothed (a curve shows values no day had); a long range ticks once per month. Range buttons show only ranges shorter than the history. The chart code loads after the page behind a placeholder of the chart's height. Shared chart pieces (axis and label styles, `ChartTable`) live in `components/chart-parts.tsx`.
- **View modes** (owner 2026-12-08, after Odoo's view types; `components/view-switch.tsx`): a page that lists records shows them in one of four modes, picked with one icon toggle group at the right end of the row under the title. The choice is remembered per page and per device (`prime.view.<page>.<phone|desktop>`).
  - **List:** a table on a computer, rows on a phone. The default on a computer.
  - **Cards:** kanban-style cards in columns by stage or type (Recurring by section, Debts by Borrowed, Lent and Settled, Categories by type), or a grid where there are no stages (Budget, Accounts, Analytics accounts). The default on a phone where cards read better than rows (Accounts).
  - **Graph:** the same records as a chart, under the chart rules (§3, at most two series, a table view). A sorted bar list counts as a graph.
  - **Calendar:** dated records on a month grid with previous and next month; a day lists its records under the grid on a phone.
  - **Form:** a record always opens in its sheet (`FormSheetContent`), from every mode; the mode is never a separate page.
  - The search, filter and group-by row (the Transactions filter chips) sits left of the switch on the pages that have it.
  - Not taken: Pivot, Gantt, Cohort, Map, Activity and Grid. Reports (R4) may add a pivot later.
- **Popover:** `components/ui/popover.tsx`, for a small tool tied to one field (the amount calculator). Anchored to its trigger, closes with Escape or a click outside. A form or anything longer goes in a sheet.
- **Amount field:** `components/amount-input.tsx` takes a typed sum (`12.500+7.500`); while typing, a quiet `= 20.000` (muted, no currency) shows under it, and a half-typed sum is never an error: "not a number" shows only after leaving the field. A calculator icon inside the field, at the right, opens a keypad in a popover (C, delete, ÷ ×, − +, digits, `000`, the decimal sign of the number format, and a tall Enter key ⏎ that puts the total in the field and returns focus to it; keys 44 px). Brackets can still be typed. On a desktop the keypad also takes the keyboard. Every amount field uses it; there is no other calculator.
- **Date ranges** (owner request 2026-12-06: every range, now and later): `components/date-range-field.tsx` is the one control for a span of days. A field in the select box's style shows the range in the reader's language ("November 2026", "Jul – Sept 2026", "3 – 10 Nov 2026"); it opens ReUI's free date selector (`components/reui/date-selector.tsx`) fixed to a range, in a popover on a computer and a bottom drawer on a phone (a popover under a low field has no room there). Tabs Day, Month, Quarter, Year (a screen may reorder or drop them; the first is where an empty field opens); pick a first and a last, or one pick alone for that one day, month, quarter or year. Nothing changes until Apply; Cancel leaves the field as it was, and a field that may be empty offers its empty choice by name ("All time", "No dates"). The picked range is marked in `primary`: the two ends solid, the days, months or years between them a 20 % `primary` tint (owner 2026-12-06: the grey band was too faint), in `components/ui/calendar.tsx` and the selector's grids. The calendar shows last month and this month (this month alone on a phone), years newest first, Monday or Sunday first by region, and month names from Intl. A month shows only its own days (owner 2026-12-07: the next and previous month's days made a December range look as if it reached into November and January). Days go by the order tapped: the first tap is the start, the second the end (an earlier day swaps them), a third starts a new range. The calendar's parts (`components/ui/calendar.tsx`) are components made once, never arrows in its render: a part remade on every render rebuilt the grid on each press, and a tap lost its click. The range is whole days, both ends included (`DayRange`, `components/date-range.rules.ts`). Used by the Transactions period, Reconcile, an analytics account's dates (with "No end date") and the accounts charts' Custom range. A single date stays a plain date field. Prime changes to the vendored ReUI file are marked "Prime:" (no is/before/after tabs, `aria-pressed` and full names on the grid buttons, named month arrows, `defaultMonth`, day taps straight to the selector's own range rules, no outside days); re-adding it with `shadcn add` would drop them.
- **Cursor:** one rule in the base layer of `app/globals.css` gives every enabled control `cursor: pointer` (links, buttons, menu items, options, tabs, switches, checkboxes, radios) and every disabled one `cursor: not-allowed`. Components never set `cursor-default`; a utility class beats the base layer. `components/ui/button.tsx` also keeps `cursor-pointer` in its base class.
- **ReUI, free tier only** (owner preference 2026-12-05): reui.io is a design reference and component source alongside shadcn. Use only its free MIT primitives (`pnpm dlx shadcn@latest add @reui/<name>`, through the `@reui` entry in `components.json`, which has no license key and so cannot fetch Pro items) and look at, never copy, its Pro blocks, animated icons and templates. Before building a component (data grid, filters, stepper, date selector, timeline), check shadcn and the free ReUI primitives first. What it adds is restyled to this file (tokens, radius, colors) and gets its specimen on the design system page. Owner, 2026-12-07: where a free ReUI item does more than the shadcn one Prime uses, adopt it; for a new component compare the two and take the better. After `shadcn add @reui/...` delete the demo code, unused sizes, variants and parts it brought in.
- **Home cards** (owner 2026-12-07, `features/dashboard/dashboard-cards.tsx`, specimens on the design system page with sample numbers and no links): **stat tiles** in the draft's KPI row, equal and neutral (label, one number in `font-heading`, one line of context; red border and line only when the line is a problem): net worth with a line of the last six months, one point a week (`chart-1` with the flat fill, the tile's width under the number), card debt (every active card that owes, with a due day or not) with the next payment day of a card that has one, bills due this week (red when one is overdue), and budget used this month with a meter: the part spent, a mark for how far the month is (spending ahead of the mark is ahead of pace), red only past the budget. A tile's context line sits at its foot, so the lines in a row align. **Running net** under the month's net: the net added up day by day across the whole month, one teal line with the flat fill to zero, a dashed zero line when it goes below, a dotted mark for today (entries can be dated ahead); hover or touch names the day, the table lists every day. Plain SVG (`running-net-chart.tsx`), as it is on the phone's first screen. **Spending by category:** this month's top five and "Other" as bars on one scale (largest spent first, then the larger budgets still at zero), `primary`, a mark where a category's budget ends and the bar red past it, a `meter` for a budgeted category. **Needs attention:** notices (`components/reui/alert.tsx`) by context: destructive for an overdue bill (once per bill, with how many periods are unpaid) or a budget gone over, the plain notice for a bill or a card payment due within seven days, one quiet "All clear" when nothing is; at most five, then "4 more". Budgets and bills have no page yet, so their cards have no "See all"; a card links only to a built page. The numbers are pure rules in `features/dashboard/dashboard.rules.ts`; the ledger keeps this month's expense per category and the rows that pay each bill.
- **Sync notice on Home** (2026-12-07): Admins see one notice above the month when the sync with the spreadsheets needs them (`features/sync/sync.rules.ts`, worst first): not imported yet (neutral, with how the first sync runs), the last run failed (its tabs), changes stuck on an error, hand deletes kept, or no run for over 36 hours (all `destructive`). Its action opens Settings → Spreadsheets. Members never see it, and a healthy sync shows nothing.
- **Notices:** a message that stays on the page (a spreadsheet not set yet, a list that failed to load) is `components/reui/alert.tsx`: a bordered box with an icon, a title or a sentence, and an optional action (Retry) right of it on a computer and under it on a phone. `destructive` for a problem, `default` otherwise; `role="status"` when it is not an error. A form error stays one line under its field or above Save, not a box.
- **Long lists:** `components/choice-select.tsx` is the one picker for a fixed list. Given the search texts (`common.listSearch`), a list of ten choices or more opens with a search box on top (shadcn combobox, `components/ui/combobox.tsx`, styled as the select), so a category or an account is found by typing; a shorter list stays a plain select, so a phone does not raise its keyboard for five choices. The value is always an item of the list. ReUI's autocomplete was compared and not taken: it is free text with suggestions.
- **Filter chips** (owner 2026-12-07): the Transactions filters are ReUI's `filters` chip row (`components/reui/filters/`, with its `cascader/`), after the period and the search. "Filter" adds a chip: Account, Category or Person "is" or "is not" one or more picks (searchable lists, a category with its type under it), Amount "is at least", "is at most" or "is between". A chip is edited in place (its condition and its value open in popovers) and removed from its ⋯ menu; Clear filters removes them all. An account's own page has no Account chip. Labels come from `transactions.filters.chips` in every language. ReUI's advanced builder (AND/OR groups, drag to reorder) was purged; the vendored code keeps its own effects, so two React Compiler lint rules are off for those two folders only.
- **ReUI compared and not taken (2026-12-07):** `data-grid` (12 files, about 415 KB) adds cell selection, row and column drag, pinning and resizing; the transactions table already has what it needs on TanStack Table (day headers, expandable transfers, density, selection, virtual rows) and Settings → Categories sorts, so neither moves. `autocomplete` is free text with suggestions; pickers use the shadcn combobox (Long lists). Look again when a screen needs what they add.
- **Timelines:** steps in order (the steps of a release on the progress page) are `components/reui/timeline.tsx`: a marker per step on a line, done a filled teal circle with a check, started a teal ring, to do a grey ring, the line teal up to the last step done. The marker is decoration; the step still names its status in words.
- **Color fields:** a color the owner picks (an account's card) is `components/reui/color-picker.tsx`, never the native color input, which looks different in every browser and has no presets. A button with the color and its code opens a popover: the saturation and brightness square, the hue slider, the hex code and named suggestions. While nothing is picked it shows the color used anyway, in muted text. One format, `#RRGGBB`, no transparency.
- **Number fields:** a whole number in a small range (a card's statement and due day) uses `components/reui/number-field.tsx`: the input's height, radius and rings, with − and + beside it (44 px under a finger, named "Lower …" and "Raise …"); arrow keys step too. Money stays `components/amount-input.tsx`.
- **shadcn guardrail:** running `shadcn add` again overwrites the local fixes. After any re-generation check:
  - button, input, select: `rounded-lg`, not `rounded-4xl`; the button base class keeps `cursor-pointer` and the default variant hovers at `bg-primary/90`.
  - dropdown-menu, select: no `cursor-default` on items.
  - calendar: a range is marked with `bg-primary/20` between its ends, not `bg-muted` (owner 2026-12-06).
  - tabs: an inactive trigger is `text-muted-foreground` in both themes, not `text-foreground/60` (4.48:1 on the tab list in light, F14 2026-12-06).
  - sidebar: the active item is `data-active:bg-sidebar-active` with `text-sidebar-active-foreground`, and `SidebarTrigger` takes a `label` from the messages.
- **Navigation:** the sidebar and the phone tab bar show only pages that exist. Inside Settings the sidebar shows the Settings pages instead, with "Back to Prime" first ([2 DESIGN](docs/02-DESIGN.md) §3.4). Each item in `components/sidebar/navigation-items.tsx` has a `built` flag, set to `true` in the same change that adds its page.
  - The active item has a light `sidebar-active` fill, `sidebar-active-foreground` text, a 3 px left stripe in `sidebar-primary` (inset a quarter from top and bottom) and `aria-current="page"`. Taken from the Figma draft at the owner's request (2026-12-04). The stripe marks state, not decoration, so antislop's "colored left stripe" warning does not apply; this replaces the solid fill chosen in audit 002 #13 (owner override, R-37).
  - Group labels are small uppercase text at normal letter spacing: at the same 12 to 14 px as the items, the case change is what tells a group name from a page name. No wide tracking. More on a phone lists the same groups as headings and uses the same uppercase for the same reason (audit 008 #1, 2026-12-06).
  - Rows are 44 px in the phone sheet and 36 px on desktop.
  - **Phone tab bar** (`components/tabbar/tab-bar.tsx`, F10, 2026-12-05): fixed to the bottom in the phone layout only (§5), on `sidebar` with a top border, above the home indicator (`env(safe-area-inset-bottom)`). Tabs: Home, Transactions, Accounts, and More, a page with every page and setting (owner, 2026-12-05; More is also active on Settings pages). Each tab is an icon over a 14 px label (`text-sm`, the body size of §4, no exception; audit 004 #7), 56 px tall, shortened with an ellipsis if a language's word does not fit; the active tab's icon sits in a `sidebar-active` pill and its label turns `sidebar-active-foreground`, with `aria-current="page"`. Only built pages are tabs; Bills and Assets join when they ship, never more than five. Page content keeps `4.5rem` of bottom room on a phone; toasts and the debug bar sit above the bar through `--bottom-bar`, which `app/globals.css` sets while the bar is on the page.
  - On a phone a slim header with the mark sits above every page; the menu toggle moved to More.

## 10. Check before a screen is done
1. One `h1` per page, and landmarks (`main`, `nav`).
2. Colors, type, radius and spacing come from this file; no one-off values. The teal stays near one tenth of the screen.
3. Empty, loading and error states exist for every list and form. A page loads with a skeleton in its own layout, per device (owner preference 2026-12-05, `components/states/page-skeletons.tsx`): the same header and blocks, a few skeleton rows in a list and in the transaction table. Each `page.tsx` in `app/[locale]/(app)/` wraps its screen in `<Suspense>` with its skeleton, so a client navigation shows it at once. Inside a list (F17): a new search or filter shows skeleton rows in the list's own shape (`ListSkeleton`); a failed first load shows the error with Try again in the list's place; a failed later page or refresh keeps the rows already shown and puts the error with Try again below them. Forms keep their own pending label and error line.
4. At 360 px wide there is no horizontal scroll, and tap targets are at least 44 px.
5. Light and dark themes are both checked for readable contrast.
6. Every control has a pointer cursor, hover, focus and disabled states, and a visible label.
7. Copy is plain English, specific to Prime, with no emoji and no em dashes. Amounts carry their sign.
8. Motion stays within MOTION 1 and stops under `prefers-reduced-motion`.
9. Every shared component the screen adds or changes has its specimen on the design system page (`/design/system`), and any style the owner chose is written in this file.
10. **Nothing to guess** (owner 2026-12-05): every field, button and number on screen says in visible text what it is for. A section that is not obvious has a one-line hint under its label (From: "The accounts the money leaves"). A button names what it adds or does ("Add another To account", "Split into several lines", not "Add line"). A number the app works out says what it is (Out, In, "Same amount"). An icon-only button has a name and a tooltip.
11. **Errors before the server** (owner 2026-12-05): what the server would refuse shows in the form first. A conflict shows while typing (an account on both sides of a transfer, totals that do not match, with the difference). An empty required field shows its message once Save is pressed, then clears as it is filled. Save sends nothing while the form has a known problem and moves the focus to the first one (or to the totals when they are what is wrong). The server checks the same again.
