import { preflight, protectedResourceMetadata } from "@/features/mcp";

// RFC 9728 at the root; the same document is served at the resource's own path (./api/mcp).
export const GET = protectedResourceMetadata;
export const OPTIONS = preflight;
