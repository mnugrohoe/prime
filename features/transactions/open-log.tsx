"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { buttonVariants } from "@/components/ui/button";
import { SheetClose } from "@/components/ui/sheet";
import { defaultLocale, hasLocale, localizePath } from "@/lib/i18n/config";

/**
 * The way from an expense to the fuel or service log that made it, where it is changed (10: 3.4 #4, Q63).
 * A button, not a redirect: the entry's own form stays open to read (owner 2026-12-17). It closes the sheet on the
 * way out, so coming back to Transactions does not find it open again.
 */
export function OpenLog({ sourceType, sourceAppId, label }: { sourceType: "FUEL_LOG" | "MAINTENANCE_LOG"; sourceAppId: string; label: string }) {
  const { locale } = useParams<{ locale?: string }>();
  return (
    <SheetClose nativeButton={false} render={<Link href={`${localizePath(hasLocale(locale) ? locale : defaultLocale, sourceType === "FUEL_LOG" ? "/fuel" : "/maintenance")}?log=${sourceAppId}`} />} className={buttonVariants({ variant: "outline", size: "sm", className: "self-start" })}>
      {label}
    </SheetClose>
  );
}
