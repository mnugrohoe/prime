"use server";

import bcrypt from "bcryptjs";
import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { localizePath } from "@/lib/i18n/config";
import { DEVICE_COOKIE, isDevice } from "@/lib/device-detect";
import { fail, ok, storageFailed, validationFailed, type ActionResult } from "@/lib/action-result";
import { writeAppSettings, sheetsSettingSchema, type SheetsSetting } from "@/lib/app-settings";
import { sheetsClient } from "@/lib/db";
import { isSheetsQuota } from "@/lib/sheets-usage";
import {
  clearSheetsSettingCache,
  defaultSpreadsheetId,
  getSheetsSetting,
  sheetsProblems,
  spreadsheetIdFrom,
} from "@/lib/sheets-config";
import { sheetsChanged } from "@/lib/sheets-cache";
import { createSession, readSessionCookie } from "@/lib/session";
import { revokeAppAccess, revokeSessions } from "@/lib/sessions";
import { checkOwnPassword, requireAdmin, requireDeveloper, requireSession } from "@/features/auth";
import { historyChanged } from "@/features/accounts";
import { checkAiProviders, type AiCheck } from "@/features/assistant";
import { forgetSheetCopies, runSync } from "@/features/sync";
import { dataMaster } from "@/lib/data-store";
import { after } from "next/server";
import { clearLogs } from "@/lib/app-log";
import { deliverEmail } from "@/lib/email";
import { messagesFor } from "@/lib/i18n/dictionaries";
import { z } from "zod";
import {
  EmailTakenError,
  findUserById,
  raiseSessionVersion,
  setDebugMode,
  findUserSettings, updateAlerts,
  updateProfile,
} from "@/features/users";
import { alertsSchema, emailChanges, emailSenderSchema, passwordSchema, profileSchema, type SheetsDraft } from "./settings.rules";

// Settings (F9, docs/02-DESIGN.md §3.4). Personal sections for every user, app sections for Admin only.

export type SettingsState = ActionResult<null> | null;

const BCRYPT_COST = 12;

/** Re-signs the session cookie after the user changed something it carries (locale, timezone, version). */
async function refreshSession(changes: { timezone?: string; locale?: string; sessionVersion?: number }) {
  const session = await readSessionCookie();
  if (session) await createSession({ ...session, ...changes });
}

export async function saveProfile(_prev: SettingsState, formData: FormData): Promise<SettingsState> {
  const user = await requireSession();
  const parsed = profileSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return validationFailed(parsed.error);
  try {
    await updateProfile(user.id, parsed.data);
  } catch (error) {
    return storageFailed("settings.saveProfile", error);
  }
  await refreshSession({ timezone: parsed.data.timezone, locale: parsed.data.locale });
  revalidatePath("/", "layout");
  // a new language lives under its own URL prefix (Q20), so the page reopens there
  if (parsed.data.locale !== user.locale) redirect(localizePath(parsed.data.locale, "/settings/profile"));
  return ok(null);
}

export async function saveAlerts(_prev: SettingsState, formData: FormData): Promise<SettingsState> {
  const user = await requireSession();
  const parsed = alertsSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return validationFailed(parsed.error);
  try {
    // the address receives password resets, so changing it asks for the current password (audit S7)
    const own = await findUserSettings(user.id);
    if (!own) return fail("UNAUTHENTICATED", "User gone");
    if (emailChanges(own.email, parsed.data.email)) {
      const password = String(formData.get("password") ?? "");
      if (!password) return fail("VALIDATION", "Password needed", { fields: { password: ["needed"] } });
      // counted like a sign-in, so a stolen session cannot guess it without limit (Cloudflare audit F-93089d0d9e)
      const checked = await checkOwnPassword(user.id, password);
      if (checked === "gone") return fail("UNAUTHENTICATED", "User gone");
      if (checked !== "ok") return fail("VALIDATION", "Wrong password", { fields: { password: [checked] } });
    }
    await updateAlerts(user.id, parsed.data);
  } catch (error) {
    if (error instanceof EmailTakenError) return fail("CONFLICT", "Email in use", { fields: { email: ["taken"] } });
    return storageFailed("settings.saveAlerts", error);
  }
  return ok(null);
}

/** One alert switch, saved as it is flipped (owner 2026-12-17); the address has its own Save. */
export async function saveAlertSwitch(key: "receiveEmail" | "receivePush" | "instantPush" | "todoPush", on: boolean): Promise<ActionResult<null>> {
  const user = await requireSession();
  try {
    const own = await findUserSettings(user.id);
    if (!own) return fail("UNAUTHENTICATED", "User gone");
    const { email, receiveEmail, receivePush, instantPush, todoPush } = own;
    const parsed = alertsSchema.safeParse({ email: email ?? "", receiveEmail, receivePush, instantPush, todoPush, [z.enum(["receiveEmail", "receivePush", "instantPush", "todoPush"]).parse(key)]: z.boolean().parse(on) });
    if (!parsed.success) return validationFailed(parsed.error);
    await updateAlerts(user.id, parsed.data);
  } catch (error) {
    return storageFailed("settings.saveAlertSwitch", error);
  }
  return ok(null);
}

