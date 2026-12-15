"use client";

import { usePathname } from "next/navigation";
import { BackLink } from "@/components/back-link";
import { localizePath, stripLocale, type Locale } from "@/lib/i18n/config";
import { backFor } from "./tab.rules";

/** The back link above a page reached from Profile or from Home's bell. Read behind Suspense: the path. */
export function PhoneBack({ locale, home, more }: { locale: Locale; home: string; more: string }) {
  const back = backFor(stripLocale(usePathname()));
  if (!back) return null;
  return (
    <div className="-mb-3 flex px-4 pt-1">
      <BackLink href={localizePath(locale, back === "home" ? "/dashboard" : "/more")} label={back === "home" ? home : more} />
    </div>
  );
}
