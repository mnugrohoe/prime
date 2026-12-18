import { defineManifest } from "@/lib/feature-manifest";

export const manifest = defineManifest({
  key: "notifications",
  name: "Notifications",
  summary: "Everything that needs a look, by category and in sections (Overdue, Today, This week, Budgets): bills due, card payments, budgets gone over with how far, and the Admin's notice about saves.",
  category: "overview",
  status: "stable",
  since: "0.1.11",
  depends: ["budgets", "dashboard"],
  routes: ["/notifications"],
  data: [],
  services: ["supabase"],
  docs: ["DESIGN.md §9"],
});
