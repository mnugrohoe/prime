import { v7 } from "uuid";
import { z } from "zod";

// Every row in every tab has a permanent app_id, a UUID v7 (Q58, Q70).
// Every link between rows stores the target's app_id (Q64).

/** A new UUID v7 for a row's app_id or a transfer's group_id. */
export function newAppId(): string {
  return v7();
}

/** Schema for an app_id or a *_app_id link field. */
export const appIdSchema = z.uuidv7();
