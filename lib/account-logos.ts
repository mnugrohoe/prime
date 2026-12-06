import { accountBrands, type AccountBrandId, type CardLook } from "./account-brands";
import logos from "./account-logos.json";

// Bank and wallet logos on the account card (owner requests 2026-12-06), tried in this order:
// 1. A file in public/logos, from idn-finlogos (https://github.com/hafidznoor/idn-finlogos), artwork
//    CC BY-NC 4.0 by Hafidz Noor Fauzi. Prime is a family app, not sold, so the non-commercial license
//    fits. `pnpm copy-logos` (scripts/copy-logos.mts) copies them and writes account-logos.json.
// 2. Brandfetch's Logo API by the brand's website, for every other bank or wallet, so a new one needs no
//    code. Brandfetch requires its images to load straight from its CDN in the browser: Prime never
//    downloads, stores or proxies them. Needs NEXT_PUBLIC_BRANDFETCH_CLIENT_ID (public by design);
//    without it this step is skipped.
// 3. The brand's short name (or the account type) as text.
// The marks belong to their owners. Each logo is an <img>, so the ids inside one SVG never clash on a
// page with two cards of one bank, and no logo goes into the JavaScript.

export interface AccountLogo {
  src: string;
  /** The SVG's own size (its viewBox), for the aspect ratio. */
  width: number;
  height: number;
}

export const accountLogos: Partial<Record<AccountBrandId, AccountLogo>> = logos;

/** Brandfetch's public client id; empty turns Brandfetch off. */
export const brandfetchClientId = process.env.NEXT_PUBLIC_BRANDFETCH_CLIENT_ID ?? "";

/**
 * A Brandfetch Logo API address. `fallback/404` makes a missing logo fail, so the card can try the next
 * source. The wide logo is dark for the white plate; the square icon is the brand's app icon.
 */
export function brandfetchLogoUrl(domain: string, kind: "logo" | "icon", clientId = brandfetchClientId): string {
  const size = kind === "logo" ? "h/64/theme/dark" : "w/64/h/64";
  return `https://cdn.brandfetch.io/domain/${encodeURIComponent(domain)}/${size}/fallback/404/${kind}?c=${encodeURIComponent(clientId)}`;
}

export interface LogoSource {
  src: string;
  /** A wide wordmark is drawn 20 px tall, a square mark 28 px. */
  shape: "wide" | "square";
  width?: number;
  height?: number;
}

/** Where a card's logo can come from, best first; empty when there is nothing to try. */
export function logoSources(look: Pick<CardLook, "brand" | "domain">, clientId = brandfetchClientId): LogoSource[] {
  const sources: LogoSource[] = [];
  const local = look.brand ? accountLogos[look.brand] : undefined;
  if (local) sources.push({ ...local, shape: local.width / local.height < 2 ? "square" : "wide" });
  const domain = look.domain ?? (look.brand ? accountBrands[look.brand].domain : null);
  if (domain && clientId) {
    sources.push({ src: brandfetchLogoUrl(domain, "logo", clientId), shape: "wide" });
    sources.push({ src: brandfetchLogoUrl(domain, "icon", clientId), shape: "square" });
  }
  return sources;
}
