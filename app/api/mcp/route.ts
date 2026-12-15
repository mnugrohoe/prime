import { handleMcp } from "@/features/mcp";

// The MCP endpoint (C8, Q127). The work and the checks are in features/mcp.
export const POST = handleMcp;
export const GET = handleMcp;
export const DELETE = handleMcp;
export const OPTIONS = handleMcp;
