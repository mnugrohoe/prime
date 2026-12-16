import { authorizeEndpoint } from "@/features/mcp";

// The OAuth authorization endpoint of the MCP door: checks the request, then opens the sign-in and consent page.
export const GET = authorizeEndpoint;
