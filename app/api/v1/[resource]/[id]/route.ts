import type { NextRequest } from "next/server";
import { handleApi, type Method } from "@/features/api";

// REST API: one item, /api/v1/{resource}/{appId} (docs/18-REST-API.md).

type Context = { params: Promise<{ resource: string; id: string }> };

const handle = (method: Method) => async (request: NextRequest, { params }: Context) => {
  const { resource, id } = await params;
  return handleApi(request, method, resource, id);
};

export const GET = handle("GET");
export const POST = handle("POST");
export const PATCH = handle("PATCH");
export const PUT = handle("PUT");
export const DELETE = handle("DELETE");
