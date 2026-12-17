import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
// the screens behind the feature doors read the locale from the route, which only the compiler provides
vi.mock("next/root-params", () => ({ locale: async () => "en" }));

import { bodySchema, openApiDocument } from "./api.openapi";
import { resourceNamed } from "./api.resources";

const added = ["assets", "vendors", "fuel-types", "fuel-logs", "maintenance-rules", "maintenance-logs", "important-dates", "reminders"];

describe("household resources", () => {
  it("each is in the API with a body schema and in the OpenAPI file", () => {
    const paths = openApiDocument().paths as Record<string, unknown>;
    for (const name of added) {
      expect(paths, name).toHaveProperty(`/${name}`);
      expect(bodySchema(resourceNamed(name)!.input!), name).toHaveProperty("type", "object");
    }
  });
});
