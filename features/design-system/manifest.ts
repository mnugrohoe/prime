import { defineManifest } from "@/lib/feature-manifest";

export const manifest = defineManifest({
  key: "design-system",
  name: "Design system",
  summary: "Every shared component and its variants on one page; the reference for the screens.",
  category: "experimental",
  status: "experimental",
  since: "0.1.0",
  depends: ["accounts", "auth", "dashboard", "transactions"],
  routes: ["/design/system"],
  data: [],
  services: [],
  docs: ["DESIGN.md"],
});
