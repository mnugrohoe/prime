import { Fragment } from "react";
import { cn } from "cn";
import { Money } from "@/components/money";
import { accountBrands, cardLook } from "@/lib/account-brands";
import { logoSources } from "@/lib/account-logos";
import { BrandLogo } from "@/components/brand-logo";
import { cardNetworks } from "@/lib/card-networks";
import type { Currency } from "@/lib/domain";
import type { NumberFormat } from "@/lib/money";

// An account as a payment card (owner request 2026-12-05, DESIGN.md §9 "Account cards"): the bank's
// or wallet's color, a few soft shapes behind, the balance as the big number, and the card network's
// mark when one is set. Text stays at full strength: every color is checked at 4.5:1 or more.
// Optional extras (owner, 2026-12-05): the balance in IDR for another currency, and a thin bar for a
// savings target (named from the remarks) or a card's limit used.

/** A bar on the card: how far to a savings target, or how much of a card's limit is used. */
export interface CardProgress {
  label: string;
  /** 0 to 1; more is drawn full. */
  ratio: number;
  /** The percentage as text, e.g. "44,7%". */
  percent: string;
}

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

/**
 * The light shape under the logo, one per shape set (owner request 2026-12-06): a rounded tab, a wave and
 * an elliptical sweep, in a 104 × 72 box whose top and right run off the card. Each keeps the logo's
 * place (x 8..88, y 16..56) fully inside.
 */
export const logoShapes = [
  "M0 0H104V72H24Q0 72 0 48Z",
  "M0 0H104V70C78 60 35 78 0 64Z",
  "M0 0H104V72H48A48 24 0 0 1 0 48Z",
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
  converted,
  progress,
  className,
}: {
  account: AccountCardData;
  format: NumberFormat;
  /** "Balance", in the user's language. */
  label: string;
  typeLabel: string;
  /** A short last line: owner, limit left or target. */
  detail?: string | null;
  /** The balance in IDR for another currency, or "no rate", already formatted. */
  converted?: string | null;
  progress?: CardProgress | null;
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
          "--card-logo-bg": look.tuned.light.logoBg,
          "--card-logo-ink": look.tuned.light.logoInk,
          "--card-logo-bg-dark": look.tuned.dark.logoBg,
          "--card-logo-ink-dark": look.tuned.dark.logoInk,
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
          {converted && <span className="truncate text-xs font-medium tabular-nums">{converted}</span>}
        </div>
        {/* the logo's fixed place, so nothing moves while a logo loads */}
        <div className="relative isolate flex h-10 w-20 shrink-0 items-center justify-center">
          {/* one light shape in the card's hue under the whole place, run off the card's top and right edges;
              each path covers the 80 × 40 place (8..88, 16..56 in this box) and reaches 8 px toward the balance */}
          <svg
            aria-hidden
            viewBox="0 0 104 72"
            preserveAspectRatio="none"
            // anchored top right over the card's padding (16 px, 20 px from sm), 8 px left and 16 px below the place
            className="absolute -top-4 -right-4 -z-10 h-[calc(100%+2rem)] w-[calc(100%+1.5rem)] fill-(--card-logo-bg) sm:-top-5 sm:-right-5 sm:h-[calc(100%+2.25rem)] sm:w-[calc(100%+1.75rem)] dark:fill-(--card-logo-bg-dark)"
          >
            <path d={logoShapes[pick(account.appId)]} />
          </svg>
          <BrandLogo
            sources={logoSources(look)}
            alt={look.brand ? accountBrands[look.brand].label : (look.domain ?? typeLabel)}
            fallback={
              <span className="truncate px-1 font-heading text-sm font-bold tracking-tight text-(--card-logo-ink) dark:text-(--card-logo-ink-dark)">
                {look.brand ? accountBrands[look.brand].short : typeLabel}
              </span>
            }
          />
        </div>
      </div>
      {progress && (
        <div className="flex flex-col gap-1">
          <div className="flex items-baseline justify-between gap-3 text-xs font-medium">
            <span className="truncate">{progress.label}</span>
            <span className="shrink-0 tabular-nums">{progress.percent}</span>
          </div>
          {/* the bar is drawn in the card's ink, so it keeps the card's checked contrast */}
          <div
            role="meter"
            aria-label={progress.label}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(Math.min(1, Math.max(0, progress.ratio)) * 100)}
            aria-valuetext={progress.percent}
            className="h-1.5 overflow-hidden rounded-full bg-current/20"
          >
            <div
              className="h-full rounded-full bg-current"
              style={{ width: `${Math.min(1, Math.max(0, progress.ratio)) * 100}%` }}
            />
          </div>
        </div>
      )}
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
