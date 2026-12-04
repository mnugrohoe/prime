# Prime design direction

**Status:** Agreed 2026-12-04 (answers DS1 to DS34 in [16 Q&A LOG](docs/16-QA-LOG.md) round 10).
**Related:** [2 DESIGN](docs/02-DESIGN.md) (screens and flows) · [6 AGENTS](docs/06-AGENTS.md) · `app/globals.css` (the tokens)

This file is the design direction for every screen: identity, mood, palette, type, dials and the rules a screen is checked against. Screen layouts and flows stay in [2 DESIGN](docs/02-DESIGN.md).

---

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
| `primary` | `#0b6b6e` | `#2ed4c7` (text `#062c30`) | The one main action on a screen and the active navigation item. Nothing else |
| `secondary` | light teal tint | dark teal tint | Other buttons next to the main action |
| `muted` / `muted-foreground` | | | Quiet surfaces (table header, empty state) and secondary text: hints, dates, captions, transfer amounts |
| `accent` | | | Hover and keyboard focus on menu items and list rows |
| `destructive` | red | red | Deleting, errors and overdue items only |
| `income` | green | green | Income amounts only |
| `expense` | rose | rose | Expense amounts only; never for errors |
| `highlight` | `#d9faf6` | dark teal | The row just saved, for about one second |
| `border`, `input`, `ring` | | | Dividers, control outlines, focus ring (`#0fa3a8` family) |
| `sidebar-*` | | | The sidebar and the phone tab bar only |
| `chart-1` to `chart-5` | teal, amber, light teal, deep teal, slate | bright teal, amber, teal, light teal, mint | Chart series only, in that order |

Every text pair meets WCAG AA (4.5:1) and the ring and chart colors meet 3:1 against their surface, in both themes (checked 2026-12-04).

**Money.** (DS11, DS12)
- Income: `+Rp 500.000` in `text-income`.
- Expense: `-Rp 120.000` in `text-expense`.
- Transfers: no color, `text-muted-foreground`, with the sign of the side shown.
- The sign is always there, so the meaning never depends on color alone.

**Status.** Only overdue is colored: `destructive` text or badge. Due soon, paid and done use neutral badges (`secondary` or `outline`). (DS13)

**People.** Avatars keep the color made from the name (`getColorByString` in `lib/utils/color.ts`); it is used on avatars only. (DS14)

**Charts.** Teal series with amber as the one contrasting hue, which stays apart under the common color blindness types. A chart with four or five series labels its values or legend directly, because the teal shades differ only in lightness. (DS15)

**Themes.** The theme follows the device (`defaultTheme="system"`). Dark is not an afterthought: every screen is checked in both themes. (DS16, DS17)

## 4. Typography
Three fonts, each with one job. Nothing else is loaded. (DS18)
- Instrument Sans (`font-heading`): page titles, card titles and the big numbers.
- Inter (`font-sans`): all body text, labels, buttons and tables. Every amount uses `tabular-nums` so columns line up. (DS19)
- JetBrains Mono (`font-mono`): chart value labels only (`components/ui/chart.tsx`). Never for body text or amounts.

**Sizes on a phone.** (DS20, DS21)
- Body: 14 px (`text-sm`).
- Page title: 20 px (`text-xl`).
- Big numbers (Dashboard net, account balances on their detail screen): 28 to 32 px (`text-[28px] md:text-[32px]`), semibold.
- Desktop may go one step up for titles. Body stays 14 px.

## 5. Layout and density
- **Density:** comfortable on a phone, compact on desktop. The density toggle on lists overrides it per user. (DS22)
- **Transaction row on a phone:** two lines. Left: category name, with the note or account below in `muted-foreground`. Right: the signed amount, with the person below. Rows are grouped under date headers (`Today`, `Yesterday`, `Mon, 1 Dec`). (DS23)
- **Desktop width:** content centered, at most 1200 px (`max-w-[1200px] mx-auto`). (DS24)
- **Lists:** flat rows with dividers inside one card per section, never one card per item. (DS25)
- **Spacing:** the Tailwind 4 px scale only.
  - Page padding: `p-4`, `md:p-6`.
  - `gap-2` inside a group, `gap-4` between form fields, `gap-6` between sections.
  - Touch targets at least 44 px on a phone.
- **Radius:** one scale from `--radius` (0.45rem).
  - Controls (button, input, select trigger, sidebar items): `rounded-lg`.
  - Containers (card, popover, dialog, sheet): `rounded-xl` or `rounded-2xl`, as the components ship.
  - Fully round only for things that are round by nature: avatars, badges, switches, toggles.

## 6. Brand assets, icons and images
- **Logo:**
  - The horizontal logo (`assets/brand/prime-logo-horizontal.avif`, moved into `public/` when F10 uses it) goes in the desktop sidebar and on the login page. Today both use `public/img/prime-logo.avif`.
  - The mark alone goes in the phone header. (DS26)
- **App icon:** the white mark on a teal (`#0b6b6e`) background, as PNG (F11). (DS27)
- **Icons:** Lucide only, `size-4` inside controls.
  - An icon sits next to a text label. An icon-only button needs an accessible name and a tooltip.
  - Each category has one Lucide icon, picked from a fixed set in the category form. (DS29)
- **Empty states:** one Lucide icon and one sentence, plus the action that fills the list. No illustrations or photos. (DS28)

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
- **No vibration.** (DS34)
- **Reduced motion:** all motion stops under `prefers-reduced-motion: reduce`, and the highlight then shows without the fade.

## 9. Components
- **Cursor:** every interactive control has `cursor: pointer` (Tailwind 4 buttons default to `cursor: default`).
  - `components/ui/button.tsx` has `cursor-pointer` in its base class.
  - A clickable element that is not a `Button` adds it too.
  - Disabled controls show `cursor-not-allowed` or no pointer events.
- **shadcn guardrail:** running `shadcn add` again on button, input or select overwrites the local fixes. It brings back `rounded-4xl` and drops `cursor-pointer`. After any re-generation, check that controls use `rounded-lg` and that the button base class still has `cursor-pointer`.
- **Navigation:** the sidebar and the phone tab bar show only pages that exist. Each item in `components/sidebar/navigation-items.tsx` has a `built` flag, set to `true` in the same change that adds its page.

## 10. Check before a screen is done
1. One `h1` per page, and landmarks (`main`, `nav`).
2. Colors, type, radius and spacing come from this file; no one-off values. The teal stays near one tenth of the screen.
3. Empty, loading and error states exist for every list and form.
4. At 360 px wide there is no horizontal scroll, and tap targets are at least 44 px.
5. Light and dark themes are both checked for readable contrast.
6. Every control has a pointer cursor, hover, focus and disabled states, and a visible label.
7. Copy is plain English, specific to Prime, with no emoji and no em dashes. Amounts carry their sign.
8. Motion stays within MOTION 1 and stops under `prefers-reduced-motion`.
