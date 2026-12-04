import { redirect } from "next/navigation";
import { localizePath } from "@/lib/i18n/config";
import { getLocale } from "@/lib/i18n/dictionaries";

// "/" has no screen of its own. The login task decides between login and dashboard.
export default async function Page() {
  redirect(localizePath(await getLocale(), "/dashboard"));
}
