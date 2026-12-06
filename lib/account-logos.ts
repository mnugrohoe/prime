import type { AccountBrandId } from "./account-brands";
import logos from "./account-logos.json";

// Bank and wallet logos on the account card (owner request 2026-12-06), from idn-finlogos
// (https://github.com/hafidznoor/idn-finlogos), artwork CC BY-NC 4.0 by Hafidz Noor Fauzi. Prime is a
// family app, not sold, so the non-commercial license fits. The marks belong to their owners.
// `pnpm copy-logos` (scripts/copy-logos.mts) copies them to public/logos and writes account-logos.json.
// Each is a file served as it is (an <img>), so the ids inside one SVG never clash on a page with two
// cards of one bank, and no logo goes into the JavaScript. A brand the library lacks (Bibit, Pluang)
// keeps its short name as text.

export interface AccountLogo {
  src: string;
  /** The SVG's own size (its viewBox), for the aspect ratio. */
  width: number;
  height: number;
}

export const accountLogos: Partial<Record<AccountBrandId, AccountLogo>> = logos;
