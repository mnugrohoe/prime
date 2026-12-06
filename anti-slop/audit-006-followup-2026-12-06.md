# Antislop audit 006 follow-up (2026-12-06): logos on the account card

The owner set the direction instead of picking a proposal: no background on the logo, a fixed logo place, and one of the card's own shapes, in a light tint of the card's color, covering that whole place so the logo reads on the card alone.

Done:
- **#2 (R-40) fixed.** The logo has a fixed place, 80 × 40 px (`components/account-card.tsx`), so a Brandfetch logo arriving late moves nothing.
- **#3 (R-25) fixed.** The glow is gone. The new light shape reaches 8 px toward the balance and the gap is 12 px, so the balance never sits on it.
- **#4 (R-01 / R-13) fixed, the owner's way.** No plate, no glow. The light shape is part of the card's shape language (a rounded tab, a wave or an elliptical sweep, by the card's shape set), its color is the card's hue at lightness 0.95 (0.88 dark) in `lib/card-color.ts` (`logoBg`). The short name shown without a logo uses `logoInk` on it, tested at 4.5:1 or more for 9 colors in both themes (`lib/card-color.test.ts`). Reason, one line: the logos are drawn for a light page, and a light shape in the card's own hue gives them one without a foreign white block. The one-color logo (my proposal) was not built.
- The balance kept its room: with a 96 px place `Rp 14.147.389` was cut on a 300 px card; at 80 px it shows in full.

Evidence: the real `AccountCard` server-rendered with the app's built CSS, 12 cards (local logos, Brandfetch logos for BSI and Bibit, a made-up website, cash, an own color), light and dark, screenshot in headless Chrome. Type check, lint, 200 tests and the build pass.

Still open:
- **#1 (R-35).** Not clicked through signed in. In the server render a website Brandfetch does not know shows the browser's broken-image icon, because no script runs there; in the app the card switches to the short name once the page is interactive, which is untested and may flash the icon first. Needs the signed-in check.
- **#5** (square marks look small: CIMB, OCBC, OVO) and **#6** (design system note) not done.
