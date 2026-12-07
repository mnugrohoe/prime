import { openApiDocument } from "@/features/api";

// The REST API's OpenAPI description (docs/18-REST-API.md). Public: it describes the API, not the data.

export function GET(): Response {
  return Response.json(openApiDocument(), { headers: { "Cache-Control": "public, max-age=300", "X-Content-Type-Options": "nosniff" } });
}
