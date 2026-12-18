"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "cn";
import { localizePath, stripLocale, type Locale } from "@/lib/i18n/config";
import { MONEY_PAGES } from "./tab.rules";

/**
 * The Money tab's row of tabs on a phone (audit 014 D2, owner 2026-12-18): Accounts, Budget, Recurring and
 * Debts are one place with four views, not four pages found through Menu. Shown only on the four list
 * pages, not on an account's own page, so a detail page keeps its back link. Underlined, as every tab row
 * (DESIGN.md §9). Read behind Suspense: the path.
 */
export function MoneyNav({ locale, label, names }: { locale: Locale; label: string; names: Record<"accounts" | "budget" | "recurring" | "debts", string> }) {
  const route = stripLocale(usePathname());
  if (!MONEY_PAGES.includes(route)) return null;
  return (
    <nav aria-label={label} className="px-4 pt-3">
      <ul className="flex border-b">
        {MONEY_PAGES.map((url) => {
          const key = url.slice(1) as keyof typeof names;
          const active = route === url;
          return (
            <li key={url} className="flex-1">
              <Link
                href={localizePath(locale, url)}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "-mb-px flex min-h-11 items-center justify-center truncate border-b-2 border-transparent px-1 text-sm text-muted-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  active && "border-primary font-medium text-foreground",
                )}
              >
                {names[key]}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
