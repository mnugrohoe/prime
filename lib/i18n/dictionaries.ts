import { locale as rootLocale } from "next/root-params";
import { notFound } from "next/navigation";
import { hasLocale, type Locale } from "./config";
import type { Messages } from "./messages";

export type { Messages };

// Server-only: next/root-params fails the build if imported by a Client Component.
// Client components receive the slice of messages they need as props.

const dictionaries = {
  en: () => import("@/messages/en.json").then((module) => module.default),
} satisfies Record<Locale, () => Promise<Messages>>;

/** The current request's locale, read from the [locale] root segment. */
export async function getLocale(): Promise<Locale> {
  const value = await rootLocale();
  if (!hasLocale(value)) notFound();
  return value;
}

/** Messages for the current request's locale. */
export async function getMessages(): Promise<Messages> {
  return dictionaries[await getLocale()]();
}
