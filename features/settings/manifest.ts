import { defineManifest } from "@/lib/feature-manifest";

export const manifest = defineManifest({
  key: "settings",
  name: "Settings",
  summary: "Profile, alerts, security, members, spreadsheets, email sender, data export and Developer tools.",
  category: "settings",
  status: "stable",
  since: "0.1.0",
  depends: ["about", "accounts", "api-keys", "assistant", "auth", "guide", "mcp", "reminders", "sync", "users", "vendors"],
  routes: ["/settings", "/settings/[section]"],
  data: ["job_runs", "change_log"],
  services: ["supabase"],
  docs: ["docs/02-DESIGN.md §3.4"],
});
