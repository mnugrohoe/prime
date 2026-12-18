"use client";

import { activeTab } from "./tab.rules";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { CircleUserRoundIcon, HouseIcon, ListIcon, MessageCircleIcon, WalletIcon } from "lucide-react";
import { cn } from "cn";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { getColorByString, getInitials } from "@/lib/utils";
import { localizePath, stripLocale, type Locale } from "@/lib/i18n/config";
import type { Messages } from "@/lib/i18n/messages";

// The phone tab bar (F10, docs/02-DESIGN.md §3.1): the pages used every day, and More for the rest,
// a page with every page, your settings and the account actions (features/more; the phone has no sidebar). Only built pages
// are tabs (DESIGN.md §9); Bills and Assets join when their pages ship. Owner 2026-12-08 (audit 011): a
// larger icon over a small caption, and Profile shows your avatar.

export type TabBarText = Pick<Messages["nav"]["items"], "dashboard" | "transactions" | "chat"> & {
  money: string;
  more: string;
  label: string;
};

const tabs = [
  { key: "dashboard", url: "/dashboard", icon: <HouseIcon /> },
  { key: "transactions", url: "/transactions", icon: <ListIcon /> },
  // the Assistant sits in the middle, raised like a notch (owner 2026-12-16): the thumb reaches it first
  { key: "chat", url: "/chat", icon: <MessageCircleIcon /> },
  // Money holds Accounts, Budget, Recurring and Debts as a row of tabs at the top of each (audit 014 D2, owner 2026-12-18)
  { key: "money", url: "/accounts", icon: <WalletIcon /> },
  // Menu (was More, then Profile 2026-12-08, Menu 2026-12-17 with the owner's leave: it holds the pages and settings, not only the profile): your profile, the settings and every page; Settings counts as it
  { key: "more", url: "/more", icon: <CircleUserRoundIcon /> },
] as const;

const itemClass =
  "group/tab flex min-h-[calc(4rem-1px)] min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-lg text-xs text-muted-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring";
// the icon sits in a pill that fills for the active tab, like the sidebar's active item
const pillClass =
  "relative flex h-8 w-14 items-center justify-center rounded-full transition-colors [&_svg]:size-6 group-hover/tab:bg-sidebar-accent group-aria-[current=page]/tab:bg-sidebar-active group-aria-[current=page]/tab:text-sidebar-active-foreground";

type TabBarProps = {
  locale: Locale;
  text: TabBarText;
  /** Your name, for the Profile tab's avatar. */
  userName?: string;
  /** Reads how many notifications are unread, for the Home tab's badge (audit 014 N5); read again as the path changes. */
  unread?: () => Promise<number>;
};

export function TabBar({ unread, ...props }: TabBarProps) {
  return (
    <Suspense fallback={<Tabs {...props} route="" fixed />}>
      <RoutedTabs unread={unread} {...props} />
    </Suspense>
  );
}

function RoutedTabs({ unread, ...props }: TabBarProps) {
  const path = usePathname();
  const [count, setCount] = useState(0);
  useEffect(() => {
    if (!unread) return;
    let current = true;
    const read = () => void unread().then((n) => current && setCount(n)).catch(() => undefined);
    read();
    // a notice read on another page or device: look again when the app comes back
    document.addEventListener("visibilitychange", read);
    return () => {
      current = false;
      document.removeEventListener("visibilitychange", read);
    };
  }, [unread, path]);
  return <Tabs {...props} route={stripLocale(path)} fixed unread={count} />;
}

/** The bar in place, for the design system page: not fixed, Home active. */
export function TabBarPreview({ locale, text, userName }: TabBarProps) {
  return <Tabs locale={locale} text={text} userName={userName} route="/dashboard" className="static w-full rounded-xl border" />;
}

function Tabs({
  locale,
  text,
  userName,
  route,
  fixed,
  className,
  unread = 0,
}: {
  locale: Locale;
  text: TabBarText;
  userName?: string;
  route: string;
  /** The real bar: marked so globals.css can lift toasts above it. */
  fixed?: boolean;
  className?: string;
  unread?: number;
}) {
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
          const active = activeTab(route) === tab.key;
          if (tab.key === "chat") {
            return (
              <li key={tab.key} className="flex flex-1 justify-center">
                <Link
                  href={localizePath(locale, tab.url)}
                  aria-current={active ? "page" : undefined}
                  className="group/tab -mt-4 flex min-w-0 flex-col items-center gap-0.5 text-xs text-muted-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring aria-[current=page]:font-medium aria-[current=page]:text-sidebar-active-foreground"
                >
                  <span className="flex size-14 items-center justify-center rounded-full border-4 border-sidebar bg-primary text-primary-foreground shadow-float transition-transform group-active/tab:scale-95 group-aria-[current=page]/tab:ring-2 group-aria-[current=page]/tab:ring-sidebar-active-foreground [&_svg]:size-7">
                    {tab.icon}
                  </span>
                  <span className="max-w-full truncate px-0.5">{text.chat}</span>
                </Link>
              </li>
            );
          }
          return (
            <li key={tab.key} className="flex flex-1">
              <Link
                href={localizePath(locale, tab.url)}
                aria-current={active ? "page" : undefined}
                className={cn(itemClass, active && "font-medium text-sidebar-active-foreground")}
              >
                <span className={pillClass}>
                  {tab.key === "more" && userName ? (
                    <Avatar className={cn("size-7", active && "ring-2 ring-sidebar-active-foreground")}>
                      <AvatarFallback className="text-xs" style={getColorByString(userName).style}>
                        {getInitials(userName)}
                      </AvatarFallback>
                    </Avatar>
                  ) : (
                    tab.icon
                  )}
                  {tab.key === "dashboard" && unread > 0 && (
                    <span className="absolute top-0 right-2.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-foreground px-1 text-[10px] leading-none font-medium text-background tabular-nums">
                      {unread > 9 ? "9+" : unread}
                    </span>
                  )}
                </span>
                <span className="max-w-full truncate px-0.5">{text[tab.key]}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