export async function changePassword(_prev: SettingsState, formData: FormData): Promise<SettingsState> {
  const user = await requireSession();
  const parsed = passwordSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return validationFailed(parsed.error);
  try {
    const current = await findUserById(user.id);
    if (!current) return fail("UNAUTHENTICATED", "User gone");
    // counted like a sign-in (Cloudflare audit F-93089d0d9e)
    const checked = await checkOwnPassword(user.id, parsed.data.current);
    if (checked === "gone") return fail("UNAUTHENTICATED", "User gone");
    if (checked !== "ok") return fail("VALIDATION", "Wrong current password", { fields: { current: [checked] } });
    // a new password ends every other session (Q78), the API keys and the connected AI apps; this one gets a fresh cookie
    const version = await raiseSessionVersion(
      user.id,
      current.sessionVersion,
      await bcrypt.hash(parsed.data.next, BCRYPT_COST),
    );
    if (version === null) return fail("CONFLICT", "Session changed meanwhile");
    await refreshSession({ sessionVersion: version });
    await revokeSessions(user.id, { except: (await readSessionCookie())?.sid });
    await revokeAppAccess(user.id, user.id);
  } catch (error) {
    return storageFailed("settings.changePassword", error);
  }
  return ok(null);
}

export async function signOutOtherDevices(): Promise<SettingsState> {
  const user = await requireSession();
  try {
    const current = await findUserById(user.id);
    if (!current) return fail("UNAUTHENTICATED", "User gone");
    const version = await raiseSessionVersion(user.id, current.sessionVersion);
    if (version === null) return fail("CONFLICT", "Session changed meanwhile");
    await refreshSession({ sessionVersion: version });
    await revokeSessions(user.id, { except: (await readSessionCookie())?.sid });
    await revokeAppAccess(user.id, user.id);
  } catch (error) {
    return storageFailed("settings.signOutOtherDevices", error);
  }
  return ok(null);
}

export async function saveEmailSender(_prev: SettingsState, formData: FormData): Promise<SettingsState> {
  const admin = await requireAdmin();
  const parsed = emailSenderSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return validationFailed(parsed.error);
  try {
    await writeAppSettings(
      {
        email_enabled: parsed.data.enabled,
        email_sender_address: parsed.data.address,
        email_sender_name: parsed.data.name,
      },
      admin.id,
    );
  } catch (error) {
    return storageFailed("settings.saveEmailSender", error);
  }
  return ok(null);
}

/** The draft from the form as a sheets setting: links become ids, blank years become null. */
function toSheetsSetting(draft: SheetsDraft): unknown {
  const year = (text: string) => (text.trim() === "" ? null : Number(text));
  return {
    spreadsheetId: draft.spreadsheet.trim() === "" ? null : spreadsheetIdFrom(draft.spreadsheet),
    shards: draft.shards.map((shard) => ({
      spreadsheetId: spreadsheetIdFrom(shard.spreadsheet),
      years: [year(shard.from), year(shard.to)],
      label: shard.label.trim() === "" ? undefined : shard.label.trim(),
    })),
  };
}

/**
 * Spreadsheets the service account cannot open, each tested once. "busy" when Google's quota stopped
 * the test even after gsheet-orm's retries: that says nothing about sharing.
 */
async function unreachable(setting: SheetsSetting): Promise<string[] | "busy"> {
  const client = sheetsClient(setting);
  const ids = [...new Set([setting.spreadsheetId, ...setting.shards.map((s) => s.spreadsheetId)])].filter(
    (id): id is string => id !== null,
  );
  let busy = false;
  const results = await Promise.all(
    ids.map(async (id) => {
      try {
        await client.apiFor(id).listSheets();
        return null;
      } catch (error) {
        console.error(`[settings] spreadsheet check failed: ${error instanceof Error ? error.message : String(error)}`);
        if (isSheetsQuota(error)) busy = true;
        return id;
      }
    }),
  );
  if (busy) return "busy";
  return results.filter((id): id is string => id !== null);
}

/** The Tables the app cannot run without, which live in the main spreadsheet. */
const coreLists = ["account", "category"];

/**
 * True when the main spreadsheet would move (a new year spreadsheet under "use the latest", or another
 * override) from one that holds the accounts and categories to one that does not: the app would lose them.
 * A first setup, where no spreadsheet holds them yet, is not stopped (`pnpm sheets:setup` creates them).
 */
