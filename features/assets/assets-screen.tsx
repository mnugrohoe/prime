import type { Metadata } from "next";
import { TitleWithTip } from "@/components/info-tip";
import { requireSession } from "@/features/auth";
import { findUserSettings } from "@/features/users";
import { intlLocales } from "@/lib/i18n/config";
import { todayIn, toIsoDay } from "@/lib/dates";
import { getLocale, getMessages } from "@/lib/i18n/dictionaries";
import { AssetsPanel } from "./assets-panel";
import { listAssets } from "./asset.queries";

// Assets (R3.1, docs/02-DESIGN.md §3.13): what the household owns. Tasks, maintenance and fuel join
// this page as they are built.

export async function generateMetadata(): Promise<Metadata> {
  const { assets } = await getMessages();
  return { title: assets.title };
}

export async function AssetsScreen() {
  const user = await requireSession();
  const [messages, locale, assets, own] = await Promise.all([getMessages(), getLocale(), listAssets(), findUserSettings(user.id)]);
  const { title, description } = messages.assets;
  return (
    <div className="flex flex-col gap-6 p-4 md:px-6 md:pt-4 md:pb-8">
      <AssetsPanel
        heading={<TitleWithTip title={title} tip={description} aboutLabel={messages.common.aboutTip.replace("{title}", title)} className="font-heading text-xl font-semibold" />}
        assets={assets}
        format={own?.numberFormat ?? "id"}
        locale={intlLocales[locale]}
        today={toIsoDay(todayIn(user.timezone))}
        text={{ t: messages.assets, common: messages.common, errors: messages.errors, people: messages.people }}
      />
    </div>
  );
}
