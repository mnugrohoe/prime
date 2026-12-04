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
import { Fragment } from "react";

export function Navigation({
  locale,
  messages,
  isAdmin,
}: {
  locale: Locale;
  messages: Messages["nav"];
  isAdmin: boolean;
}) {
  const route = stripLocale(usePathname());
  const navigations = visibleNavigations(isAdmin, route);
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
                const active =
                  route === item.url || route.startsWith(`${item.url}/`);
                return (
                  <SidebarMenuItem key={item.key}>
                    <SidebarMenuButton
                      tooltip={title}
                      isActive={active}
                      // 44 px rows in the phone sheet (DESIGN.md §5); desktop keeps the compact 36 px
                      // active: tinted fill plus a 3 px left stripe, the owner's pick from the Figma draft (DESIGN.md §9)
                      className="relative max-md:h-11 data-active:before:absolute data-active:before:inset-y-1/4 data-active:before:left-0 data-active:before:w-[3px] data-active:before:rounded-r-[3px] data-active:before:bg-sidebar-primary data-active:before:content-['']"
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
