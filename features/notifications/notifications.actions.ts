"use server";

import { countUnread } from "@/features/dashboard";

/** The unread count for the Home tab's badge, read again as the path changes (audit 014 N5). */
export async function unreadNotifications(): Promise<number> {
  return countUnread();
}
