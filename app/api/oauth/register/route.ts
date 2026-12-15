import { preflight, registerClient } from "@/features/mcp";

// RFC 7591 dynamic client registration for the MCP door.
export const POST = registerClient;
export const OPTIONS = preflight;
