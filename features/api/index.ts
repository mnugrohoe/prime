// Public door of the REST API (docs/18-REST-API.md): the routes under app/api/v1 call these.
export { handleApi, signInWithKey, type Method } from "./api.handler";
export { bodySchema, openApiDocument } from "./api.openapi";
export { resourceNamed, resources } from "./api.resources";
export { jsonDates, limitOf, PAGE_MAX } from "./api.rules";
export type { Resource } from "./api.resource";
