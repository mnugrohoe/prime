import { Fragment } from "react";
import { cn } from "cn";
import { Money } from "@/components/money";
import { accountBrands, cardLook } from "@/lib/account-brands";
import { cardNetworks } from "@/lib/card-networks";
import type { Currency } from "@/lib/domain";
import type { NumberFormat } from "@/lib/money";

// An account as a payment card (owner request 2026-12-05, DESIGN.md §9 "Account cards"): the bank's
// or wallet's color, a few soft shapes behind, the balance as the big number, and the card network's
// mark when one is set. Text stays at full strength: every color is checked at 4.5:1 or more.

export interface AccountCardData {
  appId: string;
  name: string;
  type: string;
  logo: string;
  /** The owner's color, or "" (lib/account-brands.ts picks). */
  color?: string;
  currency: Currency;
  balance: number;
}

/** Three shape sets, picked from the account id so cards of one bank still differ a little. */
const shapes = [
  (
    <Fragment key="shapes-0">
      <circle cx="300" cy="10" r="120" fill="#000" fillOpacity="0.14" />
      <circle cx="30" cy="240" r="130" fill="#000" fillOpacity="0.1" />
    </Fragment>
  ),
  (
    <Fragment key="shapes-1">
      <circle cx="330" cy="200" r="150" fill="#000" fillOpacity="0.12" />
      <circle cx="250" cy="-40" r="90" fill="none" stroke="#fff" strokeOpacity="0.1" strokeWidth="22" />
    </Fragment>
  ),
  (
    <Fragment key="shapes-2">
      <path d="M-20 150 C 80 90, 180 230, 360 130 L 360 240 L -20 240 Z" fill="#000" fillOpacity="0.12" />
      <circle cx="310" cy="30" r="70" fill="#fff" fillOpacity="0.08" />
    </Fragment>
  ),
];

function pick(id: string): number {
  let sum = 0;
  for (const ch of id) sum = (sum + ch.charCodeAt(0)) % 997;
  return sum % shapes.length;
}

export function AccountCard({
  account,
  format,
  label,
  typeLabel,
  detail,
  className,
}: {
  account: AccountCardData;
  format: NumberFormat;
  /** "Balance", in the user's language. */
  label: string;
  typeLabel: string;
  /** A short last line: owner, limit left or target. */
  detail?: string | null;
  className?: string;
}) {
  const look = cardLook(account);
  const network = look.network ? cardNetworks[look.network] : null;
  return (
    <div
      className={cn(
        "relative isolate flex aspect-[1.586] w-full flex-col justify-between overflow-hidden rounded-2xl p-4 sm:p-5",
        // tuned per theme, never the raw color (lib/card-color.ts)
        "bg-(--card-bg) text-(--card-ink) dark:bg-(--card-bg-dark) dark:text-(--card-ink-dark)",
        className,
      )}
      style={
        {
          "--card-bg": look.tuned.light.bg,
          "--card-ink": look.tuned.light.ink,
          "--card-bg-dark": look.tuned.dark.bg,
          "--card-ink-dark": look.tuned.dark.ink,
        } as React.CSSProperties
      }
    >
      <svg aria-hidden viewBox="0 0 340 214" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 -z-10 size-full">
        {shapes[pick(account.appId)]}
      </svg>
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-0.5">
          <span className="text-xs font-medium">{label}</span>
          <Money
            amount={account.balance}
            currency={account.currency}
            format={format}
            className="truncate font-heading text-xl leading-tight font-semibold sm:text-2xl"
          />
        </div>
        <span className="shrink-0 font-heading text-base font-bold tracking-tight">
          {look.brand ? accountBrands[look.brand].short : typeLabel}
        </span>
      </div>
      <div className="flex items-end justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-0.5">
          <span className="truncate text-sm font-semibold">{account.name}</span>
          <span className="truncate text-xs font-medium">{detail ?? typeLabel}</span>
        </div>
        {network && (
          <svg role="img" aria-label={network.label} viewBox="0 0 24 24" className="size-8 shrink-0 fill-current">
            <path d={network.path} />
          </svg>
        )}
      </div>
    </div>
  );
}
