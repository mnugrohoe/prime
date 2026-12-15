import { defineManifest } from "@/lib/feature-manifest";

export const manifest = defineManifest({
  key: "todos",
  name: "To-do",
  summary: "A shared household to-do list: add, assign, tick off, with a push to the person it is for.",
  category: "overview",
  status: "beta",
  since: "0.1.16",
  depends: ["auth"],
  routes: ["/todo"],
  data: ["todo"],
  services: ["supabase", "sheets"],
  docs: ["docs/02-DESIGN.md §3.12b"],
});
