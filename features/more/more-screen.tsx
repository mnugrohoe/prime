import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRightIcon } from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { moreNavigations } from "@/components/sidebar";
import { localizePath } from "@/lib/i18n/config";
import { getLocale, getMessages } from "@/lib/i18n/dictionaries";
import { settingsPath } from "@/lib/settings-sections";
import { getColorByString, getInitials } from "@/lib/utils";
import { logout, requireSession } from "@/features/auth";
import { MoreAccount } from "./more-account";

// Menu, was More, then Profile (owner request 2026-12-05, renamed 2026-12-08; Menu since 2026-12-17); every group sits in a card: on a phone the fourth tab opens this page instead of the sidebar.
// Your own settings come first: the profile card, then Your account and Household as a list (their
// names are long), then the app's pages as icon tiles by category like Home's shortcuts, then dark mode
// and Log out. Settings pages on a phone link back here.

const settingsGroups = new Set(["settings", "household", "developer"]);

export async function generateMetadata(): Promise<Metadata> {
  const { nav } = await getMessages();
  return { title: nav.tabs.more };
}

export async function MoreScreen() {
  const [user, messages, locale] = await Promise.all([requireSession(), getMessages(), getLocale()]);
  const { nav } = messages;
  const groups = moreNavigations(user.role);
  const settings = groups.filter((g) => settingsGroups.has(g.key));
  const pages = groups.filter((g) => !settingsGroups.has(g.key));
  const person = user.person ? messages.people[user.person] : "";
  const role = messages.roles[user.role];

  return (
    <div className="flex flex-col gap-6 p-4">
      <h1 className="font-heading text-xl font-semibold">{nav.tabs.more}</h1>

      <Link
        href={localizePath(locale, settingsPath("profile"))}
        className="flex min-h-16 items-center gap-3 rounded-2xl bg-secondary px-4 py-3 text-secondary-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <Avatar className="size-11">
          <AvatarFallback style={getColorByString(user.name).style}>{getInitials(user.name)}</AvatarFallback>
        </Avatar>
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="truncate font-medium">{user.name}</span>
          <span className="truncate text-xs text-muted-foreground">{[person, role].filter(Boolean).join(" · ")}</span>
        </span>
        <span className="sr-only">{nav.items.profile}</span>
        <ChevronRightIcon className="size-5 shrink-0 text-muted-foreground" aria-hidden />
      </Link>

      {settings.map((group) => (
        <section key={group.key} aria-labelledby={`more-${group.key}`} className="flex flex-col gap-2">
          <h2 id={`more-${group.key}`} className="px-1 text-xs font-medium text-muted-foreground uppercase">
            {nav.groups[group.key]}
          </h2>
          <ul className="flex flex-col divide-y rounded-xl border bg-card">
            {group.items.map((item) => (
              <li key={item.key}>
                <Link
                  href={localizePath(locale, item.url)}
                  className="flex min-h-12 items-center gap-3 px-3 py-2 text-sm outline-none first:rounded-t-xl last:rounded-b-xl hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset [&>svg:first-child]:size-5 [&>svg:first-child]:text-muted-foreground"
                >
                  {item.icon}
                  <span className="flex-1 truncate">{nav.items[item.key]}</span>
                  <ChevronRightIcon className="size-4 text-muted-foreground" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}

      {pages.map((group) => (
        <section key={group.key} aria-labelledby={`more-${group.key}`} className="flex flex-col gap-2">
          <h2 id={`more-${group.key}`} className="px-1 text-xs font-medium text-muted-foreground uppercase">
            {nav.groups[group.key]}
          </h2>
          <ul className="grid grid-cols-4 gap-2 rounded-xl border bg-card px-2 py-3">
            {group.items.map((item) => (
              <li key={item.key}>
                <Link
                  href={localizePath(locale, item.url)}
                  className="group/tile flex flex-col items-center gap-1.5 rounded-xl py-1 text-center text-xs outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <span className="flex size-12 items-center justify-center rounded-2xl bg-secondary text-secondary-foreground transition-colors group-hover/tile:bg-accent [&_svg]:size-5">
                    {item.icon}
                  </span>
                  <span className="line-clamp-2">{nav.items[item.key]}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}

      <MoreAccount locale={locale} t={messages.user} logoutAction={logout} />
    </div>
  );
}
