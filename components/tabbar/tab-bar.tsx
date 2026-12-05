"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense } from "react";
import { ArrowLeftRightIcon, HouseIcon, MenuIcon, WalletIcon } from "lucide-react";
import { cn } from "cn";
import { useSidebar } from "@/components/ui/sidebar";
import { localizePath, stripLocale, type Locale } from "@/lib/i18n/config";
import type { Messages } from "@/lib/i18n/messages";

// The phone tab bar (F10, docs/02-DESIGN.md §3.1): the pages used every day, and More for the rest,
// which opens the sidebar sheet with every page, Settings and the account menu. Only built pages
// are tabs (DESIGN.md §9); Bills and Assets join when their pages ship.

export type TabBarText = Pick<Messages["nav"]["items"], "dashboard" | "transactions" | "accounts"> & {
  more: string;
  label: string;
};

const tabs = [
  { key: "dashboard", url: "/dashboard", icon: <HouseIcon /> },
  { key: "transactions", url: "/transactions", icon: <ArrowLeftRightIcon /> },
  { key: "accounts", url: "/accounts", icon: <WalletIcon /> },
] as const;

const itemClass =
  "group/tab flex min-h-14 min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-lg text-sm text-muted-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring";
// the icon sits in a pill that fills for the active tab, like the sidebar's active item
const pillClass =
  "flex h-8 w-14 items-center justify-center rounded-full transition-colors [&_svg]:size-5 group-hover/tab:bg-sidebar-accent group-aria-[current=page]/tab:bg-sidebar-active group-aria-[current=page]/tab:text-sidebar-active-foreground";

export function TabBar(props: { locale: Locale; text: TabBarText }) {
  return (
    <Suspense fallback={<Tabs {...props} route="" fixed />}>
      <RoutedTabs {...props} />
    </Suspense>
  );
}

function RoutedTabs(props: { locale: Locale; text: TabBarText }) {
  return <Tabs {...props} route={stripLocale(usePathname())} fixed />;
}

/** The bar in place, for the design system page: not fixed, Home active. */
export function TabBarPreview({ locale, text }: { locale: Locale; text: TabBarText }) {
  return <Tabs locale={locale} text={text} route="/dashboard" className="static w-full rounded-xl border" />;
}

function Tabs({
  locale,
  text,
  route,
  fixed,
  className,
}: {
  locale: Locale;
  text: TabBarText;
  route: string;
  /** The real bar: marked so globals.css can lift toasts above it. */
  fixed?: boolean;
  className?: string;
}) {
  const { openMobile, setOpenMobile } = useSidebar();
  return (
    <nav
      aria-label={text.label}
      data-tab-bar={fixed ? "" : undefined}
      className={cn(
        "fixed inset-x-0 bottom-0 z-20 border-t bg-sidebar pb-[env(safe-area-inset-bottom)] text-sidebar-foreground",
        className,
      )}
    >
      <ul className="flex px-2">
        {tabs.map((tab) => {
          const active = route === tab.url || route.startsWith(`${tab.url}/`);
          return (
            <li key={tab.key} className="flex flex-1">
              <Link
                href={localizePath(locale, tab.url)}
                aria-current={active ? "page" : undefined}
                className={cn(itemClass, active && "font-medium text-sidebar-active-foreground")}
              >
                <span className={pillClass}>{tab.icon}</span>
                <span className="max-w-full truncate px-0.5">{text[tab.key]}</span>
              </Link>
            </li>
          );
        })}
        <li className="flex flex-1">
          <button
            type="button"
            onClick={() => setOpenMobile(!openMobile)}
            aria-expanded={openMobile}
            className={itemClass}
          >
            <span className={pillClass}>
              <MenuIcon />
            </span>
            <span className="max-w-full truncate px-0.5">{text.more}</span>
          </button>
        </li>
      </ul>
    </nav>
  );
}
