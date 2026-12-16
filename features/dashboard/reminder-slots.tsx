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

export function itemTitle(locale: Locale) {
  return function Title(item: AttentionItem) {
    if (item.kind === "budget" || !item.reminder) return item.name;
    const path = item.kind === "bill" ? "/recurring" : item.kind === "service" ? "/tasks" : item.kind === "date" ? "/important-dates" : `/accounts/${item.cardAppId}`;
    return (
      <ReadLink reminderId={item.reminder.id} href={localizePath(locale, path)}>
        {item.name}
      </ReadLink>
    );
  };
}
