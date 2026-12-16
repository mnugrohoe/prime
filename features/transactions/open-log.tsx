"use client";

import { useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import { defaultLocale, hasLocale, localizePath } from "@/lib/i18n/config";

/** An expense a fuel or service log made opens that log instead of this form (10: 3.4 #4, Q63). */
export function OpenLog({ sourceType, sourceAppId }: { sourceType: "FUEL_LOG" | "MAINTENANCE_LOG"; sourceAppId: string }) {
  const router = useRouter();
  const { locale } = useParams<{ locale?: string }>();
  useEffect(() => {
    router.push(`${localizePath(hasLocale(locale) ? locale : defaultLocale, sourceType === "FUEL_LOG" ? "/fuel" : "/maintenance")}?log=${sourceAppId}`);
  }, [router, locale, sourceType, sourceAppId]);
  return null;
}
