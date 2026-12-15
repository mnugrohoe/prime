import "server-only";
import { serverEnv } from "@/lib/env";

/** The key a browser subscribes to push with; null when the environment lacks the pair. */
export function pushPublicKey(): string | null {
  try {
    return serverEnv("push").VAPID_PUBLIC_KEY;
  } catch {
    return null;
  }
}
