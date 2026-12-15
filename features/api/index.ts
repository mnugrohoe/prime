// Public door of the REST API (docs/18-REST-API.md): the routes under app/api/v1 call these.
export { handleApi, signInWithKey, type Method } from "./api.handler";
export { openApiDocument } from "./api.openapi";
export { resources } from "./api.resources";
