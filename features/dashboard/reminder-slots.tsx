import Link from "next/link";
import { cn } from "cn";
import { localizePath, type Locale } from "@/lib/i18n/config";
import { DoneButton, ReadLink } from "@/features/reminders/client";
import type { AttentionItem } from "./dashboard-cards";

// What an item with a reminder row gets in the list (R2.7): "Done", and its name as a link to the bill or
// card it is about. Used by Home and the notifications page, one on the server and one on the client.

export function doneButton(label: string, failed: string) {
  return function Done(item: AttentionItem) {
    if (item.kind === "budget" || !item.reminder) return null;
    return <DoneButton reminderId={item.reminder.id} name={item.name} label={label} failed={failed} />;
  };
}

// The name's link covers the whole notice (`after:absolute after:inset-0`, the notice is `relative`), so the
// item is one tap to its page; Pay and Done sit above it (audit 2026-12-16: a budget gone over had no link).
const stretched = "after:absolute after:inset-0 after:rounded-lg after:content-['']";

export function itemTitle(locale: Locale) {
  return function Title(item: AttentionItem) {
    const path =
      item.kind === "budget"
        ? "/budget"
        : item.kind === "bill"
          ? "/recurring"
          : item.kind === "service"
            ? "/tasks"
            : item.kind === "date"
              ? "/important-dates"
              : item.kind === "todo"
                ? "/todo"
                : `/accounts/${item.cardAppId}`;
    const href = localizePath(locale, path);
    if (item.kind === "budget" || !item.reminder) {
      return (
        <Link href={href} className={cn("underline-offset-4 hover:underline", stretched)}>
          {item.name}
        </Link>
      );
    }
    return (
      <ReadLink reminderId={item.reminder.id} href={href} className={stretched}>
        {item.name}
      </ReadLink>
    );
  };
}
