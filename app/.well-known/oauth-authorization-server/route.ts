import { authorizationServerMetadata, preflight } from "@/features/mcp";

// RFC 8414: how another AI app signs a member in to the MCP door.
export const GET = authorizationServerMetadata;
export const OPTIONS = preflight;
