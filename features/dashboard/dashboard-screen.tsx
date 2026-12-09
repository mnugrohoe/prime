import type { Metadata } from "next";
import { getDevice } from "@/lib/device";
import { getMessages } from "@/lib/i18n/dictionaries";
import { loadDashboard } from "./dashboard.data";
import { DashboardDesktop } from "./dashboard.desktop";
import { DashboardPhone } from "./dashboard.phone";
import { HomeEntryProvider } from "./home-entry";

// Home (R1.9, docs/02-DESIGN.md §3.5): one data loader, one layout per device (DESIGN.md §5).

export async function generateMetadata(): Promise<Metadata> {
  const { dashboard } = await getMessages();
  return { title: dashboard.title };
}

export async function DashboardScreen() {
  const data = await loadDashboard();
  const layout = (await getDevice()) === "phone" ? <DashboardPhone data={data} /> : <DashboardDesktop data={data} />;
  return <HomeEntryProvider entry={data.entry}>{layout}</HomeEntryProvider>;
}
