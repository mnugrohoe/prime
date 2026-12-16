import { defineManifest } from "@/lib/feature-manifest";

export const manifest = defineManifest({
  key: "mcp",
  name: "MCP",
  summary: "A Model Context Protocol endpoint: another AI app (Claude, ChatGPT, Gemini tools) signs a member in with OAuth 2 or an API key, then reads, and with consent changes, the household's data as that member.",
  category: "platform",
  status: "experimental",
  since: "0.1.18",
  depends: ["api", "api-keys", "assistant", "auth", "users"],
  routes: ["/api/mcp", "/api/oauth/authorize", "/api/oauth/register", "/api/oauth/token", "/oauth/authorize", "/.well-known/oauth-protected-resource", "/.well-known/oauth-authorization-server"],
  data: ["oauth_clients", "oauth_codes", "oauth_tokens"],
  services: ["supabase"],
  docs: ["docs/08-IMPLEMENTATION.md §6b"],
});
