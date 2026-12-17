import type { Metadata } from "next";
import { TitleWithTip } from "@/components/info-tip";
import { requireAccess } from "@/features/auth";
import { getMessages } from "@/lib/i18n/dictionaries";
import { listVendors } from "./vendor.queries";
import { VendorsPanel } from "./vendors-panel";

// Vendors (Q96), a page beside the maintenance it serves (owner 2026-12-17; it was a section of Settings).

export async function vendorsMetadata(): Promise<Metadata> {
  const { settings } = await getMessages();
  return { title: settings.vendors.title };
}

export async function VendorsScreen() {
  const [, messages, vendors] = await Promise.all([requireAccess("member"), getMessages(), listVendors()]);
  const { title, description } = messages.settings.vendors;
  return (
    <div className="flex flex-col gap-6 p-4 md:px-6 md:pt-4 md:pb-8">
      <header>
        <TitleWithTip title={title} tip={description} aboutLabel={messages.common.aboutTip.replace("{title}", title)} className="font-heading text-xl font-semibold" />
      </header>
      <VendorsPanel vendors={vendors} text={{ t: messages.vendors, common: messages.common, errors: messages.errors }} />
    </div>
  );
}
