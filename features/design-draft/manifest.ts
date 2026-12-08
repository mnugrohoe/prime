import { defineManifest } from "@/lib/feature-manifest";

export const manifest = defineManifest({
  key: "design-draft",
  name: "Design draft",
  summary: "The owner's Figma draft, viewable while the screens are built.",
  category: "experimental",
  status: "experimental",
  since: "0.1.0",
  depends: ["auth"],
  routes: ["/design/draft"],
  data: [],
  services: [],
  docs: ["DESIGN.md §0"],
});
