import { getCurrentUser } from "@/features/auth";
import { importTemplateResponse } from "@/features/transactions";

// The xlsx import template (owner, 2026-12-07). The proxy skips /api, so the session is checked here.
export async function GET() {
  const user = await getCurrentUser();
  if (!user) return new Response(null, { status: 401 });
  return importTemplateResponse(user);
}
