// Public door of the MCP feature (C8): the routes under app/api/mcp, app/api/oauth and app/.well-known call these.
export { handleMcp } from "./mcp.handler";
export { authorizationServerMetadata, preflight, protectedResourceMetadata, register as registerClient, token as tokenEndpoint } from "./mcp.oauth.handlers";
export { authorize as authorizeEndpoint } from "./mcp.authorize.endpoint";
