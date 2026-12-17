"use server";

import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { fail, ok, storageFailed, validationFailed, type ActionResult } from "@/lib/action-result";
import { recordLog } from "@/lib/app-log";
import { requireSession } from "@/features/auth";
import { readSessionCookie } from "@/lib/session";
import { findKey, hashKey, insertKey, revokeKey } from "./api-key.model";
import { canRevoke, expiresAt, generateKey, grantableRoles, newKeySchema, shownPart, type NewKeyValues } from "./api-key.rules";

// Settings → API keys (owner 2026-12-07, docs/18-REST-API.md §2). Every user makes keys for themselves: a
// key signs in to the API as its maker, like a password the API alone accepts, with the maker's role or
// one below it. The key is returned once, by `createApiKey`, and never again. A user revokes their own
// keys; Admins and Developers may also revoke anyone's key at or below their role.

export async function createApiKey(input: NewKeyValues): Promise<ActionResult<{ id: string; key: string }>> {
  const user = await requireSession();
  const parsed = newKeySchema.safeParse(input);
  if (!parsed.success) return validationFailed(parsed.error);
  const { name, role, access, lifetime } = parsed.data;
  if (!grantableRoles(user.role).includes(role)) return fail("FORBIDDEN", "Role above yours", { fields: { role: ["above"] } });
  const key = generateKey((size) => randomBytes(size));
  try {
    const id = await insertKey({
      name,
      prefix: shownPart(key),
      keyHash: hashKey(key),
      role,
      access,
      createdBy: user.id,
      expiresAt: expiresAt(new Date(), lifetime),
    }, (await readSessionCookie())?.sid);
    if (!id) return fail("UNAUTHENTICATED", "Session ended");
    void recordLog("api.keys", `API key made: "${name}" (${shownPart(key)}…, ${role}, ${access})`, "info");
    revalidatePath("/", "layout");
    return ok({ id, key });
  } catch (error) {
    return storageFailed("api.keys.create", error);
  }
}

/** Ends a key at once. */
export async function revokeApiKey(id: string): Promise<ActionResult<null>> {
  const user = await requireSession();
  if (!z.uuid().safeParse(id).success) return fail("NOT_FOUND", "Key gone");
  try {
    const key = await findKey(id);
    if (!key) return fail("NOT_FOUND", "Key gone");
    if (!canRevoke(user, key)) return fail("FORBIDDEN", "Not your key");
    await revokeKey(id, user.id);
    void recordLog("api.keys", `API key revoked: "${key.name}" (${key.prefix}…)`, "info");
    revalidatePath("/", "layout");
    return ok(null);
  } catch (error) {
    return storageFailed("api.keys.revoke", error);
  }
}
