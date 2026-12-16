import "server-only";
import { cookies } from "next/headers";
import { isLinked, telegramReady } from "@/features/telegram";
import { listModels, PRIME_MODEL, type ModelOption } from "@/features/assistant";
import { getLocale, getMessages } from "@/lib/i18n/dictionaries";
import { intlLocales, localizePath } from "@/lib/i18n/config";
import type { NumberFormat } from "@/lib/money";
import { listAccounts } from "@/features/accounts";
import { canAccess } from "@/lib/roles";
import { requireAccess } from "@/features/auth";
import { fullName, isGroup, listCategories } from "@/features/categories";
import { findUserSettings } from "@/features/users";
import { dayKey } from "./chat.days";
import { MODEL_COOKIE } from "./chat.model-cookie";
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
  /** Null for a member: the review page is for Developers. */
  reviewHref: string | null;
  /** Admins and Developers can export their chat to a file. */
  canExport: boolean;
  /** What the chips under a saved reply offer. */
  /** The models the member can pick (empty without a key: the selector is then hidden) and the one picked before. */
  models: ModelOption[];
  model: string;
  /** Null when Telegram is not set up here; else whether this member linked a chat. */
  telegram: { linked: boolean } | null;
  choices: { accounts: { appId: string; name: string }[]; categories: { appId: string; name: string }[] };
}

/** The chat's data for either layout. Developers only while it is a beta (owner 2026-12-15). */
export async function loadChat(): Promise<ChatData> {
  const user = await requireAccess("member");
  const [messages, texts, settings, locale, accounts, categories, models, jar] = await Promise.all([
    readMessages(user.id),
    getMessages(),
    findUserSettings(user.id),
    getLocale(),
    listAccounts(),
    listCategories(),
    listModels(),
    cookies(),
  ]);
  const picked = jar.get(MODEL_COOKIE)?.value ?? PRIME_MODEL;
  return {
    messages,
    text: texts.chat,
    format: (settings?.numberFormat ?? "id") as NumberFormat,
    timeZone: user.timezone,
    intlLocale: intlLocales[locale],
    today: dayKey(new Date(), user.timezone),
    canExport: canAccess(user.role, "admin"),
    reviewHref: canAccess(user.role, "developer") ? localizePath(locale, "/chat/review") : null,
    telegram: telegramReady() && canAccess(user.role, "developer") ? { linked: await isLinked(user.id).catch(() => false) } : null,
    models,
    model: models.some((m) => m.id === picked) ? picked : PRIME_MODEL,
    choices: {
      accounts: accounts.filter((a) => a.active).map((a) => ({ appId: a.appId, name: a.name })),
      categories: categories.filter((c) => c.active && !isGroup(c, categories)).map((c) => ({ appId: c.appId, name: fullName(c, categories) })),
    },
  };
}
