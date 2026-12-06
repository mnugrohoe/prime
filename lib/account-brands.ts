import { tuneCardColor, isHexColor, type TunedCard } from "./card-color";
import { cardNetworkIds, type CardNetwork } from "./card-networks";

// Account card brands (owner request 2026-12-05, DESIGN.md §9 "Account cards"): each card takes its
// bank's or wallet's color. The colors are the brands' own, darkened where white text would fall
// below 4.5:1 (checked on the plain card and under the darker shapes). Bank and wallet logos are in
// lib/account-logos.ts; a brand without one shows its short name as text. Card network marks are in
// lib/card-networks.ts.
//
// The account's `logo` column holds the choice: "" (match the name), "<brand>" or "<brand>/<network>".

export interface AccountBrand {
  label: string;
  /** Short name on the card when lib/account-logos.ts has no logo for the brand. */
  short: string;
  /** Card background. */
  color: string;
  kind: "bank" | "wallet" | "investment" | "other";
  /** Words in an account name that pick this brand, lowercase. */
  match: string[];
}

export const accountBrands = {
  bca: { label: "BCA", short: "BCA", color: "#0060AF", kind: "bank", match: ["bca"] },
  mandiri: { label: "Bank Mandiri", short: "mandiri", color: "#003D79", kind: "bank", match: ["mandiri"] },
  bri: { label: "BRI", short: "BRI", color: "#00529C", kind: "bank", match: ["bri"] },
  bni: { label: "BNI", short: "BNI", color: "#00677F", kind: "bank", match: ["bni"] },
  btn: { label: "BTN", short: "BTN", color: "#0A4C95", kind: "bank", match: ["btn"] },
  cimb: { label: "CIMB Niaga", short: "CIMB", color: "#B5121B", kind: "bank", match: ["cimb"] },
  permata: { label: "PermataBank", short: "Permata", color: "#0B6E4F", kind: "bank", match: ["permata"] },
  danamon: { label: "Danamon", short: "Danamon", color: "#9E4A07", kind: "bank", match: ["danamon"] },
  ocbc: { label: "OCBC", short: "OCBC", color: "#C8102E", kind: "bank", match: ["ocbc"] },
  jago: { label: "Bank Jago", short: "Jago", color: "#FDB813", kind: "bank", match: ["jago"] },
  jenius: { label: "Jenius", short: "Jenius", color: "#006A96", kind: "bank", match: ["jenius"] },
  seabank: { label: "SeaBank", short: "SeaBank", color: "#AE3A0A", kind: "bank", match: ["seabank"] },
  gopay: { label: "GoPay", short: "GoPay", color: "#006E88", kind: "wallet", match: ["gopay"] },
  ovo: { label: "OVO", short: "OVO", color: "#4C3494", kind: "wallet", match: ["ovo"] },
  dana: { label: "DANA", short: "DANA", color: "#0961AF", kind: "wallet", match: ["dana"] },
  shopeepay: { label: "ShopeePay", short: "ShopeePay", color: "#B33018", kind: "wallet", match: ["shopeepay", "shopee"] },
  linkaja: { label: "LinkAja", short: "LinkAja", color: "#C4161C", kind: "wallet", match: ["linkaja"] },
  bibit: { label: "Bibit", short: "Bibit", color: "#00744C", kind: "investment", match: ["bibit"] },
  pluang: { label: "Pluang", short: "Pluang", color: "#2B3B8F", kind: "investment", match: ["pluang"] },
} satisfies Record<string, AccountBrand>;

export type AccountBrandId = keyof typeof accountBrands;
export const accountBrandIds = Object.keys(accountBrands) as AccountBrandId[];

/** Cards without a brand: cash in Prime's teal, anything else in slate. */
export const plainCardColors = { cash: "#0B6B6E", other: "#475569" } as const;

export interface CardLook {
  brand: AccountBrandId | null;
  network: CardNetwork | null;
  /** The color the card starts from: the owner's pick, the brand's, or teal or slate. */
  source: string;
  /** What is drawn, per theme: never the source as it is (lib/card-color.ts). */
  tuned: { light: TunedCard; dark: TunedCard };
}

/** Reads the `logo` column: "", "<brand>" or "<brand>/<network>". Unknown parts are ignored. */
export function parseLogo(logo: string | null | undefined): { brand: AccountBrandId | null; network: CardNetwork | null } {
  const [brand, network] = (logo ?? "").trim().toLowerCase().split("/");
  return {
    brand: (accountBrandIds as string[]).includes(brand ?? "") ? (brand as AccountBrandId) : null,
    network: (cardNetworkIds as string[]).includes(network ?? "") ? (network as CardNetwork) : null,
  };
}

/** The value written back to `logo`; empty when nothing was picked. */
export function formatLogo(brand: AccountBrandId | null, network: CardNetwork | null): string {
  if (!network) return brand ?? "";
  return `${brand ?? ""}/${network}`;
}

/** The brand whose word stands alone in the name ("BCA", "Mandiri Kantor", "BIBIT - Tabungan I"). */
export function brandFromName(name: string): AccountBrandId | null {
  const words = new Set(name.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean));
  return accountBrandIds.find((id) => accountBrands[id].match.some((w) => words.has(w))) ?? null;
}

/**
 * What a card looks like. The color starts from the owner's pick, else the chosen brand, else the
 * brand in the name, else cash teal or slate, and is then tuned for each theme.
 */
export function cardLook(account: { name: string; type: string; logo: string; color?: string }): CardLook {
  const picked = parseLogo(account.logo);
  const brand = picked.brand ?? brandFromName(account.name);
  const source =
    account.color && isHexColor(account.color)
      ? account.color
      : brand
        ? accountBrands[brand].color
        : account.type === "CASH"
          ? plainCardColors.cash
          : plainCardColors.other;
  return { brand, network: picked.network, source, tuned: tuneCardColor(source) };
}
