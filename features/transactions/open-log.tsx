"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { defaultLocale, hasLocale, localizePath } from "@/lib/i18n/config";

/**
 * The way from an expense to the fuel or service log that made it, where it is changed (10: 3.4 #4, Q63).
 * A button, not a redirect: the entry's own form stays open to read (owner 2026-12-17).
 */
export function OpenLog({ sourceType, sourceAppId, label }: { sourceType: "FUEL_LOG" | "MAINTENANCE_LOG"; sourceAppId: string; label: string }) {
  const { locale } = useParams<{ locale?: string }>();
  return (
    <Button variant="outline" size="sm" className="self-start" render={<Link href={`${localizePath(hasLocale(locale) ? locale : defaultLocale, sourceType === "FUEL_LOG" ? "/fuel" : "/maintenance")}?log=${sourceAppId}`} />} nativeButton={false}>
      {label}
    </Button>
  );
}
