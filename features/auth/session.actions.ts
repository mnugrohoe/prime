"use server";

import { z } from "zod";
import { fail, ok, storageFailed, type ActionResult } from "@/lib/action-result";
import { revokeSessions } from "@/lib/sessions";
import { requireSession } from "./auth.queries";

/** Signs one of your own devices out. An Admin does another member's in Members. */
export async function revokeOwnSession(sessionId: string): Promise<ActionResult<null>> {
  const user = await requireSession();
  if (!z.uuid().safeParse(sessionId).success) return fail("NOT_FOUND", "Session gone");
  try {
    return (await revokeSessions(user.id, { id: sessionId })) ? ok(null) : fail("NOT_FOUND", "Session gone");
  } catch (error) {
    return storageFailed("auth.revokeSession", error);
  }
}
