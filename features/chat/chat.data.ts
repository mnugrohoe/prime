import "server-only";
import { getLocale, getMessages } from "@/lib/i18n/dictionaries";
import { intlLocales, localizePath } from "@/lib/i18n/config";
import type { NumberFormat } from "@/lib/money";
import { listAccounts } from "@/features/accounts";
import { requireAccess } from "@/features/auth";
import { fullName, isGroup, listCategories } from "@/features/categories";
import { findUserSettings } from "@/features/users";
import { dayKey } from "./chat.days";
import { readMessages, type ChatMessage } from "./chat.store";

export interface ChatData {
  messages: ChatMessage[];
  text: Awaited<ReturnType<typeof getMessages>>["chat"];
  format: NumberFormat;
  /** The member's time zone and Intl locale: every time and day on screen is written with them. */
  timeZone: string;
  intlLocale: string;
  /** Today as `yyyy-MM-dd` in that zone, read once on the server so the first paint matches. */
  today: string;
  /** The review page (C7b) in the member's language. */
  reviewHref: string;
  /** What the chips under a saved reply offer. */
  choices: { accounts: { appId: string; name: string }[]; categories: { appId: string; name: string }[] };
}

/** The chat's data for either layout. Developers only while it is a beta (owner 2026-12-15). */
export async function loadChat(): Promise<ChatData> {
  const user = await requireAccess("developer");
  const [messages, texts, settings, locale, accounts, categories] = await Promise.all([
    readMessages(user.id),
    getMessages(),
    findUserSettings(user.id),
    getLocale(),
    listAccounts(),
    listCategories(),
  ]);
  return {
    messages,
    text: texts.chat,
    format: (settings?.numberFormat ?? "id") as NumberFormat,
    timeZone: user.timezone,
    intlLocale: intlLocales[locale],
    today: dayKey(new Date(), user.timezone),
    reviewHref: localizePath(locale, "/chat/review"),
    choices: {
      accounts: accounts.filter((a) => a.active).map((a) => ({ appId: a.appId, name: a.name })),
      categories: categories.filter((c) => c.active && !isGroup(c, categories)).map((c) => ({ appId: c.appId, name: fullName(c, categories) })),
    },
  };
}
