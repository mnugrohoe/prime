import type { Metadata } from "next";
import { getMessages } from "@/lib/i18n/dictionaries";

export async function generateMetadata(): Promise<Metadata> {
  const { settings } = await getMessages();
  return { title: settings.title };
}

// Placeholder until "Members screen (Admin) and Settings"; its text says so (antislop R-38).
export async function SettingsScreen() {
  const { settings } = await getMessages();
  return (
    <div className="flex flex-col gap-2 p-4 md:p-6">
      <h1 className="font-heading text-xl font-semibold">
        {settings.title}
      </h1>
      <p className="text-sm text-muted-foreground">{settings.description}</p>
    </div>
  );
}