async function listsLeftBehind(before: SheetsSetting, after: SheetsSetting): Promise<boolean> {
  const from = defaultSpreadsheetId(before);
  const to = defaultSpreadsheetId(after);
  if (!from || !to || from === to) return false;
  const client = sheetsClient(after);
  const tables = async (id: string) =>
    new Set((await client.apiFor(id).listSheets()).flatMap((s) => s.tables.map((t) => t.name)));
  const has = (names: Set<string>) => coreLists.every((name) => names.has(name));
  try {
    const [old, next] = await Promise.all([tables(from), tables(to)]);
    return has(old) && !has(next);
  } catch {
    return false; // the old one may be gone; the access check above covered the new ones
  }
}

export async function saveSheets(_prev: SettingsState, formData: FormData): Promise<SettingsState> {
  const admin = await requireAdmin();
  let draft: SheetsDraft;
  try {
    draft = JSON.parse(String(formData.get("sheets") ?? "")) as SheetsDraft;
  } catch {
    return fail("VALIDATION", "Malformed form");
  }
  const parsed = sheetsSettingSchema.safeParse(toSheetsSetting(draft));
  if (!parsed.success) return validationFailed(parsed.error);
  const problems = sheetsProblems(parsed.data);
  if (problems.length > 0) return fail("VALIDATION", "Sheets setting rejected", { problems });

  const blocked = await unreachable(parsed.data);
  if (blocked === "busy") return fail("SHEETS_BUSY", "Google Sheets quota");
  if (blocked.length > 0) return fail("SHEETS_ACCESS", "Spreadsheet not shared", { spreadsheets: blocked });
  if (await listsLeftBehind(await getSheetsSetting(), parsed.data)) {
    return fail("VALIDATION", "The new main spreadsheet has no lists", { problems: [{ kind: "NO_LISTS" }] });
  }

  try {
    await writeAppSettings({ sheets: parsed.data }, admin.id);
  } catch (error) {
    return storageFailed("settings.saveSheets", error);
  }
  clearSheetsSettingCache();
  if ((await dataMaster()) === "supabase") {
    // Supabase keeps the data: the new spreadsheets get all of it with the next sync, run now
    try {
      await forgetSheetCopies();
    } catch (error) {
      return storageFailed("settings.saveSheets.forget", error);
    }
    after(async () => {
      await runSync().catch(() => undefined);
    });
    return ok(null);
  }
  // other spreadsheets: every cached read is of the old ones, and the history is of their rows
  sheetsChanged();
  historyChanged();
  return ok(null);
}

/** Developer: debug mode on or off, for this Developer only. */
export async function saveDebugMode(on: boolean): Promise<SettingsState> {
  const developer = await requireDeveloper();
  try {
    await setDebugMode(developer.id, on);
    revalidatePath("/", "layout");
    return ok(null);
  } catch (error) {
    return storageFailed("settings.saveDebugMode", error);
  }
}

/** Developer: empties the server error log. */
export async function clearServerLogs(): Promise<SettingsState> {
  await requireDeveloper();
  try {
    await clearLogs();
    revalidatePath("/", "layout");
    return ok(null);
  } catch (error) {
    return storageFailed("settings.clearServerLogs", error);
  }
}

/** The Developer test email: sent, a bad address, or why Gmail refused (shown to the Developer only). */
export type TestEmailState = { ok: true; to: string } | { ok: false; invalid: true } | { ok: false; reason: string } | null;

/** Developer: sends a test email to any address, to check the Gmail sender (F7). */
export async function sendTestEmail(_prev: TestEmailState, formData: FormData): Promise<TestEmailState> {
  // on the Email sender page, so the Admin who sets the sender can try it (owner 2026-12-17)
  const developer = await requireAdmin();
  const parsed = z.string().trim().toLowerCase().pipe(z.email()).safeParse(formData.get("to"));
  if (!parsed.success) return { ok: false, invalid: true };
  const { settings } = await messagesFor(developer.locale);
  const time = new Intl.DateTimeFormat("en-GB", {
    timeZone: developer.timezone,
    dateStyle: "short",
    timeStyle: "short",
  }).format(new Date());
  const result = await deliverEmail({
    to: parsed.data,
    userId: developer.id,
    kind: "TEST",
    subject: settings.developer.testMail.subject,
    text: settings.developer.testMail.body.replace("{name}", developer.name).replace("{time}", time),
  });
  return result.sent ? { ok: true, to: parsed.data } : { ok: false, reason: result.reason };
}

export type AiCheckState = AiCheck[] | null;

/** Developer: whether the AI keys of this deployment answer. */
export async function checkAiConnection(): Promise<AiCheckState> {
  await requireDeveloper();
  return checkAiProviders();
}

/** Which UX this device gets: "auto" lets lib/device.ts decide, else the choice is kept a year. */
export async function saveDevicePreference(choice: string): Promise<SettingsState> {
  await requireSession();
  const jar = await cookies();
  if (isDevice(choice))
    jar.set(DEVICE_COOKIE, choice, { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax", httpOnly: true, secure: process.env.NODE_ENV === "production" });
  else jar.delete(DEVICE_COOKIE);
  revalidatePath("/", "layout");
  return ok(null);
}
