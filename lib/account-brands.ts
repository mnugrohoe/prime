import { tuneCardColor, isHexColor, type TunedCard } from "./card-color";
import { cardNetworkIds, type CardNetwork } from "./card-networks";

// Account card brands (owner request 2026-12-05, DESIGN.md §9 "Account cards"): each card takes its
// bank's or wallet's color. The colors are the brands' own, darkened where white text would fall
// below 4.5:1 (checked on the plain card and under the darker shapes). Logos: lib/account-logos.ts.
// Card network marks: lib/card-networks.ts.
//
// Any other bank or wallet (owner request 2026-12-06) is kept by its website domain, such as
// "bsi.co.id": its logo comes from Brandfetch, its color is slate unless the owner picks one.
//
// The account's `logo` column holds the choice: "" (match the name), "<brand>", "<domain>", each
// optionally followed by "/<network>", or "/<network>" alone.

export interface AccountBrand {
  label: string;
  /** Short name on the card when no logo can be shown. */
  short: string;
  /** Card background. */
  color: string;
  kind: "bank" | "wallet" | "investment" | "other";
  /** Words in an account name that pick this brand, lowercase. */
  match: string[];
  /** The brand's website, for its Brandfetch logo and to match a domain picked in search. */
  domain: string;
}

export const accountBrands = {
  bca: { label: "BCA", short: "BCA", color: "#0060AF", kind: "bank", match: ["bca"], domain: "bca.co.id" },
  mandiri: { label: "Bank Mandiri", short: "mandiri", color: "#003D79", kind: "bank", match: ["mandiri"], domain: "bankmandiri.co.id" },
  bri: { label: "BRI", short: "BRI", color: "#00529C", kind: "bank", match: ["bri"], domain: "bri.co.id" },
  bni: { label: "BNI", short: "BNI", color: "#00677F", kind: "bank", match: ["bni"], domain: "bni.co.id" },
  btn: { label: "BTN", short: "BTN", color: "#0A4C95", kind: "bank", match: ["btn"], domain: "btn.co.id" },
  cimb: { label: "CIMB Niaga", short: "CIMB", color: "#B5121B", kind: "bank", match: ["cimb"], domain: "cimbniaga.co.id" },
  permata: { label: "PermataBank", short: "Permata", color: "#0B6E4F", kind: "bank", match: ["permata"], domain: "permatabank.com" },
  danamon: { label: "Danamon", short: "Danamon", color: "#9E4A07", kind: "bank", match: ["danamon"], domain: "danamon.co.id" },
  ocbc: { label: "OCBC", short: "OCBC", color: "#C8102E", kind: "bank", match: ["ocbc"], domain: "ocbc.id" },
  jago: { label: "Bank Jago", short: "Jago", color: "#FDB813", kind: "bank", match: ["jago"], domain: "jago.com" },
  jenius: { label: "Jenius", short: "Jenius", color: "#006A96", kind: "bank", match: ["jenius"], domain: "jenius.com" },
  seabank: { label: "SeaBank", short: "SeaBank", color: "#AE3A0A", kind: "bank", match: ["seabank"], domain: "seabank.co.id" },
  gopay: { label: "GoPay", short: "GoPay", color: "#006E88", kind: "wallet", match: ["gopay"], domain: "gopay.co.id" },
  ovo: { label: "OVO", short: "OVO", color: "#4C3494", kind: "wallet", match: ["ovo"], domain: "ovo.id" },
  dana: { label: "DANA", short: "DANA", color: "#0961AF", kind: "wallet", match: ["dana"], domain: "dana.id" },
  shopeepay: { label: "ShopeePay", short: "ShopeePay", color: "#B33018", kind: "wallet", match: ["shopeepay", "shopee"], domain: "shopeepay.co.id" },
  linkaja: { label: "LinkAja", short: "LinkAja", color: "#C4161C", kind: "wallet", match: ["linkaja"], domain: "linkaja.id" },
  bibit: { label: "Bibit", short: "Bibit", color: "#00744C", kind: "investment", match: ["bibit"], domain: "bibit.id" },
  pluang: { label: "Pluang", short: "Pluang", color: "#2B3B8F", kind: "investment", match: ["pluang"], domain: "pluang.com" },
} satisfies Record<string, AccountBrand>;

