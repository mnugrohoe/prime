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
import { cn } from "@/lib/utils";
import { localizePath, stripLocale, type Locale } from "@/lib/i18n/config";
import type { Messages } from "@/lib/i18n/messages";
import { navigations } from "./navigation-items";
import { Fragment } from "react";

export function Navigation({
  locale,
  messages,
}: {
  locale: Locale;
  messages: Messages["nav"];
}) {
  const route = stripLocale(usePathname());
  return navigations.map((nav, i) => {
    return (
      <Fragment key={nav.key}>
        <SidebarGroup>
          <SidebarGroupLabel className="uppercase">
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
                      className={cn(
                        "data-[active=true]:bg-sidebar-active data-[active=true]:text-sidebar-active-foreground relative overflow-hidden",
                        active &&
                          "bg-sidebar-primary/20 text-sidebar-primary before:absolute before:inset-0 before:rounded-lg before:bg-sidebar-primary before:content-[''] before:h-[50%] before:w-1 before:left-0 before:my-auto hover:bg-sidebar-primary/20 hover:text-sidebar-primary",
                      )}
                      render={<Link href={localizePath(locale, item.url)} />}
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
