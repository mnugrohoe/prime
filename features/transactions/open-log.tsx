"use client";

import { useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import { defaultLocale, hasLocale, localizePath } from "@/lib/i18n/config";

/** An expense a service log made opens that log instead of this form (10: 3.4 #4, Q63). */
export function OpenLog({ sourceAppId }: { sourceAppId: string }) {
  const router = useRouter();
  const { locale } = useParams<{ locale?: string }>();
  useEffect(() => {
    router.push(`${localizePath(hasLocale(locale) ? locale : defaultLocale, "/maintenance")}?log=${sourceAppId}`);
  }, [router, locale, sourceAppId]);
  return null;
}
