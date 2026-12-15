import "server-only";
import { defaultLocale, hasLocale, localizePath } from "@/lib/i18n/config";
import { messagesFor } from "@/lib/i18n/dictionaries";
import { recordLog } from "@/lib/app-log";
import { sendPush } from "@/lib/push";
import { listManagerIds } from "@/features/users";

// The push of an unlock request (Q79): to every Admin and Developer's devices, naming no one on the
// lock screen. Runs after the answer, so the public form is no slower; a failure is only logged.

export async function pushUnlockRequest(): Promise<void> {
  try {
    await sendPush(
      await listManagerIds(),
      async (locale) => {
        const { auth } = await messagesFor(locale);
        return { title: "Prime", body: auth.unlock.push, url: localizePath(hasLocale(locale) ? locale : defaultLocale, "/settings/members") };
      },
      "UNLOCK",
    );
  } catch (error) {
    await recordLog("push.unlock", error instanceof Error ? `${error.name}: ${error.message}` : String(error));
  }
}
