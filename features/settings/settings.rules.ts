import { z } from "zod";
import { locales } from "@/lib/i18n/config";

// Form schemas of the Settings screen (F9). Shared by the forms and the actions.

export const PASSWORD_MIN = 8;

/** A time zone the runtime knows, such as Asia/Jakarta. */
export function isTimeZone(value: string): boolean {
  try {
    new Intl.DateTimeFormat("en", { timeZone: value });
    return true;
  } catch {
    return false;
  }
}

export const profileSchema = z.object({
  displayName: z.string().trim().min(1).max(60),
  timezone: z.string().refine(isTimeZone),
  locale: z.enum(locales),
  numberFormat: z.enum(["id", "en"]),
});

const checkbox = z.preprocess((value) => value === "on" || value === true, z.boolean());

export const alertsSchema = z
  .object({
    email: z.preprocess(
      (value) => (typeof value === "string" ? value.trim() || null : value),
      z.email().trim().toLowerCase().max(120).nullable(),
    ),
    receiveEmail: checkbox,
    receivePush: checkbox,
    instantPush: checkbox,
    todoPush: checkbox,
  })
  // email on needs an address (10: 3.1 #10)
  .refine((alerts) => !alerts.receiveEmail || alerts.email !== null, { path: ["email"] });

export const passwordSchema = z
  .object({
    current: z.string().min(1).max(200),
    next: z.string().min(PASSWORD_MIN).max(200),
    confirm: z.string(),
  })
  .refine((p) => p.next === p.confirm, { path: ["confirm"] });

export const emailSenderSchema = z
  .object({
    enabled: checkbox,
    address: z.preprocess(
      (value) => (typeof value === "string" ? value.trim() || null : value),
      z.email().trim().toLowerCase().nullable(),
    ),
    name: z.string().trim().min(1).max(60),
  })
  .refine((sender) => !sender.enabled || sender.address !== null, { path: ["address"] });

/** One year spreadsheet row as typed in the form; years are text until parsed. */
export interface ShardDraft {
  label: string;
  from: string;
  to: string;
  spreadsheet: string;
}

/** The sheets form as sent by the client, before the link is turned into an id. */
export interface SheetsDraft {
  spreadsheet: string;
  shards: ShardDraft[];
}

/** True when the saved address would change (audit S7): a new or removed address needs the current password. */
export function emailChanges(before: string | null, after: string | null): boolean {
  return (before ?? "").trim().toLowerCase() !== (after ?? "").trim().toLowerCase();
}