export type AccountBrandId = keyof typeof accountBrands;
export const accountBrandIds = Object.keys(accountBrands) as AccountBrandId[];

/** Cards without a brand: cash in Prime's teal, anything else in slate. */
export const plainCardColors = { cash: "#0B6B6E", other: "#475569" } as const;

/** A website domain such as "bsi.co.id": letters, digits and hyphens, at least one dot. */
export const domainPattern = /^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)+$/;

/** The domain someone typed or pasted, trimmed of "https://", "www." and any path; null if it is not one. */
export function cleanDomain(input: string): string | null {
  const host = input
    .trim()
    .toLowerCase()
    .replace(/^[a-z]+:\/\//, "")
    .replace(/^www\./, "")
    .split(/[/?#:]/)[0];
  return host && host.length <= 60 && domainPattern.test(host) ? host : null;
}

export interface ParsedLogo {
  /** A brand Prime knows, also when it was saved by its domain. */
  brand: AccountBrandId | null;
  /** Another bank or wallet, by its website; null for a known brand. */
  domain: string | null;
  network: CardNetwork | null;
}

/** Reads the `logo` column. Unknown parts are ignored. */
export function parseLogo(logo: string | null | undefined): ParsedLogo {
  const [first = "", network = ""] = (logo ?? "").trim().toLowerCase().split("/");
  const known = (accountBrandIds as string[]).includes(first)
    ? (first as AccountBrandId)
    : (accountBrandIds.find((id) => accountBrands[id].domain === first) ?? null);
  return {
    brand: known,
    domain: !known && domainPattern.test(first) ? first : null,
    network: (cardNetworkIds as string[]).includes(network) ? (network as CardNetwork) : null,
  };
}

/** The value written back to `logo`; empty when nothing was picked. A domain of a known brand is saved as the brand. */
export function formatLogo(choice: AccountBrandId | string | null, network: CardNetwork | null): string {
  const parsed = parseLogo(choice);
  const first = parsed.brand ?? parsed.domain ?? "";
  return network ? `${first}/${network}` : first;
}

/** The brand whose word stands alone in the name ("BCA", "Mandiri Kantor", "BIBIT - Tabungan I"). */
export function brandFromName(name: string): AccountBrandId | null {
  const words = new Set(name.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean));
  return accountBrandIds.find((id) => accountBrands[id].match.some((w) => words.has(w))) ?? null;
}

export interface CardLook {
  brand: AccountBrandId | null;
  /** Another bank or wallet, by its website (no color of its own). */
  domain: string | null;
  network: CardNetwork | null;
  /** The color the card starts from: the owner's pick, the brand's, or teal or slate. */
  source: string;
  /** What is drawn, per theme: never the source as it is (lib/card-color.ts). */
  tuned: { light: TunedCard; dark: TunedCard };
}

/**
 * What a card looks like. The color starts from the owner's pick, else the chosen brand, else the
 * brand in the name, else cash teal or slate, and is then tuned for each theme. An account kept by
 * domain does not fall back to a brand in its name: the owner picked that bank.
 */
export function cardLook(account: { name: string; type: string; logo: string; color?: string }): CardLook {
  const picked = parseLogo(account.logo);
  const brand = picked.brand ?? (picked.domain ? null : brandFromName(account.name));
  const source =
    account.color && isHexColor(account.color)
      ? account.color
      : brand
        ? accountBrands[brand].color
        : account.type === "CASH"
          ? plainCardColors.cash
          : plainCardColors.other;
  return { brand, domain: picked.domain, network: picked.network, source, tuned: tuneCardColor(source) };
}
