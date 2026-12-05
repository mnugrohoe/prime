import { locale as rootLocale } from "next/root-params";
import { notFound } from "next/navigation";
import { defaultLocale, hasLocale, type Locale } from "./config";
import type { Messages } from "./messages";

export type { Messages };

// Server-only: next/root-params fails the build if imported by a Client Component.
// Client components receive the slice of messages they need as props.

type Partial<T> = { [K in keyof T]?: T[K] extends string ? string : Partial<T[K]> };

/** English under the locale's own strings: a key the translation lacks shows in English (Q84). */
function withFallback<T extends object>(base: T, own: Partial<T>): T {
  const out: Record<string, unknown> = { ...(base as Record<string, unknown>) };
  for (const [key, value] of Object.entries(own)) {
    const fallback = (base as Record<string, unknown>)[key];
    out[key] =
      value && typeof value === "object" && fallback && typeof fallback === "object"
        ? withFallback(fallback as object, value as object)
        : value;
  }
  return out as T;
}

const english = () => import("@/messages/en.json").then((module) => module.default);

/** A translation laid over English. The design-system page stays English in every language. */
const translated = (load: () => Promise<{ default: unknown }>) => async () =>
  withFallback(await english(), (await load()).default as Partial<Messages>);

const dictionaries = {
  en: english,
  id: translated(() => import("@/messages/id.json")),
  ko: translated(() => import("@/messages/ko.json")),
  ja: translated(() => import("@/messages/ja.json")),
  "zh-Hans": translated(() => import("@/messages/zh-Hans.json")),
  "zh-Hant": translated(() => import("@/messages/zh-Hant.json")),
} satisfies Record<Locale, () => Promise<Messages>>;

/** The current request's locale, read from the [locale] root segment. */
export async function getLocale(): Promise<Locale> {
  const value = await rootLocale();
  if (!hasLocale(value)) notFound();
  return value;
}

/**
 * Messages for a given locale, falling back to the default. For server actions and emails: a server
 * action has no [locale] segment, so getLocale() and getMessages() throw there. An email goes out in
 * the language of the person who receives it.
 */
export async function messagesFor(locale: string | null | undefined): Promise<Messages> {
  return dictionaries[locale && hasLocale(locale) ? locale : defaultLocale]();
}

/** Messages for the current request's locale. Pages and layouts only, never a server action. */
export async function getMessages(): Promise<Messages> {
  return dictionaries[await getLocale()]();
}
