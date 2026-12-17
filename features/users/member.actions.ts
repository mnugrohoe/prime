"use server";

import { z } from "zod";
import { randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import { revalidatePath } from "next/cache";
import { fail, ok, storageFailed, validationFailed, type ActionResult } from "@/lib/action-result";
import { requireAdmin } from "@/features/auth";
import { revokeSessions } from "@/lib/sessions";
import { sendLoginDetails, sendResetLink } from "@/features/auth/reset-email";
import { findEmailOf } from "./reset.model";
import {
  EmailTakenError,
  endMemberSessions,
  insertMember,
  listMembers,
  lockMember,
  setMemberPassword,
  unlockMember,
  updateMember,
  UsernameTakenError,
  type Member,
} from "./user.model";
import {
  canManage,
  keepsAManager,
  memberChangesSchema,
  memberPasswordSchema,
  newMemberSchema,
  temporaryPassword,
  type MemberChangesValues,
  type NewMemberValues,
} from "./member.rules";

// Members (F8, docs/11-AUTH-SECURITY.md §1): Admins and Developers add logins, change roles, lock,
// unlock, set a new password and end sessions. Nobody changes their own role or locks themselves,
// and the household always keeps an unlocked Admin or Developer. A login above your role (a Developer, for
// an Admin) cannot be edited, locked or given a new password by you (S3), and nobody gives a role above their own (F-b1cd0a7c12).

const BCRYPT_COST = 12;

type Result = ActionResult<null>;

function changed() {
  revalidatePath("/", "layout");
}

function takenFailure(error: unknown): Result | null {
  if (error instanceof UsernameTakenError) return fail("VALIDATION", "Username taken", { fields: { username: ["taken"] } });
  if (error instanceof EmailTakenError) return fail("VALIDATION", "Email taken", { fields: { email: ["taken"] } });
  return null;
}

/**
 * The member, after the session check; NOT_FOUND when gone. With `actor`, a login above the actor's role is
 * refused (FORBIDDEN, reason "above"): only signing out and the reset email reach a higher login (S3).
 */
async function target(id: string, actor?: { role: Member["role"] }): Promise<{ all: Member[]; member: Member } | Result> {
  const all = await listMembers();
  const member = all.find((m) => m.id === id);
  if (!member) return fail("NOT_FOUND", "Member gone");
  if (actor && !canManage(actor.role, member.role)) return fail("FORBIDDEN", "Above your role", { reason: "above" });
  return { all, member };
}

/**
 * Adds a login. With an email address, the login details go to it at once (owner 2026-12-06);
 * `emailed` is null without an address, false when the email failed (the member exists either way).
 */
export async function createMember(input: NewMemberValues): Promise<ActionResult<{ emailed: boolean | null }>> {
  const admin = await requireAdmin();
  const parsed = newMemberSchema.safeParse(input);
  if (!parsed.success) return validationFailed(parsed.error);
  const data = parsed.data;
  // no role above your own: only a Developer makes a Developer (owner 2026-12-17, Cloudflare audit F-b1cd0a7c12)
  if (!canManage(admin.role, data.role)) return fail("FORBIDDEN", "Above your role", { reason: "above" });
  try {
    const id = await insertMember({
      username: data.username,
      displayName: data.displayName,
      role: data.role,
      person: data.person,
      email: data.email,
      passwordHash: await bcrypt.hash(data.password, BCRYPT_COST),
    });
    changed();
    if (!data.email) return ok({ emailed: null });
    const user = await findEmailOf(id);
    const sent = await sendLoginDetails(
      { id, displayName: data.displayName, locale: user?.locale ?? "en", email: data.email, username: data.username },
      data.password,
    );
    return ok({ emailed: sent.sent });
  } catch (error) {
    return (takenFailure(error) as ActionResult<never> | null) ?? storageFailed("members.create", error);
  }
}

/**
 * "Send login details" (owner 2026-12-06): the stored password is only a hash, so a new temporary one is
 * made, emailed with the username, and only then saved. A failed email changes nothing.
 */
export async function sendMemberLogin(id: string): Promise<Result> {
  const admin = await requireAdmin();
  try {
    const found = await target(id, admin);
    if ("ok" in found) return found;
    const user = await findEmailOf(id);
    if (!user?.email) return fail("VALIDATION", "No email", { fields: { email: ["noEmail"] } });
    const password = temporaryPassword((size) => randomBytes(size));
    const sent = await sendLoginDetails(
      { id, displayName: user.displayName, locale: user.locale, email: user.email, username: found.member.username },
      password,
    );
    if (!sent.sent) return fail("STORAGE", "Login email not sent");
    await setMemberPassword(id, await bcrypt.hash(password, BCRYPT_COST));
    changed();
    return ok(null);
  } catch (error) {
    return storageFailed("members.sendLogin", error);
  }
}

export async function saveMember(id: string, input: MemberChangesValues): Promise<Result> {
  const admin = await requireAdmin();
  const parsed = memberChangesSchema.safeParse(input);
  if (!parsed.success) return validationFailed(parsed.error);
  const data = parsed.data;
  try {
    const found = await target(id, admin);
    if ("ok" in found) return found;
    const { all, member } = found;
    const roleChanged = member.role !== data.role;
    if (roleChanged && !canManage(admin.role, data.role)) return fail("FORBIDDEN", "Above your role", { reason: "above" });
    if (roleChanged && id === admin.id) return fail("VALIDATION", "Own role", { fields: { role: ["self"] } });
    if (roleChanged && !keepsAManager(all.map((m) => (m.id === id ? { ...m, role: data.role } : m))))
      return fail("VALIDATION", "Last manager", { fields: { role: ["lastManager"] } });
    await updateMember(id, data, roleChanged);
    changed();
    return ok(null);
  } catch (error) {
    return takenFailure(error) ?? storageFailed("members.save", error);
  }
}

export async function setMemberLocked(id: string, locked: boolean): Promise<Result> {
  const admin = await requireAdmin();
  try {
    // locking and unlocking a higher login are both refused: a Developer's lock is not an Admin's to lift (Cloudflare audit F-8349571f60)
    const found = await target(id, admin);
    if ("ok" in found) return found;
    if (locked) {
      if (id === admin.id) return fail("VALIDATION", "Own lock", { reason: "self" });
      if (!keepsAManager(found.all.map((m) => (m.id === id ? { ...m, locked: true } : m))))
        return fail("VALIDATION", "Last manager", { reason: "lastManager" });
      await lockMember(id);
    } else {
      await unlockMember(id, admin.id);
    }
    changed();
    return ok(null);
  } catch (error) {
    return storageFailed("members.setLocked", error);
  }
}

/** A new password typed by the Admin, to hand over in person until reset emails arrive (F7). */
export async function resetMemberPassword(id: string, password: string): Promise<Result> {
  const admin = await requireAdmin();
  const parsed = memberPasswordSchema.safeParse(password);
  if (!parsed.success) return fail("VALIDATION", "Password too short", { fields: { password: ["short"] } });
  try {
    const found = await target(id, admin);
    if ("ok" in found) return found;
    await setMemberPassword(id, await bcrypt.hash(parsed.data, BCRYPT_COST));
    changed();
    return ok(null);
  } catch (error) {
    return storageFailed("members.resetPassword", error);
  }
}

/** Emails the member a reset link (F7); the Admin never sees the password. */
export async function sendMemberReset(id: string): Promise<Result> {
  await requireAdmin();
  try {
    const found = await target(id);
    if ("ok" in found) return found;
    const user = await findEmailOf(id);
    if (!user?.email) return fail("VALIDATION", "No email", { fields: { email: ["noEmail"] } });
    const sent = await sendResetLink({ id, displayName: user.displayName, locale: user.locale, email: user.email });
    if (!sent) return fail("STORAGE", "Reset email not sent");
    return ok(null);
  } catch (error) {
    return storageFailed("members.sendReset", error);
  }
}

/** Signs the login out everywhere (Q78). */
export async function endSessionsOf(id: string): Promise<Result> {
  await requireAdmin();
  try {
    const found = await target(id);
    if ("ok" in found) return found;
    await endMemberSessions(id);
    changed();
    return ok(null);
  } catch (error) {
    return storageFailed("members.endSessions", error);
  }
}

/** Signs one device of a login out; "End sessions" does all of them. */
export async function revokeMemberSession(memberId: string, sessionId: string): Promise<Result> {
  await requireAdmin();
  try {
    const found = await target(memberId);
    if ("ok" in found) return found;
    if (!z.uuid().safeParse(sessionId).success || !(await revokeSessions(memberId, { id: sessionId }))) return fail("NOT_FOUND", "Session gone");
    changed();
    return ok(null);
  } catch (error) {
    return storageFailed("users.revokeSession", error);
  }
}
