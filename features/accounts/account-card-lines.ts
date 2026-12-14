import type { CardProgress } from "@/components/account-card";
import type { Messages } from "@/lib/i18n/messages";
import { formatMoney, type NumberFormat } from "@/lib/money";
import type { AccountWithBalance } from "./account.rules";

// The extra lines on an account's card (owner, 2026-12-05, DESIGN.md §9): the same on Accounts, an
// account's page and Home. A savings target is named from the first line of the remarks.

/** "44,7%" under 100, "104%" over; one decimal below 10 % so a small share is still visible. */
function percentText(ratio: number, format: NumberFormat): string {
  const value = ratio * 100;
  const digits = Math.abs(value) < 10 && value !== 0 ? 1 : 0;
  return `${value.toLocaleString(format === "id" ? "id-ID" : "en-US", { maximumFractionDigits: digits })}%`;
}

/** The goal's name: the first line of the remarks, cut short, or "Target". */
function goalName(remarks: string, fallback: string): string {
  const line = remarks.split("\n")[0]?.trim() ?? "";
  if (!line) return fallback;
  return line.length > 32 ? `${line.slice(0, 31)}…` : line;
}

export function cardProgress(account: AccountWithBalance, t: Messages["accounts"], format: NumberFormat): CardProgress | null {
  if (account.type === "SAVINGS" && account.target !== null && account.target > 0) {
    const ratio = account.balance / account.target;
    return { label: goalName(account.remarks, t.goal), ratio, percent: percentText(ratio, format) };
  }
  if (account.type === "CREDIT_CARD" && account.creditLimit !== null && account.creditLimit > 0) {
    // spending makes a card's balance negative; a positive balance is money paid in ahead
    const ratio = Math.max(0, account.installments - account.balance) / account.creditLimit;
    return { label: t.limitUsed, ratio, percent: percentText(ratio, format) };
  }
  return null;
}

/** The balance in IDR for an account in another currency, or "no rate"; null for IDR. */
export function convertedLine(account: AccountWithBalance, t: Messages["accounts"], format: NumberFormat): string | null {
  if (account.currency === "IDR") return null;
  return account.balanceIdr === null ? t.noRate.replace("{currency}", account.currency) : formatMoney(account.balanceIdr, "IDR", format);
}

/** Everything the card shows beyond the account itself. */
export function cardLines(account: AccountWithBalance, messages: Messages, format: NumberFormat, remaining: string | null) {
  const t = messages.accounts;
  return {
    detail: [account.person ? messages.people[account.person] : null, remaining].filter(Boolean).join(" · ") || null,
    converted: convertedLine(account, t, format),
    progress: cardProgress(account, t, format),
  };
}
