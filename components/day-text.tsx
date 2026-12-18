"use client";

import * as React from "react";
import { dayText } from "@/lib/dates";

// The reader's Intl locale for dates written in text (lib/dates dayText). The root layout hands it down
// once, so a list or a panel needs no prop for it. Outside a provider (a test, a specimen) it is en-GB.
const DayLocaleContext = React.createContext("en-GB");

export function DayLocaleProvider({ locale, children }: { locale: string; children: React.ReactNode }) {
  return <DayLocaleContext.Provider value={locale}>{children}</DayLocaleContext.Provider>;
}

/** The reader's Intl locale for dates. */
export function useDayLocale(): string {
  return React.useContext(DayLocaleContext);
}

/** Writes a day in words in the reader's language: "25 Des 2026". */
export function useDayText(): (value: Date | string) => string {
  const locale = useDayLocale();
  return React.useCallback((value: Date | string) => dayText(value, locale), [locale]);
}
