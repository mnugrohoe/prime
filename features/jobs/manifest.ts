import { defineManifest } from "@/lib/feature-manifest";

export const manifest = defineManifest({
  key: "jobs",
  name: "Midnight job",
  summary: "The nightly run (exchange rates, the spreadsheet sync, reminder rows, balance history) and the lunch digest.",
  category: "platform",
  status: "internal",
  since: "0.1.2",
  depends: ["accounts", "api-keys", "categories", "exchange-rates", "recurring", "reminders", "settings", "sync"],
  routes: ["/api/cron/midnight", "/api/cron/lunch"],
  data: [],
  services: ["vercel-cron"],
  docs: ["docs/03-ARCHITECTURE.md §5", "docs/13-INTEGRATIONS.md"],
});
