"use client";

import {
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar";
import Link from "next/link";
import { Separator } from "../ui/separator";
import { usePathname } from "next/navigation";
import { localizePath, stripLocale, type Locale } from "@/lib/i18n/config";
import type { Messages } from "@/lib/i18n/messages";
import { visibleNavigations } from "./navigation-items";
import type { Role } from "@/lib/roles";
import { Fragment, Suspense } from "react";

type NavigationProps = { locale: Locale; messages: Messages["nav"]; role: Role };

/**
 * The menu with the current page marked. The path is read behind Suspense, so routes whose params are
 * only known at request time (an account's page) still prerender; until then no item is marked.
 */
export function Navigation(props: NavigationProps) {
  return (
    <Suspense fallback={<NavigationGroups {...props} route="" />}>
      <RoutedNavigation {...props} />
    </Suspense>
  );
}

function RoutedNavigation(props: NavigationProps) {
  return <NavigationGroups {...props} route={stripLocale(usePathname())} />;
}

function NavigationGroups({ locale, messages, role, route }: NavigationProps & { route: string }) {
  const navigations = visibleNavigations(role, route);
  return navigations.map((nav, i) => {
    return (
      <Fragment key={nav.key}>
        <SidebarGroup>
          {/* uppercase sets group names apart from the items below at the same size (DESIGN.md §9) */}
          <SidebarGroupLabel className={nav.hiddenLabel ? "sr-only" : "uppercase"}>
            {messages.groups[nav.key]}
          </SidebarGroupLabel>
          <SidebarGroupContent className="flex flex-col gap-2">
            <SidebarMenu>
              {nav.items.map((item) => {
                const title = messages.items[item.key];
                const active = [item.url, ...(item.also ?? [])].some((url) => route === url || route.startsWith(`${url}/`));
                return (
                  <SidebarMenuItem key={item.key}>
                    <SidebarMenuButton
                      tooltip={title}
                      isActive={active}
                      // 44 px rows in the phone sheet (DESIGN.md §5); desktop keeps the compact 36 px
                      // active: tinted fill plus a 3 px left stripe, the owner's pick from the Figma draft (DESIGN.md §9)
                      className="relative in-data-[mobile=true]:h-11 data-active:before:absolute data-active:before:inset-y-1/4 data-active:before:left-0 data-active:before:w-0.75 data-active:before:rounded-r-[3px] data-active:before:bg-sidebar-primary data-active:before:content-['']"
                      render={
                        <Link
                          href={localizePath(locale, item.url)}
                          aria-current={active ? "page" : undefined}
                        />
                      }
                    >
                      {item.icon}
                      <span>{title}</span>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                );
              })}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
        {i !== navigations.length - 1 && (
          <Separator className="hidden group-data-[state=collapsed]:block bg-sidebar-border" />
        )}
      </Fragment>
    );
  });
}
