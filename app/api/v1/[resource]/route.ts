import type { NextRequest } from "next/server";
import { handleApi, type Method } from "@/features/api";

// REST API: a list and its bulk operations, /api/v1/{resource} (docs/18-REST-API.md).

type Context = { params: Promise<{ resource: string }> };

const handle = (method: Method) => async (request: NextRequest, { params }: Context) => handleApi(request, method, (await params).resource);

export const GET = handle("GET");
export const POST = handle("POST");
export const PATCH = handle("PATCH");
export const PUT = handle("PUT");
export const DELETE = handle("DELETE");
