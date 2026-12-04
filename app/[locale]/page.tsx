import { redirect } from "next/navigation";
import { localizePath } from "@/lib/i18n/config";
import { getLocale } from "@/lib/i18n/dictionaries";
import { HOME_PATH } from "@/features/auth";

// "/" has no screen of its own. The proxy already sent a visitor without a
// session to login, so this only runs for a signed-in user.
export default async function Page() {
  redirect(localizePath(await getLocale(), HOME_PATH));
}
