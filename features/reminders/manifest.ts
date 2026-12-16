import { defineManifest } from "@/lib/feature-manifest";

export const manifest = defineManifest({
  key: "reminders",
  name: "Reminders",
  summary: "A reminder for each bill and card payment coming due, written overnight and marked done when paid.",
  category: "platform",
  status: "beta",
  since: "0.1.15",
  depends: ["accounts", "assets", "auth", "categories", "fuel", "important-dates", "maintenance", "recurring", "transactions"],
  routes: [],
  data: ["reminders", "reminder_reads", "push_subscriptions"],
  services: ["supabase"],
  docs: ["docs/03-ARCHITECTURE.md §4", "docs/04-DATABASE.md §4"],
});
