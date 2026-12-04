"use client";

import Image from "next/image";
import {
  SidebarMenu,
  SidebarMenuItem,
  SidebarMenuButton,
  useSidebar,
  SidebarTrigger,
} from "../ui/sidebar";
import type { Messages } from "@/lib/i18n/messages";

export default function AppSidebarHeader({ app }: { app: Messages["app"] }) {
  const { toggleSidebar } = useSidebar();
  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <SidebarMenuButton
          className="data-[slot=sidebar-menu-button]:p-1.5!"
          onClick={toggleSidebar}
        >
          <Image
            src="/img/prime-logo.avif"
            alt={app.name}
            width={32}
            height={32}
          />

          <div className="grid flex-1 text-left text-sm leading-tight">
            <span className="truncate font-medium">{app.name}</span>
            <span className="truncate text-xs text-muted-foreground">
              {app.tagline}
            </span>
          </div>
          <SidebarTrigger />
        </SidebarMenuButton>
      </SidebarMenuItem>
    </SidebarMenu>
  );
}
