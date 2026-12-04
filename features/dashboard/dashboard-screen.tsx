import type { Metadata } from "next";
import { getMessages } from "@/lib/i18n/dictionaries";

export async function generateMetadata(): Promise<Metadata> {
  const { dashboard } = await getMessages();
  return { title: dashboard.title };
}

// Placeholder until "Dashboard v1"; its text says so (antislop R-38).
export async function DashboardScreen() {
  const { dashboard } = await getMessages();
  return (
    <div className="flex flex-col gap-2 p-4 md:p-6">
      <h1 className="font-heading text-xl font-semibold">
        {dashboard.title}
      </h1>
      <p className="text-sm text-muted-foreground">{dashboard.description}</p>
    </div>
  );
}
