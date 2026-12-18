"use client";

import { LogOutIcon, MoonIcon } from "lucide-react";
import { useSyncExternalStore } from "react";
import { useTheme } from "next-themes";
import { Switch } from "@/components/ui/switch";
import type { Locale } from "@/lib/i18n/config";
import type { Messages } from "@/lib/i18n/messages";

/** Dark mode and Log out, the account menu's two actions, as rows at the end of More. */
export function MoreAccount({
  locale,
  t,
  logoutAction,
}: {
  locale: Locale;
  t: Messages["user"];
  logoutAction: (formData: FormData) => Promise<void>;
}) {
  const { resolvedTheme, setTheme } = useTheme();
  // the theme is only known in the browser; the server and the first render show the switch off (F14)
  const inBrowser = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );
  return (
    <ul className="flex flex-col divide-y rounded-xl border bg-card shadow-card">
      <li>
        <label className="flex min-h-12 cursor-pointer items-center gap-3 px-3 py-2">
          <MoonIcon className="size-5 text-muted-foreground" aria-hidden />
          <span className="flex-1 text-sm">{t.darkMode}</span>
          <Switch
            checked={inBrowser && resolvedTheme === "dark"}
            onCheckedChange={(checked: boolean) => setTheme(checked ? "dark" : "light")}
          />
        </label>
      </li>
      <li>
        <form action={logoutAction}>
          <input type="hidden" name="locale" value={locale} />
          <button
            type="submit"
            className="flex min-h-12 w-full items-center gap-3 rounded-b-xl px-3 py-2 text-left text-sm text-destructive outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring"
          >
            <LogOutIcon className="size-5" aria-hidden />
            {t.logOut}
          </button>
        </form>
      </li>
    </ul>
  );
}
