import { defineManifest } from "@/lib/feature-manifest";

export const manifest = defineManifest({
  key: "mcp",
  name: "MCP",
  summary: "A Model Context Protocol endpoint: another AI app (Claude, ChatGPT, Gemini tools) can read, and with the member's consent change, the household's data as that member.",
  category: "platform",
  status: "experimental",
  since: "0.1.18",
  depends: ["api", "api-keys", "assistant", "auth"],
  routes: ["/api/mcp"],
  data: [],
  services: ["supabase"],
  docs: ["docs/08-IMPLEMENTATION.md §6b"],
});
