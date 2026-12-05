"use client";

import Image from "next/image";
import Link from "next/link";
import { SidebarTrigger } from "../ui/sidebar";
import type { Messages } from "@/lib/i18n/messages";

// Logo and menu toggle side by side (DESIGN.md §6): the horizontal logo when the sidebar is open,
// the mark above the toggle when it is collapsed to icons. The image is the only "Prime" a
// screen reader hears.
export default function AppSidebarHeader({
  homeHref,
  app,
  toggleLabel,
}: {
  homeHref: string;
  app: Messages["app"];
  toggleLabel: string;
}) {
  return (
    <div className="flex items-center justify-between gap-2 px-1 py-1 group-data-[collapsible=icon]:flex-col group-data-[collapsible=icon]:px-0">
      <Link
        href={homeHref}
        className="rounded-lg outline-hidden focus-visible:ring-2 focus-visible:ring-sidebar-ring group-data-[collapsible=icon]:hidden"
      >
        <Image
          src="/img/prime-logo-horizontal.avif"
          alt={app.name}
          width={116}
          height={32}
          priority
        />
      </Link>
      <Link
        href={homeHref}
        className="hidden rounded-lg outline-hidden focus-visible:ring-2 focus-visible:ring-sidebar-ring group-data-[collapsible=icon]:block"
      >
        <Image src="/img/prime-logo.avif" alt={app.name} width={29} height={32} />
      </Link>
      <SidebarTrigger label={toggleLabel} className="in-data-[mobile=true]:size-11" />
    </div>
  );
}
