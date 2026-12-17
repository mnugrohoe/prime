"use client";

import * as React from "react";

import { Navigation } from "./navigation";
import { searchEntries, visibleNavigations } from "./navigation-items";
import { NavSearchDialog } from "./nav-search";
import { localizePath } from "@/lib/i18n/config";
import { NavUser, type SidebarUser } from "./nav-user";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
} from "@/components/ui/sidebar";
import AppSidebarHeader from "./app-sidebar-header";
import { Separator } from "../ui/separator";
import type { Locale } from "@/lib/i18n/config";
import type { Messages } from "@/lib/i18n/messages";
import type { Role } from "@/lib/roles";

export interface AppSidebarProps
  extends React.ComponentProps<typeof Sidebar> {
  locale: Locale;
  /** Localized home path, where the logo leads. */
  homeHref: string;
  messages: Pick<Messages, "app" | "nav" | "user">;
  /** The signed-in user, or null while the session is loading. */
  user: SidebarUser | null;
  /** Decides which items show; MEMBER while the session is loading. */
  role?: Role;
  /** Server action that signs out. */
  logoutAction: (formData: FormData) => Promise<void>;
}

export function AppSidebar({
  locale,
  homeHref,
  messages,
  user,
  role = "MEMBER",
  logoutAction,
  ...props
}: AppSidebarProps) {
  // the household's settings also sit under the profile (owner 2026-12-17); none for a plain member
  const household = (visibleNavigations(role, "/settings").find((g) => g.key === "household")?.items ?? []).map((item) => ({
    href: localizePath(locale, item.url),
    label: messages.nav.items[item.key],
    icon: item.icon,
  }));
  return (
    <Sidebar collapsible="icon" {...props}>
      <SidebarHeader>
        <AppSidebarHeader homeHref={homeHref} app={messages.app} toggleLabel={messages.nav.toggleSidebar} />
        <NavSearchDialog entries={searchEntries(role, messages.nav, (url) => localizePath(locale, url))} text={messages.nav.search} />
      </SidebarHeader>
      <Separator />
      <SidebarContent className="group-data-[state=collapsed]:overflow-y-auto">
        <Navigation locale={locale} messages={messages.nav} role={role} />
      </SidebarContent>
      <Separator />
      <SidebarFooter>
        <NavUser household={{ title: messages.nav.groups.household, links: household }} profileLabel={messages.nav.items.profile} locale={locale} messages={messages.user} user={user} logoutAction={logoutAction} />
      </SidebarFooter>
    </Sidebar>
  );
}
